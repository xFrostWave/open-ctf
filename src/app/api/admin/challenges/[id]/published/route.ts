import {
  adminRoute,
  expectStatus,
  readBody,
  reply,
  requireId,
  unwrap,
} from "@/lib/admin/api";
import { readBoolean } from "@/lib/admin/input";

export const PUT = adminRoute<{ id: string }>(
  async (admin, request, params) => {
    const status = unwrap(
      await admin.db.rpc("admin_set_challenge_published", {
        p_actor_id: admin.id,
        p_challenge_id: requireId(params.id),
        p_published: readBoolean(await readBody(request), "published"),
      }),
    );
    expectStatus(status, "updated");
    return reply({});
  },
);
