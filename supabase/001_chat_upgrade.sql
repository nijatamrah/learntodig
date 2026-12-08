-- LearntoDig: Networking (Mesajlar + Debat Otaqları) YÜKSƏLTMƏSİ
-- Supabase -> SQL Editor -> yapışdır -> Run.  Təkrar işlədilə bilər (idempotent).
-- SIRA: əvvəlcə bu SQL, SONRA yeni kodu deploy et.
--
-- Nə əlavə olunur:
--   * Mesajlar: cavab (reply), şəkil, redaktə, "məndən sil" / "hamıdan sil", oxundu (✓✓)
--   * Reaksiyalar (message_reactions)
--   * Söhbət siyahısı üçün son mesaj önizləməsi (trigger ilə), oxunmamış say (RPC)
--   * Debat mesajlarında: cavab, şəkil, redaktə, silmə
--   * Şəkillər üçün PRIVATE storage bucket "chat-images" (yalnız söhbət/otaq üzvləri görür)
--   * Realtime "yazır..." və "online" üçün private kanal qaydaları
--
-- Təhlükəsizlik prinsipi: mesaj UPDATE-ləri yalnız aşağıdakı SECURITY DEFINER funksiyalarla
-- mümkündür (birbaşa UPDATE trigger ilə bloklanır), beləliklə başqasının mesajını dəyişmək olmur.

-- ═════════════════════════════════════════════════════════════
-- 0) Köməkçi funksiyalar (üzvlük yoxlaması)
-- ═════════════════════════════════════════════════════════════
create or replace function public.is_conversation_member(p_conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conv and auth.uid() in (c.user_a, c.user_b)
  );
$$;

create or replace function public.is_room_member(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.debate_members m
    where m.room_id = p_room and m.user_id = auth.uid()
  );
$$;

create or replace function public.message_in_my_conversation(p_msg uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.messages m
    where m.id = p_msg and public.is_conversation_member(m.conversation_id)
  );
$$;

-- Storage qovluğunun (ilk path seqmenti) mənim söhbətim/otağım olub-olmadığı
create or replace function public.can_access_chat_folder(p_folder text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_folder ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_conversation_member(p_folder::uuid) or public.is_room_member(p_folder::uuid)
    else false
  end;
$$;

-- Realtime private kanal qaydası: online / chat:<id> / room:<id>
create or replace function public.chat_topic_allowed(p_topic text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_topic = 'online' then auth.uid() is not null
    when p_topic ~ '^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_conversation_member(substr(p_topic, 6)::uuid)
    when p_topic ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_room_member(substr(p_topic, 6)::uuid)
    else false
  end;
$$;

revoke all on function public.is_conversation_member(uuid)   from public, anon;
revoke all on function public.is_room_member(uuid)           from public, anon;
revoke all on function public.message_in_my_conversation(uuid) from public, anon;
revoke all on function public.can_access_chat_folder(text)   from public, anon;
revoke all on function public.chat_topic_allowed(text)       from public, anon;
grant execute on function public.is_conversation_member(uuid)   to authenticated;
grant execute on function public.is_room_member(uuid)           to authenticated;
grant execute on function public.message_in_my_conversation(uuid) to authenticated;
grant execute on function public.can_access_chat_folder(text)   to authenticated;
grant execute on function public.chat_topic_allowed(text)       to authenticated;

-- ═════════════════════════════════════════════════════════════
-- 1) conversations: son mesaj önizləməsi
-- ═════════════════════════════════════════════════════════════
alter table public.conversations
  add column if not exists last_message_preview text,
  add column if not exists last_message_sender  uuid;

-- ═════════════════════════════════════════════════════════════
-- 2) messages: yeni sütunlar + məhdudiyyətlər
-- ═════════════════════════════════════════════════════════════
alter table public.messages
  add column if not exists reply_to     uuid references public.messages(id) on delete set null,
  add column if not exists image_path   text,
  add column if not exists edited_at    timestamptz,
  add column if not exists deleted_at   timestamptz,
  add column if not exists deleted_for  uuid[] not null default '{}',
  add column if not exists read_at      timestamptz;

