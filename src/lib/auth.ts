import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/supabase/database.types";

export interface CurrentUser {
  id: string;
  username: string;
  role: UserRole;
  disqualified: boolean;
}

/**
 * Verified user for the current request, or null when signed out. Username and
 * role come from `profiles`, never from `user_metadata`, which users can edit
 * themselves. Call it inside a <Suspense> boundary.
 */
export const getOptionalUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, username, role, disqualified_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`Could not load the profile: ${error.message}`);

  if (!profile) return null;
  const { disqualified_at: disqualifiedAt, ...user } = profile;
  return { ...user, disqualified: disqualifiedAt !== null };
});

/** Same as getOptionalUser(), but redirects signed-out visitors to /login. */
export async function getCurrentUser(): Promise<CurrentUser> {
  const user = await getOptionalUser();
  if (!user) redirect("/login");
  return user;
}
