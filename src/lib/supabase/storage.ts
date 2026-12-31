/** Private bucket created by supabase/migrations/0002_phase2.sql. */
export const CHALLENGE_FILES_BUCKET = "challenge-files";

/** Same as the bucket's own limit. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_FILES_PER_CHALLENGE = 10;

/** Keep in sync with the `challenge_files` constraint. */
export const FILE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;
