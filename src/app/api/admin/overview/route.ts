import { adminRoute, reply } from "@/lib/admin/api";
import { getLiveOverview } from "@/lib/admin/queries";

export const GET = adminRoute(async (admin) =>
  reply(await getLiveOverview(admin)),
);
