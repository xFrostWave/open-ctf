/** Keep in sync with the `profiles` constraint and trigger in supabase/schema.sql. */
export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,24}$/;

export const MIN_PASSWORD_LENGTH = 8;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUsername(value: unknown): value is string {
  return typeof value === "string" && USERNAME_PATTERN.test(value);
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
