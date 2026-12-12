-- 006_feedback.sql: "Fikrini yaz" düyməsi (xəta / təklif / digər) + admin siyahısı.
-- İşlətmək: Supabase -> SQL Editor -> yapışdır -> Run. Təkrar işlədilə bilər.
-- 004_analytics.sql əvvəl işlədilməlidir (is_admin və app_admins ondan gəlir).

create table if not exists public.feedback (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('bug', 'idea', 'other')),
  message     text not null check (char_length(message) between 3 and 2000),
  page        text,
  user_agent  text,
  status      text not null default 'new' check (status in ('new', 'progress', 'done')),
  created_at  timestamptz not null default now()
);
create index if not exists feedback_status_time_idx on public.feedback (status, created_at desc);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

-- Göndərmək: yalnız giriş etmiş istifadəçi, saatda 10 limit
create or replace function public.submit_feedback(
  p_kind text,
  p_message text,
  p_page text default null,
  p_ua text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_msg text := trim(coalesce(p_message, ''));
begin
  if v_uid is null then raise exception 'login required' using errcode = '42501'; end if;
  if p_kind not in ('bug', 'idea', 'other') then raise exception 'bad kind'; end if;
  if char_length(v_msg) < 3 then raise exception 'too short'; end if;
  if (select count(*) from public.feedback
        where user_id = v_uid and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate limit' using errcode = '54000';
  end if;
  insert into public.feedback (user_id, kind, message, page, user_agent)
  values (v_uid, p_kind, left(v_msg, 2000), left(p_page, 300), left(p_ua, 300));
end;
$$;
revoke all on function public.submit_feedback(text, text, text, text) from public, anon;
grant execute on function public.submit_feedback(text, text, text, text) to authenticated;

-- Admin siyahısı (yalnız admin)
create or replace function public.admin_feedback(p_status text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare r jsonb;
begin
  if not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) into r
  from (
    select f.id, f.kind, f.message, f.page, f.user_agent, f.status, f.created_at,
           coalesce(nullif(trim(p.full_name), ''), nullif(u.raw_user_meta_data->>'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)) as name
      from public.feedback f
      join auth.users u on u.id = f.user_id
      left join public.profiles p on p.id = f.user_id
     where p_status is null or f.status = p_status
     order by f.created_at desc
     limit 300
  ) x;
  return r;
end;
$$;
revoke all on function public.admin_feedback(text) from public, anon;
grant execute on function public.admin_feedback(text) to authenticated;

-- Status dəyişmək (yalnız admin)
create or replace function public.admin_feedback_status(p_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status not in ('new', 'progress', 'done') then raise exception 'bad status'; end if;
  update public.feedback set status = p_status where id = p_id;
end;
$$;
revoke all on function public.admin_feedback_status(bigint, text) from public, anon;
grant execute on function public.admin_feedback_status(bigint, text) to authenticated;
