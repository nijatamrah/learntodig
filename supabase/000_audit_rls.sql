-- LearntoDig: RLS / təhlükəsizlik AUDİTİ (yalnız OXUYUR, heç nəyi dəyişmir)
-- Supabase -> SQL Editor -> yapışdır -> Run. Nəticə cədvəlini mənə göndər.
-- Flag sütunu: "!!" = mütləq düzəlt, "??" = baxmaq lazımdır, "ok" = problem yoxdur.

select section, object, detail, flag
from (
  -- A) cədvəllər və view-lar
  select 1 as ord, 'A. TABLE/VIEW' as section, c.relname::text as object,
    case c.relkind when 'r' then 'table' when 'v' then 'view' else 'matview' end
      || ' | RLS=' || case when c.relrowsecurity then 'on' else 'OFF' end
      || ' | anon: ' || coalesce(nullif(concat_ws(',',
           case when has_table_privilege('anon', c.oid, 'SELECT') then 'select' end,
           case when has_table_privilege('anon', c.oid, 'INSERT') then 'insert' end,
           case when has_table_privilege('anon', c.oid, 'UPDATE') then 'update' end,
           case when has_table_privilege('anon', c.oid, 'DELETE') then 'delete' end), ''), '-') as detail,
    case
      when c.relkind = 'r' and not c.relrowsecurity then '!! RLS OFF'
      when c.relkind in ('v','m')
           and coalesce(c.reloptions::text, '') not like '%security_invoker=true%'
           and has_table_privilege('anon', c.oid, 'SELECT')
        then '?? view RLS-i keçir və anon oxuya bilir'
      when c.relkind = 'r' and (has_table_privilege('anon', c.oid, 'INSERT')
           or has_table_privilege('anon', c.oid, 'UPDATE')
           or has_table_privilege('anon', c.oid, 'DELETE'))
        then '?? anon-a yazma grant-ı verilib'
      else 'ok'
    end as flag
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','v','m')

  union all

  -- B) policy-lər
  select 2, 'B. POLICY', p.tablename::text,
    p.policyname || ' | ' || p.cmd || ' | roles=' || p.roles::text
      || ' | using=' || coalesce(p.qual, '-') || ' | check=' || coalesce(p.with_check, '-'),
    case
      when coalesce(p.qual, '') = 'true' or coalesce(p.with_check, '') = 'true'
        then case when p.cmd = 'SELECT' then '?? hamıya açıq oxuma' else '!! hamıya açıq yazma' end
      else 'ok'
    end
  from pg_policies p
  where p.schemaname = 'public'

  union all

  -- C) funksiyalar (xüsusən SECURITY DEFINER)
  select 3, 'C. FUNCTION', f.proname::text,
    'args=(' || pg_get_function_identity_arguments(f.oid) || ') | '
      || case when f.prosecdef then 'SECURITY DEFINER' else 'invoker' end
      || ' | search_path=' || coalesce(
           (select o.option_value from pg_options_to_table(f.proconfig) o
             where o.option_name = 'search_path'), 'NOT SET')
      || ' | anon_exec=' || has_function_privilege('anon', f.oid, 'EXECUTE')::text,
    case
      when f.prosecdef and not exists (
             select 1 from pg_options_to_table(f.proconfig) o where o.option_name = 'search_path')
        then '!! definer, search_path təyin olunmayıb'
      when f.prosecdef and has_function_privilege('anon', f.oid, 'EXECUTE')
        then '?? definer, anon çağıra bilir'
      else 'ok'
    end
  from pg_proc f
  join pg_namespace n on n.oid = f.pronamespace
  where n.nspname = 'public' and f.prokind = 'f'
) x
order by ord, (flag = 'ok'), object;
