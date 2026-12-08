-- Lots C11 et C12 (HAILANDX.md §104.4, demandes du fondateur, pages manuscrites du 2026-12-07). Autorisé par le fondateur le 2026-12-07.
--  C11. Carte en direct de la Console : livreurs (position, mission en cours), missions en cours (retrait → dépôt), boutiques
--       ouvertes ; et, sur demande, les domiciles des clients (visibles par les fondateurs ET les opérateurs, décision du
--       2026-12-07) — chaque affichage des domiciles est noté au journal (« domiciles_consultes »).
--  C12. Historique des trajets : choisir un livreur et un jour, rejouer son trajet (points enregistrés par Flotte, lot T1) et
--       ses missions de la journée ; chaque consultation est notée au journal (« trajet_consulte »).
-- Lecture seule. Heure de Conakry = UTC.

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
        'retrait', jsonb_build_object('lat', st_y(coalesce(sd.anchor_point, sd.gps_point)), 'lng', st_x(coalesce(sd.anchor_point, sd.gps_point))),
        'depot', jsonb_build_object('lat', coalesce(p.dropoff_fix_lat, st_y(coalesce(bd.anchor_point, bd.gps_point))), 'lng', coalesce(p.dropoff_fix_lng, st_x(coalesce(bd.anchor_point, bd.gps_point))))) order by p.created_at)
      from public.parcels p join public.shops s on s.id = p.shop_id join public.orders o on o.id = p.order_id
      left join public.declarations sd on sd.id = s.declaration_id left join public.declarations bd on bd.id = o.delivery_declaration_id
      where p.status in ('attente_vendeur', 'prepare', 'mission_proposee', 'accepte', 'retire')), '[]'::jsonb),
    'boutiques', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nom', s.name, 'vendeur', s.owner_id, 'statut', s.status,
        'lat', st_y(coalesce(d.anchor_point, d.gps_point)), 'lng', st_x(coalesce(d.anchor_point, d.gps_point))))
      from public.shops s join public.declarations d on d.id = s.declaration_id where s.status in ('ouverte', 'bientot', 'preparation')), '[]'::jsonb),
    'a', now()
  ) into r;
  return r;
end $$;

create or replace function public.fn_console_carte_domiciles()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into r from (
    select k.client, d.id adresse, coalesce(nullif(btrim(pr.full_name), ''), 'Client') nom, q.nom quartier,
           st_y(coalesce(d.anchor_point, d.gps_point)) lat, st_x(coalesce(d.anchor_point, d.gps_point)) lng, k.commandes, k.derniere
      from (select o.buyer_id client, o.delivery_declaration_id adresse, count(*)::int commandes, max(o.created_at) derniere
              from public.orders o where o.delivery_declaration_id is not null group by 1, 2 order by 4 desc limit 3000) k
      join public.declarations d on d.id = k.adresse
      left join public.profiles pr on pr.id = k.client::text left join public.quartiers q on q.id = d.quartier_id
     order by k.derniere desc) x;
  perform private.journal('domiciles_consultes', 'carte', null, jsonb_build_object('nombre', jsonb_array_length(r)));
  return r;
end $$;

create or replace function public.fn_console_trajet(p_courier uuid, p_jour date)
returns jsonb language plpgsql volatile security definer set search_path = public, private, pg_temp as $$
declare r jsonb; d0 timestamptz := p_jour::timestamptz; d1 timestamptz := (p_jour + 1)::timestamptz;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  if not exists (select 1 from public.couriers where user_id = p_courier) then raise exception 'console : livreur introuvable'; end if;
  perform private.journal('trajet_consulte', 'livreur', p_courier::text, jsonb_build_object('jour', p_jour));
  with pts as (
    select t.at, t.lat, t.lng, t.phase, t.parcel_id, t.vitesse_ms, t.precision_m,
           lag(t.lat) over w plat, lag(t.lng) over w plng, lag(t.at) over w pat
      from public.trajets_points t where t.courier_id = p_courier and t.at >= d0 and t.at < d1 window w as (order by t.at)
  )
  select jsonb_build_object(
    'livreur', (select jsonb_build_object('id', c.user_id, 'nom', c.full_name, 'vehicule', c.vehicle) from public.couriers c where c.user_id = p_courier),
    'jour', p_jour,
    'points', coalesce((select jsonb_agg(jsonb_build_array(round(lng::numeric, 6), round(lat::numeric, 6), extract(epoch from at)::bigint, phase, parcel_id) order by at) from (select * from pts order by at limit 20000) x), '[]'::jsonb),
    'resume', (select jsonb_build_object('points', count(*), 'debut', min(at), 'fin', max(at),
        -- distance : on ignore les sauts de plus de 2 km entre deux points (perte de signal) pour ne pas gonfler le total
        'distance_km', round((coalesce(sum(private.distance_m(plat, plng, lat, lng)) filter (where plat is not null and private.distance_m(plat, plng, lat, lng) < 2000), 0) / 1000)::numeric, 1),
        'en_mission_min', round(coalesce(sum(extract(epoch from (at - pat))) filter (where phase <> 'libre' and pat is not null and at - pat < interval '10 minutes'), 0) / 60)::int,
        'libre_min', round(coalesce(sum(extract(epoch from (at - pat))) filter (where phase = 'libre' and pat is not null and at - pat < interval '10 minutes'), 0) / 60)::int) from pts),
    'missions', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'code', 'HX-' || upper(left(p.id::text, 4)), 'statut', p.status, 'boutique', s.name,
        'accepte_le', (select min(e.created_at) from public.delivery_events e where e.parcel_id = p.id and e.kind = 'accepte'), 'retire_le', p.picked_up_at, 'remis_le', p.delivered_at,
        'frais_gnf', p.delivery_fee_gnf, 'distance_km', p.distance_km, 'incident', p.incident_kind,
        'retrait', jsonb_build_object('lat', st_y(coalesce(sd.anchor_point, sd.gps_point)), 'lng', st_x(coalesce(sd.anchor_point, sd.gps_point))),
        'depot', jsonb_build_object('lat', coalesce(p.dropoff_fix_lat, st_y(coalesce(bd.anchor_point, bd.gps_point))), 'lng', coalesce(p.dropoff_fix_lng, st_x(coalesce(bd.anchor_point, bd.gps_point))))) order by coalesce(p.picked_up_at, p.created_at))
      from public.parcels p join public.shops s on s.id = p.shop_id join public.orders o on o.id = p.order_id
      left join public.declarations sd on sd.id = s.declaration_id left join public.declarations bd on bd.id = o.delivery_declaration_id
      where (p.courier_id = p_courier or p.return_courier_id = p_courier)
        and (p.id in (select parcel_id from pts where parcel_id is not null)
             or exists (select 1 from public.delivery_events e where e.parcel_id = p.id and e.actor_id = p_courier and e.created_at >= d0 and e.created_at < d1))), '[]'::jsonb),
    'jours', coalesce((select jsonb_agg(j order by j desc) from (select distinct t.at::date j from public.trajets_points t where t.courier_id = p_courier order by 1 desc limit 90) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;

revoke all on function public.fn_console_carte(), public.fn_console_carte_domiciles(), public.fn_console_trajet(uuid, date) from public, anon;
grant execute on function public.fn_console_carte(), public.fn_console_carte_domiciles(), public.fn_console_trajet(uuid, date) to authenticated;
