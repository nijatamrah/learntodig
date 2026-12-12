-- 009_moderation.sql: moderasiya. Admin otaqları və mesajları silə, istifadəçini bloklaya bilər;
-- istifadəçilər "Şikayət" göndərə bilər.
-- İşlətmək: Supabase -> SQL Editor -> yapışdır -> Run. 004, 006, 007-dən SONRA. Təkrar işlədilə bilər.
-- Qeyd: şəxsi mesajlar (DM) admin tərəfindən oxunmur; admin yalnız debat otaqlarına baxır.

-- 1) Bloklanmış istifadəçilər (birbaşa çıxış bağlıdır)
create table if not exists public.banned_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  reason     text,
  created_at timestamptz not null default now()
);
alter table public.banned_users enable row level security;
revoke all on public.banned_users from anon, authenticated;

create or replace function public.is_banned()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.banned_users where user_id = auth.uid());
$$;
revoke all on function public.is_banned() from public, anon;
grant execute on function public.is_banned() to authenticated;

-- 2) Bloklanmış istifadəçi yeni heç nə yaza bilməz (mövcud siyasətlərə əlavə "məhdudlaşdırıcı" qayda).
--    Bu, giriş sessiyası hələ bitməyibsə də dərhal işləyir.
do $$
declare t text;
begin
  foreach t in array array['debate_rooms', 'debate_members', 'debate_messages', 'messages', 'conversations', 'message_reactions']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists ld_not_banned_insert on public.%I', t);
      execute format('create policy ld_not_banned_insert on public.%I as restrictive for insert to authenticated with check (not public.is_banned())', t);
    end if;
  end loop;
end $$;

-- 3) Şikayət növü rəy cədvəlinə əlavə olunur
alter table public.feedback drop constraint if exists feedback_kind_check;
alter table public.feedback add constraint feedback_kind_check check (kind in ('bug', 'idea', 'other', 'report'));

