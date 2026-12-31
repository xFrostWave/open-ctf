import type { NextRequest } from "next/server";

import {
  describeError,
  type ErrorCode,
  type ErrorParams,
} from "@/lib/api-error";
import { MAX_FLAG_LENGTH, requirePepper, verifyFlag } from "@/lib/flags/hash";
import {
  MAX_FAILED_ATTEMPTS,
  RATE_LIMIT_WINDOW_SECONDS,
} from "@/lib/flags/limits";
import type { SubmitFlagResponse } from "@/lib/flags/submission";
import { readJsonRequest } from "@/lib/json-request";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

function reply(
  body: SubmitFlagResponse,
  status = 200,
  headers: Record<string, string> = {},
) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", ...headers },
  });
}

async function fail(status: number, code: ErrorCode, params?: ErrorParams) {
  return reply(
    { status: "error", ...(await describeError(code, params)) },
    status,
  );
}

function parseSubmission(
  body: unknown,
): { challengeId: string; flag: string } | null {
  if (typeof body !== "object" || body === null) return null;

  const { challengeId, flag } = body as Record<string, unknown>;
  if (!isUuid(challengeId) || typeof flag !== "string") return null;
  if (flag.length > MAX_FLAG_LENGTH || flag.trim() === "") return null;

  return { challengeId, flag };
}

export async function POST(request: NextRequest) {
  const { body, error } = await readJsonRequest(request);
  if (error) return fail(error.status, error.code, error.params);

  // Ask the Auth server instead of trusting the token alone, so deleted and
  // banned users are rejected before their token expires.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "sign_in_to_submit");

  const submission = parseSubmission(body);
  if (!submission) return fail(400, "invalid_submission");

  try {
    const pepper = requirePepper(process.env.FLAG_PEPPER);
    const admin = createAdminClient();

    const { data: attempt, error: attemptError } = await admin
      .rpc("begin_flag_attempt", {
        p_user_id: user.id,
        p_challenge_id: submission.challengeId,
        p_max_failures: MAX_FAILED_ATTEMPTS,
        p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
      })
      .single();
    if (attemptError) throw attemptError;

    if (attempt.status === "event_closed") {
      return fail(403, "event_closed");
    }
    if (attempt.status === "disqualified") {
      return fail(403, "disqualified");
    }
    if (attempt.status === "solve_revoked") {
      return fail(403, "solve_revoked");
    }
    if (attempt.status === "not_found") {
      return fail(404, "challenge_not_found");
    }
    if (attempt.status === "already_solved") {
      return reply({ status: "already_solved" });
    }
    if (attempt.status === "rate_limited") {
      const retryAfterSeconds =
        attempt.retry_after_seconds ?? RATE_LIMIT_WINDOW_SECONDS;
      return reply({ status: "rate_limited", retryAfterSeconds }, 429, {
        "Retry-After": String(retryAfterSeconds),
      });
    }

    const { attempt_id: attemptId, salt, flag_hash: flagHash } = attempt;
    if (!attemptId || !salt || !flagHash) {
      throw new Error("begin_flag_attempt returned an incomplete row.");
    }

    // The attempt is already recorded as failed, so there is nothing to write.
    if (!verifyFlag(submission.flag, salt, flagHash, pepper)) {
      return reply({ status: "incorrect" });
    }

    const { data: result, error: resultError } = await admin
      .rpc("complete_flag_attempt", {
        p_user_id: user.id,
        p_attempt_id: attemptId,
      })
      .single();
    if (resultError) throw resultError;

    if (result.status === "not_found") {
      return fail(404, "challenge_not_found");
    }
    if (result.status === "already_solved" || result.awarded_points === null) {
      return reply({ status: "already_solved" });
    }
    return reply({ status: "correct", awardedPoints: result.awarded_points });
  } catch (error) {
    // Never log the submission: it may contain a valid flag.
    console.error(
      "submit-flag failed:",
      error instanceof Error ? error.message : error,
    );
    return fail(500, "flag_check_failed");
  }
}
