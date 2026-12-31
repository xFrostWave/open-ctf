/** Hand-maintained types for supabase/*.sql. Update them together. */

export type UserRole = "player" | "admin";
export type Difficulty = "easy" | "medium" | "hard" | "insane";

type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type ProfileRow = {
  id: string;
  username: string;
  role: UserRole;
  rules_version: string;
  rules_accepted_at: string;
  created_at: string;
  disqualified_at: string | null;
};

export type ChallengeRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  difficulty: Difficulty;
  points: number;
  is_published: boolean;
  created_at: string;
};

export type ChallengeSecretRow = {
  challenge_id: string;
  salt: string;
  flag_hash: string;
};

export type SolveRow = {
  id: string;
  user_id: string;
  challenge_id: string;
  awarded_points: number;
  solved_at: string;
  revoked_at: string | null;
};

export type HintRow = {
  id: string;
  challenge_id: string;
  position: number;
  content: string;
  cost: number;
};

export type ChallengeFileRow = {
  id: string;
  challenge_id: string;
  storage_path: string;
  file_name: string;
  size_bytes: number;
  sha256: string;
  created_at: string;
};

export type ScoreboardRow = {
  rank: number;
  username: string;
  score: number;
  solve_count: number;
  first_blood_count: number;
  last_solve_at: string;
};

export type PlayerSummaryRow = {
  username: string;
  rank: number | null;
  score: number;
  solve_count: number;
  first_blood_count: number;
  last_solve_at: string | null;
};

export type PlayerSolveRow = {
  challenge_title: string;
  category: string;
  difficulty: Difficulty;
  awarded_points: number;
  solved_at: string;
  is_first_blood: boolean;
};

/** `content` is null until the user unlocks the hint. */
export type UserHintRow = {
  id: string;
  challenge_id: string;
  challenge_title: string;
  position: number;
  cost: number;
  unlocked_at: string | null;
  content: string | null;
};

export type EventPhase = "upcoming" | "running" | "paused" | "ended";

export type EventStateRow = {
  phase: EventPhase;
  starts_at: string | null;
  ends_at: string | null;
  frozen_at: string | null;
};

export type EventSettingsRow = {
  id: true;
  starts_at: string | null;
  ends_at: string | null;
  submissions_paused: boolean;
  scoreboard_frozen_at: string | null;
};

export type AuditLogRow = {
  id: number;
  created_at: string;
  actor_id: string | null;
  actor_name: string;
  action: string;
  target: string;
  details: Record<string, string | number | boolean | null>;
};

export type AdminOverviewRow = {
  player_count: number;
  disqualified_count: number;
  published_count: number;
  draft_count: number;
  solve_count: number;
  attempts_last_hour: number;
  failures_last_hour: number;
};

/** `has_flag` is all the admin panel ever learns about a stored flag. */
export type AdminChallengeRow = Pick<
  ChallengeRow,
  | "id"
  | "slug"
  | "title"
  | "category"
  | "difficulty"
  | "points"
  | "is_published"
> & {
  has_flag: boolean;
  hint_count: number;
  file_count: number;
  solve_count: number;
};

export type AdminHintRow = Pick<HintRow, "id" | "content" | "cost"> & {
  unlock_count: number;
};

export type AdminPlayerRow = {
  user_id: string;
  username: string;
  role: UserRole;
  registered_at: string;
  disqualified_at: string | null;
  rank: number | null;
  score: number;
  solve_count: number;
  first_blood_count: number;
  failure_count: number;
  total_count: number;
};

export type AdminPlayerSolveRow = {
  solve_id: string;
  challenge_title: string;
  is_published: boolean;
  awarded_points: number;
  solved_at: string;
  revoked_at: string | null;
  is_first_blood: boolean;
  failure_count: number;
};

export type AdminAttemptRow = {
  id: string;
  created_at: string;
  user_id: string;
  username: string;
  challenge_title: string;
  is_correct: boolean;
};

