-- 2026-12-12 — HAILANDX.md §86 : SMS « adresse enregistrée » au client quand HailandMap approuve le relevé du livreur (§84).
-- Le client venu par un lien n'ouvre pas l'application : le SMS lui donne le lien de « Mes adresses » (accord du fondateur).
-- La notification dans l'application mène aussi à « Mes adresses » (avant : /compte).
-- Contrainte des sortes de SMS élargie ('adresse') ; fn_releve_accepter reprise à l'identique, plus le SMS. Aucune donnée modifiée.

alter table public.sms_outbox drop constraint if exists sms_outbox_kind_check;
alter table public.sms_outbox add constraint sms_outbox_kind_check check (kind in (
  'en_route', 'proche', 'vendeur', 'attente', 'commande', 'annule', 'plafond', 'versement', 'adresse',
  'alerte_confirmation', 'alerte_bloque', 'alerte_litige', 'alerte_abime', 'alerte_retrait', 'alerte_especes', 'alerte_passerelle', 'resume'));

-- Approuver (reprend 2026-12-10, + SMS) : l'adresse du client à la porte (ou la sienne déjà enregistrée à moins de 15 m). Renvoie son identifiant.
create or replace function public.fn_releve_accepter(p_survey uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare f public.field_surveys; v_addr uuid; v_phone text; v_order uuid;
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
  perform private.notify(f.client_id, 'adresse', 'Votre adresse est enregistrée',
    'Le livreur a enregistré « ' || f.label || ' ». La prochaine fois, il vient directement à votre porte, sans indications.', '/compte/adresses');
  -- §86 : SMS au client (venu par un lien, il n'ouvre pas l'application), avec le lien de « Mes adresses ». Un par colis.
  begin
    select private.sms_phone(o.buyer_phone), o.id into v_phone, v_order
      from public.parcels p join public.orders o on o.id = p.order_id where p.id = f.parcel_id;
    if v_phone is not null then
      insert into public.sms_outbox (kind, audience, parcel_id, order_id, to_phone, body)
      values ('adresse', 'client', f.parcel_id, v_order, v_phone, left('HailandX : votre adresse ' || f.label || ' est enregistree. Le livreur viendra directement a votre porte. Voir : '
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

