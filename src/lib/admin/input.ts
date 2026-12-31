import "server-only";

import { ApiError, type FieldName } from "@/lib/api-error";

type Json = Record<string, unknown>;

export function readText(
  body: Json,
  field: FieldName,
  { max, optional = false }: { max: number; optional?: boolean },
): string {
  const value = body[field];
  // Postgres cannot store NUL characters.
  if (typeof value !== "string" || value.includes("\0")) {
    throw new ApiError(400, "invalid_request");
  }
  const text = value.trim();
  if (text === "" && !optional) {
    throw new ApiError(400, "field_required", { field });
  }
  if (text.length > max) {
    throw new ApiError(400, "field_too_long", { field, max });
  }
  return text;
}

export function readInteger(
  body: Json,
  field: FieldName,
  { min, max }: { min: number; max: number },
): number {
  const value = body[field];
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new ApiError(400, "field_range", { field, min, max });
  }
  return value;
}

export function readBoolean(body: Json, field: string): boolean {
  const value = body[field];
  if (typeof value !== "boolean") throw new ApiError(400, "invalid_request");
  return value;
}

export function readChoice<Choice extends string>(
  body: Json,
  field: string,
  choices: readonly Choice[],
): Choice {
  const choice = choices.find((option) => option === body[field]);
  if (choice === undefined) throw new ApiError(400, "invalid_request");
  return choice;
}

/** ISO 8601 in UTC, e.g. "2026-05-01T09:00:00.000Z", or null. */
export function readTimestamp(body: Json, field: FieldName): string | null {
  const value = body[field];
  if (value === null) return null;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    throw new ApiError(400, "field_invalid", { field });
  }
  return value;
}
