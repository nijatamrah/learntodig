-- 007_feedback_images.sql: rəyə ekran görüntüsü əlavə etmək.
-- İşlətmək: Supabase -> SQL Editor -> yapışdır -> Run. 006-dan SONRA işlədilməlidir.
-- Təkrar işlədilə bilər (006-nı bundan sonra yenidən işlətmə).

-- 1) Cədvələ şəkil yolu
alter table public.feedback add column if not exists image_path text;

-- 2) Şəkillər üçün şəxsi bucket (2 MB, yalnız şəkil)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback-shots', 'feedback-shots', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- 3) Giriş edən istifadəçi yalnız öz qovluğuna yükləyə bilər; oxumaq yalnız admin
drop policy if exists feedback_shots_insert on storage.objects;
create policy feedback_shots_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'feedback-shots' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists feedback_shots_admin_read on storage.objects;
create policy feedback_shots_admin_read on storage.objects
  for select to authenticated
  using (bucket_id = 'feedback-shots' and public.is_admin());

-- 4) submit_feedback: əlavə şəkil yolu (yalnız öz qovluğundan)
drop function if exists public.submit_feedback(text, text, text, text);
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
  if p_kind not in ('bug', 'idea', 'other') then raise exception 'bad kind'; end if;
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

-- 5) Admin siyahısı şəkil yolunu da qaytarsın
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
    select f.id, f.kind, f.message, f.page, f.user_agent, f.status, f.created_at, f.image_path,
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
