-- §121 — Paiement en espèces jamais bloquant (demande du fondateur, 2026-12-16 : « ça doit jamais être bloquant »).
-- Constaté : une première commande de 3 512 500 GNF ne pouvait pas se payer en espèces (plafond de 1 000 000 GNF pour une
-- première commande, §95) ; le client était forcé de payer en ligne. Désormais le paiement à la livraison est TOUJOURS permis,
-- quel que soit le montant, et n'est plus coupé automatiquement après des colis refusés ou des litiges perdus : ces signaux
-- restent visibles dans la Console (« à surveiller »). Seule une décision explicite de l'équipe (règle « coupe » d'un client,
-- avec motif au journal) peut encore retirer les espèces à un client.
-- Remplacement d'une fonction ; aucune donnée modifiée.
-- APPLIQUÉE EN PRODUCTION le 2026-12-16 (demande du fondateur) ; vérifiée : 16 comptes sur 16 peuvent payer en espèces, aucun plafond.
begin;

create or replace function private.client_historique(p_user uuid) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  with f as (select now() - make_interval(days => private.setting_int('especes_fenetre_jours', 90)) depuis),
  c as (
    select
      (select count(*) from public.orders o where o.buyer_id = p_user) commandes,
      (select count(*) from public.parcels p join public.orders o on o.id = p.order_id where o.buyer_id = p_user and p.status = 'remis') remises,
      (select count(*) from public.parcels p join public.orders o on o.id = p.order_id, f
        where o.buyer_id = p_user and p.incident_kind in ('absent', 'refuse') and coalesce(p.incident_at, p.created_at) >= f.depuis) incidents,
      (select count(*) from public.disputes d, f where d.opened_by = p_user and d.created_at >= f.depuis) litiges,
      (select count(*) from public.disputes d where d.opened_by = p_user and d.status = 'resolu' and d.resolution = 'acheteur') pour,
      (select count(*) from public.disputes d, f where d.opened_by = p_user and d.status = 'resolu' and d.resolution = 'vendeur' and d.resolved_at >= f.depuis) contre,
      (select regle from public.clients_especes e where e.user_id = p_user) regle,
      (select motif from public.clients_especes e where e.user_id = p_user) motif_equipe
  )
  select jsonb_build_object(
    'commandes', c.commandes, 'remises', c.remises, 'incidents', c.incidents, 'litiges', c.litiges, 'pour', c.pour, 'contre', c.contre,
    'fenetre_jours', private.setting_int('especes_fenetre_jours', 90),
    'a_surveiller', c.incidents >= private.setting_int('especes_seuil_incidents', 2) or c.contre >= private.setting_int('especes_seuil_litiges', 2) or c.litiges >= 3,
    'regle', coalesce(c.regle, 'auto'), 'motif_equipe', c.motif_equipe,
    'especes', case
      when c.regle = 'autorise' then jsonb_build_object('autorise', true, 'raison', 'equipe', 'max_gnf', null)
      when c.regle = 'coupe' then jsonb_build_object('autorise', false, 'raison', 'equipe', 'max_gnf', null)
      -- §121 : plus aucun blocage automatique (ni plafond de première commande, ni coupure après incidents ou litiges).
      -- La raison reste donnée à titre d'information : l'équipe voit le client « à surveiller » et l'appelle à la confirmation.
      when c.incidents >= private.setting_int('especes_seuil_incidents', 2) then jsonb_build_object('autorise', true, 'raison', 'incidents', 'max_gnf', null)
      when c.contre >= private.setting_int('especes_seuil_litiges', 2) then jsonb_build_object('autorise', true, 'raison', 'litiges', 'max_gnf', null)
      when c.remises = 0 then jsonb_build_object('autorise', true, 'raison', 'nouveau', 'max_gnf', null)
      else jsonb_build_object('autorise', true, 'raison', null, 'max_gnf', null) end)
  from c
$$;
revoke all on function private.client_historique(uuid) from public, anon, authenticated;

commit;
