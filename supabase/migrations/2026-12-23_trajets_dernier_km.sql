-- Lots T1 et DK1 (HAILANDX.md §104.6) : enregistrer les trajets des livreurs pendant le service, et collecter le « dernier kilomètre »
-- (le chemin entre la fin de la route Mapbox et la porte du client). Autorisé par le fondateur le 2026-12-07 (toutes les migrations du
-- plan §104). Décisions : trajets et chemins gardés pour toujours ; Flotte collecte, seul HailandMap certifie (lot DK2).

-- Distance en mètres entre deux points (formule de haversine, sans PostGIS : la même partout, testable hors Supabase).
create or replace function private.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = pg_temp as $$
  select 2 * 6371000 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- T1. Points de trajet d'un livreur en service. Écrits seulement par fn_trajet_points ; lus par le livreur (les siens) et l'équipe.
create table if not exists public.trajets_points (
  id bigint generated always as identity primary key,
  courier_id uuid not null references public.couriers (user_id) on delete cascade,
  parcel_id uuid references public.parcels (id) on delete set null,
  phase text not null check (phase in ('libre', 'vers_retrait', 'vers_client')),
  at timestamptz not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  precision_m real,
  vitesse_ms real,
  cap real,
  recu_le timestamptz not null default now(),
  unique (courier_id, at)
);
create index if not exists trajets_points_parcel on public.trajets_points (parcel_id, at) where parcel_id is not null;
comment on table public.trajets_points is 'Trajets des livreurs pendant leur service (Flotte, lot T1, HAILANDX.md §104.6) : un point toutes les quelques secondes en mission, plus espacé hors mission. Gardés pour toujours (décision du fondateur).';
alter table public.trajets_points enable row level security;
create policy trajets_lecture on public.trajets_points for select to authenticated using (courier_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.trajets_points from anon, authenticated;

create or replace function public.fn_trajet_points(p_points jsonb)
returns integer language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); n integer;
begin
  if uid is null or not exists (select 1 from public.couriers where user_id = uid and status = 'valide') then
    raise exception 'trajet : réservé aux livreurs validés';
  end if;
  if jsonb_typeof(p_points) <> 'array' or jsonb_array_length(p_points) > 500 then raise exception 'trajet : 500 points au plus par envoi'; end if;
  with pts as (
    select (x->>'at')::timestamptz at, (x->>'lat')::double precision lat, (x->>'lng')::double precision lng,
           nullif(x->>'acc', '')::real acc, nullif(x->>'v', '')::real v, nullif(x->>'cap', '')::real cap,
           coalesce(x->>'phase', 'libre') phase, nullif(x->>'colis', '')::uuid colis
      from jsonb_array_elements(p_points) x
  ), ok as (
    insert into public.trajets_points (courier_id, parcel_id, phase, at, lat, lng, precision_m, vitesse_ms, cap)
    select uid,
           -- un colis n'est gardé que s'il est (ou a été) confié à ce livreur
           case when p.colis is not null and exists (select 1 from public.parcels c where c.id = p.colis and (c.courier_id = uid or c.return_courier_id = uid
                  or exists (select 1 from public.delivery_events e where e.parcel_id = c.id and e.actor_id = uid))) then p.colis end,
           case when p.phase in ('libre', 'vers_retrait', 'vers_client') then p.phase else 'libre' end,
           p.at, p.lat, p.lng, p.acc, p.v, p.cap
      from pts p
     where p.at between now() - interval '7 days' and now() + interval '5 minutes'
       and p.lat between -90 and 90 and p.lng between -180 and 180
    on conflict (courier_id, at) do nothing
    returning 1
  )
  select count(*) into n from ok;
  return n;
end $$;
revoke all on function public.fn_trajet_points(jsonb) from public, anon;
grant execute on function public.fn_trajet_points(jsonb) to authenticated;

