import "server-only";

import { ApiError } from "@/lib/api-error";

const DEFAULT_MAX_BYTES = 4096;

type JsonRequest =
  { body: unknown; error: null } | { body: null; error: ApiError };

/** Reads at most `limit` bytes. Returns null when the body is larger. */
export async function readLimitedBody(
  request: Request,
  limit: number,
): Promise<Buffer | null> {
  if (!request.body) return Buffer.alloc(0);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/**
 * CSRF check for state-changing Route Handlers, which get none by default.
 *
 * Neither accepted media type can be sent by an HTML form, so a cross-site
 * request needs a CORS preflight. Session cookies are SameSite=Lax, and
 * browsers that send Sec-Fetch-Site must report a same-origin request.
 */
export function checkRequestOrigin(
  request: Request,
  expectedType: "application/json" | "application/octet-stream",
): ApiError | null {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null && fetchSite !== "same-origin") {
    return new ApiError(403, "cross_site");
  }
  const mediaType = request.headers.get("content-type")?.split(";")[0].trim();
  if (mediaType?.toLowerCase() !== expectedType) {
    return new ApiError(415, "wrong_media_type", { type: expectedType });
  }
  return null;
}

/** Reads a small same-origin JSON body for a state-changing Route Handler. */
export async function readJsonRequest(
  request: Request,
  maxBytes: number = DEFAULT_MAX_BYTES,
): Promise<JsonRequest> {
  const originError = checkRequestOrigin(request, "application/json");
  if (originError) return { body: null, error: originError };

  const content = await readLimitedBody(request, maxBytes);
  if (content === null) {
    return { body: null, error: new ApiError(413, "request_too_large") };
  }
  try {
    return {
      body: JSON.parse(content.toString("utf8")) as unknown,
      error: null,
    };
  } catch {
    return { body: null, error: new ApiError(400, "invalid_json") };
  }
}