alter table public.messages alter column content set default '';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'messages_content_len') then
    alter table public.messages add constraint messages_content_len
      check (char_length(content) <= 4000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_has_body') then
    alter table public.messages add constraint messages_has_body
      check (char_length(btrim(content)) > 0 or image_path is not null or deleted_at is not null) not valid;
  end if;
  -- şəkil yalnız öz söhbətinin qovluğundan ola bilər
  if not exists (select 1 from pg_constraint where conname = 'messages_image_folder') then
    alter table public.messages add constraint messages_image_folder
      check (image_path is null or image_path like conversation_id::text || '/%') not valid;
  end if;
end $$;

create index if not exists messages_conv_created_idx on public.messages (conversation_id, created_at);
create index if not exists messages_unread_idx on public.messages (conversation_id)
  where read_at is null and deleted_at is null;

-- INSERT-də sistem sahələrini sıfırla (müştəri saxta read_at/deleted_at yaza bilməsin)
create or replace function public.messages_before_insert()
returns trigger language plpgsql set search_path = public as $$
begin
  new.read_at := null;
  new.edited_at := null;
  new.deleted_at := null;
  new.deleted_for := '{}';
  return new;
end $$;
drop trigger if exists trg_messages_before_insert on public.messages;
create trigger trg_messages_before_insert before insert on public.messages
  for each row execute function public.messages_before_insert();

-- Birbaşa UPDATE-i blokla; yalnız aşağıdakı RPC-lər (app.chat_rpc=1) dəyişə bilər
create or replace function public.messages_block_direct_update()
returns trigger language plpgsql set search_path = public as $$
begin
  -- FK "on delete set null" (reply_to) üçün istisna
  if new.reply_to is null and old.reply_to is not null
     and (to_jsonb(new) - 'reply_to') = (to_jsonb(old) - 'reply_to') then
    return new;
  end if;
  if coalesce(current_setting('app.chat_rpc', true), '') <> '1' then
    raise exception 'direct update of messages is not allowed';
  end if;
  return new;
end $$;
drop trigger if exists trg_messages_block_update on public.messages;
create trigger trg_messages_block_update before update on public.messages
  for each row execute function public.messages_block_direct_update();

-- INSERT-dən sonra söhbət siyahısını yenilə (müştəri artıq conversations-ı UPDATE etmir)
create or replace function public.messages_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations
     set last_message_at      = new.created_at,
         last_message_sender  = new.sender_id,
         last_message_preview = case
           when new.image_path is not null and btrim(new.content) = '' then '📷 Şəkil'
           when new.image_path is not null then '📷 ' || left(new.content, 80)
           else left(new.content, 90) end
   where id = new.conversation_id;
  return new;
end $$;
drop trigger if exists trg_messages_after_insert on public.messages;
create trigger trg_messages_after_insert after insert on public.messages
  for each row execute function public.messages_after_insert();

-- ═════════════════════════════════════════════════════════════
-- 3) Mesaj əməliyyatları (RPC)
-- ═════════════════════════════════════════════════════════════
create or replace function public.mark_conversation_read(p_conv uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_conversation_member(p_conv) then raise exception 'forbidden'; end if;
  perform set_config('app.chat_rpc', '1', true);
  update public.messages
     set read_at = now()
   where conversation_id = p_conv and sender_id <> auth.uid() and read_at is null;
end $$;

create or replace function public.edit_message(p_id uuid, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare m public.messages;
begin
  select * into m from public.messages where id = p_id;
  if not found or m.sender_id <> auth.uid() then raise exception 'forbidden'; end if;
  if m.deleted_at is not null then raise exception 'deleted'; end if;
  if m.created_at < now() - interval '30 minutes' then raise exception 'edit window expired'; end if;
  if char_length(btrim(p_content)) = 0 and m.image_path is null then raise exception 'empty'; end if;
  if char_length(p_content) > 4000 then raise exception 'too long'; end if;
  perform set_config('app.chat_rpc', '1', true);
  update public.messages set content = btrim(p_content), edited_at = now() where id = p_id;
  update public.conversations
     set last_message_preview = left(btrim(p_content), 90)
   where id = m.conversation_id and last_message_at = m.created_at and m.image_path is null;
end $$;

create or replace function public.delete_message_for_me(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare m public.messages;
begin
  select * into m from public.messages where id = p_id;
  if not found or not public.is_conversation_member(m.conversation_id) then raise exception 'forbidden'; end if;
  perform set_config('app.chat_rpc', '1', true);
  update public.messages
     set deleted_for = array_append(deleted_for, auth.uid())
   where id = p_id and not (auth.uid() = any(deleted_for));
end $$;

-- Qaytarır: silinmiş şəklin path-ı (müştəri storage-dan da silsin)
create or replace function public.delete_message_for_everyone(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare m public.messages;
begin
  select * into m from public.messages where id = p_id;
  if not found or m.sender_id <> auth.uid() then raise exception 'forbidden'; end if;
  perform set_config('app.chat_rpc', '1', true);
  update public.messages
     set deleted_at = now(), content = '', image_path = null
   where id = p_id;
  update public.conversations
     set last_message_preview = 'Mesaj silindi'
   where id = m.conversation_id and last_message_at = m.created_at;
  return m.image_path;
end $$;

create or replace function public.get_unread_counts()
returns table (conversation_id uuid, unread bigint)
language sql stable security definer set search_path = public as $$
  select m.conversation_id, count(*)::bigint
    from public.messages m
    join public.conversations c on c.id = m.conversation_id
   where auth.uid() in (c.user_a, c.user_b)
     and m.sender_id <> auth.uid()
     and m.read_at is null
     and m.deleted_at is null
     and not (auth.uid() = any(m.deleted_for))
   group by m.conversation_id;
$$;

-- ═════════════════════════════════════════════════════════════
-- 4) Reaksiyalar (hər istifadəçi hər mesaja 1 reaksiya)
-- ═════════════════════════════════════════════════════════════
create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  emoji      text not null check (char_length(emoji) between 1 and 8),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.message_reactions enable row level security;

drop policy if exists reactions_select on public.message_reactions;
drop policy if exists reactions_insert on public.message_reactions;
drop policy if exists reactions_update on public.message_reactions;
drop policy if exists reactions_delete on public.message_reactions;
create policy reactions_select on public.message_reactions for select to authenticated
  using (public.message_in_my_conversation(message_id));
create policy reactions_insert on public.message_reactions for insert to authenticated
  with check (user_id = auth.uid() and public.message_in_my_conversation(message_id));
create policy reactions_update on public.message_reactions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.message_in_my_conversation(message_id));
create policy reactions_delete on public.message_reactions for delete to authenticated
  using (user_id = auth.uid());
revoke all on public.message_reactions from anon;
grant select, insert, update, delete on public.message_reactions to authenticated;

-- ═════════════════════════════════════════════════════════════
-- 5) Debat mesajları: cavab, şəkil, redaktə, silmə
-- ═════════════════════════════════════════════════════════════
alter table public.debate_messages
  add column if not exists reply_to   uuid references public.debate_messages(id) on delete set null,
  add column if not exists image_path text,
  add column if not exists edited_at  timestamptz,
  add column if not exists deleted_at timestamptz;

alter table public.debate_messages alter column content set default '';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'debate_messages_content_len') then
    alter table public.debate_messages add constraint debate_messages_content_len
      check (char_length(content) <= 4000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'debate_messages_has_body') then
    alter table public.debate_messages add constraint debate_messages_has_body
      check (char_length(btrim(content)) > 0 or image_path is not null or deleted_at is not null) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'debate_messages_image_folder') then
    alter table public.debate_messages add constraint debate_messages_image_folder
      check (image_path is null or image_path like room_id::text || '/%') not valid;
  end if;
