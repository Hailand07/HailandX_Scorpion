-- 2026-11-30 — Lot B (HAILANDX.md §69) : adresse placée sur la carte par un client qui n'y est pas.
-- Le client donne le numéro d'une personne joignable à cet endroit (un proche) : le livreur l'appelle pour trouver la porte.
--  * declarations.contact_phone : numéro d'une personne sur place (facultatif ; demandé quand l'adresse est montrée à distance).
--    Lu par le propriétaire de l'adresse (règles existantes de la table) et par le livreur de la mission (fn_mission_detail).
--  * fn_mission_detail : ajoute « contact_phone » à l'arrêt de dépôt. Reprend à l'identique 2026-11-29_missions_jour_livraison.sql.
-- Aucune suppression, aucun droit modifié.

alter table public.declarations add column if not exists contact_phone text
  check (contact_phone is null or contact_phone ~ '^\+?[0-9]{8,15}$');
comment on column public.declarations.contact_phone is 'Numéro d''une personne joignable à cette adresse (proche), donné par un client qui place son adresse sur la carte sans y être (HAILANDX §69). Montré au livreur de la mission.';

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
      'contact_phone', bd.contact_phone,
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
