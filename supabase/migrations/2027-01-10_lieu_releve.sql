-- 2027-01-10 — HAILANDX.md §108 : fiche du lieu (plan validé par le fondateur le 2026-12-09).
-- 1) Le livreur suivant voit la fiche de l'emplacement vérifié : photo de façade du relevé approuvé, repère, fiche du lieu
--    (fn_mission_detail + droit de lecture de cette photo pour le livreur de la mission en cours, pendant la mission seulement).
-- 2) Relevé après la remise, avec l'accord du client : fiche complète (type de lieu, bâtiments numérotés, cour, portail, couleur,
--    étages, appartements par étage, étage et porte du client) — fn_releve_lieu ; photo du portail possible pendant 1 h après la remise.
-- 3) HailandMap reçoit la fiche (fn_releves) ; l'approbation reporte l'étage et la porte du client sur son adresse.
-- Ajouts et remplacements de fonctions ; aucune donnée existante n'est modifiée.
-- APPLIQUÉE EN PRODUCTION le 2026-12-09 (accord du fondateur) ; fonctions remplacées comparées avant (identiques au dépôt) ; vérifiée après.
begin;

alter table public.field_surveys add column if not exists fiche jsonb;
comment on column public.field_surveys.fiche is 'Fiche du lieu relevée par le livreur (§108) : genre (batiment/cour/immeuble), cour, portail, couleur, bâtiments numérotés (usage, occupation, étages, appartements par étage, client). Vérifiée par private.fiche_lieu_valide.';

-- Forme de la fiche (les mêmes règles que packages/kit/src/lieu.ts → erreursFiche).
create or replace function private.fiche_lieu_valide(f jsonb) returns boolean
language plpgsql immutable set search_path = public, pg_temp as $$
declare b jsonb; n int; clients int := 0;
begin
  if f is null then return true; end if;
  if jsonb_typeof(f) <> 'object' or (f->>'v') is distinct from '1' or pg_column_size(f) > 60000 then return false; end if;
  if coalesce(f->>'genre', '') not in ('batiment', 'cour', 'immeuble') then return false; end if;
  if jsonb_typeof(f->'batiments') <> 'array' then return false; end if;
  n := jsonb_array_length(f->'batiments');
  if n < 1 or n > 30 or (f->>'genre' <> 'cour' and n > 1) then return false; end if;
  if f ? 'couleur' and f->'couleur' <> 'null'::jsonb and f->>'couleur' not in ('noir', 'gris', 'blanc', 'bleu', 'vert', 'rouge', 'marron', 'jaune') then return false; end if;
  for b in select * from jsonb_array_elements(f->'batiments') loop
    if jsonb_typeof(b->'at') <> 'array' or jsonb_array_length(b->'at') <> 2 then return false; end if;
    if coalesce(b->>'usage', '') not in ('habitation', 'commerce', 'mixte', 'bureau', 'autre') then return false; end if;
    if coalesce(b->>'occupation', '') not in ('famille', 'logements') then return false; end if;
    if jsonb_typeof(b->'etages') <> 'number' or (b->>'etages')::numeric not between 0 and 60 then return false; end if;
    if b->>'occupation' = 'logements' and coalesce((b->>'apparts')::numeric, 0) < 1 then return false; end if;
    if b ? 'client' and b->'client' <> 'null'::jsonb then
      clients := clients + 1;
      if coalesce(b->'client'->>'porte', '') not in ('gauche', 'milieu', 'droite') or coalesce(b->'client'->>'niveau', '') !~ '^(RDC|E[0-9]{1,2})$' then return false; end if;
    end if;
  end loop;
  return clients <= 1;
end $$;
revoke all on function private.fiche_lieu_valide(jsonb) from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'field_surveys_fiche_valide') then
    alter table public.field_surveys add constraint field_surveys_fiche_valide check (private.fiche_lieu_valide(fiche));
  end if;
end $$;

-- Photo du portail après la remise : fichier « lieu-… » du livreur du colis, dans l'heure qui suit la remise.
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
          and exists (select 1 from public.retours r where r.parcel_id::text = split_part(p_path, '/', 2) and r.courier_id = auth.uid() and r.statut = 'accepte'))), false)
$$;

-- Lecture : en plus des règles existantes, le livreur d'une mission en cours voit la photo de façade du relevé approuvé de
-- l'adresse où il livre (seulement pendant la mission).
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
                  and p.courier_id = auth.uid() and p.status in ('accepte', 'retire')), false)
$$;

