-- 011_card.sql: profil kartı (tema, etiketlər) + rütbə üçün xal hesabı.
-- Təkrar işlətmək təhlükəsizdir. Cədvəl/sütun tapılmasa, həmin hissənin xalı 0 sayılır (xəta vermir).

alter table public.profiles add column if not exists card_theme text;
alter table public.profiles add column if not exists card_roles text[];

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_card_theme_len') then
    alter table public.profiles add constraint profiles_card_theme_len check (card_theme is null or char_length(card_theme) <= 20);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_card_roles_len') then
    alter table public.profiles add constraint profiles_card_roles_len check (card_roles is null or coalesce(array_length(card_roles, 1), 0) <= 2);
  end if;
end $$;

-- Kart məlumatı: tema, etiketlər, rütbə xalı.
-- Xal yalnız öz kartında və ya sahibi "progressim görünsün" seçibsə qaytarılır.
create or replace function public.get_card(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_theme text;
  v_roles text[];
  v_show boolean := false;
  v_lessons int := 0;
  v_sections int := 0;
  v_runs int := 0;
  v_visible boolean;
begin
  if v_me is null then raise exception 'auth required' using errcode = '42501'; end if;

  select p.card_theme, p.card_roles, coalesce(p.show_progress, false)
    into v_theme, v_roles, v_show
    from public.profiles p where p.id = p_id;

  -- Qeydiyyatda seçilən tema profilə hələ yazılmayıbsa, hesab metadata-sından götür
  if v_theme is null then
    select u.raw_user_meta_data ->> 'card_theme' into v_theme from auth.users u where u.id = p_id;
  end if;
  if v_roles is null then
    select coalesce(array(select jsonb_array_elements_text(u.raw_user_meta_data -> 'card_roles')), '{}')
      into v_roles from auth.users u
     where u.id = p_id and jsonb_typeof(u.raw_user_meta_data -> 'card_roles') = 'array';
  end if;

  v_visible := (v_me = p_id) or v_show;

  if v_visible then
    begin select count(*) into v_lessons from public.lesson_progress where user_id = p_id;
    exception when others then v_lessons := 0; end;
    begin select count(*) into v_sections from public.module_progress where user_id = p_id and status = 'completed';
    exception when others then v_sections := 0; end;
    begin select least(count(*), 40) into v_runs from public.game_runs where user_id = p_id;
    exception when others then v_runs := 0; end;
  end if;

  return jsonb_build_object(
    'card_theme', left(coalesce(v_theme, 'learntodig'), 20),
    'card_roles', to_jsonb(coalesce(v_roles[1:2], '{}')),
    'points', case when v_visible then v_lessons * 10 + v_sections * 20 + v_runs * 8 else null end,
    'lessons', case when v_visible then v_lessons else null end,
    'sections', case when v_visible then v_sections else null end,
    'runs', case when v_visible then v_runs else null end
  );
end;
$$;
revoke all on function public.get_card(uuid) from public, anon;
grant execute on function public.get_card(uuid) to authenticated;