end $$;

create or replace function public.debate_messages_before_insert()
returns trigger language plpgsql set search_path = public as $$
begin
  new.edited_at := null;
  new.deleted_at := null;
  return new;
end $$;
drop trigger if exists trg_debate_messages_before_insert on public.debate_messages;
create trigger trg_debate_messages_before_insert before insert on public.debate_messages
  for each row execute function public.debate_messages_before_insert();

create or replace function public.debate_messages_block_direct_update()
returns trigger language plpgsql set search_path = public as $$
begin
  -- FK "on delete set null" (reply_to) üçün istisna
  if new.reply_to is null and old.reply_to is not null
     and (to_jsonb(new) - 'reply_to') = (to_jsonb(old) - 'reply_to') then
    return new;
  end if;
  if coalesce(current_setting('app.chat_rpc', true), '') <> '1' then
    raise exception 'direct update of debate_messages is not allowed';
  end if;
  return new;
end $$;
drop trigger if exists trg_debate_messages_block_update on public.debate_messages;
create trigger trg_debate_messages_block_update before update on public.debate_messages
  for each row execute function public.debate_messages_block_direct_update();

create or replace function public.edit_debate_message(p_id uuid, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare m public.debate_messages;
begin
  select * into m from public.debate_messages where id = p_id;
  if not found or m.user_id <> auth.uid() or not public.is_room_member(m.room_id) then raise exception 'forbidden'; end if;
  if m.deleted_at is not null then raise exception 'deleted'; end if;
  if m.created_at < now() - interval '30 minutes' then raise exception 'edit window expired'; end if;
  if char_length(btrim(p_content)) = 0 and m.image_path is null then raise exception 'empty'; end if;
  if char_length(p_content) > 4000 then raise exception 'too long'; end if;
  perform set_config('app.chat_rpc', '1', true);
  update public.debate_messages set content = btrim(p_content), edited_at = now() where id = p_id;
end $$;

create or replace function public.delete_debate_message(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare m public.debate_messages;
begin
  select * into m from public.debate_messages where id = p_id;
  if not found or m.user_id <> auth.uid() then raise exception 'forbidden'; end if;
  perform set_config('app.chat_rpc', '1', true);
  update public.debate_messages set deleted_at = now(), content = '', image_path = null where id = p_id;
  return m.image_path;
end $$;

-- ═════════════════════════════════════════════════════════════
-- 6) Şəkil storage: PRIVATE bucket, yalnız üzvlər
-- ═════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-images', 'chat-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists chat_images_select on storage.objects;
drop policy if exists chat_images_insert on storage.objects;
drop policy if exists chat_images_delete on storage.objects;
create policy chat_images_select on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and public.can_access_chat_folder((storage.foldername(name))[1]));
create policy chat_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-images' and public.can_access_chat_folder((storage.foldername(name))[1]));
create policy chat_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'chat-images' and owner_id = auth.uid()::text);

