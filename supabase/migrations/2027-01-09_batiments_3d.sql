-- 2027-01-09 — HAILANDX.md §107 : bâtiments enregistrés en 3D (demande du fondateur, 2026-12-08).
-- Les bâtiments de retrait et de dépôt (niveau 2 ou 3) sont dessinés en volume (verre lumineux, un trait par étage) dans Flotte,
-- le suivi du client, la carte en direct de la Console et la 3ᵉ vue de chaque adresse (« Bâtiment 3D »).
-- 1) fn_declaration_outline : le contour GeoJSON porte aussi « niveaux » (nombre d'étages du bâtiment certifié, 1 par défaut) ;
--    membre étranger au sens de GeoJSON, ignoré par les lecteurs qui ne le connaissent pas (Mapbox, test « dans le bâtiment »).
-- 2) fn_mes_adresses : + « contour » de chaque adresse (même lecture que Flotte).
-- 3) fn_parcel_suivi : + « shop_contour » et « dest_contour » (la boutique et le bâtiment de l'acheteur).
-- 4) fn_console_carte : + « contour » du retrait, du dépôt et des boutiques.
-- Lectures seulement : aucune donnée existante n'est modifiée.
-- APPLIQUÉE EN PRODUCTION le 2026-12-09 (accord du fondateur) ; vérifiée (fonctions, droits, contours avec « niveaux »).
begin;

create or replace function public.fn_declaration_outline(p_declaration uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select case when g.geo is null then null else g.geo || jsonb_build_object('niveaux', greatest(1, least(60, coalesce(g.niveaux, 1)))) end
  from (select st_asgeojson(coalesce(b.geom_pg, d.osm_polygon_geom))::jsonb as geo, b.floor_count as niveaux
          from public.declarations d left join public.buildings b on b.id = d.certified_building_id
         where d.id = p_declaration) g
$$;
revoke all on function public.fn_declaration_outline(uuid) from public, anon, authenticated;

-- Le type renvoyé change (nouvelle colonne) : la fonction est recréée.
drop function if exists public.fn_mes_adresses();
create function public.fn_mes_adresses()
returns table (id uuid, label text, landmark text, floor text, door text, hailand_code text, quartier text, commune text, level integer,
  lat double precision, lng double precision, facade_photo text, relevee boolean, temporary_until timestamptz, created_at timestamptz, contour jsonb)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'connexion requise'; end if;
  return query
    select d.id, d.declared_label, d.declared_landmark, d.location_floor, d.location_door, d.hailand_code, q.nom, c.nom,
           public.fn_declaration_level(d.id),
           st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)),
           f.facade_photo, f.id is not null, d.temporary_until, d.created_at, public.fn_declaration_outline(d.id)
      from public.declarations d
      left join public.quartiers q on q.id = d.quartier_id
      left join public.communes c on c.id = coalesce(d.commune_id, q.commune_id)
      left join lateral (select s.id, s.facade_photo from public.field_surveys s
                          where s.address_id = d.id and s.client_id = uid and s.status = 'accepte'
                          order by s.decided_at desc limit 1) f on true
     where d.user_id = uid and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
       and (d.temporary_until is null or d.temporary_until > now())
     order by d.created_at desc;
end $$;
revoke all on function public.fn_mes_adresses() from public, anon;
grant execute on function public.fn_mes_adresses() to authenticated;

create or replace function public.fn_parcel_suivi(p_parcel uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  select jsonb_build_object(
    'status', p.status,
    'shop_lng', st_x(coalesce(sd.anchor_point, sd.gps_point)), 'shop_lat', st_y(coalesce(sd.anchor_point, sd.gps_point)),
    'dest_lng', coalesce(p.dropoff_fix_lng, st_x(coalesce(dd.anchor_point, dd.gps_point))), 'dest_lat', coalesce(p.dropoff_fix_lat, st_y(coalesce(dd.anchor_point, dd.gps_point))),
    'courier_lng', case when p.status = 'retire' and c.last_seen_at > now() - interval '10 minutes' then c.last_lng end,
    'courier_lat', case when p.status = 'retire' and c.last_seen_at > now() - interval '10 minutes' then c.last_lat end,
    'courier_seen_at', case when p.status = 'retire' and c.last_seen_at > now() - interval '10 minutes' then c.last_seen_at end,
    'itineraire', case when p.status = 'retire' and i.phase = 'vers_client' then jsonb_build_object('coords', i.coords, 'distance_m', i.distance_m, 'duree_s', i.duree_s, 'le', i.updated_at) end,
    'shop_contour', case when sd.id is not null then public.fn_declaration_outline(sd.id) end,
    'dest_contour', public.fn_declaration_outline(dd.id)
  ) into r
  from public.parcels p
  join public.orders o on o.id = p.order_id
  join public.shops s on s.id = p.shop_id
  left join public.declarations sd on sd.id = s.declaration_id
  join public.declarations dd on dd.id = o.delivery_declaration_id
  left join public.couriers c on c.user_id = p.courier_id
  left join public.itineraires_live i on i.parcel_id = p.id
  where p.id = p_parcel and o.buyer_id = auth.uid();
  return r;
end $$;

create or replace function public.fn_console_carte()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select jsonb_build_object(
    'livreurs', coalesce((select jsonb_agg(jsonb_build_object('id', c.user_id, 'nom', c.full_name, 'lat', c.last_lat, 'lng', c.last_lng, 'vu_le', c.last_seen_at,
        'disponible', c.available, 'vehicule', c.vehicle, 'especes_gnf', c.cash_balance_gnf,
        'mission', (select jsonb_build_object('id', p.id, 'statut', p.status) from public.parcels p where p.courier_id = c.user_id and p.status in ('accepte', 'retire') order by p.created_at desc limit 1)))
      from public.couriers c where c.status = 'valide' and c.last_lat is not null), '[]'::jsonb),
    'missions', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'statut', p.status, 'livreur', p.courier_id, 'boutique', s.name, 'cree_le', p.created_at,
        'retrait', jsonb_build_object('lat', st_y(coalesce(sd.anchor_point, sd.gps_point)), 'lng', st_x(coalesce(sd.anchor_point, sd.gps_point)), 'contour', case when sd.id is not null then public.fn_declaration_outline(sd.id) end),
        'depot', jsonb_build_object('lat', coalesce(p.dropoff_fix_lat, st_y(coalesce(bd.anchor_point, bd.gps_point))), 'lng', coalesce(p.dropoff_fix_lng, st_x(coalesce(bd.anchor_point, bd.gps_point))), 'contour', case when bd.id is not null then public.fn_declaration_outline(bd.id) end)) order by p.created_at)
      from public.parcels p join public.shops s on s.id = p.shop_id join public.orders o on o.id = p.order_id
      left join public.declarations sd on sd.id = s.declaration_id left join public.declarations bd on bd.id = o.delivery_declaration_id
      where p.status in ('attente_vendeur', 'prepare', 'mission_proposee', 'accepte', 'retire')), '[]'::jsonb),
    'boutiques', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nom', s.name, 'vendeur', s.owner_id, 'statut', s.status,
        'lat', st_y(coalesce(d.anchor_point, d.gps_point)), 'lng', st_x(coalesce(d.anchor_point, d.gps_point)), 'contour', public.fn_declaration_outline(d.id)))
      from public.shops s join public.declarations d on d.id = s.declaration_id where s.status in ('ouverte', 'bientot', 'preparation')), '[]'::jsonb),
    'a', now()
  ) into r;
  return r;
end $$;

commit;
