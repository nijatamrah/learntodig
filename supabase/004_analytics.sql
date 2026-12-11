-- 004_analytics.sql: yüngül istifadə statistikası + yalnız admin üçün hesabat.
-- İşlətmək: Supabase -> SQL Editor -> yapışdır -> Run. Təkrar işlədilə bilər.
-- Sonra özünü admin et (aşağıdakı sonuncu bloka bax).

-- 1) Adminlər (heç kim birbaşa oxuya/yaza bilməz, yalnız SQL Editor)
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

-- 2) Hadisələr (birbaşa çıxış bağlıdır; yalnız log_event vasitəsilə yazılır)
create table if not exists public.analytics_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  event       text not null,
  game        text,
  scenario    text,
  props       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists analytics_events_time_idx on public.analytics_events (created_at);
create index if not exists analytics_events_user_idx on public.analytics_events (user_id, created_at);
alter table public.analytics_events enable row level security;
revoke all on public.analytics_events from anon, authenticated;

-- 3) Hadisə yazmaq (yalnız giriş etmiş istifadəçi, whitelist, saatda 120 limit)
create or replace function public.log_event(
  p_event text,
  p_game text default null,
  p_scenario text default null,
  p_props jsonb default '{}'::jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_props jsonb := coalesce(p_props, '{}'::jsonb);
begin
  if v_uid is null then return; end if;
  if p_event not in ('visit', 'game_start', 'game_finish') then return; end if;
  if p_game is not null and p_game not in ('drilling', 'geology', 'reservoir', 'production', 'black-gold') then return; end if;
  if (select count(*) from public.analytics_events
        where user_id = v_uid and created_at > now() - interval '1 hour') >= 120 then
    return;
  end if;
  if pg_column_size(v_props) > 1000 then v_props := '{}'::jsonb; end if;
  insert into public.analytics_events (user_id, event, game, scenario, props)
  values (v_uid, p_event, left(p_game, 40), left(p_scenario, 40), v_props);
end;
$$;
revoke all on function public.log_event(text, text, text, jsonb) from public, anon;
grant execute on function public.log_event(text, text, text, jsonb) to authenticated;

-- 4) Admin hesabatı (yalnız app_admins-dəki istifadəçi çağıra bilər)
create or replace function public.admin_stats(p_days int default 30)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_days int := least(greatest(coalesce(p_days, 30), 7), 180);
  r jsonb;
