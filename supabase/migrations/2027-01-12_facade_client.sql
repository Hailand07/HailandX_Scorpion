-- §120 — Niveaux d'adresse et photo de la façade (demande du fondateur, 2026-12-16, maquette validée).
-- 1. Le client voit tout de suite la photo de façade prise par le livreur (relevé « à vérifier » ou approuvé), plus seulement après
--    l'approbation ; il peut la signaler (« Ce n'est pas chez moi ») : elle ne lui est plus montrée et l'équipe est prévenue.
-- 2. À partir du niveau 2 (bâtiment identifié), le client peut ajouter ou remplacer lui-même la photo de sa façade
--    (stockage privé hx-preuves, dossier <client>/facade/<adresse>/…). Elle part en vérification (HailandMap ou équipe).
-- 3. Le livreur d'une mission en cours vers cette adresse voit la photo du client (lecture permise pendant la mission seulement).
-- Ajouts et remplacements de fonctions ; une table nouvelle ; aucune donnée existante modifiée.
-- APPLIQUÉE EN PRODUCTION le 2026-12-16 (accord du fondateur) ; vérifiée.
begin;

create table if not exists public.facades_client (
  id uuid primary key default gen_random_uuid(),
  declaration_id uuid not null references public.declarations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  genre text not null default 'photo' check (genre in ('photo', 'signalement')),
  -- photo : chemin de la photo du client ; signalement : chemin de la photo du livreur signalée.
  photo text not null check (length(photo) <= 300),
  statut text not null default 'a_verifier' check (statut in ('a_verifier', 'acceptee', 'rejetee', 'remplacee')),
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.facades_client is 'Photos de façade ajoutées par les clients à leurs adresses (niveau 2 et plus) et signalements « ce n''est pas chez moi » d''une photo de livreur, à vérifier par l''équipe ou HailandMap (§120)';
create index if not exists facades_client_decl_idx on public.facades_client (declaration_id, created_at desc);
create index if not exists facades_client_statut_idx on public.facades_client (statut, created_at);
alter table public.facades_client enable row level security;
-- Aucune politique : lecture et écriture seulement par les fonctions ci-dessous.
revoke all on table public.facades_client from anon, authenticated;

-- Le client ajoute (ou remplace) la photo de la façade d'une de ses adresses, à partir du niveau 2.
create or replace function public.fn_facade_client_ajouter(p_declaration uuid, p_photo text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); v_id uuid;
begin
  if uid is null then raise exception 'connexion requise'; end if;
  if not exists (select 1 from public.declarations d where d.id = p_declaration and d.user_id = uid and d.status = 'active') then
    raise exception 'adresse introuvable';
  end if;
  if coalesce(public.fn_declaration_level(p_declaration), 1) < 2 then
    raise exception 'photo de façade possible quand le bâtiment est identifié (niveau 2)';
  end if;
  if p_photo is null or p_photo not like uid::text || '/facade/' || p_declaration::text || '/%' or length(p_photo) > 300 then
    raise exception 'photo invalide';
  end if;
  update public.facades_client set statut = 'remplacee', decided_at = now()
   where declaration_id = p_declaration and user_id = uid and genre = 'photo' and statut = 'a_verifier';
  insert into public.facades_client (declaration_id, user_id, genre, photo) values (p_declaration, uid, 'photo', p_photo) returning id into v_id;
  perform private.notify_admins('adresse', 'Photo de façade à vérifier', 'Un client a ajouté la photo de sa façade.', null);
  return v_id;
end $$;
revoke all on function public.fn_facade_client_ajouter(uuid, text) from public, anon;
grant execute on function public.fn_facade_client_ajouter(uuid, text) to authenticated;

-- « Ce n'est pas chez moi » : la photo du livreur n'est plus montrée au client ; l'équipe est prévenue.
create or replace function public.fn_facade_client_signaler(p_declaration uuid, p_photo text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'connexion requise'; end if;
  if not exists (select 1 from public.field_surveys s join public.declarations d on d.id = coalesce(s.address_id, s.declaration_id)
                  where d.id = p_declaration and d.user_id = uid and s.client_id = uid and s.facade_photo = p_photo) then
    raise exception 'photo introuvable';
  end if;
  insert into public.facades_client (declaration_id, user_id, genre, photo) values (p_declaration, uid, 'signalement', p_photo);
  perform private.notify_admins('adresse', 'Façade signalée par un client', '« Ce n''est pas chez moi » sur une photo de livreur.', null);
end $$;
revoke all on function public.fn_facade_client_signaler(uuid, text) from public, anon;
grant execute on function public.fn_facade_client_signaler(uuid, text) to authenticated;

-- Vérification d'une photo du client (équipe ou agent HailandMap).
create or replace function public.fn_facade_client_decider(p_id uuid, p_accepter boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_admin() or public.is_agent()) then raise exception 'réservé à l''équipe Hailand'; end if;
  update public.facades_client set statut = case when p_accepter then 'acceptee' else 'rejetee' end, decided_by = auth.uid(), decided_at = now()
   where id = p_id and genre = 'photo' and statut = 'a_verifier';
  if not found then raise exception 'photo introuvable ou déjà traitée'; end if;
end $$;
revoke all on function public.fn_facade_client_decider(uuid, boolean) from public, anon;
grant execute on function public.fn_facade_client_decider(uuid, boolean) to authenticated;

-- Photo du client pour le livreur d'une mission en cours (fiche du lieu, quand aucun relevé approuvé n'a de photo).
create or replace function public.fn_facade_client_mission(p_parcel uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select fc.photo from public.parcels p join public.orders o on o.id = p.order_id
    join public.facades_client fc on fc.declaration_id = o.delivery_declaration_id and fc.genre = 'photo' and fc.statut in ('a_verifier', 'acceptee')
   where p.id = p_parcel and p.courier_id = auth.uid() and p.status in ('accepte', 'retire')
   order by fc.created_at desc limit 1
$$;
revoke all on function public.fn_facade_client_mission(uuid) from public, anon;
grant execute on function public.fn_facade_client_mission(uuid) to authenticated;

-- Stockage : le client écrit dans <client>/facade/<son adresse>/… ; lecture par lui (déjà : son dossier), l'équipe, les agents,
-- et le livreur d'une mission en cours vers cette adresse.
create or replace function public.fn_proof_writable(p_path text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(split_part(p_path, '/', 1) = auth.uid()::text and (
      exists (select 1 from public.parcels p where p.id::text = split_part(p_path, '/', 2) and p.courier_id = auth.uid() and p.status = 'retire')
      or (split_part(p_path, '/', 3) like 'lieu-%'
          and exists (select 1 from public.parcels p where p.id::text = split_part(p_path, '/', 2) and p.courier_id = auth.uid()
                       and p.status = 'remis' and p.delivered_at > now() - interval '1 hour'))
      or (split_part(p_path, '/', 3) like 'litige-%'
          and exists (select 1 from public.parcels p join public.orders o on o.id = p.order_id
                       where p.id::text = split_part(p_path, '/', 2) and o.buyer_id = auth.uid() and p.status in ('retire', 'remis')))
      or (split_part(p_path, '/', 3) like 'retour-%'
          and exists (select 1 from public.retours r where r.parcel_id::text = split_part(p_path, '/', 2) and r.courier_id = auth.uid() and r.statut = 'accepte'))
      or (split_part(p_path, '/', 2) = 'facade'
          and exists (select 1 from public.declarations d where d.id::text = split_part(p_path, '/', 3) and d.user_id = auth.uid() and d.status = 'active'))), false)
$$;

create or replace function public.fn_proof_readable(p_path text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    public.is_admin()
    or split_part(p_path, '/', 1) = auth.uid()::text
    or exists (select 1 from public.parcels p join public.orders o on o.id = p.order_id
               where p.id::text = split_part(p_path, '/', 2) and (o.buyer_id = auth.uid() or public.fn_is_shop_member(p.shop_id)))
    or (public.is_agent() and exists (select 1 from public.field_surveys f where f.facade_photo = p_path))
    or exists (select 1 from public.field_surveys f
                 join public.orders o on o.delivery_declaration_id = f.address_id
                 join public.parcels p on p.order_id = o.id
                where f.facade_photo = p_path and f.status = 'accepte'
                  and p.courier_id = auth.uid() and p.status in ('accepte', 'retire'))
    or (split_part(p_path, '/', 2) = 'facade' and (
          (public.is_agent() and exists (select 1 from public.facades_client fc where fc.photo = p_path))
          or exists (select 1 from public.facades_client fc
                       join public.orders o on o.delivery_declaration_id = fc.declaration_id
                       join public.parcels p on p.order_id = o.id
                      where fc.photo = p_path and fc.genre = 'photo' and fc.statut in ('a_verifier', 'acceptee')
                        and p.courier_id = auth.uid() and p.status in ('accepte', 'retire')))), false)
$$;

-- « Mes adresses » : la photo de façade la plus récente (livreur ou client), même en vérification, avec sa source et son état.
drop function if exists public.fn_mes_adresses();
create function public.fn_mes_adresses()
returns table (id uuid, label text, landmark text, floor text, door text, hailand_code text, quartier text, commune text, level integer,
  lat double precision, lng double precision, facade_photo text, relevee boolean, temporary_until timestamptz, created_at timestamptz, contour jsonb,
  facade_source text, facade_statut text, facade_date timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'connexion requise'; end if;
  return query
    select d.id, d.declared_label, d.declared_landmark, d.location_floor, d.location_door, d.hailand_code, q.nom, c.nom,
           public.fn_declaration_level(d.id),
           st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)),
           f.photo,
           exists (select 1 from public.field_surveys s where s.address_id = d.id and s.client_id = uid and s.status = 'accepte'),
           d.temporary_until, d.created_at, public.fn_declaration_outline(d.id),
           f.source, f.statut, f.quand
      from public.declarations d
      left join public.quartiers q on q.id = d.quartier_id
      left join public.communes c on c.id = coalesce(d.commune_id, q.commune_id)
      left join lateral (
        select x.photo, x.source, x.statut, x.quand from (
          select s.facade_photo as photo, 'livreur'::text as source,
                 case when s.status = 'accepte' then 'verifiee' else 'verification' end as statut, s.created_at as quand
            from public.field_surveys s
           where coalesce(s.address_id, s.declaration_id) = d.id and s.client_id = uid and s.status <> 'refuse'
             and not exists (select 1 from public.facades_client fs where fs.declaration_id = d.id and fs.user_id = uid
                              and fs.genre = 'signalement' and fs.photo = s.facade_photo)
          union all
          select fc.photo, 'client'::text, case when fc.statut = 'acceptee' then 'verifiee' else 'verification' end, fc.created_at
            from public.facades_client fc
           where fc.declaration_id = d.id and fc.user_id = uid and fc.genre = 'photo' and fc.statut in ('a_verifier', 'acceptee')
        ) x order by x.quand desc limit 1) f on true
     where d.user_id = uid and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
       and (d.temporary_until is null or d.temporary_until > now())
     order by d.created_at desc;
end $$;
revoke all on function public.fn_mes_adresses() from public, anon;
grant execute on function public.fn_mes_adresses() to authenticated;

commit;
