-- 2026-12-05 — HAILANDX.md §76 : nouveaux SMS indispensables et outils de la Console « SMS de livraison ». Demande du fondateur.
--  * 'commande' — au client, à la commande payable en ESPÈCES : il n'avait aucun SMS (celui du paiement en ligne, §51, ne part
--    qu'après un paiement) ; il reçoit le lien de son suivi, utile quand il a fermé la page. Une fois par commande (1er colis).
--  * 'annule' — au client, quand la boutique ou l'équipe annule son colis (y compris colis abîmé, §73) : motif et argent.
--    Pas pour une annulation par le client lui-même, ni « absent » ou « refusé » (il le sait déjà).
--  * fn_console_sms_retry : l'équipe relance un SMS en échec ou abandonné de moins de 6 h (fenêtre de fn_sms_claim).
-- Ajouts et create or replace seulement ; la contrainte des sortes de SMS est élargie. Aucune suppression de données.

alter table public.sms_outbox drop constraint if exists sms_outbox_kind_check;
alter table public.sms_outbox add constraint sms_outbox_kind_check check (kind in ('en_route', 'proche', 'vendeur', 'attente', 'commande', 'annule'));

-- Reprend 2026-12-03 avec les textes 'commande' et 'annule'.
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
    -- Exception à « pas de lien » : le client qui paie en espèces n'a que ce SMS pour retrouver son suivi.
    when 'commande' then 'HailandX : commande recue, payable a la livraison.' || case when o.confirmation = 'a_confirmer' then ' Hailand vous appelle.' else '' end
      || ' Suivi : ' || private.setting_text('hailandx_url', 'https://hailandx-hdxk.vercel.app') || '/commandes/' || o.id
    when 'annule' then 'HailandX : votre colis ' || left(coalesce(shop, ''), 25) || ' est annule'
      || coalesce(' (' || left(regexp_replace(p.cancel_reason, '\s+', ' ', 'g'), 45) || ')', '') || '. '
      || case when o.payment_method = 'livraison' then 'Vous ne payez rien.' else 'Vous etes rembourse.' end
    else 'HailandX : le livreur arrive dans 10 min environ avec votre colis ' || left(coalesce(shop, ''), 30) || '. Préparez votre code de remise.'
  end;
  insert into public.sms_outbox (kind, parcel_id, order_id, to_phone, body) values (p_kind, p.id, o.id, phone, left(body, 320))
  on conflict (parcel_id, kind) do nothing;
exception when others then
  -- Un SMS ne doit jamais bloquer un retrait, une position ou une confirmation : en cas de souci, il est simplement omis.
  raise warning 'sms_enqueue(%, %) : %', p_parcel, p_kind, sqlerrm;
end $$;
revoke all on function private.sms_enqueue(uuid, text) from public, anon, authenticated;

-- Reprend 2026-12-02 : colis retiré → 'en_route' ; colis annulé par la boutique ou l'équipe → 'annule'.
create or replace function private.sms_on_parcel_status() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'retire' and old.status is distinct from 'retire' then perform private.sms_enqueue(new.id, 'en_route'); end if;
  if new.status = 'annule' and old.status is distinct from 'annule' and new.cancelled_by in ('vendeur', 'equipe') then perform private.sms_enqueue(new.id, 'annule'); end if;
  return new;
end $$;

-- Commande payable en espèces : SMS 'commande' au premier colis (événement « cree »), une seule fois par commande.
create or replace function private.sms_on_new_parcel() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders;
begin
  if new.kind <> 'cree' then return new; end if;
  select o2.* into o from public.orders o2 join public.parcels p on p.order_id = o2.id where p.id = new.parcel_id;
  if o.payment_method = 'livraison'
     and new.parcel_id = (select p.id from public.parcels p where p.order_id = o.id order by p.created_at, p.id limit 1) then
    perform private.sms_enqueue(new.parcel_id, 'commande');
  end if;
  return new;
end $$;
revoke all on function private.sms_on_parcel_status(), private.sms_on_new_parcel() from public, anon, authenticated;
drop trigger if exists delivery_events_sms on public.delivery_events;
create trigger delivery_events_sms after insert on public.delivery_events for each row execute function private.sms_on_new_parcel();

-- Console : relancer un SMS en échec ou abandonné (moins de 6 h : au-delà, l'information est périmée).
create or replace function public.fn_console_sms_retry(p_id uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.sms_outbox;
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  select * into s from public.sms_outbox where id = p_id for update;
  if not found then raise exception 'SMS introuvable'; end if;
  if s.status not in ('echec', 'abandonne') then raise exception 'seul un SMS en échec ou abandonné se relance'; end if;
  if s.created_at < now() - interval '6 hours' then raise exception 'SMS de plus de 6 h : il n''est plus utile au client'; end if;
  update public.sms_outbox set status = 'a_envoyer', attempts = 0, error = null where id = p_id;
  return 'a_envoyer';
end $$;
revoke all on function public.fn_console_sms_retry(uuid) from public, anon;
grant execute on function public.fn_console_sms_retry(uuid) to authenticated;
