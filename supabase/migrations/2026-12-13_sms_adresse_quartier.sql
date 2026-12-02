-- 2026-12-13 — HAILANDX.md §89 : la notification et le SMS « adresse enregistrée » nomment le QUARTIER
-- (« Votre adresse à Wareya-Tabossy est enregistrée »), plus le nom donné au livreur (Domicile, Travail, Autre), qui reste en base
-- pour HailandMap mais n'est plus montré au client dans HailandX. Demande du fondateur.
-- fn_releve_accepter reprise à l'identique, seuls les textes changent. Aucune donnée modifiée.

-- Approuver (reprend 2026-12-12 ; textes avec le quartier) : l'adresse du client à la porte (ou la sienne déjà enregistrée à moins de 15 m). Renvoie son identifiant.
create or replace function public.fn_releve_accepter(p_survey uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare f public.field_surveys; v_addr uuid; v_phone text; v_order uuid; v_quartier text;
begin
  if not (public.is_agent() or public.is_admin()) then raise exception 'RESERVE_AUX_AGENTS' using errcode = '42501'; end if;
  select * into f from public.field_surveys where id = p_survey for update;
  if not found then raise exception 'relevé introuvable'; end if;
  if f.status <> 'a_verifier' then raise exception 'relevé déjà traité'; end if;
  select d.id into v_addr from public.declarations d
   where d.user_id = f.client_id and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
     and public.fn_haversine_m(st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)), f.lat, f.lng) <= 15
   order by d.created_at desc limit 1;
  if v_addr is null then
    begin
      insert into public.declarations (user_id, gps_point, gps_accuracy_m, located_by, detected_level, declared_label, declared_landmark)
      values (f.client_id, st_setsrid(st_makepoint(f.lng, f.lat), 4326), 5, 'gps', 1, f.label, f.repere)
      returning id into v_addr;
    exception when unique_violation then
      -- Le client a déjà une adresse dans ce même bâtiment : on la reprend.
      select d.id into v_addr from public.declarations d where d.user_id = f.client_id and d.status = 'active' and coalesce(d.located_by, 'gps') <> 'appel'
       order by public.fn_haversine_m(st_y(coalesce(d.anchor_point, d.gps_point)), st_x(coalesce(d.anchor_point, d.gps_point)), f.lat, f.lng) limit 1;
    end;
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

