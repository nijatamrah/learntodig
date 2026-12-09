-- LearntoDig: Oyun mərkəzi üçün nəticə cədvəli və təhlükəsiz göndərmə funksiyası.
-- Supabase → SQL Editor-da işlədin. Təkrar işlətmək təhlükəsizdir.
-- Mövcud game_scores cədvəlinə (Black Gold) toxunmur.

create table if not exists public.game_runs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  game        text not null,
  score       int  not null check (score between 0 and 1000),
  stars       int  not null check (stars between 1 and 3),
  full_name   text not null default 'Anonymous',
  stats       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, game)
);

create index if not exists game_runs_game_score_idx on public.game_runs (game, score desc);

alter table public.game_runs enable row level security;

-- Liderbordu yalnız daxil olmuş istifadəçilər görür
drop policy if exists game_runs_select on public.game_runs;
create policy game_runs_select on public.game_runs
  for select to authenticated using (true);

-- Birbaşa yazma qadağandır: yalnız aşağıdakı funksiya ilə
revoke insert, update, delete on public.game_runs from anon, authenticated;
grant select on public.game_runs to authenticated;

create or replace function public.submit_game_score(
  p_game  text,
  p_score int,
  p_stars int,
  p_stats jsonb default '{}'::jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_name text;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_game not in ('drilling', 'geology', 'reservoir', 'production') then
    raise exception 'unknown game';
  end if;
  if p_score < 0 or p_score > 1000 or p_stars < 1 or p_stars > 3 then
    raise exception 'invalid score';
  end if;

  select nullif(trim(full_name), '') into v_name from public.profiles where id = v_uid;

  insert into public.game_runs as g (user_id, game, score, stars, full_name, stats)
  values (v_uid, p_game, p_score, p_stars, coalesce(left(v_name, 80), 'Anonymous'), coalesce(p_stats, '{}'::jsonb))
  on conflict (user_id, game) do update
    set score      = greatest(g.score, excluded.score),
        stars      = case when excluded.score > g.score then excluded.stars else g.stars end,
        stats      = case when excluded.score > g.score then excluded.stats else g.stats end,
        full_name  = excluded.full_name,
        updated_at = now();
end;
$$;

revoke all on function public.submit_game_score(text, int, int, jsonb) from public, anon;
grant execute on function public.submit_game_score(text, int, int, jsonb) to authenticated;
