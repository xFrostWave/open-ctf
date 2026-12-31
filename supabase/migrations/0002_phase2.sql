-- open-ctf: Phase 2 (scoreboard, First Blood, hints, files, player profiles).
--
-- Run once in the SQL Editor, after supabase/schema.sql. The whole file is one
-- transaction: if anything fails, nothing is applied.
--
-- Clients get no new privileges. Every view and function below is callable by
-- service_role only, and runs as the caller (security invoker), so a grant
-- added by mistake still exposes nothing that RLS does not already allow.
--
-- Unpublished challenges count nowhere: their solves, hint costs and First
-- Bloods disappear from every result until the challenge is published again.

begin;

-- ---------------------------------------------------------------------------
-- Challenge files
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('challenge-files', 'challenge-files', false, 52428800)
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit;

-- Restrictive: stays in force even if a broad policy is added for another
-- bucket. Files are only reachable through URLs signed by the server.
create policy "No client access to challenge files"
  on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'challenge-files')
  with check (bucket_id <> 'challenge-files');

create table public.challenge_files (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null
    constraint challenge_files_name_format check (file_name ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$'),
  size_bytes bigint not null
    constraint challenge_files_size_positive check (size_bytes > 0),
  sha256 text not null
    constraint challenge_files_sha256_format check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  constraint challenge_files_challenge_name_key unique (challenge_id, file_name)
);

alter table public.challenge_files enable row level security;

create policy "No client access"
  on public.challenge_files as restrictive for all to anon, authenticated
  using (false) with check (false);

-- ---------------------------------------------------------------------------
-- Scoring views
-- ---------------------------------------------------------------------------

-- Admins know the flags, so they are never ranked and never take First Blood.
-- First Blood is derived, not stored: if a player is removed, it passes to the
-- next solver.
create view public.published_solves
with (security_invoker = true)
as
select
  s.id,
  s.user_id,
  s.challenge_id,
  s.awarded_points,
  s.solved_at,
  p.role = 'player' as is_ranked,
  p.role = 'player' and row_number() over (
    partition by s.challenge_id
    order by (p.role = 'player') desc, s.solved_at, s.id
  ) = 1 as is_first_blood
from public.solves s
join public.profiles p on p.id = s.user_id
join public.challenges c on c.id = s.challenge_id
where c.is_published;

-- One row per profile. The score is what the player can spend on hints. It can
-- only reach the lower bound when a solved challenge is unpublished later.
create view public.player_totals
with (security_invoker = true)
as
select
  p.id as user_id,
  p.username,
  p.role = 'player' as is_ranked,
  greatest(coalesce(s.points, 0) - coalesce(h.cost, 0), 0)::integer as score,
  coalesce(s.solve_count, 0)::integer as solve_count,
  coalesce(s.first_blood_count, 0)::integer as first_blood_count,
  s.last_solve_at
from public.profiles p
left join (
  select
    ps.user_id,
    sum(ps.awarded_points) as points,
    count(*) as solve_count,
    count(*) filter (where ps.is_first_blood) as first_blood_count,
    max(ps.solved_at) as last_solve_at
  from public.published_solves ps
  group by ps.user_id
) s on s.user_id = p.id
left join (
  select hu.user_id, sum(hu.cost) as cost
  from public.hint_unlocks hu
  join public.hints hi on hi.id = hu.hint_id
  join public.challenges c on c.id = hi.challenge_id
  where c.is_published
  group by hu.user_id
) h on h.user_id = p.id;

-- ---------------------------------------------------------------------------
-- Read functions
-- ---------------------------------------------------------------------------

-- Public columns only: no ids, emails, roles or registration data.
-- Ties on score go to the player whose last solve came first.
create function public.get_scoreboard()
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
    t.username,
    t.score,
    t.solve_count,
    t.first_blood_count,
    t.last_solve_at
  from public.player_totals t
  where t.is_ranked and t.solve_count > 0
  order by 1, t.username;
$$;

create function public.get_challenge_stats()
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
    ps.challenge_id,
    count(*)::integer,
    max(p.username) filter (where ps.is_first_blood)
  from public.published_solves ps
  join public.profiles p on p.id = ps.user_id
  where ps.is_ranked
  group by ps.challenge_id;
$$;

create function public.get_player_solves(p_username text)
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
  select c.title, c.category, c.difficulty, ps.awarded_points, ps.solved_at, ps.is_first_blood
  from public.published_solves ps
  join public.profiles p on p.id = ps.user_id
  join public.challenges c on c.id = ps.challenge_id
  where lower(p.username) = lower(p_username)
  order by ps.solved_at desc, ps.id;
$$;

-- rank is null for admins and for players without a solve.
create function public.get_player_summary(p_username text)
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
  select t.username, b.rank, t.score, t.solve_count, t.first_blood_count, t.last_solve_at
  from public.player_totals t
  left join public.get_scoreboard() b on b.username = t.username
  where lower(t.username) = lower(p_username);
$$;

-- Aggregate counts for the public landing page.
create function public.get_platform_stats()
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
    (select count(*) from public.profiles p where p.role = 'player')::integer,
    (select count(*) from public.published_solves ps where ps.is_ranked)::integer;
$$;

create function public.get_category_stats()
returns table (category text, challenge_count integer, total_points integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.category, count(*)::integer, sum(c.points)::integer
  from public.challenges c
  where c.is_published
  group by c.category
  order by c.category;
$$;

-- Hints as one user may see them: content is null until it is unlocked, so
-- locked text never leaves the database.
create function public.get_hints_for_user(p_user_id uuid)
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
    h.position,
    coalesce(hu.cost, h.cost),
    hu.unlocked_at,
    case when hu.id is not null then h.content end
  from public.hints h
  join public.challenges c on c.id = h.challenge_id and c.is_published
  left join public.hint_unlocks hu on hu.hint_id = h.id and hu.user_id = p_user_id
  order by c.title, h.challenge_id, h.position;
$$;

-- Returns nothing for unknown files and for files of unpublished challenges.
create function public.get_downloadable_file(p_file_id uuid)
returns table (storage_path text, file_name text)
language sql
stable
security invoker
set search_path = ''
as $$
  select f.storage_path, f.file_name
  from public.challenge_files f
  join public.challenges c on c.id = f.challenge_id
  where f.id = p_file_id and c.is_published;
$$;

-- ---------------------------------------------------------------------------
-- Write functions
-- ---------------------------------------------------------------------------

-- Unlocks one hint. Shares the per-user lock with flag submission, so parallel
-- requests can neither pay twice nor spend the same points twice.
-- p_expected_cost is the price the user agreed to.
create function public.unlock_hint(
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
  v_challenge_id uuid;
  v_content text;
  v_cost integer;
  v_paid integer;
  v_score integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('flag_attempt:' || p_user_id::text, 0));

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

  select t.score into v_score
    from public.player_totals t
   where t.user_id = p_user_id;
  if v_cost > coalesce(v_score, 0) then
    return query select 'insufficient_points'::text, null::text, v_cost;
    return;
  end if;

  insert into public.hint_unlocks (user_id, hint_id, cost)
  values (p_user_id, p_hint_id, v_cost);

  return query select 'unlocked'::text, v_content, v_cost;
end;
$$;

-- Replaces the Phase 1 version. solved_at used to be the transaction start,
-- which can disagree with the real order of parallel solves. It is now read
-- under a per-challenge lock, so solve order, and First Blood, is exact.
create or replace function public.complete_flag_attempt(p_user_id uuid, p_attempt_id uuid)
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
  -- Lock order is always user, then challenge, so this cannot deadlock.
  perform pg_advisory_xact_lock(hashtextextended('flag_attempt:' || p_user_id::text, 0));

  update public.flag_attempts a
     set is_correct = true
   where a.id = p_attempt_id and a.user_id = p_user_id and not a.is_correct
  returning a.challenge_id into v_challenge_id;

  if not found then
    raise exception 'unknown or already completed attempt';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('challenge_solve:' || v_challenge_id::text, 0));

  select c.points into v_points
    from public.challenges c
   where c.id = v_challenge_id and c.is_published;

  if not found then
    return query select 'not_found'::text, null::integer;
    return;
  end if;

  insert into public.solves (user_id, challenge_id, awarded_points, solved_at)
  values (p_user_id, v_challenge_id, v_points, clock_timestamp())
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

revoke all on table
  public.challenge_files,
  public.published_solves,
  public.player_totals
from public, anon, authenticated, service_role;

-- Postgres grants EXECUTE on new functions to PUBLIC by default.
revoke all on function
  public.get_scoreboard(),
  public.get_challenge_stats(),
  public.get_player_solves(text),
  public.get_player_summary(text),
  public.get_platform_stats(),
  public.get_category_stats(),
  public.get_hints_for_user(uuid),
  public.get_downloadable_file(uuid),
  public.unlock_hint(uuid, uuid, integer),
  public.complete_flag_attempt(uuid, uuid)
from public, anon, authenticated, service_role;

grant select, insert, update, delete on table public.challenge_files to service_role;
grant select on table public.published_solves, public.player_totals to service_role;

grant execute on function
  public.get_scoreboard(),
  public.get_challenge_stats(),
  public.get_player_solves(text),
  public.get_player_summary(text),
  public.get_platform_stats(),
  public.get_category_stats(),
  public.get_hints_for_user(uuid),
  public.get_downloadable_file(uuid),
  public.unlock_hint(uuid, uuid, integer),
  public.complete_flag_attempt(uuid, uuid)
to service_role;

commit;
