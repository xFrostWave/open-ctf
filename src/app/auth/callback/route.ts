import type { NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/** Landing point for email confirmation links. Destinations are fixed. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  let destination = "/login?notice=confirm";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // Fails when the link is opened in another browser. The address is
    // confirmed by then, so the user can sign in with their password.
    if (!error) destination = "/challenges";
  }

  // A relative Location stays correct behind a reverse proxy, where the
  // request URL can hold the container's internal host.
  return new Response(null, {
    status: 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
}
