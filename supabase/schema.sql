-- open-ctf: Phase 1 schema.
--
-- Run once on a fresh Supabase project (SQL Editor). The whole file is one
-- transaction: if anything fails, nothing is applied.
--
-- Access model
--   anon           no access to any table
--   authenticated  read-only, limited to the rows allowed by RLS
--   service_role   explicit grants below (it bypasses RLS, not privileges)
--
-- All writes go through server code. Clients never get INSERT, UPDATE or DELETE.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null
    constraint profiles_username_format check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  role text not null default 'player'
    constraint profiles_role_valid check (role in ('player', 'admin')),
  rules_version text not null
    constraint profiles_rules_version_length check (char_length(rules_version) between 1 and 32),
  rules_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Case-insensitive, so "Admin" cannot impersonate "admin".
create unique index profiles_username_lower_key on public.profiles (lower(username));

-- Public metadata only. Never add flags, hashes, salts or hint text here.
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    constraint challenges_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null
    constraint challenges_title_length check (char_length(title) between 1 and 120),
  description text not null,
  category text not null
    constraint challenges_category_length check (char_length(category) between 1 and 40),
  difficulty text not null
    constraint challenges_difficulty_valid check (difficulty in ('easy', 'medium', 'hard', 'insane')),
  points integer not null
    constraint challenges_points_positive check (points > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- Server-only. flag_hash = HMAC-SHA256(FLAG_PEPPER, salt bytes || flag), hex.
create table public.challenge_secrets (
  challenge_id uuid primary key references public.challenges (id) on delete cascade,
  salt text not null
    constraint challenge_secrets_salt_format check (salt ~ '^[0-9a-f]{64}$'),
  flag_hash text not null
    constraint challenge_secrets_flag_hash_format check (flag_hash ~ '^[0-9a-f]{64}$')
);

-- Deleting a solved challenge is blocked so that scores are never lost silently.
create table public.solves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_id uuid not null references public.challenges (id) on delete restrict,
  awarded_points integer not null
    constraint solves_awarded_points_valid check (awarded_points >= 0),
  solved_at timestamptz not null default now(),
  constraint solves_user_challenge_key unique (user_id, challenge_id)
);

create index solves_challenge_id_idx on public.solves (challenge_id);

-- Server-only: hint text must not be readable before it is unlocked.
create table public.hints (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  position integer not null
    constraint hints_position_positive check (position > 0),
  content text not null,
  cost integer not null default 0
    constraint hints_cost_valid check (cost >= 0),
  constraint hints_challenge_position_key unique (challenge_id, position)
);

create table public.hint_unlocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  hint_id uuid not null references public.hints (id) on delete cascade,
  -- Cost at unlock time, so later price changes do not rewrite history.
  cost integer not null
    constraint hint_unlocks_cost_valid check (cost >= 0),
  unlocked_at timestamptz not null default now(),
  constraint hint_unlocks_user_hint_key unique (user_id, hint_id)
);

create index hint_unlocks_hint_id_idx on public.hint_unlocks (hint_id);

-- Server-only. The submitted text is deliberately not stored: it may contain a
-- correct flag or a near miss.
create table public.flag_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  is_correct boolean not null default false,
  created_at timestamptz not null default now()
);

create index flag_attempts_recent_failures_idx
  on public.flag_attempts (user_id, created_at desc)
  where not is_correct;