-- Fiche de l'emplacement vérifié d'une adresse (relevé approuvé le plus récent).
create or replace function private.lieu_verifie(p_declaration uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('facade', f.facade_photo, 'verifie_le', f.decided_at, 'repere', f.repere, 'fiche', f.fiche)
    from public.field_surveys f
   where f.address_id = p_declaration and f.status = 'accepte'
   order by f.decided_at desc nulls last limit 1
$$;
revoke all on function private.lieu_verifie(uuid) from public, anon, authenticated;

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
      'outline', public.fn_declaration_outline(bd.id),
      'lieu', private.lieu_verifie(bd.id)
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

-- Relevé du lieu (§108), après la remise et avec l'accord du client : dans l'heure qui suit, par le livreur du colis, pour une
-- adresse pas encore vérifiée (« à guider par appel », ou niveau 1-2 sans relevé approuvé). La position est celle du portail
-- s'il est placé à moins de 80 m du livreur (ou de la porte corrigée), sinon la porte corrigée, sinon la dernière position.
create or replace function public.fn_releve_lieu(p_parcel uuid, p_photo text, p_label text, p_repere text, p_fiche jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  p public.parcels; o public.orders; d public.declarations; c public.couriers;
  v_lat double precision; v_lng double precision; v_id uuid; v_plat double precision; v_plng double precision;
begin
  select * into p from public.parcels where id = p_parcel;
  if not found or uid is null or p.courier_id is distinct from uid then raise exception 'colis introuvable'; end if;
  if p.status <> 'remis' or p.delivered_at is null or p.delivered_at < now() - interval '1 hour' then
    raise exception 'le relevé se fait dans l''heure qui suit la remise du colis';
  end if;
  select * into o from public.orders where id = p.order_id;
  select * into d from public.declarations where id = o.delivery_declaration_id;
  if coalesce(d.located_by, 'gps') <> 'appel' and (public.fn_declaration_level(d.id) >= 3
     or exists (select 1 from public.field_surveys f where f.address_id = d.id and f.status = 'accepte')) then
    raise exception 'cette adresse est déjà vérifiée';
  end if;
  if p_label is null or p_label not in ('Domicile', 'Travail', 'Autre') then raise exception 'nom d''adresse attendu : Domicile, Travail ou Autre'; end if;
  if p_photo is null or split_part(p_photo, '/', 1) <> uid::text or split_part(p_photo, '/', 2) <> p_parcel::text then
    raise exception 'photo du portail ou de la façade attendue';
  end if;
  if p_fiche is null or not private.fiche_lieu_valide(p_fiche) then raise exception 'fiche du lieu incomplète'; end if;
  select * into c from public.couriers where user_id = uid;
  if p.dropoff_fix_lat is not null then v_lat := p.dropoff_fix_lat; v_lng := p.dropoff_fix_lng;
  elsif c.last_lat is not null and c.last_seen_at > now() - interval '15 minutes' then v_lat := c.last_lat; v_lng := c.last_lng;
  else raise exception 'position inconnue : activez la localisation';
  end if;
  if jsonb_typeof(p_fiche->'portail') = 'array' then
    v_plng := (p_fiche->'portail'->>0)::double precision; v_plat := (p_fiche->'portail'->>1)::double precision;
    if public.fn_haversine_m(v_lat, v_lng, v_plat, v_plng) <= 80 then v_lat := v_plat; v_lng := v_plng;
    else raise exception 'le portail est placé trop loin de votre position'; end if;
  end if;
  insert into public.field_surveys (parcel_id, courier_id, client_id, declaration_id, lat, lng, facade_photo, label, repere, fiche)
  values (p_parcel, uid, o.buyer_id, d.id, v_lat, v_lng, p_photo, p_label, nullif(btrim(left(coalesce(p_repere, ''), 200)), ''), p_fiche)
  on conflict (parcel_id) do nothing
  returning id into v_id;
  if v_id is null then raise exception 'lieu déjà relevé pour ce colis'; end if;
  return v_id;
end $$;
revoke all on function public.fn_releve_lieu(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.fn_releve_lieu(uuid, text, text, text, jsonb) to authenticated;

-- HailandMap : la liste des relevés porte la fiche du lieu (type de retour changé : fonction recréée).
drop function if exists public.fn_releves(text);
create function public.fn_releves(p_status text default 'a_verifier')
returns table (id uuid, created_at timestamptz, status text, lat double precision, lng double precision, label text, repere text,
  facade_photo text, note text, decided_at timestamptz, address_id uuid, courier_name text, quartier text, commune text, fiche jsonb)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_agent() or public.is_admin()) then raise exception 'RESERVE_AUX_AGENTS' using errcode = '42501'; end if;
  return query
    select f.id, f.created_at, f.status, f.lat, f.lng, f.label, f.repere, f.facade_photo, f.note, f.decided_at, f.address_id,
           c.full_name, a.quartier_nom, a.commune_nom, f.fiche
      from public.field_surveys f
      left join public.couriers c on c.user_id = f.courier_id
      left join lateral (select r.quartier_nom, r.commune_nom from public.fn_resolve_admin_address(f.lng, f.lat) r limit 1) a on true
     where p_status is null or f.status = p_status
     order by f.created_at desc
     limit 200;
end $$;
revoke all on function public.fn_releves(text) from public, anon;
grant execute on function public.fn_releves(text) to authenticated;

-- Approuver : comme avant (2026-12-13_sms_adresse_quartier.sql), et l'étage et la porte du client relevés sont reportés sur son adresse.
create or replace function public.fn_releve_accepter(p_survey uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare f public.field_surveys; v_addr uuid; v_phone text; v_order uuid; v_quartier text; v_client jsonb; v_floor text; v_door text;
begin
  if not (public.is_agent() or public.is_admin()) then raise exception 'RESERVE_AUX_AGENTS' using errcode = '42501'; end if;
  select * into f from public.field_surveys where id = p_survey for update;
  if not found then raise exception 'relevé introuvable'; end if;
  if f.status <> 'a_verifier' then raise exception 'relevé déjà traité'; end if;
  -- §108 : étage et porte du client (« E2 » → « 2 », « RDC »), tels que demandés au client par le livreur.
  select b->'client' into v_client from jsonb_array_elements(coalesce(f.fiche->'batiments', '[]'::jsonb)) b
   where b ? 'client' and b->'client' <> 'null'::jsonb limit 1;
  if v_client is not null then
    v_floor := case when v_client->>'niveau' = 'RDC' then 'RDC' else regexp_replace(v_client->>'niveau', '^E', '') end;
    v_door := v_client->>'porte';
  end if;
  select d.id into v_addr from public.declarations d
   where d.user_id = f.client_id and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
     and public.fn_haversine_m(st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)), f.lat, f.lng) <= 15
   order by d.created_at desc limit 1;
  if v_addr is null then
    begin
      insert into public.declarations (user_id, gps_point, gps_accuracy_m, located_by, detected_level, declared_label, declared_landmark, location_floor, location_door)
      values (f.client_id, st_setsrid(st_makepoint(f.lng, f.lat), 4326), 5, 'gps', 1, f.label, f.repere, v_floor, v_door)
      returning id into v_addr;
    exception when unique_violation then
      -- Le client a déjà une adresse dans ce même bâtiment : on la reprend.
      select d.id into v_addr from public.declarations d where d.user_id = f.client_id and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
       order by public.fn_haversine_m(st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)), f.lat, f.lng) limit 1;
    end;
  end if;
  -- Adresse reprise : étage et porte complétés seulement s'ils manquaient (jamais d'écrasement).
  if v_floor is not null then
    update public.declarations set location_floor = coalesce(location_floor, v_floor), location_door = coalesce(location_door, v_door)
     where id = v_addr and (location_floor is null or location_door is null);
  end if;
  update public.field_surveys set status = 'accepte', address_id = v_addr, decided_by = auth.uid(), decided_at = now() where id = p_survey;
  -- §89 : le client lit le quartier, pas le nom donné au livreur (Domicile, Travail… : gardé pour HailandMap).
  select q.nom into v_quartier from public.declarations d join public.quartiers q on q.id = d.quartier_id where d.id = v_addr;
  if v_quartier is null then
    begin
      select r.quartier_nom into v_quartier from public.fn_resolve_admin_address(f.lng, f.lat) r limit 1;
    exception when others then v_quartier := null;
    end;
  end if;
  perform private.notify(f.client_id, 'adresse', 'Votre adresse' || coalesce(' à ' || v_quartier, '') || ' est enregistrée',
    'La prochaine fois, le livreur vient directement à votre porte, sans vous appeler.', '/compte/adresses');
  -- §86 : SMS au client (venu par un lien, il n'ouvre pas l'application), avec le lien de « Mes adresses ». Un par colis.
  begin
    select private.sms_phone(o.buyer_phone), o.id into v_phone, v_order
      from public.parcels p join public.orders o on o.id = p.order_id where p.id = f.parcel_id;
    if v_phone is not null then
      insert into public.sms_outbox (kind, audience, parcel_id, order_id, to_phone, body)
      values ('adresse', 'client', f.parcel_id, v_order, v_phone, left('HailandX : votre adresse' || coalesce(' à ' || v_quartier, '') || ' est enregistrée. Le livreur viendra directement à votre porte. Voir : '
        || private.setting_text('hailandx_url', 'https://hailandx-hdxk.vercel.app') || '/compte/adresses', 320))
      on conflict (parcel_id, kind) do nothing;
    end if;
  exception when others then
    -- Un SMS ne doit jamais bloquer l'approbation : en cas de souci, il est simplement omis.
    raise warning 'SMS adresse (relevé %) : %', p_survey, sqlerrm;
  end;
  return v_addr;
end $$;
revoke all on function public.fn_releve_accepter(uuid) from public, anon;
grant execute on function public.fn_releve_accepter(uuid) to authenticated;

commit;
