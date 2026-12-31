import "server-only";

import { unwrap } from "./api";
import type { AdminSession } from "./session";

/** Rows per page in the player and submission tables. */
export const PAGE_SIZE = 50;

const STANDINGS_SIZE = 20;
const RECENT_ATTEMPTS = 10;

/** Everything on the dashboard that refreshes by itself. Ignores the freeze. */
export async function getLiveOverview({ db }: AdminSession) {
  const [counts, settings, event, standings, attempts] = await Promise.all([
    db.rpc("get_admin_overview").single(),
    db
      .from("event_settings")
      .select("starts_at, ends_at, submissions_paused, scoreboard_frozen_at")
      .single(),
    db.rpc("get_event_state").single(),
    db
      .rpc("rank_players", { p_until: null })
      .order("rank")
      .order("username")
      .limit(STANDINGS_SIZE),
    db.rpc("get_admin_attempts", {
      p_username: null,
      p_challenge_id: null,
      p_is_correct: null,
      p_before_at: null,
      p_before_id: null,
      p_limit: RECENT_ATTEMPTS,
    }),
  ]);
  return {
    counts: unwrap(counts),
    settings: unwrap(settings),
    event: unwrap(event),
    standings: unwrap(standings),
    attempts: unwrap(attempts),
  };
}

export type LiveOverview = Awaited<ReturnType<typeof getLiveOverview>>;

export async function getAuditLog({ db }: AdminSession, limit: number) {
  return unwrap(
    await db
      .from("admin_audit_log")
      .select("id, created_at, actor_name, action, target, details")
      .order("id", { ascending: false })
      .limit(limit),
  );
}

export async function getChallengeList({ db }: AdminSession) {
  return unwrap(await db.rpc("get_admin_challenges"));
}

/** Null when the challenge does not exist. */
export async function getChallengeDetail(admin: AdminSession, id: string) {
  const { db } = admin;
  const [list, challenge, hints, files] = await Promise.all([
    getChallengeList(admin),
    db
      .from("challenges")
      .select(
        "id, slug, title, description, category, difficulty, points, is_published",
      )
      .eq("id", id)
      .maybeSingle(),
    db.rpc("get_admin_hints", { p_challenge_id: id }),
    db
      .from("challenge_files")
      .select("id, file_name, size_bytes, sha256")
      .eq("challenge_id", id)
      .order("file_name"),
  ]);
  const summary = list.find((row) => row.id === id);
  const details = unwrap(challenge);
  if (!summary || !details) return null;

  return {
    ...details,
    hasFlag: summary.has_flag,
    solveCount: summary.solve_count,
    hints: unwrap(hints),
    files: unwrap(files),
    categories: [...new Set(list.map((row) => row.category))],
  };
}

export type ChallengeDetail = NonNullable<
  Awaited<ReturnType<typeof getChallengeDetail>>
>;

export async function getPlayers(
  { db }: AdminSession,
  { search, page }: { search: string; page: number },
) {
  const rows = unwrap(
    await db.rpc("get_admin_players", {
      p_user_id: null,
      p_search: search,
      p_limit: PAGE_SIZE,
      p_offset: (page - 1) * PAGE_SIZE,
    }),
  );
  return { rows, total: rows[0]?.total_count ?? 0 };
}

/** Null when the player does not exist. */
export async function getPlayerDetail({ db }: AdminSession, id: string) {
  const [player, solves] = await Promise.all([
    db
      .rpc("get_admin_players", {
        p_user_id: id,
        p_search: "",
        p_limit: 1,
        p_offset: 0,
      })
      .maybeSingle(),
    db.rpc("get_admin_player_solves", { p_user_id: id }),
  ]);
  const details = unwrap(player);
  return details && { ...details, solves: unwrap(solves) };
}

export interface AttemptFilter {
  username: string | null;
  challengeId: string | null;
  isCorrect: boolean | null;
  before: { at: string; id: string } | null;
}

export async function getAttempts({ db }: AdminSession, filter: AttemptFilter) {
  // One extra row tells whether there is another page.
  const rows = unwrap(
    await db.rpc("get_admin_attempts", {
      p_username: filter.username,
      p_challenge_id: filter.challengeId,
      p_is_correct: filter.isCorrect,
      p_before_at: filter.before?.at ?? null,
      p_before_id: filter.before?.id ?? null,
      p_limit: PAGE_SIZE + 1,
    }),
  );
  return {
    rows: rows.slice(0, PAGE_SIZE),
    next: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1] : null,
  };
}

export async function getTopFailures({ db }: AdminSession) {
  return unwrap(await db.rpc("get_admin_top_failures"));
}
