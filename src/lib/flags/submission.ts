import type { ErrorCode } from "@/lib/api-error";

/** Response contract of POST /api/submit-flag, shared with the client. */
export type SubmitFlagResponse =
  | { status: "correct"; awardedPoints: number }
  | { status: "incorrect" }
  | { status: "already_solved" }
  | { status: "rate_limited"; retryAfterSeconds: number }
  | { status: "error"; code: ErrorCode; message: string };
