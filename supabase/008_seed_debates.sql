-- 008_seed_debates.sql: Debat otaqlarına başlanğıc mövzular (yalnız bir dəfə, təkrar işlədilsə ikiqat yaratmaz).
-- Otaqları admin hesabın yaradır (app_admins-dəki ilk istifadəçi). Ona görə 004-dəki "özünü admin et" sətri əvvəl işlədilməlidir.
-- İşlətmək: Supabase -> SQL Editor -> yapışdır -> Run. İstəsən aşağıdakı mətnləri əvvəlcədən dəyişə bilərsən.

do $$
declare
  v_admin uuid;
  v_id uuid;
  r record;
begin
  select user_id into v_admin from public.app_admins limit 1;
  if v_admin is null then
    raise notice 'Admin tapılmadı: əvvəl özünü app_admins cədvəlinə əlavə et.';
    return;
  end if;

  for r in
    select * from (values
      ('Neft mühəndisi olmaq 10 il sonra da perspektivli seçim olacaq?', 'Karyera',
       'Enerji keçidi və AI peşəni dəyişir. Sənin fikrin: neft-qaz mühəndisliyi hələ də yaxşı seçimdir, yoxsa yox? Səbəblərini yaz.'),
      ('Nəzəri biliklər, yoxsa praktiki bacarıqlar: nə daha vacibdir?', 'Təhsil',
       'Universitetdə öyrəndiklərimiz işdə nə qədər işə yarayır? Təcrübə və fikirlərini bölüş.'),
      ('Qazma, rezervuar, yoxsa hasilat: hansı istiqaməti seçməli?', 'Karyera',
       'Hər istiqamətin işi, ritmi və gələcəyi fərqlidir. Hansını seçmisən və ya seçmək istəyirsən, niyə?'),
      ('AI neft-qaz mühəndisinin yerini tutacaq, yoxsa köməkçisi olacaq?', 'AI',
       'Log şərhi, qazma optimallaşdırması, hasilat proqnozu: AI harada kömək edir, harada hələ yetərli deyil?'),
      ('Bərpa olunan enerji neft-qaz mühəndisləri üçün təhlükədir, yoxsa imkan?', 'Enerji',
       'Geotermal, CCS, hidrogen: neft-qaz bilikləri yeni sahələrdə necə işə yarayır?'),
      ('İlk iş yerində nəyi bilmək istərdin? Təcrübələrini bölüş', 'Təcrübə',
       'İşləyənlər: tələbələrə hansı məsləhəti verərdiniz? Tələbələr: nələri bilmək istəyirsiniz?'),
      ('LearntoDig haqqında fikirlərin: oyunlar, dərslər, çatışmazlıqlar', 'LearntoDig',
       'Qazma Ustası, Rezervuar Mühəndisi və Hasilat Komandirini sınadınsa, nəyi bəyəndin, nə çatışmır? Platformanı birlikdə yaxşılaşdırırıq.'),
      ('Magistratura xaricdə, yoxsa Azərbaycanda: nə seçməli?', 'Təhsil',
       'Xaricdə oxuyanlar və yerli magistraturada olanlar: təcrübənizi, xərcləri və iş imkanlarını müqayisə edin.'),
      ('Quyuda təhlükəsizlik: ən çox görülən səhvlər və nə öyrətməlidir?', 'HSE',
       'İş yerində gördüyün və ya oxuduğun təhlükəsizlik dərsləri. Tələbələr üçün nələr vacibdir?'),
      ('Azərbaycanın neft-qaz gələcəyi: növbəti 20 ildə nə dəyişəcək?', 'Enerji',
       'Yataqlar, qaz ixracı, rəqəmsallaşma və yaşıl keçid. Sənin proqnozun nədir?'),
      ('Ən yaxşı öyrənmə resursları: kitablar, kurslar, kanallar', 'Təhsil',
       'Qazma, rezervuar, hasilat və ya geologiya üçün sənə ən çox kömək edənləri paylaş.')
    ) as t(title, topic, description)
  loop
    if not exists (select 1 from public.debate_rooms where title = r.title) then
      insert into public.debate_rooms (creator_id, title, topic, description)
      values (v_admin, r.title, r.topic, r.description)
      returning id into v_id;
      insert into public.debate_members (room_id, user_id, role) values (v_id, v_admin, 'creator');
    end if;
  end loop;
end $$;