begin
  if not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    'days', v_days,
    'totals', jsonb_build_object(
      'users',        (select count(*) from auth.users),
      'new_7d',       (select count(*) from auth.users where created_at > now() - interval '7 days'),
      'new_prev_7d',  (select count(*) from auth.users where created_at <= now() - interval '7 days' and created_at > now() - interval '14 days'),
      'dau',          (select count(distinct user_id) from public.analytics_events where created_at > now() - interval '1 day'),
      'wau',          (select count(distinct user_id) from public.analytics_events where created_at > now() - interval '7 days'),
      'mau',          (select count(distinct user_id) from public.analytics_events where created_at > now() - interval '30 days'),
      'returning',    (select count(*) from (
                          select user_id from public.analytics_events
                          where created_at > now() - make_interval(days => v_days)
                          group by user_id having count(distinct created_at::date) >= 2) t),
      'with_university', (select count(*) from public.profiles where coalesce(university, '') <> '')
    ),
    'signups_by_day', (
      select coalesce(jsonb_agg(jsonb_build_object('d', to_char(d, 'YYYY-MM-DD'), 'n', coalesce(c.n, 0)) order by d), '[]'::jsonb)
      from generate_series(current_date - (v_days - 1), current_date, interval '1 day') d
      left join (select created_at::date as day, count(*) as n from auth.users group by 1) c on c.day = d::date
    ),
    'active_by_day', (
      select coalesce(jsonb_agg(jsonb_build_object('d', to_char(d, 'YYYY-MM-DD'), 'n', coalesce(c.n, 0)) order by d), '[]'::jsonb)
      from generate_series(current_date - (v_days - 1), current_date, interval '1 day') d
      left join (select created_at::date as day, count(distinct user_id) as n
                 from public.analytics_events group by 1) c on c.day = d::date
    ),
    'games', (
      select coalesce(jsonb_agg(to_jsonb(g)), '[]'::jsonb) from (
        select e.game,
               coalesce(e.scenario, '-') as scenario,
               count(*) filter (where e.event = 'game_start')  as starts,
               count(*) filter (where e.event = 'game_finish') as finishes,
               count(distinct e.user_id) filter (where e.event = 'game_start') as players,
               round(avg((e.props->>'score')::numeric) filter (where e.event = 'game_finish' and e.props ? 'score'), 0) as avg_score,
               (select count(*) from (
                  select e2.user_id from public.analytics_events e2
                  where e2.event = 'game_start' and e2.game = e.game
                    and coalesce(e2.scenario, '-') = coalesce(e.scenario, '-')
                    and e2.created_at > now() - make_interval(days => v_days)
                  group by e2.user_id having count(*) >= 2) rp) as repeat_players
        from public.analytics_events e
        where e.game is not null and e.created_at > now() - make_interval(days => v_days)
        group by e.game, e.scenario
        order by e.game, e.scenario
      ) g
    ),
    'universities', (
      select coalesce(jsonb_agg(jsonb_build_object('name', university, 'n', n)), '[]'::jsonb) from (
        select university, count(*) as n from public.profiles
        where coalesce(university, '') <> '' group by university order by n desc limit 10) u
    ),
    'majors', (
      select coalesce(jsonb_agg(jsonb_build_object('name', major, 'n', n)), '[]'::jsonb) from (
        select major, count(*) as n from public.profiles
        where coalesce(major, '') <> '' group by major order by n desc limit 8) m
    )
  ) into r;

  return r;
end;
$$;
revoke all on function public.admin_stats(int) from public, anon;
grant execute on function public.admin_stats(int) to authenticated;

-- 4b) Admin yoxlaması (menyuda "Statistika" linkini yalnız adminə göstərmək üçün)
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 4c) İstifadəçi siyahısı (yalnız admin): ad, universitet, ixtisas, qoşulma və son aktivlik.
-- E-poçt göstərilmir.
create or replace function public.admin_users(
  p_search text default null,
  p_sort   text default 'joined',
  p_limit  int  default 50,
  p_offset int  default 0
) returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_limit  int := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
  v_q      text := nullif(trim(coalesce(p_search, '')), '');
  r jsonb;
begin
  if not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with base as (
    select u.id,
           coalesce(nullif(trim(p.full_name), ''), nullif(u.raw_user_meta_data->>'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)) as name,
           p.university, p.major, p.study_year,
           u.created_at,
           (select max(e.created_at) from public.analytics_events e where e.user_id = u.id) as last_active,
           (select count(*) from public.analytics_events e where e.user_id = u.id and e.event = 'visit') as visits,
           (select count(*) from public.analytics_events e where e.user_id = u.id and e.event = 'game_start') as game_starts,
           (select count(*) from public.game_runs g where g.user_id = u.id) as scored_runs
      from auth.users u
      left join public.profiles p on p.id = u.id
  ), filtered as (
    select * from base
     where v_q is null
        or name ilike '%' || v_q || '%'
        or coalesce(university, '') ilike '%' || v_q || '%'
        or coalesce(major, '') ilike '%' || v_q || '%'
  ), page as (
    select * from filtered
     order by case when p_sort = 'active' then coalesce(last_active, created_at) else created_at end desc
     limit v_limit offset v_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'rows', coalesce((select jsonb_agg(to_jsonb(page)) from page), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;
revoke all on function public.admin_users(text, text, int, int) from public, anon;
grant execute on function public.admin_users(text, text, int, int) to authenticated;

-- 5) Özünü admin et: aşağıdakı e-poçtu öz hesabının e-poçtu ilə əvəz edib bu sətri ayrıca işlət.
-- insert into public.app_admins (user_id) select id from auth.users where email = 'SENIN_EPOCTUN@example.com' on conflict do nothing;
