import { adminRoute, readBody, reply, unwrap } from "@/lib/admin/api";
import { readBoolean, readChoice, readTimestamp } from "@/lib/admin/input";
import { ApiError } from "@/lib/api-error";

export const PATCH = adminRoute(async (admin, request) => {
  const body = await readBody(request);

  switch (readChoice(body, "action", ["window", "pause", "freeze"])) {
    case "window": {
      const startsAt = readTimestamp(body, "startsAt");
      const endsAt = readTimestamp(body, "endsAt");
      if (startsAt && endsAt && Date.parse(startsAt) >= Date.parse(endsAt)) {
        throw new ApiError(400, "event_order");
      }
      unwrap(
        await admin.db.rpc("admin_set_event_window", {
          p_actor_id: admin.id,
          p_starts_at: startsAt,
          p_ends_at: endsAt,
        }),
      );
      break;
    }
    case "pause":
      unwrap(
        await admin.db.rpc("admin_set_submissions_paused", {
          p_actor_id: admin.id,
          p_paused: readBoolean(body, "paused"),
        }),
      );
      break;
    case "freeze":
      unwrap(
        await admin.db.rpc("admin_set_scoreboard_freeze", {
          p_actor_id: admin.id,
          p_frozen: readBoolean(body, "frozen"),
          p_at: readTimestamp(body, "at"),
        }),
      );
      break;
  }
  return reply({});
});