create or replace function public.submit_feedback(
  p_kind text,
  p_message text,
  p_page text default null,
  p_ua text default null,
  p_image text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_msg text := trim(coalesce(p_message, ''));
  v_img text := nullif(trim(coalesce(p_image, '')), '');
begin
  if v_uid is null then raise exception 'login required' using errcode = '42501'; end if;
  if p_kind not in ('bug', 'idea', 'other', 'report') then raise exception 'bad kind'; end if;
  if char_length(v_msg) < 3 then raise exception 'too short'; end if;
  if v_img is not null and (char_length(v_img) > 200 or left(v_img, 37) <> v_uid::text || '/') then
    v_img := null;
  end if;
  if (select count(*) from public.feedback
        where user_id = v_uid and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate limit' using errcode = '54000';
  end if;
  insert into public.feedback (user_id, kind, message, page, user_agent, image_path)
  values (v_uid, p_kind, left(v_msg, 2000), left(p_page, 300), left(p_ua, 300), v_img);
end;
$$;
revoke all on function public.submit_feedback(text, text, text, text, text) from public, anon;
grant execute on function public.submit_feedback(text, text, text, text, text) to authenticated;

-- 4) Admin: debat otaqlarının siyahısı
create or replace function public.admin_rooms()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.last_message desc nulls last), '[]'::jsonb) into r
  from (
    select d.id, d.title, d.topic, d.description, d.creator_id,
           coalesce(nullif(trim(p.full_name), ''), nullif(u.raw_user_meta_data->>'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)) as creator_name,
           (select count(*) from public.debate_members m where m.room_id = d.id) as members,
           (select count(*) from public.debate_messages g where g.room_id = d.id) as messages,
           (select max(g.created_at) from public.debate_messages g where g.room_id = d.id) as last_message
      from public.debate_rooms d
      left join auth.users u on u.id = d.creator_id
      left join public.profiles p on p.id = d.creator_id
     limit 300
  ) x;
  return r;
end;
$$;
revoke all on function public.admin_rooms() from public, anon;
grant execute on function public.admin_rooms() to authenticated;

-- 5) Admin: otaqdakı son mesajlar
create or replace function public.admin_room_messages(p_room text, p_limit int default 100)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) into r
  from (
    select g.id, g.user_id, g.content, g.image_path is not null as has_image, g.created_at,
           coalesce(nullif(trim(p.full_name), ''), nullif(u.raw_user_meta_data->>'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)) as name
      from public.debate_messages g
      left join auth.users u on u.id = g.user_id
      left join public.profiles p on p.id = g.user_id
     where g.room_id::text = p_room
     order by g.created_at desc
     limit least(greatest(coalesce(p_limit, 100), 1), 300)
  ) x;
  return r;
end;
$$;
revoke all on function public.admin_room_messages(text, int) from public, anon;
grant execute on function public.admin_room_messages(text, int) to authenticated;

-- 6) Admin: mesajı sil
create or replace function public.admin_delete_debate_message(p_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.debate_messages set reply_to = null where reply_to::text = p_id;
  delete from public.debate_messages where id::text = p_id;
end;
$$;
revoke all on function public.admin_delete_debate_message(text) from public, anon;
grant execute on function public.admin_delete_debate_message(text) to authenticated;

-- 7) Admin: otağı tamamilə sil (ona bağlı hər şey də silinir)
create or replace function public.admin_delete_room(p_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare c record;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  -- əvvəlcə otağa istinad edən bütün cədvəllərdə (mesaj, üzv və s.) sətirləri sil
  for c in
    select cl.oid::regclass as tbl, a.attname as col
      from pg_constraint k
      join pg_class cl on cl.oid = k.conrelid
      join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
     where k.contype = 'f' and k.confrelid = 'public.debate_rooms'::regclass
  loop
    if c.tbl::text = 'debate_messages' or c.tbl::text = 'public.debate_messages' then
      execute format('update %s set reply_to = null where reply_to::text in (select id::text from public.debate_messages where %I::text = $1)', c.tbl, c.col) using p_id;
    end if;
    execute format('delete from %s where %I::text = $1', c.tbl, c.col) using p_id;
  end loop;
  delete from public.debate_rooms where id::text = p_id;
end;
$$;
revoke all on function public.admin_delete_room(text) from public, anon;
grant execute on function public.admin_delete_room(text) to authenticated;

-- 8) Admin: istifadəçini blokla / blokdan çıxar (blok girişi də bağlayır)
create or replace function public.admin_ban_user(p_user uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if exists (select 1 from public.app_admins where user_id = p_user) then
    raise exception 'cannot ban admin';
  end if;
  insert into public.banned_users (user_id, reason) values (p_user, left(p_reason, 300))
    on conflict (user_id) do update set reason = excluded.reason;
  update auth.users set banned_until = 'infinity' where id = p_user;
end;
$$;
revoke all on function public.admin_ban_user(uuid, text) from public, anon;
grant execute on function public.admin_ban_user(uuid, text) to authenticated;

create or replace function public.admin_unban_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.banned_users where user_id = p_user;
  update auth.users set banned_until = null where id = p_user;
end;
$$;
revoke all on function public.admin_unban_user(uuid) from public, anon;
grant execute on function public.admin_unban_user(uuid) to authenticated;

create or replace function public.admin_banned()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) into r
  from (
    select b.user_id as id, b.reason, b.created_at,
           coalesce(nullif(trim(p.full_name), ''), nullif(u.raw_user_meta_data->>'full_name', ''), split_part(coalesce(u.email, ''), '@', 1)) as name
      from public.banned_users b
      left join auth.users u on u.id = b.user_id
      left join public.profiles p on p.id = b.user_id
  ) x;
  return r;
end;
$$;
revoke all on function public.admin_banned() from public, anon;
grant execute on function public.admin_banned() to authenticated;
