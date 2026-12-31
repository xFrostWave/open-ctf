import "server-only";

import { CHALLENGE_FILES_BUCKET } from "@/lib/supabase/storage";

import type { AdminSession } from "./session";

/**
 * Deletes objects that no challenge_files row points to any more. If Storage
 * fails, the paths stay in pending_file_deletions and are retried later. They
 * are unreachable for players either way.
 */
export async function removeStoredFiles(
  { db }: AdminSession,
  paths: string[],
): Promise<void> {
  if (paths.length === 0) return;

  const { error } = await db.storage.from(CHALLENGE_FILES_BUCKET).remove(paths);
  if (error) {
    console.error("Could not delete stored files, will retry:", error.message);
    return;
  }
  const { error: clearError } = await db
    .from("pending_file_deletions")
    .delete()
    .in("storage_path", paths);
  if (clearError) console.error(clearError.message);
}

/** Retries failed deletions and removes interrupted uploads. */
export async function sweepStaleFiles(admin: AdminSession): Promise<void> {
  const { data, error } = await admin.db.rpc("get_stale_files");
  if (error) {
    console.error("Could not list stale files:", error.message);
    return;
  }
  await removeStoredFiles(
    admin,
    data.map(({ storage_path }) => storage_path),
  );
}
