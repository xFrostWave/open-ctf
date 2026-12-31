import {
  adminRoute,
  expectStatus,
  readBody,
  reply,
  requireId,
  unwrap,
} from "@/lib/admin/api";
import { readHint } from "@/lib/admin/challenge-input";

export const POST = adminRoute<{ id: string }>(
  async (admin, request, params) => {
    const status = unwrap(
      await admin.db.rpc("admin_save_hint", {
        p_actor_id: admin.id,
        p_challenge_id: requireId(params.id),
        p_hint_id: null,
        ...readHint(await readBody(request)),
      }),
    );
    expectStatus(status, "saved");
    return reply({}, 201);
  },
);
