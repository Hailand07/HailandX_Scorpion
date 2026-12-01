-- 2026-12-08 — HAILANDX.md §82 : plus d'étape « adresse » dans la commande (décision du fondateur, 2026-11-30).
-- Le client n'indique plus chez lui sur la vue satellite : le LIVREUR l'appelle pour les indications, la première fois seulement,
-- puis relève l'emplacement sur place (lot 2). Au moment de commander, on garde seulement un point pour orienter le livreur :
-- la position GPS du téléphone, ou le centre du quartier que le client a choisi.
--  * declarations.located_by accepte 'appel' : « point du client au moment de la commande, à guider par appel ». Comme
--    'hors_cercle' et 'a_distance', aucun rattachement à un bâtiment certifié (le déclencheur traite toute valeur ≠ 'gps').
--    Ces adresses servent à la commande et au livreur ; elles ne sont pas montrées dans « Mes adresses ».
--  * fn_delivery_quote_at : frais de livraison depuis un point (la page Paiement les montre avant toute écriture en base).
--  * fn_point_appel : crée cette adresse au moment de « Lancer la commande » — ou réutilise celle du même compte à moins de
--    100 m (ou dans le même quartier quand le client a choisi un quartier) — et renvoie son identifiant pour fn_place_order.
-- Ajouts seulement : aucune suppression de données, aucune fonction existante modifiée.

alter table public.declarations drop constraint if exists declarations_located_by_check;
alter table public.declarations add constraint declarations_located_by_check check (located_by in ('gps', 'hors_cercle', 'a_distance', 'appel'));

create or replace function public.fn_delivery_quote_at(p_lng double precision, p_lat double precision, p_offers uuid[])
returns table (shop_id uuid, shop_name text, distance_km numeric, fee_gnf integer)
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  if p_lng is null or p_lat is null or abs(p_lat) > 90 or abs(p_lng) > 180 then raise exception 'position illisible'; end if;
  return query
    select s.id, s.name, k.km, private.delivery_fee(k.km)
      from public.shops s
      join public.declarations sd on sd.id = s.declaration_id
      cross join lateral (select round((public.fn_haversine_m(st_y(coalesce(sd.anchor_point, sd.gps_point)), st_x(coalesce(sd.anchor_point, sd.gps_point)), p_lat, p_lng) / 1000.0)::numeric, 2) as km) k
     where s.id in (select o.shop_id from public.offers o where o.id = any(p_offers))
     order by s.name;
end $$;
revoke all on function public.fn_delivery_quote_at(double precision, double precision, uuid[]) from public, anon;
grant execute on function public.fn_delivery_quote_at(double precision, double precision, uuid[]) to authenticated;

create or replace function public.fn_point_appel(p_lng double precision default null, p_lat double precision default null,
  p_accuracy real default null, p_quartier text default null)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  v_lng double precision := p_lng; v_lat double precision := p_lat;
  v_id uuid;
begin
  if uid is null then raise exception 'connexion requise'; end if;
  if p_quartier is not null then
    -- Quartier choisi par le client (« Livrer dans un autre quartier ? » ou position refusée) : son centre oriente le livreur.
    select st_x(q.centroid), st_y(q.centroid) into v_lng, v_lat from public.quartiers q where q.id = p_quartier and q.centroid is not null;
    if v_lng is null then raise exception 'quartier inconnu'; end if;
    select d.id into v_id from public.declarations d
     where d.user_id = uid and d.located_by = 'appel' and d.status = 'active' and d.gps_accuracy_m is null and d.quartier_id = p_quartier
     order by d.created_at desc limit 1;
  else
    if v_lng is null or v_lat is null or abs(v_lat) > 90 or abs(v_lng) > 180 then raise exception 'position illisible'; end if;
    select d.id into v_id from public.declarations d
     where d.user_id = uid and d.located_by = 'appel' and d.status = 'active' and d.gps_accuracy_m is not null
       and public.fn_haversine_m(st_y(d.gps_point), st_x(d.gps_point), v_lat, v_lng) <= 100
     order by d.created_at desc limit 1;
  end if;
  if v_id is not null then return v_id; end if;
  insert into public.declarations (user_id, gps_point, gps_accuracy_m, located_by, detected_level, quartier_id)
  values (uid, st_setsrid(st_makepoint(v_lng, v_lat), 4326), case when p_quartier is null then greatest(coalesce(p_accuracy, 0), 1) end,
          'appel', 1, p_quartier)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.fn_point_appel(double precision, double precision, real, text) from public, anon;
grant execute on function public.fn_point_appel(double precision, double precision, real, text) to authenticated;
