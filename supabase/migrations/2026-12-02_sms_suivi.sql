-- 2026-12-02 — Lot E (HAILANDX.md §72) : SMS au client pendant la livraison.
-- Décidé par le fondateur (flux client cible, §68) : le client reçoit un SMS quand le livreur est à environ 10 minutes, et le code
-- de remise lui est aussi envoyé par SMS. Les SMS sont mis en file DANS la base (aucune clé de fournisseur ici) ; un serveur
-- (route /api/sms/envoyer de HailandX, clé de service + clé du fournisseur dans Vercel) vide la file.
--  * sms_outbox : un SMS par colis et par sorte ('en_route' : colis retiré, avec le code de remise ; 'proche' : livreur à moins de
--    `sms_proche_m` mètres de l'adresse, 1 500 m par défaut ≈ 10 min en scooter). Lisible par l'équipe seulement.
--  * déclencheur sur parcels : passage à 'retire' → SMS 'en_route'.
--  * fn_courier_ping : en plus de la position, met en file le SMS 'proche' des colis en route du livreur (une seule fois).
--  * 'vendeur' : à la confirmation par téléphone (§70), le vendeur reçoit son SMS « nouvelle commande, préparez-la » (avant,
--    il le recevait au paiement, avant même l'appel) — fn_console_order_confirm reprend 2026-12-01 avec cette mise en file.
--  * fn_sms_claim / fn_sms_result : réservés au serveur d'envoi (service_role).
-- Aucune suppression.

create table if not exists public.sms_outbox (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('en_route', 'proche', 'vendeur')),
  parcel_id uuid not null references public.parcels(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  to_phone text not null check (to_phone ~ '^\+[0-9]{8,15}$'),
  body text not null check (length(body) <= 320),
  status text not null default 'a_envoyer' check (status in ('a_envoyer', 'envoi', 'envoye', 'simule', 'echec', 'abandonne')),
  attempts integer not null default 0,
  provider_ref text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (parcel_id, kind)
);
comment on table public.sms_outbox is 'SMS au client pendant la livraison (HAILANDX §72) : file remplie par la base, vidée par le serveur d''envoi. Lecture : équipe Hailand.';
create index if not exists sms_outbox_a_envoyer_idx on public.sms_outbox (created_at) where status in ('a_envoyer', 'echec');
alter table public.sms_outbox enable row level security;
revoke all on public.sms_outbox from anon, authenticated;
grant select on public.sms_outbox to authenticated;
drop policy if exists sms_outbox_admin_read on public.sms_outbox;
create policy sms_outbox_admin_read on public.sms_outbox for select to authenticated using (public.is_admin());

-- Numéro de la commande au format international (« +224620000000 ») ; null s'il est illisible (le SMS n'est alors pas mis en file).
create or replace function private.sms_phone(p_raw text) returns text
language sql immutable set search_path = pg_catalog as $$
  select case
    when d ~ '^224[0-9]{9}$' then '+' || d
    when d ~ '^6[0-9]{8}$' then '+224' || d
    when d ~ '^[0-9]{8,15}$' and left(coalesce(p_raw, ''), 1) = '+' then '+' || d
    else null end
  from (select regexp_replace(regexp_replace(coalesce(p_raw, ''), '\D', '', 'g'), '^00', '') as d) x
$$;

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
    else 'HailandX : le livreur arrive dans 10 min environ avec votre colis ' || left(coalesce(shop, ''), 30) || '. Préparez votre code de remise.'
  end;
  insert into public.sms_outbox (kind, parcel_id, order_id, to_phone, body) values (p_kind, p.id, o.id, phone, left(body, 320))
  on conflict (parcel_id, kind) do nothing;
exception when others then
  -- Un SMS ne doit jamais bloquer un retrait, une position ou une confirmation : en cas de souci, il est simplement omis.
  raise warning 'sms_enqueue(%, %) : %', p_parcel, p_kind, sqlerrm;
end $$;

create or replace function private.sms_on_parcel_status() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'retire' and old.status is distinct from 'retire' then perform private.sms_enqueue(new.id, 'en_route'); end if;
  return new;
end $$;
drop trigger if exists parcels_sms_status on public.parcels;
create trigger parcels_sms_status after update of status on public.parcels for each row execute function private.sms_on_parcel_status();

-- Position du livreur (inchangé, 2026-10-12) + SMS « le livreur arrive dans environ 10 minutes » pour ses colis en route.
create or replace function public.fn_courier_ping(p_lat double precision, p_lng double precision)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; lim double precision := coalesce(nullif(private.setting_text('sms_proche_m', ''), '')::double precision, 1500);
begin
  update public.couriers set last_lat = p_lat, last_lng = p_lng, last_seen_at = now() where user_id = auth.uid() and status = 'valide';
  if not found then return; end if;
  for r in
    select p.id from public.parcels p
      join public.orders o on o.id = p.order_id
      join public.declarations d on d.id = o.delivery_declaration_id
     where p.courier_id = auth.uid() and p.status = 'retire'
       and not exists (select 1 from public.sms_outbox s where s.parcel_id = p.id and s.kind = 'proche')
       and public.fn_haversine_m(p_lat, p_lng,
             coalesce(p.dropoff_fix_lat, st_y(coalesce(d.anchor_point, d.gps_point))),
             coalesce(p.dropoff_fix_lng, st_x(coalesce(d.anchor_point, d.gps_point)))) <= lim
  loop
    perform private.sms_enqueue(r.id, 'proche');
  end loop;
end $$;
revoke all on function public.fn_courier_ping(double precision, double precision) from public, anon;
grant execute on function public.fn_courier_ping(double precision, double precision) to authenticated;

-- Confirmation par téléphone (reprend 2026-12-01) : le vendeur reçoit aussi son SMS « nouvelle commande » à ce moment-là.
create or replace function public.fn_console_order_confirm(p_order uuid, p_result text, p_note text default null) returns text
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare o public.orders; pid uuid; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  if p_result not in ('confirmee', 'injoignable') then raise exception 'résultat inconnu (confirmee ou injoignable)'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'commande introuvable'; end if;
  if o.confirmation <> 'a_confirmer' then return o.confirmation; end if;
  if v_note is not null and length(v_note) > 300 then v_note := left(v_note, 300); end if;
  if p_result = 'injoignable' then
    update public.orders set confirm_attempts = confirm_attempts + 1, confirm_last_attempt_at = now(), confirm_note = coalesce(v_note, confirm_note) where id = o.id;
    perform private.notify(o.buyer_id, 'suivi', 'Hailand a essayé de vous appeler', 'Pour confirmer votre commande. Gardez votre téléphone près de vous : nous rappelons.', '/commandes/' || o.id);
    return 'a_confirmer';
  end if;
  update public.orders set confirmation = 'confirmee', confirmed_at = now(), confirmed_by = auth.uid(), confirm_note = coalesce(v_note, confirm_note) where id = o.id;
  for pid in select p.id from public.parcels p where p.order_id = o.id and p.status = 'attente_vendeur' loop
    perform private.notify_parcel_shop(pid);
    perform private.sms_enqueue(pid, 'vendeur');
  end loop;
  perform private.notify(o.buyer_id, 'suivi', 'Commande confirmée', 'Merci ! Le vendeur prépare votre colis.', '/commandes/' || o.id);
  return 'confirmee';
end $$;
revoke all on function public.fn_console_order_confirm(uuid, text, text) from public, anon;
grant execute on function public.fn_console_order_confirm(uuid, text, text) to authenticated;

-- Serveur d'envoi : réserve jusqu'à p_limit SMS (nouveaux, ou en échec avec moins de 3 essais), puis enregistre le résultat.
create or replace function public.fn_sms_claim(p_limit integer default 20)
returns table (id uuid, to_phone text, body text)
language sql security definer set search_path = public, pg_temp as $$
  update public.sms_outbox s set status = 'envoi', attempts = s.attempts + 1
   where s.id in (select x.id from public.sms_outbox x
                   where (x.status = 'a_envoyer' or (x.status = 'echec' and x.attempts < 3))
                     and x.created_at > now() - interval '6 hours'
                   order by x.created_at limit greatest(1, least(p_limit, 50)) for update skip locked)
  returning s.id, s.to_phone, s.body
$$;

create or replace function public.fn_sms_result(p_id uuid, p_status text, p_ref text default null, p_error text default null)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.sms_outbox set
    status = case when p_status in ('envoye', 'simule') then p_status when attempts >= 3 then 'abandonne' else 'echec' end,
    provider_ref = left(p_ref, 120), error = left(p_error, 300),
    sent_at = case when p_status in ('envoye', 'simule') then now() else sent_at end
  where id = p_id
$$;

revoke all on function private.sms_phone(text), private.sms_enqueue(uuid, text), private.sms_on_parcel_status() from public, anon, authenticated;
revoke all on function public.fn_sms_claim(integer), public.fn_sms_result(uuid, text, text, text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.fn_sms_claim(integer), public.fn_sms_result(uuid, text, text, text) to service_role;
  end if;
end $$;