create index flag_attempts_challenge_id_idx on public.flag_attempts (challenge_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_secrets enable row level security;
alter table public.solves enable row level security;
alter table public.hints enable row level security;
alter table public.hint_unlocks enable row level security;
alter table public.flag_attempts enable row level security;

create policy "Users read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users read published challenges"
  on public.challenges for select to authenticated
  using (is_published);

create policy "Users read their own solves"
  on public.solves for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own hint unlocks"
  on public.hint_unlocks for select to authenticated
  using ((select auth.uid()) = user_id);

-- Restrictive: stays in force even if a permissive policy is added by mistake.
create policy "No client access"
  on public.challenge_secrets as restrictive for all to anon, authenticated
  using (false) with check (false);

create policy "No client access"
  on public.hints as restrictive for all to anon, authenticated
  using (false) with check (false);

create policy "No client access"
  on public.flag_attempts as restrictive for all to anon, authenticated
  using (false) with check (false);

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- Creates the profile when a user signs up. The anon key is public, so anyone
-- can call the signup API without our form: this is where the username format
-- and rule acceptance are enforced. Raising here aborts the signup.
-- The role is never read from user-controlled metadata.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_username text := coalesce(v_metadata ->> 'username', '');
begin
  if v_username !~ '^[a-zA-Z0-9_]{3,24}$' then
    raise exception 'invalid username' using errcode = 'check_violation';
  end if;

  if (v_metadata -> 'rules_accepted') is distinct from 'true'::jsonb then
    raise exception 'rules not accepted' using errcode = 'check_violation';
  end if;

  insert into public.profiles (id, username, rules_version)
  values (new.id, v_username, coalesce(v_metadata ->> 'rules_version', ''));

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Reserves one flag attempt and returns what the server needs to check it.
--
-- The attempt is recorded as failed up front, under a per-user lock. Parallel
-- requests therefore cannot slip past the limit, and a crash before
-- complete_flag_attempt() still counts against the user.
create function public.begin_flag_attempt(
  p_user_id uuid,
  p_challenge_id uuid,
  p_max_failures integer,
  p_window_seconds integer
)
returns table (
  status text,
  attempt_id uuid,
  salt text,
  flag_hash text,
  retry_after_seconds integer
)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_salt text;
  v_flag_hash text;
  v_limiting_failure timestamptz;
  v_attempt_id uuid;
begin
  if p_max_failures < 1 or p_window_seconds < 1 then
    raise exception 'invalid rate limit settings';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('flag_attempt:' || p_user_id::text, 0));
  -- Read the clock after acquiring the lock; now() is the transaction start.
  v_now := clock_timestamp();

  select s.salt, s.flag_hash
    into v_salt, v_flag_hash
    from public.challenges c
    join public.challenge_secrets s on s.challenge_id = c.id
   where c.id = p_challenge_id and c.is_published;

  if not found then
    return query select 'not_found'::text, null::uuid, null::text, null::text, null::integer;
    return;
  end if;

  if exists (
    select 1 from public.solves v
     where v.user_id = p_user_id and v.challenge_id = p_challenge_id
  ) then
    return query select 'already_solved'::text, null::uuid, null::text, null::text, null::integer;
    return;
  end if;

  -- The Nth most recent failure: while it is inside the window, the user has
  -- used up the allowance.
  select a.created_at
    into v_limiting_failure
    from public.flag_attempts a
   where a.user_id = p_user_id
     and not a.is_correct
     and a.created_at > v_now - make_interval(secs => p_window_seconds)
   order by a.created_at desc
  offset p_max_failures - 1
   limit 1;

  if found then
    return query select
      'rate_limited'::text, null::uuid, null::text, null::text,
      greatest(1, ceil(extract(epoch from
        v_limiting_failure + make_interval(secs => p_window_seconds) - v_now
      ))::integer);
    return;
  end if;

  insert into public.flag_attempts (user_id, challenge_id, created_at)
  values (p_user_id, p_challenge_id, v_now)
  returning id into v_attempt_id;

  return query select 'ok'::text, v_attempt_id, v_salt, v_flag_hash, null::integer;
end;
$$;

-- Marks a reserved attempt as correct and records the solve. Points come from
-- the database, never from the caller.
create function public.complete_flag_attempt(p_user_id uuid, p_attempt_id uuid)
returns table (status text, awarded_points integer)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_challenge_id uuid;
  v_points integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('flag_attempt:' || p_user_id::text, 0));

  update public.flag_attempts a
     set is_correct = true
   where a.id = p_attempt_id and a.user_id = p_user_id and not a.is_correct
  returning a.challenge_id into v_challenge_id;

  if not found then
    raise exception 'unknown or already completed attempt';
  end if;

  select c.points into v_points
    from public.challenges c
   where c.id = v_challenge_id and c.is_published;

  if not found then
    return query select 'not_found'::text, null::integer;
    return;
  end if;

  insert into public.solves (user_id, challenge_id, awarded_points)
  values (p_user_id, v_challenge_id, v_points)
  on conflict on constraint solves_user_challenge_key do nothing;

  if found then
    return query select 'solved'::text, v_points;
  else
    return query select 'already_solved'::text, null::integer;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

-- Start from zero, whatever the project's default privileges are.
revoke all on table
  public.profiles,
  public.challenges,
  public.challenge_secrets,
  public.solves,
  public.hints,
  public.hint_unlocks,
  public.flag_attempts
from public, anon, authenticated, service_role;

-- Postgres grants EXECUTE on new functions to PUBLIC by default.
revoke all on function
  public.handle_new_user(),
  public.begin_flag_attempt(uuid, uuid, integer, integer),
  public.complete_flag_attempt(uuid, uuid)
from public, anon, authenticated, service_role;

grant usage on schema public to authenticated, service_role;

grant select on table
  public.profiles,
  public.challenges,
  public.solves,
  public.hint_unlocks
to authenticated;

grant select on table public.profiles to service_role;
grant select, insert, update, delete on table public.challenges to service_role;
grant select, insert, update, delete on table public.challenge_secrets to service_role;
grant select, insert, delete on table public.solves to service_role;
grant select, insert, update, delete on table public.hints to service_role;
grant select, insert on table public.hint_unlocks to service_role;
grant select, insert, update on table public.flag_attempts to service_role;

grant execute on function
  public.begin_flag_attempt(uuid, uuid, integer, integer),
  public.complete_flag_attempt(uuid, uuid)
to service_role;

commit;
