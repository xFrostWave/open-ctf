/**
 * Grants or removes the admin role. This is the only supported way: the web app
 * has no endpoint for it.
 *
 *   npm run admin:promote <username>
 *   npm run admin:demote <username>
 *
 * Requires Node.js 22.18+ (runs TypeScript directly) and .env.local.
 */
import { createClient } from "@supabase/supabase-js";

import type { Database, UserRole } from "../src/lib/supabase/database.types.ts";
import { isValidUsername } from "../src/lib/validation.ts";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set. See .env.example.`);
  return value;
}

async function main() {
  const [role, username, ...rest] = process.argv.slice(2);
  if (role !== "admin" && role !== "player") {
    throw new Error("Use `npm run admin:promote` or `npm run admin:demote`.");
  }
  if (!isValidUsername(username) || rest.length > 0) {
    throw new Error(
      `Usage: npm run admin:${role === "admin" ? "promote" : "demote"} <username>`,
    );
  }

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  console.log(`Target project: ${new URL(url).host}`);

  const supabase = createClient<Database>(
    url,
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { data: status, error } = await supabase.rpc("set_user_role", {
    p_username: username,
    p_role: role satisfies UserRole,
  });
  if (error) throw new Error(error.message);

  switch (status) {
    case "updated":
      console.log(`${username} is now ${role === "admin" ? "an" : "a"} ${role}.`);
      return;
    case "unchanged":
      console.log(`${username} already has the role "${role}".`);
      return;
    case "not_found":
      throw new Error(`No user is called "${username}". Register first.`);
    case "last_admin":
      throw new Error(`${username} is the last admin. Promote someone else first.`);
    case "disqualified":
      throw new Error(`${username} is disqualified. Reinstate them first.`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
