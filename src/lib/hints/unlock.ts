import type { ErrorCode } from "@/lib/api-error";

/** Response contract of POST /api/unlock-hint, shared with the client. */
export type UnlockHintResponse =
  | { status: "unlocked"; content: string; cost: number }
  | { status: "cost_changed"; cost: number }
  | { status: "insufficient_points" }
  | { status: "challenge_solved" }
  | { status: "error"; code: ErrorCode; message: string };