-- ═════════════════════════════════════════════════════════════
-- 7) Realtime
-- ═════════════════════════════════════════════════════════════
do $$ begin
  begin alter publication supabase_realtime add table public.messages;          exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.message_reactions; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.debate_messages;   exception when duplicate_object then null; end;
end $$;

-- "yazır..." və "online" üçün private kanallar (Realtime Authorization).
-- Bu blok xəta versə (köhnə layihə), qalan hissə yenə də işləyir; sadəcə yazır/online göstərilməz.
do $$ begin
  execute 'drop policy if exists chat_realtime_select on realtime.messages';
  execute 'drop policy if exists chat_realtime_insert on realtime.messages';
  execute $p$create policy chat_realtime_select on realtime.messages for select to authenticated
             using (public.chat_topic_allowed((select realtime.topic())))$p$;
  execute $p$create policy chat_realtime_insert on realtime.messages for insert to authenticated
             with check (public.chat_topic_allowed((select realtime.topic())))$p$;
exception when others then
  raise notice 'realtime.messages policies skipped: %', sqlerrm;
end $$;

-- ═════════════════════════════════════════════════════════════
-- 8) RPC icazələri
-- ═════════════════════════════════════════════════════════════
revoke all on function public.mark_conversation_read(uuid)          from public, anon;
revoke all on function public.edit_message(uuid, text)              from public, anon;
revoke all on function public.delete_message_for_me(uuid)           from public, anon;
revoke all on function public.delete_message_for_everyone(uuid)     from public, anon;
revoke all on function public.get_unread_counts()                   from public, anon;
revoke all on function public.edit_debate_message(uuid, text)       from public, anon;
revoke all on function public.delete_debate_message(uuid)           from public, anon;
grant execute on function public.mark_conversation_read(uuid)       to authenticated;
grant execute on function public.edit_message(uuid, text)           to authenticated;
grant execute on function public.delete_message_for_me(uuid)        to authenticated;
grant execute on function public.delete_message_for_everyone(uuid)  to authenticated;
grant execute on function public.get_unread_counts()                to authenticated;
grant execute on function public.edit_debate_message(uuid, text)    to authenticated;
grant execute on function public.delete_debate_message(uuid)        to authenticated;
