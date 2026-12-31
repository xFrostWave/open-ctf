/**
 * Flag hashing shared by the submit-flag Route Handler and the seed script.
 * It holds no secrets: callers pass the pepper in. It relies on node:crypto,
 * so it cannot run in client code.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const MAX_FLAG_LENGTH = 256;

const MIN_PEPPER_LENGTH = 32;
const HEX_32_BYTES = /^[0-9a-f]{64}$/;

/** Fails closed: a missing or short pepper must never produce usable hashes. */
export function requirePepper(pepper: string | undefined): string {
  if (!pepper || pepper.length < MIN_PEPPER_LENGTH) {
    throw new Error(
      `FLAG_PEPPER must be set to at least ${MIN_PEPPER_LENGTH} characters. See .env.example.`,
    );
  }
  return pepper;
}

export function generateSalt(): string {
  return randomBytes(32).toString("hex");
}

/** HMAC-SHA256(pepper, salt bytes || flag). Flags are case-sensitive. */
function digestFlag(flag: string, salt: string, pepper: string): Buffer {
  if (!HEX_32_BYTES.test(salt)) throw new Error("Malformed flag salt.");

  // The salt has a fixed length, so salt and flag cannot run into each other.
  return createHmac("sha256", requirePepper(pepper))
    .update(Buffer.from(salt, "hex"))
    .update(flag.trim(), "utf8")
    .digest();
}

export function hashFlag(flag: string, salt: string, pepper: string): string {
  return digestFlag(flag, salt, pepper).toString("hex");
}

export function verifyFlag(
  flag: string,
  salt: string,
  expectedHash: string,
  pepper: string,
): boolean {
  if (!HEX_32_BYTES.test(expectedHash)) throw new Error("Malformed flag hash.");

  return timingSafeEqual(
    digestFlag(flag, salt, pepper),
    Buffer.from(expectedHash, "hex"),
  );
}
