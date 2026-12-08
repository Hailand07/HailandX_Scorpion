-- Lots DK2 et DK3 (HAILANDX.md §104.6, pages manuscrites du fondateur, 2026-12-07). Autorisé par le fondateur le 2026-12-07.
--  DK2. HailandMap vérifie les chemins du dernier kilomètre collectés par Flotte (lot DK1) : l'agent les voit (avec les autres
--       passages vers la même adresse), les AFFINE (points imprécis retirés, tracé simplifié — le chemin brut reste intact) et les
--       CERTIFIE, les REJETTE (motif) ou les classe « porte au bord de la route ». Flotte collecte, seul HailandMap certifie.
--  DK3. Le chemin certifié le plus récent d'une adresse est relu pour la livraison suivante : le livreur (et le client qui suit
--       son colis) voient l'itinéraire Mapbox, puis le chemin Hailand en pointillé jusqu'à la porte.

alter table public.chemins_dernier_km add column if not exists points_certifies jsonb;
alter table public.chemins_dernier_km add column if not exists longueur_certifiee_m integer;
comment on column public.chemins_dernier_km.points_certifies is 'Chemin affiné et certifié dans HailandMap (lot DK2) : [[lng, lat], …] ; le chemin brut (points) n''est jamais modifié.';
comment on column public.chemins_dernier_km.longueur_certifiee_m is 'Longueur du chemin certifié, en mètres.';
create index if not exists chemins_dernier_km_certifies on public.chemins_dernier_km (declaration_id, decided_at desc) where statut = 'certifie';

-- Liste pour HailandMap : un état, avec l'adresse, le livreur, et les autres passages vers la même adresse (superposition).
create or replace function public.fn_chemins(p_statut text default 'a_verifier')
returns table (id uuid, created_at timestamptz, statut text, courier_name text, adresse text, quartier text, building_id text, declaration_id uuid,
  fin_route_lat double precision, fin_route_lng double precision, porte_lat double precision, porte_lng double precision,
  points jsonb, nb_points integer, longueur_m integer, precision_moy_m real, note text, decided_at timestamptz,
  points_certifies jsonb, longueur_certifiee_m integer, passages integer, autres jsonb)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_agent() or public.is_admin()) then raise exception 'RESERVE_AUX_AGENTS' using errcode = '42501'; end if;
  return query
    select k.id, k.created_at, k.statut, c.full_name, coalesce(nullif(btrim(d.declared_label), ''), d.hailand_code), q.nom, k.building_id, k.declaration_id,
           k.fin_route_lat, k.fin_route_lng, k.porte_lat, k.porte_lng, k.points, k.nb_points, k.longueur_m, k.precision_moy_m, k.note, k.decided_at,
           k.points_certifies, k.longueur_certifiee_m,
           (select count(*)::int from public.chemins_dernier_km x where x.declaration_id = k.declaration_id and x.statut <> 'rejete'),
           coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'statut', x.statut, 'points', coalesce(x.points_certifies, x.points)) order by x.created_at desc)
                       from (select * from public.chemins_dernier_km x where x.declaration_id = k.declaration_id and x.id <> k.id and x.statut <> 'rejete' order by x.created_at desc limit 10) x), '[]'::jsonb)
      from public.chemins_dernier_km k
      left join public.couriers c on c.user_id = k.courier_id
      left join public.declarations d on d.id = k.declaration_id
      left join public.quartiers q on q.id = d.quartier_id
     where p_statut is null or k.statut = p_statut
     order by k.created_at desc
     limit 200;
end $$;

-- Décision d'un agent. p_points (certification seulement) : le chemin affiné [[lng, lat], …] ; à défaut, le chemin brut.
create or replace function public.fn_chemin_decider(p_id uuid, p_statut text, p_points jsonb default null, p_note text default null)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare k public.chemins_dernier_km; pts jsonb; long double precision := 0; i integer;
begin
  if not (public.is_agent() or public.is_admin()) then raise exception 'RESERVE_AUX_AGENTS' using errcode = '42501'; end if;
  if p_statut not in ('certifie', 'rejete', 'bord_de_route') then raise exception 'chemin : décision inconnue'; end if;
  select * into k from public.chemins_dernier_km where id = p_id for update;
  if not found then raise exception 'chemin : introuvable'; end if;
  if k.statut not in ('a_verifier', 'bord_de_route') then raise exception 'chemin : déjà traité'; end if;
  if p_statut = 'rejete' and length(btrim(coalesce(p_note, ''))) < 10 then raise exception 'MOTIF_DE_REFUS'; end if;
  if p_statut = 'certifie' then
    pts := coalesce(p_points, (select jsonb_agg(jsonb_build_array(e->0, e->1)) from jsonb_array_elements(k.points) e));
    if jsonb_typeof(pts) <> 'array' or jsonb_array_length(pts) < 2 then raise exception 'chemin : il faut au moins deux points'; end if;
    for i in 1 .. jsonb_array_length(pts) - 1 loop
      long := long + private.distance_m((pts->(i - 1)->>1)::float8, (pts->(i - 1)->>0)::float8, (pts->i->>1)::float8, (pts->i->>0)::float8);
    end loop;
    -- Garde-fou : un chemin affiné ne s'écarte pas du chemin brut (il ne peut pas être plus de 1,5 fois plus long, ni partir ailleurs).
    if long > greatest(k.longueur_m * 1.5, k.longueur_m + 30) then raise exception 'chemin : le tracé affiné est bien plus long que le chemin parcouru'; end if;
    if private.distance_m((pts->-1->>1)::float8, (pts->-1->>0)::float8, k.porte_lat, k.porte_lng) > 40 then raise exception 'chemin : le tracé affiné doit finir à la porte'; end if;
    update public.chemins_dernier_km set statut = 'certifie', points_certifies = pts, longueur_certifiee_m = round(long)::int, note = nullif(btrim(coalesce(p_note, '')), ''),
           decided_by = auth.uid(), decided_at = now() where id = p_id;
  else
    update public.chemins_dernier_km set statut = p_statut, note = nullif(btrim(coalesce(p_note, '')), ''), decided_by = auth.uid(), decided_at = now() where id = p_id;
  end if;
end $$;

-- DK3 : le chemin certifié jusqu'à la porte d'un colis, pour le livreur de ce colis, son client, ou l'équipe.
-- Renvoie null s'il n'y en a pas (ou si la porte est au bord de la route : rien à ajouter à l'itinéraire Mapbox).
create or replace function public.fn_chemin_porte(p_parcel uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare p public.parcels; o public.orders; r jsonb;
begin
  select * into p from public.parcels where id = p_parcel;
  if not found then return null; end if;
  select * into o from public.orders where id = p.order_id;
  if not (p.courier_id = auth.uid() or o.buyer_id = auth.uid() or public.is_admin() or public.is_agent()) then return null; end if;
  select jsonb_build_object('points', k.points_certifies, 'longueur_m', k.longueur_certifiee_m, 'certifie_le', k.decided_at,
           'passages', (select count(*) from public.chemins_dernier_km x where x.declaration_id = k.declaration_id and x.statut = 'certifie'))
    into r from public.chemins_dernier_km k
   where k.declaration_id = o.delivery_declaration_id and k.statut = 'certifie' and k.points_certifies is not null
   order by k.decided_at desc limit 1;
  return r;
end $$;

revoke all on function public.fn_chemins(text), public.fn_chemin_decider(uuid, text, jsonb, text), public.fn_chemin_porte(uuid) from public, anon;
grant execute on function public.fn_chemins(text), public.fn_chemin_decider(uuid, text, jsonb, text), public.fn_chemin_porte(uuid) to authenticated;
