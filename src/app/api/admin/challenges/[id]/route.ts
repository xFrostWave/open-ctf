import {
  adminRoute,
  expectStatus,
  readBody,
  reply,
  requireId,
  unwrap,
} from "@/lib/admin/api";
import { readChallenge } from "@/lib/admin/challenge-input";
import { removeStoredFiles } from "@/lib/admin/files";
import { readText } from "@/lib/admin/input";
import { LIMITS } from "@/lib/admin/limits";
import { ApiError } from "@/lib/api-error";

export const PUT = adminRoute<{ id: string }>(
  async (admin, request, params) => {
    const challenge = readChallenge(await readBody(request));
    const id = unwrap(
      await admin.db.rpc("admin_save_challenge", {
        p_actor_id: admin.id,
        p_challenge_id: requireId(params.id),
        ...challenge,
      }),
    );
    if (!id) throw new ApiError(404, "not_found");
    return reply({});
  },
);

export const DELETE = adminRoute<{ id: string }>(
  async (admin, request, params) => {
    const body = await readBody(request);
    const result = unwrap(
      await admin.db
        .rpc("admin_delete_challenge", {
          p_actor_id: admin.id,
          p_challenge_id: requireId(params.id),
          p_slug: readText(body, "slug", { max: LIMITS.slug }),
        })
        .single(),
    );
    expectStatus(result.status, "deleted");
    await removeStoredFiles(admin, result.storage_paths ?? []);
    return reply({});
  },
);
