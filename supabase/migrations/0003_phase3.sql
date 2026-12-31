-- open-ctf: Phase 3 (admin panel, event settings, moderation, audit log).
--
-- Run once in the SQL Editor, after 0002_phase2.sql. The whole file is one
-- transaction: if anything fails, nothing is applied.
--
-- Access model
--   Every function is callable by service_role only, except event_has_started(),
--   which the challenges policy needs.
--   Every admin_* function takes the acting user's id and checks the admin role
--   in its own transaction, so a stale check in server code changes nothing.
--
-- Event dates now live in event_settings instead of brand.config.ts.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.event_settings (
  -- Only one row can exist.
  id boolean primary key default true
    constraint event_settings_single_row check (id),
  -- null leaves that side of the window open.
  starts_at timestamptz,
  ends_at timestamptz,
  submissions_paused boolean not null default false,
  -- Public results ignore everything after this moment. null: not frozen.
  scoreboard_frozen_at timestamptz,
  constraint event_settings_window_order check (starts_at < ends_at)
);

insert into public.event_settings default values;

-- Players can read their own profile row, so the reason is kept in the audit log.
alter table public.profiles
  add column disqualified_at timestamptz,
  add constraint profiles_admin_not_disqualified
    check (disqualified_at is null or role = 'player');

-- A revoked solve keeps its row, so the same flag cannot be submitted again.
alter table public.solves add column revoked_at timestamptz;

-- Never write flags, hashes or hint text into details.
create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default clock_timestamp(),
  actor_id uuid references public.profiles (id) on delete set null,
  -- Kept as text, so the entry stays readable after the account is deleted.
  actor_name text not null,
  action text not null,
  target text not null,
  details jsonb not null default '{}'::jsonb
);

create index admin_audit_log_actor_id_idx on public.admin_audit_log (actor_id);

-- Storage objects without a challenge_files row: uploads in progress and
-- deletions Storage has not confirmed. Server code removes old entries.
create table public.pending_file_deletions (
  storage_path text primary key,
  created_at timestamptz not null default now()
);

create index flag_attempts_recent_idx on public.flag_attempts (created_at desc, id desc);

alter table public.event_settings enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.pending_file_deletions enable row level security;

create policy "No client access"
  on public.event_settings as restrictive for all to anon, authenticated
  using (false) with check (false);

create policy "No client access"
  on public.admin_audit_log as restrictive for all to anon, authenticated
  using (false) with check (false);

create policy "No client access"
  on public.pending_file_deletions as restrictive for all to anon, authenticated
  using (false) with check (false);

-- ---------------------------------------------------------------------------
-- Event state
-- ---------------------------------------------------------------------------

-- Runs with the owner's rights, because clients cannot read event_settings.
-- Returns false when the settings row is missing.
create function public.event_has_started()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.event_settings e
    where e.starts_at is null or e.starts_at <= now()
  );
$$;

-- Published challenges used to be readable before the event started.
drop policy "Users read published challenges" on public.challenges;
create policy "Users read published challenges once the event has started"
  on public.challenges for select to authenticated
  using (is_published and (select public.event_has_started()));

