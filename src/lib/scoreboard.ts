import "server-only";

import { cacheLife } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import type { ScoreboardRow } from "@/lib/supabase/database.types";

export interface Scoreboard {
  rows: ScoreboardRow[];
  /** Set while the public ranking is frozen. */
  frozenAt: string | null;
}

/**
 * Public ranking, shared by all visitors. The database applies the freeze, so
 * live figures never enter this cache. The short cache keeps polling
 * clients from reaching the database. Call `await io()` first, so that builds
 * never need database credentials.
 */
export async function getScoreboard(): Promise<Scoreboard> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 5, expire: 15 });

  const admin = createAdminClient();
  const [scoreboard, event] = await Promise.all([
    admin.rpc("get_scoreboard"),
    admin.rpc("get_event_state").single(),
  ]);
  const error = scoreboard.error ?? event.error;
  if (error) throw new Error(`Could not load the scoreboard: ${error.message}`);
  return { rows: scoreboard.data!, frozenAt: event.data!.frozen_at };
}
