-- 2026-11-29 — Lot A (HAILANDX.md §68) : la Flotte affiche le jour de livraison prévu sur chaque mission.
-- Seul ajout : le champ « delivery_date » (orders.delivery_date, §64) dans la carte des missions et la fiche mission.
-- Aucune table, aucune colonne, aucun droit ne change. Reprend à l'identique les dernières versions
-- (fn_missions_carte : 2026-10-25_flotte_batiments_exacts.sql ; fn_mission_detail : 2026-11-10_lien_adresse_correction.sql).

create or replace function public.fn_missions_carte(p_lat double precision, p_lng double precision, p_radius_km numeric default 8)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(m order by (m->>'pickup_m')::int), '[]'::jsonb) from (
    select jsonb_build_object(
      'parcel_id', p.id, 'delivery_date', o.delivery_date, 'fee_gnf', p.delivery_fee_gnf, 'distance_km', p.distance_km, 'cod_amount_gnf', p.cod_amount_gnf, 'created_at', p.created_at,
      'pickup_m', round(public.fn_haversine_m(p_lat, p_lng, st_y(sp), st_x(sp)))::int,
      'from_name', s.name, 'from_quartier', sq.nom, 'from_commune', sc.nom, 'from_level', public.fn_declaration_level(sd.id),
      'from_lat', st_y(sp), 'from_lng', st_x(sp), 'from_outline', public.fn_declaration_outline(sd.id),
      'to_quartier', bq.nom, 'to_commune', bc.nom, 'to_level', public.fn_declaration_level(bd.id),
      'to_lat', st_y(bp), 'to_lng', st_x(bp), 'to_outline', public.fn_declaration_outline(bd.id)
    ) as m
    from public.parcels p
    join public.shops s on s.id = p.shop_id
    join public.declarations sd on sd.id = s.declaration_id
    cross join lateral (select public.fn_declaration_point(sd.id) as sp) xs
    left join public.quartiers sq on sq.id = sd.quartier_id
    left join public.communes sc on sc.id = sd.commune_id
    join public.orders o on o.id = p.order_id
    join public.declarations bd on bd.id = o.delivery_declaration_id
    cross join lateral (select public.fn_declaration_point(bd.id) as bp) xb
    left join public.quartiers bq on bq.id = bd.quartier_id
    left join public.communes bc on bc.id = bd.commune_id
    where p.status = 'mission_proposee'
      and exists (select 1 from public.couriers c where c.user_id = auth.uid() and c.status = 'valide' and c.available)
      and public.fn_haversine_m(p_lat, p_lng, st_y(sp), st_x(sp)) <= least(p_radius_km, 20) * 1000
  ) t
$$;
revoke all on function public.fn_missions_carte(double precision, double precision, numeric) from public, anon;
grant execute on function public.fn_missions_carte(double precision, double precision, numeric) to authenticated;

create or replace function public.fn_mission_detail(p_parcel uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'status', p.status,
    'delivery_date', o.delivery_date,
    'fee_gnf', p.delivery_fee_gnf,
    'distance_km', p.distance_km,
    'cod_amount_gnf', p.cod_amount_gnf,
    'handover_failures', p.handover_failures,
    'pickup', jsonb_build_object(
      'name', s.name,
      'phone', coalesce(nullif(btrim(s.whatsapp), ''), su.phone::text),
      'lat', st_y(public.fn_declaration_point(sd.id)),
      'lng', st_x(public.fn_declaration_point(sd.id)),
      'quartier', sq.nom, 'commune', sc.nom, 'code', sd.hailand_code,
      'level', public.fn_declaration_level(sd.id),
      'landmark', sd.declared_landmark, 'floor', sd.location_floor, 'door', sd.location_door,
      'photo', sd.gate_photo_path, 'located_by', sd.located_by,
      'outline', public.fn_declaration_outline(sd.id)
    ),
    'dropoff', jsonb_build_object(
      'phone', o.buyer_phone,
      'lat', coalesce(p.dropoff_fix_lat, st_y(public.fn_declaration_point(bd.id))),
      'lng', coalesce(p.dropoff_fix_lng, st_x(public.fn_declaration_point(bd.id))),
      'fixed', p.dropoff_fix_lat is not null,
      'quartier', bq.nom, 'commune', bc.nom, 'code', bd.hailand_code,
      'level', public.fn_declaration_level(bd.id), 'accuracy_m', bd.gps_accuracy_m,
      'landmark', bd.declared_landmark, 'floor', bd.location_floor, 'door', bd.location_door,
      'photo', bd.gate_photo_path, 'located_by', bd.located_by,
      'outline', public.fn_declaration_outline(bd.id)
    )
  )
  from public.parcels p
  join public.shops s on s.id = p.shop_id
  join public.declarations sd on sd.id = s.declaration_id
  left join auth.users su on su.id = s.owner_id
  left join public.quartiers sq on sq.id = sd.quartier_id
  left join public.communes sc on sc.id = sd.commune_id
  join public.orders o on o.id = p.order_id
  join public.declarations bd on bd.id = o.delivery_declaration_id
  left join public.quartiers bq on bq.id = bd.quartier_id
  left join public.communes bc on bc.id = bd.commune_id
  where p.id = p_parcel and p.courier_id = auth.uid() and p.status in ('accepte', 'retire')
$$;
revoke all on function public.fn_mission_detail(uuid) from public, anon;
grant execute on function public.fn_mission_detail(uuid) to authenticated;
