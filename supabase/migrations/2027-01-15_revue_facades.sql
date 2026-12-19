-- §123 — HailandMap, Revue → Façades (demande du fondateur, 2026-12-19, maquette validée).
-- Les agents vérifient les photos de façade (clients, vendeurs, livreurs) et tranchent les signalements « Ce n'est pas chez moi ».
-- 1. `facades_client.note` : motif d'un rejet ou d'une décision (montré à l'auteur).
-- 2. `fn_facades_revue(filtre)` : la file de l'agent (photo, adresse, auteur, façade déjà connue, relevé du livreur signalé).
-- 3. `fn_facade_client_decider(id, accepter, motif)` : motif obligatoire pour rejeter ; l'auteur est prévenu.
-- 4. `fn_facade_signalement_decider(id, retirer, motif)` : le client a raison (photo retirée, livreur prévenu) ou la photo est juste
--    (le client la revoit). Une photo dont le signalement est rejeté réapparaît (« Mes adresses », boutique, livreur).
-- Aucune donnée existante modifiée.
begin;

alter table public.facades_client add column if not exists note text check (note is null or length(note) <= 300);
comment on column public.facades_client.note is 'Motif de la décision de l''agent (rejet d''une photo, décision sur un signalement), montré à l''auteur (§123)';

-- Téléphone masqué pour l'agent : « +224622 •• •• 33 ».
create or replace function private.tel_masque(p_phone text) returns text language sql immutable as $$
  select case when p_phone is null or length(regexp_replace(p_phone, '\D', '', 'g')) < 6 then null
              else '+' || left(regexp_replace(p_phone, '\D', '', 'g'), 6) || ' •• •• ' || right(regexp_replace(p_phone, '\D', '', 'g'), 2) end
$$;
revoke all on function private.tel_masque(text) from public, anon, authenticated;

-- File de l'agent. Filtres : a_verifier (photos), signalees (signalements à trancher), acceptees, rejetees.
create or replace function public.fn_facades_revue(p_filtre text default 'a_verifier') returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare r jsonb;
begin
  if not (public.is_admin() or public.is_agent()) then raise exception 'réservé aux agents Hailand'; end if;
  if p_filtre not in ('a_verifier', 'signalees', 'acceptees', 'rejetees') then raise exception 'filtre inconnu'; end if;
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'id', fc.id, 'genre', fc.genre, 'statut', fc.statut, 'photo', fc.photo, 'note', fc.note,
      'created_at', fc.created_at, 'decided_at', fc.decided_at,
      'adresse', jsonb_build_object('id', d.id, 'quartier', q.nom, 'commune', c.nom, 'hailand_code', d.hailand_code,
        'level', public.fn_declaration_level(d.id), 'lat', st_y(coalesce(d.anchor_point, d.gps_point)), 'lng', st_x(coalesce(d.anchor_point, d.gps_point))),
      'boutique', s.name,
      'source', case when fc.genre = 'signalement' then (case when s.id is not null then 'vendeur' else 'client' end)
                     when exists (select 1 from public.couriers cr where cr.user_id = fc.user_id) and fc.user_id <> d.user_id then 'livreur'
                     when s.id is not null then 'vendeur' else 'client' end,
      'auteur_nom', nullif(btrim(coalesce(u.raw_user_meta_data->>'full_name', '')), ''),
      'auteur_tel', private.tel_masque(u.phone::text),
      -- Photo déjà connue pour la même adresse (comparaison) : façade acceptée, sinon relevé approuvé.
      'connue', (select jsonb_build_object('photo', k.photo, 'quand', k.quand, 'source', k.source) from (
          select o.photo, o.created_at quand, 'photo acceptée'::text source from public.facades_client o
           where o.declaration_id = d.id and o.genre = 'photo' and o.statut = 'acceptee' and o.id <> fc.id and o.photo <> fc.photo
          union all
          select fs.facade_photo, fs.created_at, 'relevé du livreur' from public.field_surveys fs
           where coalesce(fs.address_id, fs.declaration_id) = d.id and fs.status = 'accepte' and fs.facade_photo <> fc.photo
          order by 2 desc limit 1) k),
      -- Signalement : qui a pris la photo signalée, et quand.
      'signalee', case when fc.genre = 'signalement' then (select jsonb_build_object('par', coalesce(cr.full_name, 'Un livreur'), 'quand', z.quand, 'releve', z.releve) from (
          select fs.courier_id qui, fs.created_at quand, fs.status releve from public.field_surveys fs where fs.facade_photo = fc.photo
          union all
          select o.user_id, o.created_at, null from public.facades_client o where o.photo = fc.photo and o.genre = 'photo'
          order by 2 desc limit 1) z left join public.couriers cr on cr.user_id = z.qui) end,
      'photo_client', case when fc.genre = 'signalement' then (select o.photo from public.facades_client o
          where o.declaration_id = d.id and o.genre = 'photo' and o.user_id = d.user_id and o.statut in ('a_verifier', 'acceptee') order by o.created_at desc limit 1) end
    ) x
    from public.facades_client fc
    join public.declarations d on d.id = fc.declaration_id
    left join public.quartiers q on q.id = d.quartier_id
    left join public.communes c on c.id = coalesce(d.commune_id, q.commune_id)
    left join public.shops s on s.declaration_id = d.id
    left join auth.users u on u.id = fc.user_id
    where case p_filtre
      when 'a_verifier' then fc.genre = 'photo' and fc.statut = 'a_verifier'
      when 'signalees' then fc.genre = 'signalement' and fc.statut = 'a_verifier'
      when 'acceptees' then fc.statut = 'acceptee'
      else fc.statut = 'rejetee' end
    order by fc.created_at desc limit 200) t;
  return r;
