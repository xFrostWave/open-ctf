import "server-only";

import { io } from "next/cache";
import type { NextRequest } from "next/server";

import {
  ApiError,
  describeError,
  type ErrorCode,
  type ErrorParams,
} from "@/lib/api-error";
import { readJsonRequest } from "@/lib/json-request";
import { MAX_FILES_PER_CHALLENGE } from "@/lib/supabase/storage";
import { isUuid } from "@/lib/validation";

import type { AdminResponse } from "./response";
import { checkAdmin, type AdminSession } from "./session";

/** Enough for the longest challenge description. */
const MAX_JSON_BYTES = 128 * 1024;

export function reply<Data extends object>(data: Data, status = 200) {
  return Response.json({ ok: true, ...data } satisfies AdminResponse<Data>, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function fail(status: number, code: ErrorCode, params?: ErrorParams) {
  const error = await describeError(code, params);
  return Response.json({ ok: false, ...error } satisfies AdminResponse, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

type Json = Record<string, unknown>;

/** Reads a same-origin JSON object. */
export async function readBody(request: Request): Promise<Json> {
  const { body, error } = await readJsonRequest(request, MAX_JSON_BYTES);
  if (error) throw error;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ApiError(400, "invalid_request");
  }
  return body as Json;
}

export function requireId(value: unknown): string {
  if (!isUuid(value)) throw new ApiError(404, "not_found");
  return value;
}

const DATABASE_ERRORS: Record<string, [status: number, code: ErrorCode]> = {
  // assert_admin(): the role was removed after checkAdmin().
  "42501": [403, "admin_required"],
  "23505": [409, "value_taken"],
  "23514": [400, "out_of_range"],
};

type DatabaseResult =
  | { data: unknown; error: null }
  | { data: unknown; error: { code: string; message: string } };

/** Returns the data of a database call, or throws. */
export function unwrap<Result extends DatabaseResult>(result: Result) {
  if (result.error) {
    const known = DATABASE_ERRORS[result.error.code];
    if (known) throw new ApiError(...known);
    throw new Error(result.error.message);
  }
  return result.data as Extract<Result, { error: null }>["data"];
}

/** Every status an admin_* function can return instead of succeeding. */
const REFUSALS: Record<
  string,
  [status: number, code: ErrorCode, params?: ErrorParams]
> = {
  not_found: [404, "not_found"],
  flag_missing: [409, "flag_missing"],
  slug_mismatch: [400, "slug_mismatch"],
  name_taken: [409, "name_taken"],
  too_many_files: [409, "too_many_files", { max: MAX_FILES_PER_CHALLENGE }],
  expired: [409, "expired"],
  is_admin: [409, "is_admin"],
};

/** Throws unless the function reported success. */
export function expectStatus<Status extends string>(
  status: Status,
  success: Status,
) {
  if (status === success) return;
  const refusal = REFUSALS[status];
  if (!refusal) throw new Error(`Unexpected status: ${status}`);
  throw new ApiError(...refusal);
}

/**
 * Wraps every /api/admin handler: verifies the admin before anything is read,
 * and turns errors into JSON. Never log request bodies: they may hold flags.
 */
export function adminRoute<Params>(
  handler: (
    admin: AdminSession,
    request: NextRequest,
    params: Params,
  ) => Promise<Response>,
) {
  return async (request: NextRequest, context: { params: Promise<Params> }) => {
    // Outside the try block: during builds it stops GET handlers here.
    await io();
    try {
      const admin = await checkAdmin();
      if (admin === "signed_out") return await fail(401, "sign_in_first");
      if (admin === "forbidden") return await fail(403, "admin_required");
      return await handler(admin, request, await context.params);
    } catch (error) {
      if (error instanceof ApiError) {
        return fail(error.status, error.code, error.params);
      }
      console.error(
        `${request.method} ${request.nextUrl.pathname} failed:`,
        error instanceof Error ? error.message : error,
      );
      return fail(500, "not_saved");
    }
  };
}