export type AdminTopFailureRow = {
  user_id: string;
  username: string;
  failure_count: number;
  challenge_count: number;
  last_attempt_at: string;
};

type NoArgs = Record<PropertyKey, never>;

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, "id" | "username" | "rules_version">;
      challenges: Table<
        ChallengeRow,
        "slug" | "title" | "description" | "category" | "difficulty" | "points"
      >;
      challenge_secrets: Table<
        ChallengeSecretRow,
        "challenge_id" | "salt" | "flag_hash"
      >;
      solves: Table<SolveRow, "user_id" | "challenge_id" | "awarded_points">;
      hints: Table<HintRow, "challenge_id" | "position" | "content">;
      challenge_files: Table<
        ChallengeFileRow,
        "challenge_id" | "storage_path" | "file_name" | "size_bytes" | "sha256"
      >;
      event_settings: Table<EventSettingsRow, never>;
      admin_audit_log: Table<AuditLogRow, "actor_name" | "action" | "target">;
      pending_file_deletions: Table<
        { storage_path: string; created_at: string },
        "storage_path"
      >;
    };
    Views: Record<never, never>;
    Functions: {
      begin_flag_attempt: {
        Args: {
          p_user_id: string;
          p_challenge_id: string;
          p_max_failures: number;
          p_window_seconds: number;
        };
        Returns: {
          status:
            | "ok"
            | "event_closed"
            | "disqualified"
            | "not_found"
            | "already_solved"
            | "solve_revoked"
            | "rate_limited";
          attempt_id: string | null;
          salt: string | null;
          flag_hash: string | null;
          retry_after_seconds: number | null;
        }[];
      };
      complete_flag_attempt: {
        Args: { p_user_id: string; p_attempt_id: string };
        Returns: {
          status: "solved" | "already_solved" | "not_found";
          awarded_points: number | null;
        }[];
      };
      unlock_hint: {
        Args: {
          p_user_id: string;
          p_hint_id: string;
          p_expected_cost: number;
        };
        Returns: {
          status:
            | "unlocked"
            | "already_unlocked"
            | "event_closed"
            | "disqualified"
            | "not_found"
            | "challenge_solved"
            | "cost_changed"
            | "insufficient_points";
          content: string | null;
          cost: number | null;
        }[];
      };
      get_scoreboard: { Args: NoArgs; Returns: ScoreboardRow[] };
      get_challenge_stats: {
        Args: NoArgs;
        Returns: {
          challenge_id: string;
          solve_count: number;
          first_blood_username: string | null;
        }[];
      };
      get_player_summary: {
        Args: { p_username: string; p_is_owner: boolean };
        Returns: PlayerSummaryRow[];
      };
      get_player_solves: {
        Args: { p_username: string; p_is_owner: boolean };
        Returns: PlayerSolveRow[];
      };
      get_hints_for_user: {
        Args: { p_user_id: string };
        Returns: UserHintRow[];
      };
      get_platform_stats: {
        Args: NoArgs;
        Returns: {
          challenge_count: number;
          total_points: number;
          player_count: number;
          solve_count: number;
        }[];
      };
      get_category_stats: {
        Args: NoArgs;
        Returns: {
          category: string;
          challenge_count: number;
          total_points: number;
        }[];
      };
      get_downloadable_file: {
        Args: { p_user_id: string; p_file_id: string };
        Returns: { storage_path: string; file_name: string }[];
      };
      get_event_state: { Args: NoArgs; Returns: EventStateRow[] };
      rank_players: {
        Args: { p_until: string | null };
        Returns: ScoreboardRow[];
      };
      set_user_role: {
        Args: { p_username: string; p_role: UserRole };
        Returns:
          | "updated"
          | "unchanged"
          | "not_found"
          | "last_admin"
          | "disqualified";
      };
      admin_set_event_window: {
        Args: {
          p_actor_id: string;
          p_starts_at: string | null;
          p_ends_at: string | null;
        };
        Returns: undefined;
      };
      admin_set_submissions_paused: {
        Args: { p_actor_id: string; p_paused: boolean };
        Returns: undefined;
      };
      admin_set_scoreboard_freeze: {
        Args: { p_actor_id: string; p_frozen: boolean; p_at: string | null };
        Returns: undefined;
      };
      admin_save_challenge: {
        Args: {
          p_actor_id: string;
          p_challenge_id: string | null;
          p_slug: string;
          p_title: string;
          p_description: string;
          p_category: string;
          p_difficulty: Difficulty;
          p_points: number;
          p_update_solves: boolean;
        };
        Returns: string | null;
      };
      admin_set_challenge_flag: {
        Args: {
          p_actor_id: string;
          p_challenge_id: string;
          p_salt: string;
          p_flag_hash: string;
        };
        Returns: "updated" | "not_found";
      };
      admin_set_challenge_published: {
        Args: {
          p_actor_id: string;
          p_challenge_id: string;
          p_published: boolean;
        };
        Returns: "updated" | "not_found" | "flag_missing";
      };
      admin_delete_challenge: {
        Args: { p_actor_id: string; p_challenge_id: string; p_slug: string };
        Returns: {
          status: "deleted" | "not_found" | "slug_mismatch";
          storage_paths: string[] | null;
        }[];
      };
      admin_save_hint: {
        Args: {
          p_actor_id: string;
          p_challenge_id: string;
          p_hint_id: string | null;
          p_content: string;
          p_cost: number;
        };
        Returns: "saved" | "not_found";
      };
      admin_delete_hint: {
        Args: { p_actor_id: string; p_challenge_id: string; p_hint_id: string };
        Returns: "deleted" | "not_found";
      };
      admin_reserve_file: {
        Args: {
          p_actor_id: string;
          p_challenge_id: string;
          p_file_name: string;
          p_storage_path: string;
          p_max_files: number;
        };
        Returns: "reserved" | "not_found" | "name_taken" | "too_many_files";
      };
      admin_attach_file: {
        Args: {
          p_actor_id: string;
          p_challenge_id: string;
          p_storage_path: string;
          p_file_name: string;
          p_size_bytes: number;
          p_sha256: string;
          p_max_files: number;
        };
        Returns:
          | "attached"
          | "not_found"
          | "name_taken"
          | "too_many_files"
          | "expired";
      };
      admin_delete_file: {
        Args: { p_actor_id: string; p_challenge_id: string; p_file_id: string };
        Returns: string | null;
      };
      get_stale_files: {
        Args: NoArgs;
        Returns: { storage_path: string }[];
      };
      admin_set_disqualified: {
        Args: {
          p_actor_id: string;
          p_user_id: string;
          p_disqualified: boolean;
          p_reason: string;
        };
        Returns: "updated" | "not_found" | "is_admin";
      };
      admin_set_solve_revoked: {
        Args: {
          p_actor_id: string;
          p_solve_id: string;
          p_revoked: boolean;
          p_reason: string;
        };
        Returns: "updated" | "not_found";
      };
      get_admin_overview: { Args: NoArgs; Returns: AdminOverviewRow[] };
      get_admin_challenges: { Args: NoArgs; Returns: AdminChallengeRow[] };
      get_admin_hints: {
        Args: { p_challenge_id: string };
        Returns: AdminHintRow[];
      };
      get_admin_players: {
        Args: {
          p_user_id: string | null;
          p_search: string;
          p_limit: number;
          p_offset: number;
        };
        Returns: AdminPlayerRow[];
      };
      get_admin_player_solves: {
        Args: { p_user_id: string };
        Returns: AdminPlayerSolveRow[];
      };
      get_admin_attempts: {
        Args: {
          p_username: string | null;
          p_challenge_id: string | null;
          p_is_correct: boolean | null;
          p_before_at: string | null;
          p_before_id: string | null;
          p_limit: number;
        };
        Returns: AdminAttemptRow[];
      };
      get_admin_top_failures: { Args: NoArgs; Returns: AdminTopFailureRow[] };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
