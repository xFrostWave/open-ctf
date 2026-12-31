import { after } from "next/server";

import {
  adminRoute,
  readBody,
  reply,
  requireId,
  unwrap,
} from "@/lib/admin/api";
import { removeStoredFiles, sweepStaleFiles } from "@/lib/admin/files";
import { ApiError } from "@/lib/api-error";

export const DELETE = adminRoute<{ id: string; fileId: string }>(
  async (admin, request, params) => {
    // The body is empty, but reading it applies the cross-site check.
    await readBody(request);
    const storagePath = unwrap(
      await admin.db.rpc("admin_delete_file", {
        p_actor_id: admin.id,
        p_challenge_id: requireId(params.id),
        p_file_id: requireId(params.fileId),
      }),
    );
    if (!storagePath) throw new ApiError(404, "not_found");
    await removeStoredFiles(admin, [storagePath]);
    after(() => sweepStaleFiles(admin));
    return reply({});
  },
);
