import {
  adminRoute,
  expectStatus,
  readBody,
  reply,
  requireId,
  unwrap,
} from "@/lib/admin/api";
import { readBoolean, readText } from "@/lib/admin/input";
import { LIMITS } from "@/lib/admin/limits";

export const PUT = adminRoute<{ id: string }>(
  async (admin, request, params) => {
    const body = await readBody(request);
    const status = unwrap(
      await admin.db.rpc("admin_set_solve_revoked", {
        p_actor_id: admin.id,
        p_solve_id: requireId(params.id),
        p_revoked: readBoolean(body, "active"),
        p_reason: readText(body, "reason", { max: LIMITS.reason }),
      }),
    );
    expectStatus(status, "updated");
    return reply({});
  },
);
