-- 2026-12-03 — Lot F (HAILANDX.md §73) : incidents à la porte du client, sans appeler l'équipe.
-- Décidé par le fondateur (flux client cible, §68) : le livreur doit pouvoir terminer seul une course qui ne se passe pas bien.
--  * « Client absent » : à l'adresse (même contrôle de position que la remise), le livreur lance l'attente ; le client est prévenu
--    (notification + SMS 'attente'). Après `absent_attente_min` minutes (10 par défaut), il peut rapporter le colis à la boutique.
--  * « Colis refusé » (le client ne le veut plus) ou « colis abîmé » : motif + photo obligatoires, à l'adresse.
--  * Dans les trois cas, le colis est annulé et rapporté à la boutique (fn_my_returns, inchangé, le montre au livreur) :
--      absent / refusé → comme une annulation par l'acheteur colis en route (§45) : le déplacement du livreur est payé et retenu
--                         sur le remboursement ; commande en espèces → paiement à la livraison suspendu 30 jours ; stock remis en rayon ;
--      abîmé          → le client est remboursé en entier (annulation « équipe ») ; pas d'indemnité automatique pour le livreur
--                         ni de remise en rayon : l'équipe est prévenue et décide (photo à l'appui).
--  * notify_parcel_events (reprend 2026-11-05) : un colis annulé par incident ne reçoit pas les messages génériques
--    (« annulé par le client ») ; fn_courier_incident envoie les siens, exacts.
-- Ajouts (colonnes, réglage, fonctions) et create or replace seulement ; la contrainte des sortes de SMS est élargie ('attente').
-- Aucune suppression de données.

alter table public.parcels add column if not exists absent_started_at timestamptz;
alter table public.parcels add column if not exists incident_kind text check (incident_kind is null or incident_kind in ('absent', 'refuse', 'abime'));
alter table public.parcels add column if not exists incident_note text check (incident_note is null or length(incident_note) <= 300);
alter table public.parcels add column if not exists incident_photo text;
alter table public.parcels add column if not exists incident_at timestamptz;
comment on column public.parcels.absent_started_at is 'Client absent : début de l''attente du livreur à l''adresse (§73)';
comment on column public.parcels.incident_kind is 'Incident à la porte qui a annulé le colis : absent, refuse, abime (§73)';
comment on column public.parcels.incident_note is 'Motif donné par le livreur (refus, dommage) (§73)';
comment on column public.parcels.incident_photo is 'Photo de l''incident (stockage privé hx-preuves) (§73)';
comment on column public.parcels.incident_at is 'Moment de l''incident (§73)';
grant select (absent_started_at, incident_kind, incident_note, incident_photo, incident_at) on public.parcels to authenticated;

insert into public.settings (key, value) values ('absent_attente_min', '10') on conflict (key) do nothing;

-- Sorte de SMS supplémentaire : « le livreur est devant chez vous » (table vide à cette date, aucune ligne touchée).
alter table public.sms_outbox drop constraint if exists sms_outbox_kind_check;
alter table public.sms_outbox add constraint sms_outbox_kind_check check (kind in ('en_route', 'proche', 'vendeur', 'attente'));

