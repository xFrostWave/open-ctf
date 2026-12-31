import "server-only";

import { io } from "next/cache";
import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";
import type { EventPhase } from "@/lib/supabase/database.types";

export interface EventState {
  phase: EventPhase;
  startsAt: string | null;
  endsAt: string | null;
}

/**
 * Current event state, for display. Flags, hints and files check it again in
 * the database when they are used. Call it inside a <Suspense> boundary.
 */
export const getEventState = cache(async (): Promise<EventState> => {
  // Keeps builds independent of the database.
  await io();
  const { data, error } = await createAdminClient()
    .rpc("get_event_state")
    .single();
  if (error) throw new Error(`Could not load the event: ${error.message}`);
  return {
    phase: data.phase,
    startsAt: data.starts_at,
    endsAt: data.ends_at,
  };
});
