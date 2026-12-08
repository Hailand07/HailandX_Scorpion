-- Refonte de la Console, lot R3 (HAILANDX.md §105.3) : colis en direct, étape par étape, et fiche de chaque colis.
-- Accord du fondateur le 2026-12-08 (lots R1–R6). Lecture seule : 2 fonctions, aucune table, aucune donnée modifiée.
begin;

-- Colis en cours (et terminés aujourd'hui), avec l'heure d'entrée dans l'étape actuelle. L'urgence est calculée dans la Console.
create or replace function public.fn_console_colis_direct() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  return jsonb_build_object(
    'colis', coalesce((select jsonb_agg(x order by x->>'etape_depuis') from (
      select jsonb_build_object(
        'id', p.id, 'code', upper(left(replace(p.id::text, '-', ''), 6)), 'status', p.status,
        'boutique', s.name, 'shop_id', s.id, 'livreur', c.full_name, 'courier_id', p.courier_id,
        'quartier', q.nom, 'commune', cm.nom, 'montant_gnf', p.subtotal_gnf, 'especes_gnf', p.cod_amount_gnf,
        'incident', p.incident_kind, 'cree_le', p.created_at,
        'etape_depuis', case p.status
            when 'attente_vendeur' then p.created_at
            when 'prepare' then coalesce(p.ready_at, p.created_at)
            when 'mission_proposee' then coalesce((select max(e.created_at) from public.delivery_events e where e.parcel_id = p.id and e.kind = 'propose'), p.ready_at, p.created_at)
            when 'accepte' then coalesce((select max(e.created_at) from public.delivery_events e where e.parcel_id = p.id and e.kind = 'accepte'), p.ready_at, p.created_at)
            when 'retire' then coalesce(p.picked_up_at, p.created_at)
            when 'litige' then coalesce((select max(d.created_at) from public.disputes d where d.parcel_id = p.id), p.delivered_at, p.created_at)
            else coalesce(p.delivered_at, p.created_at) end) x
      from public.parcels p
      join public.shops s on s.id = p.shop_id
      join public.orders o on o.id = p.order_id
      left join public.couriers c on c.user_id = p.courier_id
      left join public.declarations d on d.id = o.delivery_declaration_id
      left join public.quartiers q on q.id = d.quartier_id
      left join public.communes cm on cm.id = d.commune_id
      where p.status in ('attente_vendeur', 'prepare', 'mission_proposee', 'accepte', 'retire', 'litige')
      limit 500) t), '[]'::jsonb),
    'remis_aujourdhui', (select count(*) from public.parcels where status = 'remis' and delivered_at >= current_date),
    'annules_aujourdhui', (select count(*) from public.parcels p where p.status = 'annule'
                            and exists (select 1 from public.delivery_events e where e.parcel_id = p.id and e.kind = 'annule' and e.created_at >= current_date)),
    'duree_moyenne_min', (select round(avg(extract(epoch from (delivered_at - created_at)) / 60)) from public.parcels where status = 'remis' and delivered_at >= current_date)
  );
end $$;

-- Fiche d'un colis : qui, quoi, où, l'historique étape par étape, l'incident ou le litige éventuel.
create or replace function public.fn_console_colis_fiche(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  select jsonb_build_object(
    'id', p.id, 'code', upper(left(replace(p.id::text, '-', ''), 6)), 'status', p.status, 'cree_le', p.created_at, 'pret_le', p.ready_at,
    'retire_le', p.picked_up_at, 'remis_le', p.delivered_at, 'montant_gnf', p.subtotal_gnf, 'livraison_gnf', p.delivery_fee_gnf,
    'especes_gnf', p.cod_amount_gnf, 'distance_km', p.distance_km, 'paiement', o.payment_method, 'paiement_statut', o.payment_status,
    'annulation', case when p.status = 'annule' then jsonb_build_object('motif', p.cancel_reason, 'par', p.cancelled_by) end,
    'incident', case when p.incident_kind is not null then jsonb_build_object('sorte', p.incident_kind, 'note', p.incident_note, 'le', p.incident_at) end,
    'boutique', jsonb_build_object('id', s.id, 'nom', s.name, 'telephone', coalesce(nullif(s.whatsapp, ''), so.phone), 'proprietaire', s.owner_id),
    'client', jsonb_build_object('id', o.buyer_id, 'nom', coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Client'), 'telephone', o.buyer_phone),
    'livreur', case when p.courier_id is not null then jsonb_build_object('id', p.courier_id, 'nom', c.full_name, 'telephone', c.phone, 'vehicule', c.vehicle) end,
    'adresse', jsonb_build_object('code', d.hailand_code, 'quartier', q.nom, 'commune', cm.nom, 'repere', d.declared_landmark),
    'articles', coalesce((select jsonb_agg(jsonb_build_object('nom', i.name_snapshot, 'variante', i.variant_label, 'quantite', i.quantity, 'prix_gnf', i.price_gnf_snapshot) order by i.name_snapshot)
                 from public.order_items i where i.parcel_id = p.id), '[]'::jsonb),
    'etapes', coalesce((select jsonb_agg(jsonb_build_object('sorte', e.kind, 'le', e.created_at,
                   'par', case when e.actor_id is null then 'Hailand' when e.actor_id = p.courier_id or exists (select 1 from public.couriers k where k.user_id = e.actor_id) then 'livreur'
                               when e.actor_id = s.owner_id then 'vendeur' when e.actor_id = o.buyer_id then 'client'
                               when exists (select 1 from public.agents a where a.id = e.actor_id) then 'équipe' else 'Hailand' end,
                   'photo', e.photo_path is not null) order by e.created_at, e.id)
                 from public.delivery_events e where e.parcel_id = p.id), '[]'::jsonb),
    'litige', (select jsonb_build_object('id', dp.id, 'motif', dp.reason, 'statut', dp.status, 'le', dp.created_at) from public.disputes dp where dp.parcel_id = p.id order by dp.created_at desc limit 1)
  ) into r
  from public.parcels p
  join public.shops s on s.id = p.shop_id
  join public.orders o on o.id = p.order_id
  left join auth.users so on so.id = s.owner_id
  left join auth.users u on u.id = o.buyer_id
  left join public.couriers c on c.user_id = p.courier_id
  left join public.declarations d on d.id = o.delivery_declaration_id
  left join public.quartiers q on q.id = d.quartier_id
  left join public.communes cm on cm.id = d.commune_id
  where p.id = p_id;
  if r is null then raise exception 'colis introuvable'; end if;
  return r;
end $$;

revoke all on function public.fn_console_colis_direct(), public.fn_console_colis_fiche(uuid) from public, anon;
grant execute on function public.fn_console_colis_direct(), public.fn_console_colis_fiche(uuid) to authenticated;

commit;