-- Reprend 2026-12-02 avec le texte 'attente'.
create or replace function private.sms_enqueue(p_parcel uuid, p_kind text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.parcels; o public.orders; shop text; phone text; body text;
begin
  select * into p from public.parcels where id = p_parcel;
  if not found then return; end if;
  select * into o from public.orders where id = p.order_id;
  select name into shop from public.shops where id = p.shop_id;
  if p_kind = 'vendeur' then
    -- Le propriétaire de la boutique (numéro de son compte), sinon le WhatsApp de la boutique.
    select coalesce(private.sms_phone(u.phone), private.sms_phone(s.whatsapp)) into phone
      from public.shops s left join public.shop_members m on m.shop_id = s.id and m.role = 'proprietaire' left join auth.users u on u.id = m.user_id
     where s.id = p.shop_id order by u.phone is null limit 1;
  else
    phone := private.sms_phone(o.buyer_phone);
  end if;
  if phone is null then return; end if;
  -- Un seul SMS (160 caractères, alphabet GSM : é, è, à passent ; ê, ç, î non) : pas de lien, le suivi est dans l'application.
  body := case p_kind
    when 'vendeur' then 'HailandX - ' || left(coalesce(shop, ''), 30) || ' : nouvelle commande confirmee, ' || public.fn_gnf(p.subtotal_gnf)
      || ' GNF. Preparez-la : ' || private.setting_text('vendeur_url', 'https://hailandx-vendeur-gn.vercel.app') || '/commandes'
    when 'en_route' then 'HailandX : votre colis ' || left(coalesce(shop, ''), 30) || ' est en route. Code de remise : ' || p.handover_code
      || ', à donner au livreur seulement.'
    when 'attente' then 'HailandX : le livreur est devant chez vous avec votre colis ' || left(coalesce(shop, ''), 30) || '. Il attend '
      || private.setting_int('absent_attente_min', 10) || ' min, puis le rapporte. Code : ' || p.handover_code || '.'
    else 'HailandX : le livreur arrive dans 10 min environ avec votre colis ' || left(coalesce(shop, ''), 30) || '. Préparez votre code de remise.'
  end;
  insert into public.sms_outbox (kind, parcel_id, order_id, to_phone, body) values (p_kind, p.id, o.id, phone, left(body, 320))
  on conflict (parcel_id, kind) do nothing;
exception when others then
  -- Un SMS ne doit jamais bloquer un retrait, une position ou une confirmation : en cas de souci, il est simplement omis.
  raise warning 'sms_enqueue(%, %) : %', p_parcel, p_kind, sqlerrm;
end $$;
revoke all on function private.sms_enqueue(uuid, text) from public, anon, authenticated;

-- Le livreur de ce colis en route, à l'adresse : mêmes règles que la remise (fn_parcel_handover, 2026-11-10).
create or replace function private.courier_at_dropoff(p_parcel uuid) returns public.parcels
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare p public.parcels; o public.orders; c public.couriers; d public.declarations; a_lat double precision; a_lng double precision; dist double precision; tol double precision;
begin
  select * into p from public.parcels where id = p_parcel for update;
  if not found then raise exception 'colis introuvable'; end if;
  if p.courier_id is distinct from auth.uid() then raise exception 'seul le livreur de ce colis peut le signaler'; end if;
  if p.status <> 'retire' then raise exception 'le colis n''est pas en cours de livraison (%)', p.status; end if;
  select * into o from public.orders where id = p.order_id;
  select * into c from public.couriers where user_id = p.courier_id;
  select * into d from public.declarations where id = o.delivery_declaration_id;
  a_lat := coalesce(p.dropoff_fix_lat, st_y(coalesce(d.anchor_point, d.gps_point))); a_lng := coalesce(p.dropoff_fix_lng, st_x(coalesce(d.anchor_point, d.gps_point)));
  if c.last_lat is null or c.last_seen_at is null or c.last_seen_at < now() - interval '10 minutes' then
    raise exception 'position du livreur inconnue : il doit activer sa localisation';
  end if;
  dist := public.fn_haversine_m(c.last_lat, c.last_lng, a_lat, a_lng);
  tol := case when p.dropoff_fix_lat is not null or d.anchor_point is not null then 150 else 150 + least(coalesce(d.gps_accuracy_m, 0), 100) end;
  if dist > tol then raise exception 'le livreur n''est pas à l''adresse (% m)', round(dist); end if;
  return p;
end $$;
revoke all on function private.courier_at_dropoff(uuid) from public, anon, authenticated;

-- « Client absent » : début de l'attente (une seule fois ; un nouvel appui renvoie l'heure de départ).
create or replace function public.fn_courier_absent_start(p_parcel uuid) returns timestamptz
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare p public.parcels; o public.orders; mins integer := private.setting_int('absent_attente_min', 10);
begin
  p := private.courier_at_dropoff(p_parcel);
  if p.absent_started_at is not null then return p.absent_started_at; end if;
  update public.parcels set absent_started_at = now() where id = p.id;
  select * into o from public.orders where id = p.order_id;
  perform private.notify(o.buyer_id, 'suivi', 'Le livreur est devant chez vous',
    'Il attend ' || mins || ' minutes avec votre colis. Sortez avec votre code de remise ou appelez-le.', '/commandes/' || o.id);
  perform private.sms_enqueue(p.id, 'attente');
  return now();
end $$;
revoke all on function public.fn_courier_absent_start(uuid) from public, anon;
grant execute on function public.fn_courier_absent_start(uuid) to authenticated;