end $$;
revoke all on function public.fn_facades_revue(text) from public, anon;
grant execute on function public.fn_facades_revue(text) to authenticated;

-- Décision sur une photo : motif obligatoire pour la rejeter ; l'auteur est prévenu.
drop function if exists public.fn_facade_client_decider(uuid, boolean);
create function public.fn_facade_client_decider(p_id uuid, p_accepter boolean, p_motif text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare f public.facades_client; v_motif text := nullif(btrim(coalesce(p_motif, '')), '');
begin
  if not (public.is_admin() or public.is_agent()) then raise exception 'réservé à l''équipe Hailand'; end if;
  if not p_accepter and (v_motif is null or length(v_motif) < 5) then raise exception 'motif du rejet obligatoire (5 caractères au moins)'; end if;
  update public.facades_client set statut = case when p_accepter then 'acceptee' else 'rejetee' end, note = v_motif, decided_by = auth.uid(), decided_at = now()
   where id = p_id and genre = 'photo' and statut = 'a_verifier' returning * into f;
  if not found then raise exception 'photo introuvable ou déjà traitée'; end if;
  insert into public.notifications (user_id, kind, title, body, link)
  values (f.user_id, 'adresse',
          case when p_accepter then 'Photo de façade vérifiée' else 'Photo de façade non retenue' end,
          case when p_accepter then 'Merci : votre photo de façade est vérifiée par Hailand.' else 'Motif : ' || v_motif || '. Vous pouvez en prendre une autre.' end,
          null);
end $$;
revoke all on function public.fn_facade_client_decider(uuid, boolean, text) from public, anon;
grant execute on function public.fn_facade_client_decider(uuid, boolean, text) to authenticated;

-- Signalement « Ce n'est pas chez moi » : retirer la photo (le client a raison) ou la remettre (la photo est juste).
create or replace function public.fn_facade_signalement_decider(p_id uuid, p_retirer boolean, p_motif text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare sg public.facades_client; v_motif text := nullif(btrim(coalesce(p_motif, '')), ''); v_auteur uuid;
begin
  if not (public.is_admin() or public.is_agent()) then raise exception 'réservé à l''équipe Hailand'; end if;
  update public.facades_client set statut = case when p_retirer then 'acceptee' else 'rejetee' end, note = v_motif, decided_by = auth.uid(), decided_at = now()
   where id = p_id and genre = 'signalement' and statut = 'a_verifier' returning * into sg;
  if not found then raise exception 'signalement introuvable ou déjà traité'; end if;
  select x.qui into v_auteur from (
    select fs.courier_id qui, fs.created_at quand from public.field_surveys fs where fs.facade_photo = sg.photo
    union all select o.user_id, o.created_at from public.facades_client o where o.photo = sg.photo and o.genre = 'photo'
    order by 2 desc limit 1) x;
  if p_retirer then
    -- Une photo rangée dans facades_client (façade de boutique) est rejetée ; celle d'un relevé reste masquée par le signalement accepté.
    update public.facades_client set statut = 'rejetee', note = coalesce(v_motif, 'Signalée par le titulaire de l''adresse'), decided_by = auth.uid(), decided_at = now()
     where declaration_id = sg.declaration_id and photo = sg.photo and genre = 'photo' and statut in ('a_verifier', 'acceptee');
    if v_auteur is not null then
      insert into public.notifications (user_id, kind, title, body, link)
      values (v_auteur, 'adresse', 'Photo de façade retirée', 'Le client indique que votre photo ne montre pas son adresse' || coalesce(' : ' || v_motif, '') || '. Vérifiez bien la porte à la prochaine livraison.', null);
    end if;
  end if;
end $$;
revoke all on function public.fn_facade_signalement_decider(uuid, boolean, text) from public, anon;
grant execute on function public.fn_facade_signalement_decider(uuid, boolean, text) to authenticated;

-- Une photo dont le signalement est rejeté réapparaît : seuls les signalements en attente ou acceptés la masquent.
create or replace function private.facade_boutique(p_declaration uuid) returns table (photo text, auteur uuid, statut text, quand timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select fc.photo, fc.user_id, fc.statut, fc.created_at from public.facades_client fc
   where fc.declaration_id = p_declaration and fc.genre = 'photo' and fc.statut in ('a_verifier', 'acceptee')
     and not exists (select 1 from public.facades_client fs where fs.declaration_id = p_declaration and fs.genre = 'signalement' and fs.statut in ('a_verifier', 'acceptee') and fs.photo = fc.photo)
   order by fc.created_at desc limit 1
$$;
revoke all on function private.facade_boutique(uuid) from public, anon, authenticated;

create or replace function public.fn_mes_adresses()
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
                              and fs.genre = 'signalement' and fs.statut in ('a_verifier', 'acceptee') and fs.photo = s.facade_photo)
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
