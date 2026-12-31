import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import type { Database } from "./database.types";
import { getPublicSupabaseEnv } from "./env";

/**
 * Request-scoped server client. Acts as the signed-in user and is limited by
 * RLS. Create a new one per request and never share it.
 */
export async function createClient() {
  // supabase-js reads the clock to check token expiry. io() keeps that, and all
  // per-user data, out of prerendered and prefetched output.
  await io();
  const cookieStore = await cookies();
  const { url, anonKey } = getPublicSupabaseEnv();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. src/proxy.ts refreshes the
          // session before rendering, so this is safe to ignore.
        }
      },
    },
  });
}