-- Incident à la porte : le colis est annulé et rapporté à la boutique (voir l'en-tête pour l'argent).
create or replace function public.fn_courier_incident(p_parcel uuid, p_kind text, p_note text default null, p_photo text default null) returns text
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  p public.parcels; o public.orders; c record; v_by text; v_note text := nullif(btrim(coalesce(p_note, '')), '');
  mins integer := private.setting_int('absent_attente_min', 10); shop text; reason text; c_lat double precision; c_lng double precision;
begin
  if p_kind not in ('absent', 'refuse', 'abime') then raise exception 'incident inconnu (absent, refuse ou abime)'; end if;
  p := private.courier_at_dropoff(p_parcel);
  select * into o from public.orders where id = p.order_id;
  select name into shop from public.shops where id = p.shop_id;
  if p_kind = 'absent' then
    if p.absent_started_at is null then raise exception 'lancez d''abord l''attente « client absent »'; end if;
    if now() < p.absent_started_at + make_interval(mins => mins) then
      raise exception 'attendez encore % min : le client a été prévenu', ceil(extract(epoch from (p.absent_started_at + make_interval(mins => mins) - now())) / 60);
    end if;
  else
    if v_note is null or length(v_note) < 3 then raise exception 'indiquez le motif'; end if;
    if p_photo is null or not public.fn_proof_path_ok(p_photo, p.id, auth.uid()) then raise exception 'prenez une photo du colis'; end if;
  end if;
  v_by := case when p_kind = 'abime' then 'equipe' else 'acheteur' end;
  select * into c from private.cancel_costs(p.id, v_by);
  reason := case p_kind
    when 'absent' then 'Client absent : le livreur a attendu ' || mins || ' min à l''adresse'
    when 'refuse' then 'Colis refusé à la porte : ' || left(v_note, 240)
    else 'Colis abîmé : ' || left(v_note, 250) end;
  select last_lat, last_lng into c_lat, c_lng from public.couriers where user_id = p.courier_id;
  update public.parcels set status = 'annule', courier_id = null, cancel_reason = reason, cancelled_by = v_by,
    cancel_courier_gnf = case when p_kind = 'abime' then 0 else c.courier_gnf end, cancel_provider_gnf = c.provider_gnf,
    return_courier_id = p.courier_id, incident_kind = p_kind, incident_note = left(v_note, 300), incident_photo = p_photo, incident_at = now()
   where id = p.id;
  -- Un colis intact revient en rayon ; un colis abîmé, non (la boutique décide à son retour).
  if p_kind <> 'abime' then
    update public.offer_variants v set stock = v.stock + i.quantity from public.order_items i where i.parcel_id = p.id and i.variant_id = v.id;
  end if;
  insert into public.delivery_events (parcel_id, kind, actor_id, lat, lng) values (p.id, 'annule', auth.uid(), c_lat, c_lng);

  perform private.notify(o.buyer_id, 'suivi',
    case p_kind when 'absent' then 'Livraison impossible : vous étiez absent' when 'refuse' then 'Colis refusé' else 'Colis abîmé : vous êtes remboursé' end,
    shop || case p_kind
      when 'abime' then ' : le colis est rapporté à la boutique. ' || case when o.payment_status = 'bloque' then 'Votre paiement vous est rendu en entier.' else 'Vous ne payez rien.' end
      else ' : le colis est rapporté à la boutique.' || case when c.courier_gnf > 0 and o.payment_status = 'bloque' then ' Le déplacement du livreur (' || public.fn_gnf(c.courier_gnf + c.provider_gnf) || ' GNF) est retenu, le reste vous est rendu.' else '' end end,
    '/commandes/' || o.id);
  perform private.notify_shop(p.shop_id, 'commande',
    case p_kind when 'absent' then 'Client absent : colis rapporté' when 'refuse' then 'Colis refusé par le client' else 'Colis abîmé : rapporté à la boutique' end,
    reason || '. Le livreur vous rapporte le colis' || case when p_kind = 'abime' then ' ; l''équipe Hailand vous contacte.' else ' ; remettez les articles en rayon à son retour.' end,
    '/vendeur/commandes/' || p.id);
  if p_kind = 'abime' then
    perform private.notify_admins('litige', 'Colis abîmé signalé par un livreur', shop || ' : ' || left(v_note, 120), '/console/incidents');
  end if;
  return 'annule';
