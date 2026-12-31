import "server-only";

import { getCurrentUser } from "@/lib/auth";
import { getHintsForUser } from "@/lib/players";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  ChallengeFileRow,
  ChallengeRow,
  UserHintRow,
} from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type ChallengeFile = Pick<
  ChallengeFileRow,
  "id" | "file_name" | "size_bytes" | "sha256"
>;

export type ChallengeHint = Pick<
  UserHintRow,
  "id" | "position" | "cost" | "content"
>;

export type ChallengeListItem = Pick<
  ChallengeRow,
  "id" | "title" | "description" | "category" | "difficulty" | "points"
> & {
  solved: boolean;
  /** An organizer revoked the solve. The flag cannot be submitted again. */
  revoked: boolean;
  solveCount: number;
  firstBlood: string | null;
  files: ChallengeFile[];
  hints: ChallengeHint[];
};

export interface ChallengeOverview {
  disqualified: boolean;
  score: number;
  rank: number | null;
  challenges: ChallengeListItem[];
}

function groupByChallenge<Row extends { challenge_id: string }, Item>(
  rows: Row[],
  toItem: (row: Row) => Item,
): Map<string, Item[]> {
  const groups = new Map<string, Item[]>();
  for (const row of rows) {
    const group = groups.get(row.challenge_id);
    if (group) group.push(toItem(row));
    else groups.set(row.challenge_id, [toItem(row)]);
  }
  return groups;
}

/**
 * Published challenges with everything the current user may see about them.
 * Per-user data: never wrap it in `use cache`.
 */
export async function getChallengeOverview(): Promise<ChallengeOverview> {
  const user = await getCurrentUser();
  // RLS decides which challenges are visible. Everything read with the admin
  // client below is attached to those rows only.
  const supabase = await createClient();
  const admin = createAdminClient();

  const [challenges, solves, stats, summary, hints] = await Promise.all([
    supabase
      .from("challenges")
      .select("id, title, description, category, difficulty, points")
      .order("category")
      .order("points")
      .order("title"),
    supabase.from("solves").select("challenge_id, revoked_at").eq("user_id", user.id),
    admin.rpc("get_challenge_stats"),
    admin.rpc("get_player_summary", { p_username: user.username, p_is_owner: true }).single(),
    getHintsForUser(user.id),
  ]);
  const error =
    challenges.error ?? solves.error ?? stats.error ?? summary.error;
  if (error) throw new Error(`Could not load challenges: ${error.message}`);

  const files = await admin
    .from("challenge_files")
    .select("id, challenge_id, file_name, size_bytes, sha256")
    .in(
      "challenge_id",
      challenges.data!.map(({ id }) => id),
    )
    .order("file_name");
  if (files.error) {
    throw new Error(`Could not load files: ${files.error.message}`);
  }

  const solvesById = new Map(
    solves.data!.map((row) => [row.challenge_id, row] as const),
  );
  const statsById = new Map(
    stats.data!.map((row) => [row.challenge_id, row] as const),
  );
  const filesById = groupByChallenge(
    files.data,
    ({ id, file_name, size_bytes, sha256 }): ChallengeFile => ({
      id,
      file_name,
      size_bytes,
      sha256,
    }),
  );
  const hintsById = groupByChallenge(
    hints,
    ({ id, position, cost, content }): ChallengeHint => ({
      id,
      position,
      cost,
      content,
    }),
  );

  return {
    disqualified: user.disqualified,
    score: summary.data!.score,
    rank: summary.data!.rank,
    challenges: challenges.data!.map((challenge) => ({
      ...challenge,
      solved: solvesById.get(challenge.id)?.revoked_at === null,
      revoked: Boolean(solvesById.get(challenge.id)?.revoked_at),
      solveCount: statsById.get(challenge.id)?.solve_count ?? 0,
      firstBlood: statsById.get(challenge.id)?.first_blood_username ?? null,
      files: filesById.get(challenge.id) ?? [],
      hints: hintsById.get(challenge.id) ?? [],
    })),
  };
}
