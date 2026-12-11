-- 005_game_scenarios.sql: liderbord və ən yaxşı nəticə artıq ssenari üzrə saxlanılır.
-- Əvvəl hər oyun üçün yalnız 1 nəticə var idi (ssenariləri qarışdırırdı).
-- Mövcud nəticələr itmir: köhnə sətirlər standart ssenariyə yazılır.
-- Təkrar işlətmək təhlükəsizdir. Kodu deploy etməzdən ƏVVƏL işlət.

alter table public.game_runs add column if not exists scenario text;

update public.game_runs
   set scenario = coalesce(nullif(stats->>'scenario', ''),
                           case game when 'reservoir' then 'channel' else 'standard' end)
 where scenario is null;

alter table public.game_runs alter column scenario set default 'standard';
alter table public.game_runs alter column scenario set not null;

-- (user_id, game) unikallığını (user_id, game, scenario) ilə əvəz et
alter table public.game_runs drop constraint if exists game_runs_user_id_game_key;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'game_runs_user_game_scenario_key') then
    alter table public.game_runs add constraint game_runs_user_game_scenario_key unique (user_id, game, scenario);
  end if;
end $$;

drop index if exists public.game_runs_game_score_idx;
create index if not exists game_runs_game_scenario_score_idx on public.game_runs (game, scenario, score desc);

-- Eyni imza: köhnə kod da işləyir. Ssenari p_stats->>'scenario'-dan götürülür.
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
  v_scen text;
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

  v_scen := left(coalesce(nullif(p_stats->>'scenario', ''),
                          case p_game when 'reservoir' then 'channel' else 'standard' end), 40);
  if v_scen !~ '^[a-z0-9_-]+$' then
    raise exception 'invalid scenario';
  end if;

  select nullif(trim(full_name), '') into v_name from public.profiles where id = v_uid;

  insert into public.game_runs as g (user_id, game, scenario, score, stars, full_name, stats)
  values (v_uid, p_game, v_scen, p_score, p_stars, coalesce(left(v_name, 80), 'Anonymous'), coalesce(p_stats, '{}'::jsonb))
  on conflict (user_id, game, scenario) do update
    set score      = greatest(g.score, excluded.score),
        stars      = case when excluded.score > g.score then excluded.stars else g.stars end,
        stats      = case when excluded.score > g.score then excluded.stats else g.stats end,
        full_name  = excluded.full_name,
        updated_at = now();
end;
$$;

revoke all on function public.submit_game_score(text, int, int, jsonb) from public, anon;
grant execute on function public.submit_game_score(text, int, int, jsonb) to authenticated;
