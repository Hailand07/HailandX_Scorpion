-- §122 — Adresse de la boutique comme celle du client (demande du fondateur, 2026-12-16).
-- Le vendeur voit son adresse en détail (vue du ciel, façade, bâtiment 3D, niveau) et peut ajouter la photo de la façade ;
-- le livreur, agissant pour Hailand, photographie la façade de la boutique au retrait ; le livreur suivant la voit à son tour.
-- Les photos vont dans `facades_client` (§120), rattachées à l'adresse de la boutique ; aucune table nouvelle, aucune donnée modifiée.
-- APPLIQUÉE EN PRODUCTION le 2026-12-16 (accord du fondateur) ; vérifiée.
begin;

-- Façade la plus récente d'une adresse de boutique : photo (vendeur ou livreur) non rejetée ni signalée.
create or replace function private.facade_boutique(p_declaration uuid) returns table (photo text, auteur uuid, statut text, quand timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select fc.photo, fc.user_id, fc.statut, fc.created_at from public.facades_client fc
   where fc.declaration_id = p_declaration and fc.genre = 'photo' and fc.statut in ('a_verifier', 'acceptee')
     and not exists (select 1 from public.facades_client fs where fs.declaration_id = p_declaration and fs.genre = 'signalement' and fs.photo = fc.photo)
   order by fc.created_at desc limit 1
$$;
revoke all on function private.facade_boutique(uuid) from public, anon, authenticated;

-- Adresse de la boutique en détail, pour ses membres (HailandX Vendeur → Réglages).
create or replace function public.fn_adresse_boutique(p_shop uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare s public.shops; r jsonb;
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  select * into s from public.shops where id = p_shop;
  if not found or not public.fn_is_shop_member(p_shop) then raise exception 'boutique introuvable'; end if;
  if s.declaration_id is null then return null; end if;
  select jsonb_build_object(
    'id', d.id, 'quartier', q.nom, 'commune', c.nom, 'hailand_code', d.hailand_code,
    'level', public.fn_declaration_level(d.id),
    'lat', st_y(coalesce(d.anchor_point, d.gps_point)), 'lng', st_x(coalesce(d.anchor_point, d.gps_point)),
    'contour', public.fn_declaration_outline(d.id),
    'proprietaire', d.user_id = auth.uid(),
    'facade_photo', coalesce(f.photo, d.gate_photo_path),
    'facade_stockage', case when f.photo is not null then 'preuves' when d.gate_photo_path is not null then 'media' end,
    'facade_source', case when f.photo is null then (case when d.gate_photo_path is not null then 'reperage' end)
                          when f.auteur = d.user_id or exists (select 1 from public.shop_members m where m.shop_id = p_shop and m.user_id = f.auteur) then 'vendeur'
                          else 'livreur' end,
    'facade_statut', case when f.photo is null then null when f.statut = 'acceptee' then 'verifiee' else 'verification' end,
    'facade_date', f.quand)
    into r
    from public.declarations d
    left join public.quartiers q on q.id = d.quartier_id
    left join public.communes c on c.id = coalesce(d.commune_id, q.commune_id)
    left join lateral (select * from private.facade_boutique(d.id)) f on true
   where d.id = s.declaration_id;
  return r;
end $$;
revoke all on function public.fn_adresse_boutique(uuid) from public, anon;
grant execute on function public.fn_adresse_boutique(uuid) to authenticated;

-- Le livreur photographie la façade de la boutique au retrait (il agit pour Hailand) ; l'équipe est prévenue.
create or replace function public.fn_facade_boutique_livreur(p_parcel uuid, p_photo text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); v_decl uuid; v_id uuid;
begin
  if uid is null then raise exception 'connexion requise'; end if;
  select s.declaration_id into v_decl from public.parcels p join public.shops s on s.id = p.shop_id
   where p.id = p_parcel and p.courier_id = uid and p.status in ('accepte', 'retire');
  if not found then raise exception 'colis introuvable'; end if;
  if v_decl is null then raise exception 'la boutique n''a pas d''adresse'; end if;
  if p_photo is null or p_photo not like uid::text || '/' || p_parcel::text || '/boutique-%' or length(p_photo) > 300 then
    raise exception 'photo invalide';
  end if;
  insert into public.facades_client (declaration_id, user_id, genre, photo) values (v_decl, uid, 'photo', p_photo) returning id into v_id;
  perform private.notify_admins('adresse', 'Façade de boutique à vérifier', 'Un livreur a photographié la façade d''une boutique.', null);
  return v_id;
end $$;
revoke all on function public.fn_facade_boutique_livreur(uuid, text) from public, anon;
grant execute on function public.fn_facade_boutique_livreur(uuid, text) to authenticated;

-- Façade de la boutique pour le livreur d'un colis en cours (fiche du lieu au retrait).
create or replace function public.fn_facade_boutique_mission(p_parcel uuid) returns text
language sql stable security definer set search_path = public, private, pg_temp as $$
  select f.photo from public.parcels p join public.shops s on s.id = p.shop_id, lateral private.facade_boutique(s.declaration_id) f
   where p.id = p_parcel and p.courier_id = auth.uid() and p.status in ('accepte', 'retire')
$$;
revoke all on function public.fn_facade_boutique_mission(uuid) from public, anon;
grant execute on function public.fn_facade_boutique_mission(uuid) to authenticated;

-- « Ce n'est pas chez moi » : aussi pour une photo prise par quelqu'un d'autre et rangée dans facades_client (façade de boutique).
create or replace function public.fn_facade_client_signaler(p_declaration uuid, p_photo text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'connexion requise'; end if;
  if not exists (select 1 from public.field_surveys s join public.declarations d on d.id = coalesce(s.address_id, s.declaration_id)
                  where d.id = p_declaration and d.user_id = uid and s.client_id = uid and s.facade_photo = p_photo)
     and not exists (select 1 from public.facades_client fc join public.declarations d on d.id = fc.declaration_id
                      where d.id = p_declaration and d.user_id = uid and fc.photo = p_photo and fc.genre = 'photo' and fc.user_id <> uid) then
    raise exception 'photo introuvable';
  end if;
  insert into public.facades_client (declaration_id, user_id, genre, photo) values (p_declaration, uid, 'signalement', p_photo);
  perform private.notify_admins('adresse', 'Façade signalée', '« Ce n''est pas chez moi » sur une photo prise par un livreur.', null);
end $$;
revoke all on function public.fn_facade_client_signaler(uuid, text) from public, anon;
grant execute on function public.fn_facade_client_signaler(uuid, text) to authenticated;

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
          and exists (select 1 from public.declarations d where d.id::text = split_part(p_path, '/', 3) and d.user_id = auth.uid() and d.status = 'active'))
      -- §122 : le livreur photographie la façade de la boutique, au retrait (colis accepté ou retiré).
      or (split_part(p_path, '/', 3) like 'boutique-%'
          and exists (select 1 from public.parcels p where p.id::text = split_part(p_path, '/', 2) and p.courier_id = auth.uid() and p.status in ('accepte', 'retire')))), false)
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
    or (split_part(p_path, '/', 2) = 'facade' and
          exists (select 1 from public.facades_client fc
                    join public.orders o on o.delivery_declaration_id = fc.declaration_id
                    join public.parcels p on p.order_id = o.id
                   where fc.photo = p_path and fc.genre = 'photo' and fc.statut in ('a_verifier', 'acceptee')
                     and p.courier_id = auth.uid() and p.status in ('accepte', 'retire')))
    -- §122 : toute photo de façade (client, vendeur, livreur) lisible par les agents ; celle d'une boutique, par ses membres
    -- et par le livreur d'un colis de cette boutique en cours (accepté ou retiré).
    or exists (select 1 from public.facades_client fc where fc.photo = p_path and (
          public.is_agent()
          or exists (select 1 from public.shops s where s.declaration_id = fc.declaration_id and public.fn_is_shop_member(s.id))
          or (fc.genre = 'photo' and fc.statut in ('a_verifier', 'acceptee')
              and exists (select 1 from public.shops s join public.parcels p on p.shop_id = s.id
                           where s.declaration_id = fc.declaration_id and p.courier_id = auth.uid() and p.status in ('accepte', 'retire'))))), false)
$$;

commit;
