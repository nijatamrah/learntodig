-- 010_ai_usage.sql: AI istifadə cədvəli (limit üçün) + admin qrafiki üçün hesabat.
-- Cədvəl artıq varsa toxunulmur (create if not exists). Təkrar işlətmək təhlükəsizdir.

create table if not exists public.ai_usage (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null default 'chat',
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_time_idx on public.ai_usage (user_id, created_at desc);
create index if not exists ai_usage_time_idx on public.ai_usage (created_at desc);

alter table public.ai_usage enable row level security;
drop policy if exists ai_usage_select_own on public.ai_usage;
create policy ai_usage_select_own on public.ai_usage for select to authenticated using (user_id = auth.uid());
drop policy if exists ai_usage_insert_own on public.ai_usage;
create policy ai_usage_insert_own on public.ai_usage for insert to authenticated with check (user_id = auth.uid());

-- Admin hesabatı
create or replace function public.admin_ai_stats(p_days int default 30)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_days int := least(greatest(coalesce(p_days, 30), 7), 180);
  r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'today',    (select count(*) from public.ai_usage where created_at > now() - interval '1 day'),
    'week',     (select count(*) from public.ai_usage where created_at > now() - interval '7 days'),
    'period',   (select count(*) from public.ai_usage where created_at > now() - make_interval(days => v_days)),
    'users_period', (select count(distinct user_id) from public.ai_usage where created_at > now() - make_interval(days => v_days)),
    'users_today',  (select count(distinct user_id) from public.ai_usage where created_at > now() - interval '1 day'),
    'max_user_today', coalesce((select max(c) from (select count(*) c from public.ai_usage where created_at > now() - interval '1 day' group by user_id) t), 0),
    'near_limit_users', (select count(*) from (select user_id from public.ai_usage where created_at > now() - interval '1 day' group by user_id having count(*) >= 120) t),
    'by_day', (
      select coalesce(jsonb_agg(jsonb_build_object('d', to_char(g.d, 'YYYY-MM-DD'), 'n', coalesce(c.n, 0)) order by g.d), '[]'::jsonb)
      from generate_series(current_date - (v_days - 1), current_date, interval '1 day') as g(d)
      left join (select created_at::date as d, count(*) n from public.ai_usage
                  where created_at > now() - make_interval(days => v_days + 1) group by 1) c on c.d = g.d::date
    ),
    'by_scope', (
      select coalesce(jsonb_agg(jsonb_build_object('name', s.scope, 'n', s.n) order by s.n desc), '[]'::jsonb)
      from (select scope, count(*) n from public.ai_usage
             where created_at > now() - make_interval(days => v_days) group by scope order by 2 desc limit 12) s
    )
  ) into r;
  return r;
end;
$$;
revoke all on function public.admin_ai_stats(int) from public, anon;
grant execute on function public.admin_ai_stats(int) to authenticated;