-- frozen_at is null until a scheduled freeze takes effect.
create function public.get_event_state()
returns table (
  phase text,
  starts_at timestamptz,
  ends_at timestamptz,
  frozen_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    case
      when e.starts_at > now() then 'upcoming'
      when e.ends_at <= now() then 'ended'
      when e.submissions_paused then 'paused'
      else 'running'
    end,
    e.starts_at,
    e.ends_at,
    case when e.scoreboard_frozen_at <= now() then e.scoreboard_frozen_at end
  from public.event_settings e;
$$;

-- ---------------------------------------------------------------------------
-- Scoring
-- ---------------------------------------------------------------------------

drop view public.player_totals;
drop view public.published_solves;

-- Replaces the published_solves view. p_until null means live. Admins and
-- disqualified players are never ranked and never take First Blood.
create function public.scored_solves(p_until timestamptz)
returns table (
  solve_id uuid,
  user_id uuid,
  challenge_id uuid,
  awarded_points integer,
  solved_at timestamptz,
  is_ranked boolean,
  is_first_blood boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    r.id, r.user_id, r.challenge_id, r.awarded_points, r.solved_at, r.is_ranked,
    r.is_ranked and row_number() over (
      partition by r.challenge_id
      order by r.is_ranked desc, r.solved_at, r.id
    ) = 1
  from (
    select s.*, p.role = 'player' and p.disqualified_at is null as is_ranked
    from public.solves s
    join public.profiles p on p.id = s.user_id
    join public.challenges c on c.id = s.challenge_id
    where c.is_published
      and s.revoked_at is null
      and (p_until is null or s.solved_at <= p_until)
  ) r;
$$;

-- Replaces the player_totals view. One row per profile.
create function public.player_totals(p_until timestamptz)
returns table (
  user_id uuid,
  username text,
  is_ranked boolean,
  score integer,
  solve_count integer,
  first_blood_count integer,
  last_solve_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id,
    p.username,
    p.role = 'player' and p.disqualified_at is null,
    greatest(coalesce(s.points, 0) - coalesce(h.cost, 0), 0)::integer,
    coalesce(s.solve_count, 0)::integer,
    coalesce(s.first_blood_count, 0)::integer,
    s.last_solve_at
  from public.profiles p
  left join (
    select
      ss.user_id,
      sum(ss.awarded_points) as points,
      count(*) as solve_count,
      count(*) filter (where ss.is_first_blood) as first_blood_count,
      max(ss.solved_at) as last_solve_at
    from public.scored_solves(p_until) ss
    group by ss.user_id
  ) s on s.user_id = p.id
  left join (
    select hu.user_id, sum(hu.cost) as cost
    from public.hint_unlocks hu
    join public.hints hi on hi.id = hu.hint_id
    join public.challenges c on c.id = hi.challenge_id
    where c.is_published and (p_until is null or hu.unlocked_at <= p_until)
    group by hu.user_id
  ) h on h.user_id = p.id;
$$;

create function public.rank_players(p_until timestamptz)
returns table (
  rank integer,
  username text,
  score integer,
  solve_count integer,
  first_blood_count integer,
  last_solve_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (rank() over (order by t.score desc, t.last_solve_at))::integer,
    t.username, t.score, t.solve_count, t.first_blood_count, t.last_solve_at
  from public.player_totals(p_until) t
  where t.is_ranked and t.solve_count > 0
  order by 1, t.username;
$$;

-- The functions below serve players and visitors, so they respect the freeze.

create function public.public_cutoff()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select e.scoreboard_frozen_at from public.event_settings e;
$$;

create or replace function public.get_scoreboard()
returns table (
  rank integer,
  username text,
  score integer,
  solve_count integer,
  first_blood_count integer,
  last_solve_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.* from public.rank_players(public.public_cutoff()) r;
$$;

create or replace function public.get_challenge_stats()
returns table (
  challenge_id uuid,
  solve_count integer,
  first_blood_username text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    ss.challenge_id,
    count(*)::integer,
    max(p.username) filter (where ss.is_first_blood)
  from public.scored_solves(public.public_cutoff()) ss
  join public.profiles p on p.id = ss.user_id
  where ss.is_ranked
  group by ss.challenge_id;
$$;

create or replace function public.get_platform_stats()
returns table (
  challenge_count integer,
  total_points integer,
  player_count integer,
  solve_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select count(*) from public.challenges c where c.is_published)::integer,
    (select coalesce(sum(c.points), 0) from public.challenges c where c.is_published)::integer,
    (select count(*) from public.profiles p
      where p.role = 'player' and p.disqualified_at is null)::integer,
    (select count(*) from public.scored_solves(public.public_cutoff()) ss
      where ss.is_ranked)::integer;
$$;

drop function public.get_player_solves(text);
drop function public.get_player_summary(text);

-- p_is_owner: players see their own solves live. First Bloods stay frozen even
-- for the owner, because they depend on what other players did.
create function public.get_player_solves(p_username text, p_is_owner boolean)
returns table (
  challenge_title text,
  category text,
  difficulty text,
  awarded_points integer,
  solved_at timestamptz,
  is_first_blood boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    c.title, c.category, c.difficulty, ss.awarded_points, ss.solved_at,
    coalesce(f.is_first_blood, false)
  from public.scored_solves(
    case when p_is_owner then null else public.public_cutoff() end
  ) ss
  join public.profiles p on p.id = ss.user_id
  join public.challenges c on c.id = ss.challenge_id
  left join public.scored_solves(public.public_cutoff()) f on f.solve_id = ss.solve_id
  where lower(p.username) = lower(p_username)
    and (p_is_owner or p.disqualified_at is null)
  order by ss.solved_at desc, ss.solve_id;
$$;

-- rank is null for admins, disqualified players and players without a solve.
-- Disqualified players are only visible to themselves.
create function public.get_player_summary(p_username text, p_is_owner boolean)
returns table (
  username text,
  rank integer,
  score integer,
  solve_count integer,
  first_blood_count integer,
  last_solve_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    t.username, b.rank, t.score, t.solve_count,
    coalesce(b.first_blood_count, 0), t.last_solve_at
  from public.player_totals(
    case when p_is_owner then null else public.public_cutoff() end
  ) t
  join public.profiles p on p.id = t.user_id
  left join public.get_scoreboard() b on b.username = t.username
  where lower(t.username) = lower(p_username)
    and (p_is_owner or p.disqualified_at is null);
$$;

-- "position" is now the visible number, so deleted hints leave no gaps.
create or replace function public.get_hints_for_user(p_user_id uuid)
returns table (
  id uuid,
  challenge_id uuid,
  challenge_title text,
  "position" integer,
  cost integer,
  unlocked_at timestamptz,
  content text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    h.id,
    h.challenge_id,
    c.title,
    (row_number() over (partition by h.challenge_id order by h.position))::integer,
    coalesce(hu.cost, h.cost),
    hu.unlocked_at,
    case when hu.id is not null then h.content end
  from public.hints h
  join public.challenges c on c.id = h.challenge_id and c.is_published
  left join public.hint_unlocks hu on hu.hint_id = h.id and hu.user_id = p_user_id
  order by c.title, h.challenge_id, h.position;
$$;

-- ---------------------------------------------------------------------------
-- Player actions: event window, pause and disqualification
-- ---------------------------------------------------------------------------

-- null when the player may act, otherwise the reason.
create function public.play_block(p_user_id uuid)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when (select e.phase from public.get_event_state() e) is distinct from 'running'
      then 'event_closed'
    when exists (
      select 1 from public.profiles p
      where p.id = p_user_id and p.disqualified_at is not null
    ) then 'disqualified'
  end;
$$;

create or replace function public.begin_flag_attempt(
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
  v_block text;
  v_salt text;
  v_flag_hash text;
  v_revoked_at timestamptz;
  v_limiting_failure timestamptz;
  v_attempt_id uuid;
begin
  if p_max_failures < 1 or p_window_seconds < 1 then
    raise exception 'invalid rate limit settings';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('flag_attempt:' || p_user_id::text, 0));
  -- Read the clock after acquiring the lock; now() is the transaction start.
  v_now := clock_timestamp();

  v_block := public.play_block(p_user_id);
  if v_block is not null then
    return query select v_block, null::uuid, null::text, null::text, null::integer;
    return;
  end if;

  select s.salt, s.flag_hash
    into v_salt, v_flag_hash
    from public.challenges c
    join public.challenge_secrets s on s.challenge_id = c.id
   where c.id = p_challenge_id and c.is_published;

  if not found then
    return query select 'not_found'::text, null::uuid, null::text, null::text, null::integer;
    return;
  end if;

  select v.revoked_at into v_revoked_at
    from public.solves v
   where v.user_id = p_user_id and v.challenge_id = p_challenge_id;
  if found then
    return query select
      case when v_revoked_at is null then 'already_solved' else 'solve_revoked' end,
      null::uuid, null::text, null::text, null::integer;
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

create or replace function public.unlock_hint(
  p_user_id uuid,
  p_hint_id uuid,
  p_expected_cost integer
)
returns table (status text, content text, cost integer)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_block text;
  v_challenge_id uuid;
  v_content text;
  v_cost integer;
  v_paid integer;
  v_score integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('flag_attempt:' || p_user_id::text, 0));

  v_block := public.play_block(p_user_id);
  if v_block is not null then
    return query select v_block, null::text, null::integer;
    return;
  end if;

  select h.challenge_id, h.content, h.cost
    into v_challenge_id, v_content, v_cost
    from public.hints h
    join public.challenges c on c.id = h.challenge_id
   where h.id = p_hint_id and c.is_published;
  if not found then
    return query select 'not_found'::text, null::text, null::integer;
    return;
  end if;

  select hu.cost into v_paid
    from public.hint_unlocks hu
   where hu.user_id = p_user_id and hu.hint_id = p_hint_id;
  if found then
    return query select 'already_unlocked'::text, v_content, v_paid;
    return;
  end if;

  if exists (
    select 1 from public.solves s
     where s.user_id = p_user_id and s.challenge_id = v_challenge_id
  ) then
    return query select 'challenge_solved'::text, null::text, null::integer;
    return;
  end if;

  if p_expected_cost is distinct from v_cost then
    return query select 'cost_changed'::text, null::text, v_cost;
    return;
  end if;

  -- The live score: players spend what they have, whatever the board shows.
  select t.score into v_score
    from public.player_totals(null) t
   where t.user_id = p_user_id;
  if v_cost > coalesce(v_score, 0) then
    return query select 'insufficient_points'::text, null::text, v_cost;
    return;
  end if;

  insert into public.hint_unlocks (user_id, hint_id, cost, unlocked_at)
  values (p_user_id, p_hint_id, v_cost, clock_timestamp());

  return query select 'unlocked'::text, v_content, v_cost;
end;
$$;

drop function public.get_downloadable_file(uuid);

-- Files stay available while submissions are paused and after the event.
-- Admins can also download files of drafts.
create function public.get_downloadable_file(p_user_id uuid, p_file_id uuid)
returns table (storage_path text, file_name text)
language sql
stable
security invoker
set search_path = ''
as $$
  select f.storage_path, f.file_name
  from public.challenge_files f
  join public.challenges c on c.id = f.challenge_id
  join public.profiles p on p.id = p_user_id
  where f.id = p_file_id
    and (
      p.role = 'admin'
      or (c.is_published and p.disqualified_at is null and public.event_has_started())
    );
$$;

-- ---------------------------------------------------------------------------
-- Admin roles
-- ---------------------------------------------------------------------------

-- Covers every path: this app, the SQL Editor, and deleting the account in the
-- Supabase dashboard, which cascades to the profile.
create function public.protect_last_admin()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    perform pg_advisory_xact_lock(hashtextextended('admin_roles', 0));
    if not exists (
      select 1 from public.profiles p where p.role = 'admin' and p.id <> old.id
    ) then
      raise exception 'cannot remove the last admin' using errcode = 'restrict_violation';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger protect_last_admin
  before update of role or delete on public.profiles
  for each row execute function public.protect_last_admin();

-- Used by `npm run admin:promote` and `admin:demote`. The web app never calls
-- it, so a stolen admin session cannot create more admins.
create function public.set_user_role(p_username text, p_role text)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  perform pg_advisory_xact_lock(hashtextextended('admin_roles', 0));

  select * into v_profile
    from public.profiles p
   where lower(p.username) = lower(p_username)
     for update;
  if not found then
    return 'not_found';
  end if;
  if v_profile.role = p_role then
    return 'unchanged';
  end if;
  if v_profile.disqualified_at is not null then
    return 'disqualified';
  end if;
  if v_profile.role = 'admin' and not exists (
    select 1 from public.profiles p where p.role = 'admin' and p.id <> v_profile.id
  ) then
    return 'last_admin';
  end if;

  update public.profiles set role = p_role where id = v_profile.id;
  insert into public.admin_audit_log (actor_name, action, target, details)
  values ('cli', 'role.set', v_profile.username, jsonb_build_object('role', p_role));
  return 'updated';
end;
$$;

-- Aborts unless the actor is an admin right now. The row lock makes a demotion
-- wait until the admin's transaction is finished.
create function public.assert_admin(p_actor_id uuid)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.profiles p
   where p.id = p_actor_id and p.role = 'admin'
     for share;
  if not found then
    raise exception 'admin role required' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

create function public.write_audit(
  p_actor_id uuid,
  p_action text,
  p_target text,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  insert into public.admin_audit_log (actor_id, actor_name, action, target, details)
  select p.id, p.username, p_action, p_target, p_details
  from public.profiles p
  where p.id = p_actor_id;
$$;

-- ---------------------------------------------------------------------------
-- Admin: event
-- ---------------------------------------------------------------------------

create function public.admin_set_event_window(
  p_actor_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  perform public.assert_admin(p_actor_id);
  update public.event_settings
     set starts_at = p_starts_at, ends_at = p_ends_at
   where id;
  perform public.write_audit(p_actor_id, 'event.window', 'event',
    jsonb_build_object('starts_at', p_starts_at, 'ends_at', p_ends_at));
end;
$$;

create function public.admin_set_submissions_paused(p_actor_id uuid, p_paused boolean)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  perform public.assert_admin(p_actor_id);
  update public.event_settings set submissions_paused = p_paused where id;
  perform public.write_audit(p_actor_id,
    case when p_paused then 'event.pause' else 'event.resume' end, 'event');
end;
$$;

-- p_at null freezes now. A future time schedules the freeze.
create function public.admin_set_scoreboard_freeze(
  p_actor_id uuid,
  p_frozen boolean,
  p_at timestamptz
)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_at timestamptz := case when p_frozen then coalesce(p_at, clock_timestamp()) end;
begin
  perform public.assert_admin(p_actor_id);
  update public.event_settings set scoreboard_frozen_at = v_at where id;
  perform public.write_audit(p_actor_id,
    case when p_frozen then 'scoreboard.freeze' else 'scoreboard.unfreeze' end,
    'event', jsonb_build_object('at', v_at));
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: challenges, flags, hints
-- ---------------------------------------------------------------------------

-- p_challenge_id null creates a draft. Returns null for an unknown challenge.
-- Existing solves keep their points unless p_update_solves is true.
create function public.admin_save_challenge(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_slug text,
  p_title text,
  p_description text,
  p_category text,
  p_difficulty text,
  p_points integer,
  p_update_solves boolean
)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.assert_admin(p_actor_id);

  if p_challenge_id is null then
    insert into public.challenges (slug, title, description, category, difficulty, points)
    values (p_slug, p_title, p_description, p_category, p_difficulty, p_points)
    returning id into v_id;
    perform public.write_audit(p_actor_id, 'challenge.create', p_slug,
      jsonb_build_object('points', p_points));
    return v_id;
  end if;

  -- The lock excludes a solve that is being recorded with the old points.
  perform pg_advisory_xact_lock(hashtextextended('challenge_solve:' || p_challenge_id::text, 0));
  update public.challenges
     set slug = p_slug, title = p_title, description = p_description,
         category = p_category, difficulty = p_difficulty, points = p_points
   where id = p_challenge_id
  returning id into v_id;
  if not found then
    return null;
  end if;

  if p_update_solves then
    update public.solves set awarded_points = p_points where challenge_id = v_id;
  end if;
  perform public.write_audit(p_actor_id, 'challenge.update', p_slug,
    jsonb_build_object('points', p_points, 'solves_updated', p_update_solves));
  return v_id;
end;
$$;

-- Receives the salted hash, never the flag itself.
create function public.admin_set_challenge_flag(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_salt text,
  p_flag_hash text
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_slug text;
begin
  perform public.assert_admin(p_actor_id);
  select c.slug into v_slug
    from public.challenges c where c.id = p_challenge_id for update;
  if not found then
    return 'not_found';
  end if;

  insert into public.challenge_secrets (challenge_id, salt, flag_hash)
  values (p_challenge_id, p_salt, p_flag_hash)
  on conflict (challenge_id) do update
    set salt = excluded.salt, flag_hash = excluded.flag_hash;
  perform public.write_audit(p_actor_id, 'challenge.flag', v_slug);
  return 'updated';
end;
$$;

create function public.admin_set_challenge_published(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_published boolean
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_slug text;
begin
  perform public.assert_admin(p_actor_id);
  select c.slug into v_slug
    from public.challenges c where c.id = p_challenge_id for update;
  if not found then
    return 'not_found';
  end if;
  if p_published and not exists (
    select 1 from public.challenge_secrets s where s.challenge_id = p_challenge_id
  ) then
    return 'flag_missing';
  end if;

  update public.challenges set is_published = p_published where id = p_challenge_id;
  perform public.write_audit(p_actor_id,
    case when p_published then 'challenge.publish' else 'challenge.unpublish' end, v_slug);
  return 'updated';
end;
$$;

-- Deletes the challenge with its solves, attempts, hints and file records.
-- p_slug is what the admin typed to confirm.
create function public.admin_delete_challenge(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_slug text
)
returns table (status text, storage_paths text[])
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_slug text;
  v_paths text[];
  v_solves integer;
begin
  perform public.assert_admin(p_actor_id);

  -- Same order as complete_flag_attempt(): attempts first, then the challenge.
  perform 1 from public.flag_attempts a where a.challenge_id = p_challenge_id for update;
  select c.slug into v_slug
    from public.challenges c where c.id = p_challenge_id for update;
  if not found then
    return query select 'not_found'::text, null::text[];
    return;
  end if;
  if v_slug is distinct from p_slug then
    return query select 'slug_mismatch'::text, null::text[];
    return;
  end if;

  select coalesce(array_agg(f.storage_path), '{}') into v_paths
    from public.challenge_files f where f.challenge_id = p_challenge_id;
  insert into public.pending_file_deletions (storage_path)
  select unnest(v_paths)
  on conflict do nothing;

  delete from public.solves s where s.challenge_id = p_challenge_id;
  get diagnostics v_solves = row_count;
  delete from public.challenges c where c.id = p_challenge_id;

  perform public.write_audit(p_actor_id, 'challenge.delete', v_slug,
    jsonb_build_object('solves', v_solves, 'files', cardinality(v_paths)));
  return query select 'deleted'::text, v_paths;
end;
$$;

-- p_hint_id null adds a hint at the end. Players who unlocked an edited hint
-- see the new text, and keep the price they paid.
create function public.admin_save_hint(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_hint_id uuid,
  p_content text,
  p_cost integer
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_slug text;
begin
  perform public.assert_admin(p_actor_id);
  select c.slug into v_slug
    from public.challenges c where c.id = p_challenge_id for update;
  if not found then
    return 'not_found';
  end if;

  if p_hint_id is null then
    insert into public.hints (challenge_id, position, content, cost)
    select p_challenge_id, coalesce(max(h.position), 0) + 1, p_content, p_cost
    from public.hints h where h.challenge_id = p_challenge_id;
  else
    update public.hints h
       set content = p_content, cost = p_cost
     where h.id = p_hint_id and h.challenge_id = p_challenge_id;
    if not found then
      return 'not_found';
    end if;
  end if;

  perform public.write_audit(p_actor_id,
    case when p_hint_id is null then 'hint.create' else 'hint.update' end,
    v_slug, jsonb_build_object('cost', p_cost));
  return 'saved';
end;
$$;

-- Unlocks are deleted with the hint, which refunds everyone who paid for it.
create function public.admin_delete_hint(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_hint_id uuid
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_slug text;
  v_unlocks integer;
begin
  perform public.assert_admin(p_actor_id);
  select c.slug into v_slug
    from public.challenges c
    join public.hints h on h.challenge_id = c.id
   where c.id = p_challenge_id and h.id = p_hint_id
     for update;
  if not found then
    return 'not_found';
  end if;

  select count(*) into v_unlocks from public.hint_unlocks u where u.hint_id = p_hint_id;
  delete from public.hints h where h.id = p_hint_id;
  perform public.write_audit(p_actor_id, 'hint.delete', v_slug,
    jsonb_build_object('unlocks_refunded', v_unlocks));
  return 'deleted';
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: files
--
-- Upload:  reserve (path becomes pending) -> Storage upload -> attach
-- Delete:  delete the row (path becomes pending) -> Storage delete -> clear
-- An interrupted step leaves a pending path, which is cleaned up later.
-- ---------------------------------------------------------------------------

create function public.admin_reserve_file(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_file_name text,
  p_storage_path text,
  p_max_files integer
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  perform public.assert_admin(p_actor_id);
  if not exists (select 1 from public.challenges c where c.id = p_challenge_id) then
    return 'not_found';
  end if;
  if exists (
    select 1 from public.challenge_files f
     where f.challenge_id = p_challenge_id and f.file_name = p_file_name
  ) then
    return 'name_taken';
  end if;
  if (
    select count(*) from public.challenge_files f where f.challenge_id = p_challenge_id
  ) >= p_max_files then
    return 'too_many_files';
  end if;

  insert into public.pending_file_deletions (storage_path) values (p_storage_path);
  return 'reserved';
end;
$$;

create function public.admin_attach_file(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_storage_path text,
  p_file_name text,
  p_size_bytes bigint,
  p_sha256 text,
  p_max_files integer
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_slug text;
begin
  perform public.assert_admin(p_actor_id);
  -- Uploads finish in parallel, so check the limits again under a lock.
  select c.slug into v_slug
    from public.challenges c where c.id = p_challenge_id for update;
  if not found then
    return 'not_found';
  end if;
  if exists (
    select 1 from public.challenge_files f
     where f.challenge_id = p_challenge_id and f.file_name = p_file_name
  ) then
    return 'name_taken';
  end if;
  if (
    select count(*) from public.challenge_files f where f.challenge_id = p_challenge_id
  ) >= p_max_files then
    return 'too_many_files';
  end if;

  delete from public.pending_file_deletions d where d.storage_path = p_storage_path;
  if not found then
    return 'expired';
  end if;

  insert into public.challenge_files (challenge_id, storage_path, file_name, size_bytes, sha256)
  values (p_challenge_id, p_storage_path, p_file_name, p_size_bytes, p_sha256);
  perform public.write_audit(p_actor_id, 'file.upload', v_slug,
    jsonb_build_object('file', p_file_name, 'bytes', p_size_bytes));
  return 'attached';
end;
$$;

-- Returns the storage path to delete, or null when the file does not belong to
-- the challenge.
create function public.admin_delete_file(
  p_actor_id uuid,
  p_challenge_id uuid,
  p_file_id uuid
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_path text;
  v_name text;
  v_slug text;
begin
  perform public.assert_admin(p_actor_id);
  delete from public.challenge_files f
   where f.id = p_file_id and f.challenge_id = p_challenge_id
  returning f.storage_path, f.file_name into v_path, v_name;
  if not found then
    return null;
  end if;

  insert into public.pending_file_deletions (storage_path) values (v_path)
  on conflict do nothing;
  select c.slug into v_slug from public.challenges c where c.id = p_challenge_id;
  perform public.write_audit(p_actor_id, 'file.delete', v_slug,
    jsonb_build_object('file', v_name));
  return v_path;
end;
$$;

-- Abandoned paths. The age keeps uploads in progress out.
create function public.get_stale_files()
returns table (storage_path text)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.storage_path
  from public.pending_file_deletions d
  where d.created_at < now() - interval '1 hour'
  order by d.created_at
  limit 100;
$$;

-- ---------------------------------------------------------------------------
-- Admin: moderation
-- ---------------------------------------------------------------------------

create function public.admin_set_disqualified(
  p_actor_id uuid,
  p_user_id uuid,
  p_disqualified boolean,
  p_reason text
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  perform public.assert_admin(p_actor_id);
  select * into v_profile from public.profiles p where p.id = p_user_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_profile.role = 'admin' then
    return 'is_admin';
  end if;

  update public.profiles
     set disqualified_at = case when p_disqualified then clock_timestamp() end
   where id = p_user_id;
  perform public.write_audit(p_actor_id,
    case when p_disqualified then 'player.disqualify' else 'player.reinstate' end,
    v_profile.username, jsonb_build_object('reason', p_reason));
  return 'updated';
end;
$$;

create function public.admin_set_solve_revoked(
  p_actor_id uuid,
  p_solve_id uuid,
  p_revoked boolean,
  p_reason text
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_username text;
  v_slug text;
begin
  perform public.assert_admin(p_actor_id);
  update public.solves s
     set revoked_at = case when p_revoked then clock_timestamp() end
    from public.profiles p, public.challenges c
   where s.id = p_solve_id and p.id = s.user_id and c.id = s.challenge_id
  returning p.username, c.slug into v_username, v_slug;
  if not found then
    return 'not_found';
  end if;

  perform public.write_audit(p_actor_id,
    case when p_revoked then 'solve.revoke' else 'solve.restore' end,
    v_username, jsonb_build_object('challenge', v_slug, 'reason', p_reason));
  return 'updated';
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: reads. All of them are live and ignore the freeze.
-- ---------------------------------------------------------------------------

create function public.get_admin_overview()
returns table (
  player_count integer,
  disqualified_count integer,
  published_count integer,
  draft_count integer,
  solve_count integer,
  attempts_last_hour integer,
  failures_last_hour integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select count(*) from public.profiles p where p.role = 'player')::integer,
    (select count(*) from public.profiles p where p.disqualified_at is not null)::integer,
    (select count(*) from public.challenges c where c.is_published)::integer,
    (select count(*) from public.challenges c where not c.is_published)::integer,
    (select count(*) from public.scored_solves(null) ss where ss.is_ranked)::integer,
    (select count(*) from public.flag_attempts a
      where a.created_at > now() - interval '1 hour')::integer,
    (select count(*) from public.flag_attempts a
      where a.created_at > now() - interval '1 hour' and not a.is_correct)::integer;
$$;

create function public.get_admin_challenges()
returns table (
  id uuid,
  slug text,
  title text,
  category text,
  difficulty text,
  points integer,
  is_published boolean,
  has_flag boolean,
  hint_count integer,
  file_count integer,
  solve_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    c.id, c.slug, c.title, c.category, c.difficulty, c.points, c.is_published,
    exists (select 1 from public.challenge_secrets s where s.challenge_id = c.id),
    (select count(*) from public.hints h where h.challenge_id = c.id)::integer,
    (select count(*) from public.challenge_files f where f.challenge_id = c.id)::integer,
    (select count(*) from public.solves v where v.challenge_id = c.id)::integer
  from public.challenges c
  order by c.category, c.points, c.title;
$$;

create function public.get_admin_hints(p_challenge_id uuid)
returns table (id uuid, content text, cost integer, unlock_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    h.id, h.content, h.cost,
    (select count(*) from public.hint_unlocks u where u.hint_id = h.id)::integer
  from public.hints h
  where h.challenge_id = p_challenge_id
  order by h.position;
$$;

-- p_user_id returns that player only. An empty p_search matches everyone.
create function public.get_admin_players(
  p_user_id uuid,
  p_search text,
  p_limit integer,
  p_offset integer
)
returns table (
  user_id uuid,
  username text,
  role text,
  registered_at timestamptz,
  disqualified_at timestamptz,
  rank integer,
  score integer,
  solve_count integer,
  first_blood_count integer,
  failure_count integer,
  total_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id, p.username, p.role, p.created_at, p.disqualified_at,
    r.rank, t.score, t.solve_count, t.first_blood_count,
    (select count(*) from public.flag_attempts a
      where a.user_id = p.id and not a.is_correct)::integer,
    (count(*) over ())::integer
  from public.profiles p
  join public.player_totals(null) t on t.user_id = p.id
  left join public.rank_players(null) r on r.username = p.username
  where (p_user_id is null or p.id = p_user_id)
    and (p_search = '' or strpos(lower(p.username), lower(p_search)) > 0)
  order by r.rank nulls last, lower(p.username)
  limit p_limit offset p_offset;
$$;

create function public.get_admin_player_solves(p_user_id uuid)
returns table (
  solve_id uuid,
  challenge_title text,
  is_published boolean,
  awarded_points integer,
  solved_at timestamptz,
  revoked_at timestamptz,
  is_first_blood boolean,
  failure_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    s.id, c.title, c.is_published, s.awarded_points, s.solved_at, s.revoked_at,
    coalesce(ss.is_first_blood, false),
    (select count(*) from public.flag_attempts a
      where a.user_id = s.user_id and a.challenge_id = s.challenge_id
        and not a.is_correct)::integer
  from public.solves s
  join public.challenges c on c.id = s.challenge_id
  left join public.scored_solves(null) ss on ss.solve_id = s.id
  where s.user_id = p_user_id
  order by s.solved_at desc, s.id;
$$;

-- Newest first. Pass the last row's created_at and id to get the next page.
create function public.get_admin_attempts(
  p_username text,
  p_challenge_id uuid,
  p_is_correct boolean,
  p_before_at timestamptz,
  p_before_id uuid,
  p_limit integer
)
returns table (
  id uuid,
  created_at timestamptz,
  user_id uuid,
  username text,
  challenge_title text,
  is_correct boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.created_at, a.user_id, p.username, c.title, a.is_correct
  from public.flag_attempts a
  join public.profiles p on p.id = a.user_id
  join public.challenges c on c.id = a.challenge_id
  where (p_username is null or lower(p.username) = lower(p_username))
    and (p_challenge_id is null or a.challenge_id = p_challenge_id)
    and (p_is_correct is null or a.is_correct = p_is_correct)
    and (p_before_at is null or (a.created_at, a.id) < (p_before_at, p_before_id))
  order by a.created_at desc, a.id desc
  limit p_limit;
$$;

create function public.get_admin_top_failures()
returns table (
  user_id uuid,
  username text,
  failure_count integer,
  challenge_count integer,
  last_attempt_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id, p.username, count(*)::integer,
    count(distinct a.challenge_id)::integer, max(a.created_at)
  from public.flag_attempts a
  join public.profiles p on p.id = a.user_id
  where not a.is_correct and a.created_at > now() - interval '1 hour'
  group by p.id
  having count(*) >= 5
  order by count(*) desc, p.username
  limit 10;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on table
  public.event_settings,
  public.admin_audit_log,
  public.pending_file_deletions
from public, anon, authenticated, service_role;

grant select, update on table public.event_settings to service_role;
-- Append-only for the app.
grant select, insert on table public.admin_audit_log to service_role;
grant select, insert, delete on table public.pending_file_deletions to service_role;
grant update (role, disqualified_at) on table public.profiles to service_role;
grant update (awarded_points, revoked_at) on table public.solves to service_role;

-- Postgres grants EXECUTE on new functions to PUBLIC by default. Trigger
-- functions need no grant at all.
do $$
declare
  v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure
    from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'event_has_started', 'get_event_state', 'scored_solves', 'player_totals',
        'rank_players', 'public_cutoff', 'get_player_solves', 'get_player_summary',
        'play_block', 'get_downloadable_file', 'protect_last_admin', 'set_user_role',
        'assert_admin', 'write_audit', 'admin_set_event_window',
        'admin_set_submissions_paused', 'admin_set_scoreboard_freeze',
        'admin_save_challenge', 'admin_set_challenge_flag',
        'admin_set_challenge_published', 'admin_delete_challenge', 'admin_save_hint',
        'admin_delete_hint', 'admin_reserve_file', 'admin_attach_file',
        'admin_delete_file', 'get_stale_files', 'admin_set_disqualified',
        'admin_set_solve_revoked', 'get_admin_overview', 'get_admin_challenges',
        'get_admin_hints', 'get_admin_players', 'get_admin_player_solves',
        'get_admin_attempts', 'get_admin_top_failures'
      )
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_function);
    if v_function <> 'public.protect_last_admin()'::regprocedure then
      execute format('grant execute on function %s to service_role', v_function);
    end if;
  end loop;
end;
$$;

grant execute on function public.event_has_started() to authenticated;

commit;