-- DK1. Chemins du dernier kilomètre : de la fin de la route Mapbox à la porte, collectés à chaque remise, vérifiés dans HailandMap (DK2).
create table if not exists public.chemins_dernier_km (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid unique references public.parcels (id) on delete set null,
  courier_id uuid references public.couriers (user_id) on delete set null,
  declaration_id uuid references public.declarations (id) on delete set null,
  building_id text,
  fin_route_lat double precision not null,
  fin_route_lng double precision not null,
  porte_lat double precision not null,
  porte_lng double precision not null,
  points jsonb not null,
  nb_points integer not null,
  longueur_m integer not null,
  precision_moy_m real,
  statut text not null default 'a_verifier' check (statut in ('a_verifier', 'bord_de_route', 'certifie', 'rejete')),
  note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists chemins_dernier_km_declaration on public.chemins_dernier_km (declaration_id);
create index if not exists chemins_dernier_km_statut on public.chemins_dernier_km (statut, created_at);
comment on table public.chemins_dernier_km is 'Dernier kilomètre (lots DK1 à DK3, HAILANDX.md §104.6) : chemin du livreur entre la fin de la route Mapbox et la porte du client, collecté par Flotte à la remise, vérifié et certifié dans HailandMap. Gardé pour toujours.';
alter table public.chemins_dernier_km enable row level security;
create policy chemins_lecture on public.chemins_dernier_km for select to authenticated using (public.is_admin() or public.is_agent());
revoke insert, update, delete on public.chemins_dernier_km from anon, authenticated;

-- Calcule et enregistre le chemin d'un colis que le livreur vient de remettre. `p_fin_*` : dernier point de l'itinéraire Mapbox vers
-- le client (là où la route s'arrête pour Mapbox). Le chemin = les points de la phase « vers le client » à partir du point le plus proche
-- de cette fin de route dans le DERNIER passage à moins de 30 m (à défaut, du point le plus proche s'il est à moins de 80 m), jusqu'au dernier point.
-- Moins de 15 m parcourus : la porte est au bord de la route (statut « bord_de_route », utile aussi à HailandMap).
create or replace function public.fn_dernier_km(p_parcel uuid, p_fin_lat double precision, p_fin_lng double precision)
returns text language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); p public.parcels; o public.orders; debut bigint; pts jsonb; nb integer; long double precision; prec real; dern record; decl uuid; bat text;
begin
  select * into p from public.parcels where id = p_parcel;
  if not found or p.courier_id is distinct from uid then raise exception 'dernier kilomètre : colis introuvable'; end if;
  if p.status <> 'remis' then raise exception 'dernier kilomètre : le colis n''est pas encore remis'; end if;
  if exists (select 1 from public.chemins_dernier_km where parcel_id = p_parcel) then return 'deja'; end if;
  if p_fin_lat is null or p_fin_lng is null then return 'sans_route'; end if;

  -- Dernier passage près de la fin de route : le dernier bloc continu de points à moins de 30 m, et dans ce bloc le point le plus
  -- proche (les premiers mètres de la ruelle sont souvent eux aussi à moins de 30 m). Sinon, le point le plus proche s'il est à moins de 80 m.
  with t as (
    select id, at, private.distance_m(lat, lng, p_fin_lat, p_fin_lng) d, row_number() over (order by at) rn
      from public.trajets_points where parcel_id = p_parcel and phase = 'vers_client' and courier_id = uid
  ), bornes as (
    select max(rn) filter (where d <= 30) fin_bloc from t
  ), debut_bloc as (
    select coalesce((select max(rn) from t, bornes where d > 30 and rn < bornes.fin_bloc), 0) + 1 rn0, fin_bloc from bornes
  )
  select t.id into debut from t, debut_bloc where t.rn between debut_bloc.rn0 and debut_bloc.fin_bloc order by t.d, t.at desc limit 1;
  if debut is null then
    select id into debut from public.trajets_points
     where parcel_id = p_parcel and phase = 'vers_client' and courier_id = uid and private.distance_m(lat, lng, p_fin_lat, p_fin_lng) <= 80
     order by private.distance_m(lat, lng, p_fin_lat, p_fin_lng), at desc limit 1;
  end if;
  if debut is null then return 'sans_trajet'; end if;

  with suite as (
    select t.lat, t.lng, t.at, t.precision_m, lag(t.lat) over w plat, lag(t.lng) over w plng
      from public.trajets_points t
     where t.parcel_id = p_parcel and t.phase = 'vers_client' and t.courier_id = uid and t.at >= (select at from public.trajets_points where id = debut)
    window w as (order by t.at)
  )
  select jsonb_agg(jsonb_build_array(round(lng::numeric, 7), round(lat::numeric, 7), extract(epoch from at)::bigint, round(coalesce(precision_m, 0)::numeric, 1)) order by at),
         count(*), coalesce(sum(case when plat is null then 0 else private.distance_m(plat, plng, lat, lng) end), 0), avg(precision_m)
    into pts, nb, long, prec from suite;
  select lat, lng into dern from public.trajets_points
   where parcel_id = p_parcel and phase = 'vers_client' and courier_id = uid order by at desc limit 1;

  select * into o from public.orders where id = p.order_id;
  decl := o.delivery_declaration_id;
  select d.certified_building_id into bat from public.declarations d where d.id = decl;

  insert into public.chemins_dernier_km (parcel_id, courier_id, declaration_id, building_id, fin_route_lat, fin_route_lng, porte_lat, porte_lng,
                                         points, nb_points, longueur_m, precision_moy_m, statut)
  values (p_parcel, uid, decl, bat, p_fin_lat, p_fin_lng, dern.lat, dern.lng, pts, nb, round(long)::integer, prec,
          case when long < 15 then 'bord_de_route' else 'a_verifier' end)
  on conflict (parcel_id) do nothing;
  return case when long < 15 then 'bord_de_route' else 'a_verifier' end;
end $$;
revoke all on function public.fn_dernier_km(uuid, double precision, double precision) from public, anon;
grant execute on function public.fn_dernier_km(uuid, double precision, double precision) to authenticated;

-- Droits par défaut de Supabase : ni vidage (TRUNCATE ignore la sécurité par ligne), ni lecture pour les visiteurs non connectés.
revoke truncate, references, trigger on public.trajets_points, public.chemins_dernier_km from anon, authenticated;
revoke select on public.trajets_points, public.chemins_dernier_km from anon;
