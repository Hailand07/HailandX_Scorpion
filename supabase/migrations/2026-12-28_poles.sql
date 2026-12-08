-- Lots C5, C6, C7 (HAILANDX.md §104.4) : les pôles Commerce, Flotte et logistique, Croissance et marketing de la Console.
-- Lecture seule, équipe seulement, sur une période. Autorisé par le fondateur le 2026-12-07 (toutes les migrations du plan §104).

-- C5. Commerce : ventes, boutiques (inscrites / ouvertes / actives), commissions, produits et catégories les plus vendus, performance
-- de chaque boutique (délai de préparation, ruptures, annulations, litiges). Les ventes par catégorie servent à l'étude de la
-- commission par catégorie (décision Phase 0 n° 1).
create or replace function public.fn_console_commerce(p_debut timestamptz, p_fin timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  with periode as (select * from public.parcels where created_at >= p_debut and created_at < p_fin),
  articles as (
    select i.*, cp.category_id from public.order_items i join periode p on p.id = i.parcel_id left join public.offers o on o.id = i.offer_id
      left join public.catalog_products cp on cp.id = o.product_id where p.status <> 'annule'),
  stock as (
    select o.shop_id, count(*) filter (where o.active) actifs, count(*) filter (where o.active and coalesce((select sum(v.stock) from public.offer_variants v where v.offer_id = o.id), 0) = 0) ruptures
      from public.offers o group by o.shop_id)
  select jsonb_build_object(
    'gmv_gnf', (select coalesce(sum(subtotal_gnf), 0) from periode where status <> 'annule'),
    'colis', (select count(*) from periode where status <> 'annule'),
    'commandes', (select count(distinct order_id) from periode),
    'commission_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'platform' and kind in ('commission', 'annulation_commission', 'remboursement_partiel_commission') and created_at >= p_debut and created_at < p_fin),
    'boutiques_inscrites', (select count(*) from public.shops),
    'boutiques_ouvertes', (select count(*) from public.shops where status = 'ouverte'),
    'boutiques_actives', (select count(distinct shop_id) from periode),
    'litiges_ouverts', (select count(*) from public.disputes where created_at >= p_debut and created_at < p_fin),
    'produits', coalesce((select jsonb_agg(x order by x.gmv_gnf desc) from (select name_snapshot nom, sum(quantity)::int quantite, sum(quantity * price_gnf_snapshot)::bigint gmv_gnf from articles group by 1 order by 3 desc limit 10) x), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(x order by x.gmv_gnf desc) from (select coalesce(c.name, 'Sans catégorie') nom, sum(a.quantity)::int quantite, sum(a.quantity * a.price_gnf_snapshot)::bigint gmv_gnf
        from articles a left join public.categories c on c.id = a.category_id group by 1) x), '[]'::jsonb),
    'boutiques', coalesce((select jsonb_agg(x order by x.gmv_gnf desc) from (
        select s.name nom, s.status statut,
               count(p.id) filter (where p.status <> 'annule')::int colis,
               coalesce(sum(p.subtotal_gnf) filter (where p.status <> 'annule'), 0)::bigint gmv_gnf,
               count(p.id) filter (where p.status = 'annule')::int annules,
               count(p.id) filter (where p.status = 'annule' and p.cancelled_by = 'vendeur')::int annules_boutique,
               round(avg(extract(epoch from (p.ready_at - p.created_at)) / 60) filter (where p.ready_at is not null))::int preparation_min,
               (select count(*) from public.disputes d join public.parcels dp on dp.id = d.parcel_id where dp.shop_id = s.id and d.created_at >= p_debut and d.created_at < p_fin)::int litiges,
               coalesce(st.actifs, 0)::int produits_actifs, coalesce(st.ruptures, 0)::int ruptures,
               coalesce((select sum(l.amount_gnf) from public.ledger_entries l join public.parcels lp on lp.id = l.parcel_id where lp.shop_id = s.id and l.account = 'platform' and l.kind = 'commission' and l.created_at >= p_debut and l.created_at < p_fin), 0)::bigint commission_gnf
          from public.shops s left join periode p on p.shop_id = s.id left join stock st on st.shop_id = s.id
         group by s.id, s.name, s.status, st.actifs, st.ruptures) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- C6. Flotte et logistique : livraisons réussies et échouées, revenus et coût réel des livraisons, distance, temps, incidents,
-- performance de chaque livreur (missions, gains, espèces) et rentabilité par quartier de livraison.
create or replace function public.fn_console_logistique(p_debut timestamptz, p_fin timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb; d0 date := p_debut::date; d1 date := p_fin::date; transport bigint;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  -- Coûts de transport de Hailand sur la période : dépenses de la catégorie « transport » + usure des véhicules.
  select coalesce((select sum(montant_gnf) from public.depenses where statut = 'valide' and nature = 'charge' and categorie = 'transport' and date_dep >= d0 and date_dep < d1), 0)
       + coalesce((select round(sum(montant_gnf::numeric / (amortissement_mois * 30.4375) * greatest(0, least(d1, (date_dep + make_interval(months => amortissement_mois))::date) - greatest(d0, date_dep))))
                     from public.depenses where statut = 'valide' and nature = 'investissement' and categorie = 'transport'), 0)
    into transport;
  with remis as (select * from public.parcels where status = 'remis' and delivered_at >= p_debut and delivered_at < p_fin),
  acceptes as (select e.parcel_id, e.actor_id, e.created_at from public.delivery_events e where e.kind = 'accepte' and e.created_at >= p_debut and e.created_at < p_fin)
  select jsonb_build_object(
    'proposees', (select count(*) from public.delivery_events where kind = 'propose' and created_at >= p_debut and created_at < p_fin),
    'acceptees', (select count(*) from acceptes),
    'remises', (select count(*) from remis),
    'echouees', (select count(*) from public.parcels p where p.status = 'annule' and exists (select 1 from acceptes a where a.parcel_id = p.id)),
    'incidents', coalesce((select jsonb_object_agg(incident_kind, n) from (select incident_kind, count(*) n from public.parcels where incident_kind is not null and incident_at >= p_debut and incident_at < p_fin group by 1) x), '{}'::jsonb),
    'livraison_facturee_gnf', (select coalesce(sum(delivery_fee_gnf), 0) from remis),
    'part_livreurs_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'courier' and kind = 'gain_livreur' and created_at >= p_debut and created_at < p_fin),
    'marge_livraison_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'platform' and kind = 'marge_livraison' and created_at >= p_debut and created_at < p_fin),
    'transport_hailand_gnf', transport,
    'distance_km', (select coalesce(round(sum(distance_km)::numeric, 1), 0) from remis),
    'duree_moy_min', (select round(avg(extract(epoch from (r.delivered_at - a.created_at)) / 60))::int from remis r join public.delivery_events a on a.parcel_id = r.id and a.kind = 'accepte'),
    'livreurs', coalesce((select jsonb_agg(x order by x.remises desc) from (
        select c.full_name nom, c.status statut,
               (select count(*) from acceptes a where a.actor_id = c.user_id)::int acceptees,
               (select count(*) from remis r where r.courier_id = c.user_id)::int remises,
               (select count(*) from public.parcels p where p.status = 'annule' and exists (select 1 from acceptes a where a.parcel_id = p.id and a.actor_id = c.user_id))::int echouees,
               (select coalesce(sum(amount_gnf), 0) from public.ledger_entries l where l.account = 'courier' and l.account_id = c.user_id and l.kind = 'gain_livreur' and l.created_at >= p_debut and l.created_at < p_fin)::bigint gains_gnf,
               (select coalesce(round(sum(distance_km)::numeric, 1), 0) from remis r where r.courier_id = c.user_id) distance_km,
               (select round(avg(extract(epoch from (r.delivered_at - a.created_at)) / 60))::int from remis r join public.delivery_events a on a.parcel_id = r.id and a.kind = 'accepte' where r.courier_id = c.user_id) duree_moy_min,
               (select coalesce(sum(amount_gnf), 0) from public.ledger_entries l where l.account = 'courier_cash' and l.account_id = c.user_id and l.kind = 'especes_encaissees' and l.created_at >= p_debut and l.created_at < p_fin)::bigint especes_encaissees_gnf,
               (select coalesce(-sum(amount_gnf), 0) from public.ledger_entries l where l.account = 'courier_cash' and l.account_id = c.user_id and l.kind = 'especes_reversees' and l.created_at >= p_debut and l.created_at < p_fin)::bigint especes_reversees_gnf,
               c.cash_balance_gnf especes_en_main_gnf
          from public.couriers c where c.status = 'valide' or exists (select 1 from acceptes a where a.actor_id = c.user_id)) x), '[]'::jsonb),
    'zones', coalesce((select jsonb_agg(x order by x.livraisons desc) from (
        select coalesce(q.nom, 'Quartier inconnu') quartier, count(*)::int livraisons, round(avg(r.delivery_fee_gnf))::int frais_moyens_gnf,
               round(avg(r.distance_km)::numeric, 1) distance_moy_km,
               round(avg(extract(epoch from (r.delivered_at - a.created_at)) / 60))::int duree_moy_min,
               coalesce(sum((select l.amount_gnf from public.ledger_entries l where l.parcel_id = r.id and l.account = 'platform' and l.kind = 'marge_livraison')), 0)::bigint marge_livraison_gnf
          from remis r join public.orders o on o.id = r.order_id left join public.declarations d on d.id = o.delivery_declaration_id
          left join public.quartiers q on q.id = d.quartier_id left join public.delivery_events a on a.parcel_id = r.id and a.kind = 'accepte'
         group by 1) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- C7. Croissance et marketing : nouveaux clients, actifs, récurrents, fréquence, coût d'acquisition (CAC), valeur d'un client (LTV),
-- dépenses marketing, liens partagés (clics et commandes par réseau) et commandes par source.
create or replace function public.fn_console_croissance(p_debut timestamptz, p_fin timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb; d0 date := p_debut::date; d1 date := p_fin::date; nouveaux integer; marketing bigint; clients_total integer; commandes_total integer; contributive_totale bigint; remis_total integer;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select count(*) into nouveaux from (select buyer_id from public.orders group by buyer_id having min(created_at) >= p_debut and min(created_at) < p_fin) x;
  select coalesce(sum(montant_gnf), 0) into marketing from public.depenses where statut = 'valide' and categorie = 'marketing' and date_dep >= d0 and date_dep < d1;
  -- Valeur d'un client (LTV) depuis le début : marge contributive totale ÷ clients ; marge = commission + marge de livraison + frais de paiement (négatifs).
  select count(distinct buyer_id), count(*) into clients_total, commandes_total from public.orders;
  select coalesce(sum(amount_gnf), 0) into contributive_totale from public.ledger_entries where account = 'platform';
  select count(*) into remis_total from public.parcels where status = 'remis';
  select jsonb_build_object(
    'nouveaux_clients', nouveaux,
    'clients_actifs', (select count(distinct buyer_id) from public.orders where created_at >= p_debut and created_at < p_fin),
    'clients_recurrents', (select count(*) from (select o.buyer_id from public.orders o where o.created_at >= p_debut and o.created_at < p_fin group by o.buyer_id
                                                 having (select count(*) from public.orders o2 where o2.buyer_id = o.buyer_id and o2.created_at < p_fin) >= 2) x),
    'commandes', (select count(*) from public.orders where created_at >= p_debut and created_at < p_fin),
    'marketing_gnf', marketing,
    'cac_gnf', case when nouveaux > 0 then round(marketing::numeric / nouveaux) end,
    'clients_total', clients_total,
    'commandes_par_client', case when clients_total > 0 then round(commandes_total::numeric / clients_total, 1) end,
    'ltv_gnf', case when clients_total > 0 then round(contributive_totale::numeric / clients_total) end,
    'campagnes', coalesce((select jsonb_agg(jsonb_build_object('date', date_dep, 'libelle', libelle, 'fournisseur', fournisseur, 'montant_gnf', montant_gnf) order by date_dep desc)
        from public.depenses where statut = 'valide' and categorie = 'marketing' and date_dep >= d0 and date_dep < d1), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(x order by x.commandes desc) from (
        select s.source, (select count(*) from public.orders o where coalesce(o.source, 'application') = s.source and o.created_at >= p_debut and o.created_at < p_fin)::int commandes,
               (select coalesce(sum(o.subtotal_gnf), 0) from public.orders o where coalesce(o.source, 'application') = s.source and o.created_at >= p_debut and o.created_at < p_fin)::bigint montant_gnf,
               (select coalesce(sum(l.clicks), 0) from public.share_links l where coalesce(l.source, 'autre') = s.source)::int clics_total,
               (select coalesce(sum(l.orders_count), 0) from public.share_links l where coalesce(l.source, 'autre') = s.source)::int commandes_liens_total
          from (values ('application'), ('whatsapp'), ('tiktok'), ('facebook'), ('autre')) s(source)) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;

revoke all on function public.fn_console_commerce(timestamptz, timestamptz), public.fn_console_logistique(timestamptz, timestamptz), public.fn_console_croissance(timestamptz, timestamptz) from public, anon;
grant execute on function public.fn_console_commerce(timestamptz, timestamptz), public.fn_console_logistique(timestamptz, timestamptz), public.fn_console_croissance(timestamptz, timestamptz) to authenticated;
