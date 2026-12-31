import { adminRoute, readBody, reply, unwrap } from "@/lib/admin/api";
import { readChallenge } from "@/lib/admin/challenge-input";

export const POST = adminRoute(async (admin, request) => {
  const challenge = readChallenge(await readBody(request));
  const id = unwrap(
    await admin.db.rpc("admin_save_challenge", {
      p_actor_id: admin.id,
      p_challenge_id: null,
      ...challenge,
    }),
  );
  if (!id) throw new Error("admin_save_challenge returned no id.");
  return reply({ id }, 201);
});
