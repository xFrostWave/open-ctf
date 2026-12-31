import {
  adminRoute,
  expectStatus,
  readBody,
  reply,
  requireId,
  unwrap,
} from "@/lib/admin/api";
import { readHint } from "@/lib/admin/challenge-input";

type Params = { id: string; hintId: string };

export const PUT = adminRoute<Params>(async (admin, request, params) => {
  const status = unwrap(
    await admin.db.rpc("admin_save_hint", {
      p_actor_id: admin.id,
      p_challenge_id: requireId(params.id),
      p_hint_id: requireId(params.hintId),
      ...readHint(await readBody(request)),
    }),
  );
  expectStatus(status, "saved");
  return reply({});
});

export const DELETE = adminRoute<Params>(async (admin, request, params) => {
  // The body is empty, but reading it applies the cross-site check.
  await readBody(request);
  const status = unwrap(
    await admin.db.rpc("admin_delete_hint", {
      p_actor_id: admin.id,
      p_challenge_id: requireId(params.id),
      p_hint_id: requireId(params.hintId),
    }),
  );
  expectStatus(status, "deleted");
  return reply({});
});
