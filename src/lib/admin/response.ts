import type { ErrorCode } from "@/lib/api-error";

/** Response contract of /api/admin, shared with the client. */
export type AdminResponse<Data extends object = object> =
  ({ ok: true } & Data) | { ok: false; code: ErrorCode; message: string };
