import "server-only";

import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

declare const verified: unique symbol;

/**
 * Proof that the current request comes from an admin. Only this module can
 * create one, and it carries the privileged client, so admin queries cannot be
 * written without the check.
 */
export interface AdminSession {
  readonly id: string;
  readonly username: string;
  readonly db: ReturnType<typeof createAdminClient>;
  readonly [verified]: true;
}

/**
 * Asks the Auth server for the user and the database for the role. Neither the
 * token's own claims nor `user_metadata` is trusted.
 */
export const checkAdmin = cache(
  async (): Promise<AdminSession | "signed_out" | "forbidden"> => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return "signed_out";

    const db = createAdminClient();
    const { data: profile, error } = await db
      .from("profiles")
      .select("id, username, role")
      .eq("id", user.id)
      .maybeSingle();
    if (error) throw new Error(`Could not check the role: ${error.message}`);
    if (profile?.role !== "admin") return "forbidden";

    return { id: profile.id, username: profile.username, db } as AdminSession;
  },
);

/** For pages. Call it in every admin page: layouts are not re-checked. */
export async function requireAdmin(): Promise<AdminSession> {
  const result = await checkAdmin();
  if (result === "signed_out") redirect("/login");
  if (result === "forbidden") notFound();
  return result;
}
