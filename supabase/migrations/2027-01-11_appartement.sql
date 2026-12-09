-- 2027-01-11 — HAILANDX.md §110 (suites demandées par le fondateur le 2026-12-09) : appartement du client.
-- 1) Fiche du lieu : rang facultatif de la porte du client (« client.appt », Règle d'Or HailandCode : de droite à gauche, face au
--    palier), de 1 au nombre d'appartements à son étage — au-delà de 3 par étage, « gauche / milieu / droite » ne suffit plus.
-- 2) fn_releve_accepter : la porte reportée sur l'adresse devient son numéro (Règle d'Or : 204 au 2ᵉ étage) quand le rang est connu.
-- 3) fn_parcel_suivi : + « dest_floor », « dest_door » et « dest_fiche » (fiche du lieu approuvée, sans photo) pour que l'acheteur
--    voie son appartement allumé dans le suivi.
-- Remplacements de fonctions (versions de production comparées avant : identiques au dépôt, commentaires mis à part) ;
-- aucune donnée existante n'est modifiée ; les fiches déjà enregistrées restent valides (le numéro est facultatif).
-- APPLIQUÉE EN PRODUCTION le 2026-12-09 (suites §110 demandées par le fondateur) ; vérifiée : 0 fiche existante invalide,
-- rang accepté / refusé comme prévu, fonctions remplacées, droits de fn_parcel_suivi inchangés (authenticated).
begin;

create or replace function private.fiche_lieu_valide(f jsonb) returns boolean
language plpgsql immutable set search_path = public, pg_temp as $$
declare b jsonb; n int; clients int := 0; m numeric;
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
      -- §110 : rang de la porte (facultatif, Règle d'Or), de 1 au nombre d'appartements à son étage.
      if b->'client' ? 'appt' and b->'client'->'appt' <> 'null'::jsonb then
        if jsonb_typeof(b->'client'->'appt') <> 'number' then return false; end if;
        m := (case when b->>'occupation' = 'logements' then coalesce((b->'parNiveau'->>(b->'client'->>'niveau'))::numeric, (b->>'apparts')::numeric, 1) else 1 end);
        if (b->'client'->>'appt')::numeric <> round((b->'client'->>'appt')::numeric) or (b->'client'->>'appt')::numeric < 1
           or (b->'client'->>'appt')::numeric > m then return false; end if;
      end if;
    end if;
  end loop;
  return clients <= 1;
end $$;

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
    -- §110 : numéro de porte selon la Règle d'Or HailandCode quand le rang est connu (RDC → 003, 2ᵉ étage → 204), sinon le côté.
    v_door := case when v_client ? 'appt' and v_client->'appt' <> 'null'::jsonb
                   then case when v_client->>'niveau' = 'RDC' then lpad(v_client->>'appt', 3, '0')
                             else regexp_replace(v_client->>'niveau', '^E', '') || lpad(v_client->>'appt', 2, '0') end
                   else v_client->>'porte' end;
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
    'dest_contour', public.fn_declaration_outline(dd.id),
    -- §110 : l'acheteur voit son appartement allumé — étage et porte de son adresse, fiche du lieu approuvée (sans la photo).
    'dest_floor', dd.location_floor, 'dest_door', dd.location_door,
    'dest_fiche', private.lieu_verifie(dd.id)->'fiche'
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

commit;
