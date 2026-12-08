-- Suivi du livreur en temps réel (HAILANDX.md §106.2, accord du fondateur le 2026-12-08) :
-- 1) l'itinéraire exact du livreur est publié dans la base, le client affiche celui-là ;
-- 2) canal temps réel privé par colis (Supabase Realtime, « suivi:<colis> ») : seul le livreur du colis y diffuse,
--    seul l'acheteur du colis l'écoute ;
-- 3) une lecture unique pour le client (fn_parcel_suivi), avec l'itinéraire et sa durée (heure d'arrivée sur le vrai trajet).
-- Aucune donnée existante modifiée.
begin;

create table if not exists public.itineraires_live (
  -- Pas de clé étrangère vers parcels (la remise à zéro des comptes vide parcels) : l'effacement suit les changements d'étape du colis.
  parcel_id uuid primary key,
  courier_id uuid not null,
  phase text not null check (phase in ('vers_retrait', 'vers_client')),
  coords jsonb not null check (jsonb_typeof(coords) = 'array' and jsonb_array_length(coords) between 2 and 4000),
  distance_m integer not null check (distance_m >= 0),
  duree_s integer not null check (duree_s >= 0),
  updated_at timestamptz not null default now()
);
alter table public.itineraires_live enable row level security;
revoke all on public.itineraires_live from anon, authenticated;

-- Le livreur publie l'itinéraire qu'il suit (à chaque calcul ou recalcul). Seulement pour SON colis en cours.
create or replace function public.fn_itineraire_publier(p_parcel uuid, p_coords jsonb, p_distance integer, p_duree integer) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.parcels;
begin
  select * into p from public.parcels where id = p_parcel;
  if not found or p.courier_id is distinct from auth.uid() or p.status not in ('accepte', 'retire') then raise exception 'itinéraire : mission introuvable'; end if;
  if p_coords is null or jsonb_typeof(p_coords) <> 'array' or jsonb_array_length(p_coords) not between 2 and 4000 then raise exception 'itinéraire : tracé illisible'; end if;
  insert into public.itineraires_live (parcel_id, courier_id, phase, coords, distance_m, duree_s, updated_at)
  values (p_parcel, auth.uid(), case when p.status = 'retire' then 'vers_client' else 'vers_retrait' end, p_coords, greatest(0, coalesce(p_distance, 0)), greatest(0, coalesce(p_duree, 0)), now())
  on conflict (parcel_id) do update set courier_id = excluded.courier_id, phase = excluded.phase, coords = excluded.coords,
    distance_m = excluded.distance_m, duree_s = excluded.duree_s, updated_at = now();
end $$;

-- Mission rendue, annulée, remise, colis retiré (changement d'étape) ou autre livreur : l'itinéraire publié est effacé aussitôt.
create or replace function private.itineraire_efface() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status is distinct from old.status or new.courier_id is distinct from old.courier_id then
    delete from public.itineraires_live where parcel_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists parcels_itineraire_efface on public.parcels;
create trigger parcels_itineraire_efface after update of status, courier_id on public.parcels
  for each row execute function private.itineraire_efface();

-- Lecture du suivi par l'acheteur : étape, adresses, position du livreur (colis en main, moins de 10 min), itinéraire publié.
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
    'itineraire', case when p.status = 'retire' and i.phase = 'vers_client' then jsonb_build_object('coords', i.coords, 'distance_m', i.distance_m, 'duree_s', i.duree_s, 'le', i.updated_at) end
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

-- Canal temps réel « suivi:<colis> » : qui peut écouter (l'acheteur) et qui peut diffuser (le livreur du colis en cours).
create or replace function public.fn_suivi_peut_ecouter(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.parcels p join public.orders o on o.id = p.order_id
    where p_topic = 'suivi:' || p.id::text and o.buyer_id = auth.uid())
$$;
create or replace function public.fn_suivi_peut_diffuser(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.parcels p
    where p_topic = 'suivi:' || p.id::text and p.courier_id = auth.uid() and p.status in ('accepte', 'retire'))
$$;

do $$ begin
  if to_regclass('realtime.messages') is not null then
    if not exists (select 1 from pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname = 'suivi_ecoute_acheteur') then
      execute $p$create policy suivi_ecoute_acheteur on realtime.messages for select to authenticated
        using (realtime.messages.extension = 'broadcast' and public.fn_suivi_peut_ecouter((select realtime.topic())))$p$;
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname = 'suivi_diffusion_livreur') then
      execute $p$create policy suivi_diffusion_livreur on realtime.messages for insert to authenticated
        with check (realtime.messages.extension = 'broadcast' and public.fn_suivi_peut_diffuser((select realtime.topic())))$p$;
    end if;
  end if;
end $$;

revoke all on function public.fn_itineraire_publier(uuid, jsonb, integer, integer), public.fn_parcel_suivi(uuid), public.fn_suivi_peut_ecouter(text), public.fn_suivi_peut_diffuser(text) from public, anon;
grant execute on function public.fn_itineraire_publier(uuid, jsonb, integer, integer), public.fn_parcel_suivi(uuid), public.fn_suivi_peut_ecouter(text), public.fn_suivi_peut_diffuser(text) to authenticated;

commit;
