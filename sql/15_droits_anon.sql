-- Production IBC · 15_droits_anon.sql — nettoyage des droits inutiles (audit du 16/12/2026, action 12)
-- Effet : un visiteur non connecté (rôle anon) ne peut plus appeler les fonctions ibc_* / est_membre,
--         et plus aucun rôle de l'API n'a TRUNCATE / TRIGGER / REFERENCES sur les tables.
-- Rien ne change pour l'appli : elle appelle ces fonctions une fois connectée (rôle authenticated),
-- les tâches automatiques tournent en postgres, les fonctions serveur en service_role.
-- Relançable sans risque (aucune donnée lue, modifiée ou supprimée).

do $$
declare f record; t record;
begin
  -- fonctions de l'appli : exécution réservée aux comptes connectés et au serveur
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.proname like 'ibc\_%' or p.proname = 'est_membre')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;

  -- tables : retirer les droits que l'API n'utilise jamais (TRUNCATE ignore les règles d'accès RLS)
  for t in select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('revoke truncate, trigger, references on table public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;

-- contrôle : doit renvoyer 0 ligne
select 'fonction' as type, p.proname as nom
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and (p.proname like 'ibc\_%' or p.proname = 'est_membre') and has_function_privilege('anon', p.oid, 'execute')
union all
select 'table', c.relname
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and (has_table_privilege('anon', c.oid, 'truncate') or has_table_privilege('anon', c.oid, 'trigger') or has_table_privilege('anon', c.oid, 'references'));