end $$;
revoke all on function public.fn_courier_incident(uuid, text, text, text) from public, anon;
grant execute on function public.fn_courier_incident(uuid, text, text, text) to authenticated;

-- Messages de statut (reprend 2026-11-05) : un colis annulé par incident garde seulement les messages de fn_courier_incident.
create or replace function public.notify_parcel_events()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare buyer uuid; shop_name text; net integer; pm text;
begin
  -- La « nouvelle commande » part de l'événement « cree » (notify_new_parcel), quand articles et montant sont connus.
  if tg_op = 'INSERT' then return new; end if;
  if new.status is not distinct from old.status then return new; end if;
  select o.buyer_id, o.payment_method into buyer, pm from public.orders o where o.id = new.order_id;
  select name into shop_name from public.shops where id = new.shop_id;
  -- Sortie d'un litige : c'est la décision (notify_dispute_resolved) qui prévient les deux parties.
  if old.status = 'litige' and new.status in ('remis', 'annule') then return new; end if;
  -- Incident à la porte (§73) : fn_courier_incident prévient lui-même le client, la boutique et l'équipe.
  if new.status = 'annule' and new.incident_kind is not null then return new; end if;
  case new.status
    when 'accepte' then perform private.notify(buyer, 'suivi', 'Un livreur a accepté votre colis', shop_name, '/commandes/' || new.order_id);
    when 'retire' then perform private.notify(buyer, 'suivi', 'Votre colis est en route', 'Gardez votre code de remise à portée de main.', '/commandes/' || new.order_id);
    when 'remis' then
      perform private.notify(buyer, 'suivi', 'Colis remis', 'Donnez votre avis sur ' || shop_name || '.', '/commandes/' || new.order_id);
      select amount_gnf into net from public.ledger_entries where parcel_id = new.id and account = 'shop' and kind = 'reglement_vendeur';
      perform private.notify_shop(new.shop_id, 'commande', 'Colis remis au client',
        case when net is null then 'La livraison est terminée.'
             when pm = 'hailandpay' then public.fn_gnf(net) || ' Syli versés dans le portefeuille HailandPay de la boutique (commission Hailand déduite).'
             else public.fn_gnf(net) || ' GNF ajoutés à votre solde (commission Hailand déduite).' end,
        '/vendeur/commandes/' || new.id);
    when 'annule' then
      if new.cancelled_by is distinct from 'acheteur' then
        perform private.notify(buyer, 'suivi', 'Colis annulé', shop_name || coalesce(' : ' || new.cancel_reason, '')
          || case when pm = 'hailandpay' then ' — vos Syli sont rendus dans votre portefeuille HailandPay.' else '' end, '/commandes/' || new.order_id);
      end if;
      -- Annulation pendant la mission (§45) : le livreur est prévenu ; s'il a le colis, il le rapporte à la boutique.
      if old.status in ('accepte', 'retire') and old.courier_id is not null then
        perform private.notify(old.courier_id, 'mission', 'Mission annulée',
          case when old.status = 'retire' then 'Rapportez le colis à ' || shop_name || ', puis touchez « Rendu à la boutique ». ' else '' end
          || case when new.cancel_courier_gnf > 0 then public.fn_gnf(new.cancel_courier_gnf) || ' GNF vous sont dus pour le déplacement.' else '' end, '/');
      end if;
      if new.cancelled_by = 'acheteur' then
        perform private.notify_shop(new.shop_id, 'commande', 'Commande annulée par le client',
          case when old.status = 'retire' then 'Le livreur vous rapporte le colis ; remettez les articles en rayon à son retour.' else 'Inutile de la préparer ; le stock est remis en rayon.' end, '/vendeur/commandes/' || new.id);
      elsif new.cancelled_by = 'equipe' then
        perform private.notify_shop(new.shop_id, 'commande', 'Colis annulé par l''équipe Hailand', coalesce(new.cancel_reason, 'Voir le détail de la commande.'), '/vendeur/commandes/' || new.id);
      end if;
    when 'litige' then
      perform private.notify_shop(new.shop_id, 'litige', 'Un acheteur a signalé un problème', 'Donnez votre version dans les échanges : l''équipe Hailand tranche.', '/vendeur/commandes/' || new.id);
      perform private.notify_admins('litige', 'Litige à traiter', shop_name, '/console/litiges');
    else null;
  end case;
  return new;
end $$;
