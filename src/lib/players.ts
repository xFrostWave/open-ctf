import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  PlayerSolveRow,
  PlayerSummaryRow,
  UserHintRow,
} from "@/lib/supabase/database.types";

export interface PlayerProfile {
  summary: PlayerSummaryRow;
  solves: PlayerSolveRow[];
}

/**
 * Profile data, or null when the player does not exist or is disqualified.
 * The owner sees their own solves live; everyone else sees the state at the
 * scoreboard freeze.
 */
export async function getPlayerProfile(
  username: string,
  viewer: "owner" | "public",
): Promise<PlayerProfile | null> {
  const admin = createAdminClient();
  const args = { p_username: username, p_is_owner: viewer === "owner" };
  const [summary, solves] = await Promise.all([
    admin.rpc("get_player_summary", args).maybeSingle(),
    admin.rpc("get_player_solves", args),
  ]);
  if (summary.error) {
    throw new Error(`Could not load the player: ${summary.error.message}`);
  }
  if (solves.error) {
    throw new Error(`Could not load the solves: ${solves.error.message}`);
  }

  return summary.data && { summary: summary.data, solves: solves.data };
}

/**
 * Hints as this user may see them. Pass only the id of the signed-in user:
 * the result contains the text of the hints they unlocked.
 */
export async function getHintsForUser(userId: string): Promise<UserHintRow[]> {
  const { data, error } = await createAdminClient().rpc("get_hints_for_user", {
    p_user_id: userId,
  });
  if (error) throw new Error(`Could not load the hints: ${error.message}`);
  return data;
}
