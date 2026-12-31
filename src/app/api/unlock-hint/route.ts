import type { NextRequest } from "next/server";

import {
  describeError,
  type ErrorCode,
  type ErrorParams,
} from "@/lib/api-error";
import type { UnlockHintResponse } from "@/lib/hints/unlock";
import { readJsonRequest } from "@/lib/json-request";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

function reply(body: UnlockHintResponse, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function fail(status: number, code: ErrorCode, params?: ErrorParams) {
  return reply(
    { status: "error", ...(await describeError(code, params)) },
    status,
  );
}

function parseUnlock(
  body: unknown,
): { hintId: string; expectedCost: number } | null {
  if (typeof body !== "object" || body === null) return null;

  const { hintId, expectedCost } = body as Record<string, unknown>;
  if (!isUuid(hintId) || typeof expectedCost !== "number") return null;
  if (!Number.isInteger(expectedCost)) return null;
  if (expectedCost < 0 || expectedCost > 1_000_000) return null;

  return { hintId, expectedCost };
}

export async function POST(request: NextRequest) {
  const { body, error } = await readJsonRequest(request);
  if (error) return fail(error.status, error.code, error.params);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "sign_in_to_unlock");

  const unlock = parseUnlock(body);
  if (!unlock) return fail(400, "invalid_request");

  try {
    const { data: result, error: unlockError } = await createAdminClient()
      .rpc("unlock_hint", {
        p_user_id: user.id,
        p_hint_id: unlock.hintId,
        p_expected_cost: unlock.expectedCost,
      })
      .single();
    if (unlockError) throw unlockError;

    switch (result.status) {
      case "unlocked":
      case "already_unlocked":
        if (result.content === null || result.cost === null) {
          throw new Error("unlock_hint returned an incomplete row.");
        }
        return reply({
          status: "unlocked",
          content: result.content,
          cost: result.cost,
        });
      case "cost_changed":
        if (result.cost === null) {
          throw new Error("unlock_hint returned an incomplete row.");
        }
        return reply({ status: "cost_changed", cost: result.cost }, 409);
      case "insufficient_points":
      case "challenge_solved":
        return reply({ status: result.status }, 409);
      case "event_closed":
        return fail(403, "hints_closed");
      case "disqualified":
        return fail(403, "disqualified");
      case "not_found":
        return fail(404, "hint_not_found");
    }
  } catch (caught) {
    console.error(
      "unlock-hint failed:",
      caught instanceof Error ? caught.message : caught,
    );
    return fail(500, "unlock_failed");
  }
}
