import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/lib/supabase/database.types";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";

const PROTECTED_PATHS = ["/challenges", "/profile", "/players", "/admin"];

// No route exists here, so rewriting to it renders the 404 page.
const NOT_FOUND_PATH = "/_hidden";

function isWithin(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

function isProtected(pathname: string): boolean {
  return PROTECTED_PATHS.some((path) => isWithin(pathname, path));
}

/**
 * Refreshes the Supabase session, redirects signed-out visitors early, and
 * answers /admin with a real 404 for everyone but admins (a page that already
 * streams can only answer 200). This is a convenience check only: pages and Route Handlers verify the user
 * themselves, close to the data.
 */
export async function proxy(request: NextRequest) {
  const { url, anonKey } = getPublicSupabaseEnv();
  const cookiesToSet = new Map<
    string,
    { value: string; options: CookieOptions }
  >();
  const headersToSet = new Map<string, string>();

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value, options } of cookies) {
          // Make the refreshed session visible to this request's render too.
          request.cookies.set(name, value);
          cookiesToSet.set(name, { value, options });
        }
        for (const [name, value] of Object.entries(headers)) {
          headersToSet.set(name, value);
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();

  const { pathname } = request.nextUrl;
  const userId = data?.claims.sub;

  let isAdmin = false;
  if (userId && isWithin(pathname, "/admin")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    isAdmin = profile?.role === "admin";
  }

  let response: NextResponse;
  if (!userId && isProtected(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    response = NextResponse.redirect(loginUrl);
  } else if (isWithin(pathname, "/admin") && !isAdmin) {
    response = NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), {
      request,
    });
  } else {
    response = NextResponse.next({ request });
  }

  // Every response, redirects included, must carry the refreshed cookies and
  // the no-store headers that keep them out of shared caches.
  for (const [name, { value, options }] of cookiesToSet) {
    response.cookies.set(name, value, options);
  }
  for (const [name, value] of headersToSet) {
    response.headers.set(name, value);
  }

  return response;
}

export const config = {
  matcher: [
    // File uploads are excluded because Next.js cuts proxied request bodies off
    // at 10 MB. That handler refreshes the session itself.
    "/((?!api/admin/challenges/[^/]+/files$|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
