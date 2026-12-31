import "server-only";

import { cacheLife } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Aggregate counts for the public landing page. Call `await io()` first, so
 * that builds never need database credentials.
 */
export async function getPlatformOverview() {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 120 });

  const admin = createAdminClient();
  const [stats, categories] = await Promise.all([
    admin.rpc("get_platform_stats").single(),
    admin.rpc("get_category_stats"),
  ]);
  if (stats.error) throw new Error(stats.error.message);
  if (categories.error) throw new Error(categories.error.message);

  return { stats: stats.data, categories: categories.data };
}
