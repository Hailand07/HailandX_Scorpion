-- Lot S1 (HAILANDX.md §104.7) : sécurité de la base partagée. Autorisé par le fondateur le 2026-12-07 (toutes les migrations du plan §104).
-- Constat du 2026-12-08 : par les droits accordés par défaut à la création des tables, n'importe quel compte connecté pouvait VIDER
-- d'un coup 29 tables (TRUNCATE : buildings, declarations, agents, payouts, wallets…) et un visiteur anonyme 27 — TRUNCATE ignore les
-- règles d'accès (RLS). La base n'a aucune sauvegarde : ces droits sont retirés, ainsi que TRIGGER et REFERENCES, inutiles aux
-- applications. Les fonctions de la base (propriétaire) gardent tous leurs droits : rien ne change pour les applications.
-- Les tables créées plus tard n'auront plus ces droits (privilèges par défaut).

do $$
declare t record; n integer := 0;
begin
  for t in select n.nspname s, c.relname r from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where c.relkind in ('r', 'p') and n.nspname in ('public', 'private')
  loop
    begin
      execute format('revoke truncate, trigger, references on %I.%I from anon, authenticated', t.s, t.r);
      n := n + 1;
    exception when insufficient_privilege then
      raise notice 'S1 : droits de %.% non modifiables ici (table d''extension)', t.s, t.r;
    end;
  end loop;
  raise notice 'S1 : % tables corrigées', n;
end $$;

-- Tables créées à l'avenir par le propriétaire habituel des migrations.
alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;

-- Fonction de déclencheur : n'a pas à être appelable directement.
revoke execute on function public.notify_new_parcel() from public, anon, authenticated;
