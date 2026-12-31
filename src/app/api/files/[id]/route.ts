import type { NextRequest } from "next/server";

import { describeError, type ErrorCode } from "@/lib/api-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { CHALLENGE_FILES_BUCKET } from "@/lib/supabase/storage";
import { isUuid } from "@/lib/validation";

const SIGNED_URL_SECONDS = 60;

const noStore = { "Cache-Control": "private, no-store" };

function redirectTo(location: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, ...noStore },
  });
}

async function fail(status: number, code: ErrorCode) {
  const { message } = await describeError(code);
  return new Response(message, { status, headers: noStore });
}

/**
 * Redirects to a short-lived signed URL. The database decides who may download
 * the file. Every refusal gets the same 404.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/api/files/[id]">,
) {
  const { id } = await params;
  if (!isUuid(id)) return fail(404, "file_not_found");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return redirectTo("/login");

  try {
    const admin = createAdminClient();
    const { data: file, error } = await admin
      .rpc("get_downloadable_file", { p_user_id: user.id, p_file_id: id })
      .maybeSingle();
    if (error) throw error;
    if (!file) return fail(404, "file_not_found");

    const { data: signed, error: signError } = await admin.storage
      .from(CHALLENGE_FILES_BUCKET)
      .createSignedUrl(file.storage_path, SIGNED_URL_SECONDS, {
        download: file.file_name,
      });
    if (signError) throw signError;

    return redirectTo(signed.signedUrl);
  } catch (caught) {
    console.error(
      "file download failed:",
      caught instanceof Error ? caught.message : caught,
    );
    return fail(500, "download_failed");
  }
}
