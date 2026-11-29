-- 2026-12-01 — Lot C (HAILANDX.md §70) : appel de confirmation Hailand avant que le vendeur prépare.
-- Décidé par le fondateur (flux client cible, §68) : quand un client passe commande, Hailand l'appelle pour confirmer (numéro,
-- adresse) ; le vendeur ne reçoit « Nouvelle commande · à préparer » qu'APRÈS cette confirmation. Pour une commande payée en ligne,
-- l'appel se fait après le paiement. Interrupteur dans la Console (réglage « confirmation_appel », 1 = oui).
--  * orders : confirmation ('a_confirmer' | 'confirmee'), confirm_attempts, confirm_last_attempt_at, confirmed_at, confirmed_by, confirm_note.
--    Les commandes existantes restent 'confirmee' (rien ne change pour elles).
--  * déclencheur avant insertion : une nouvelle commande est 'a_confirmer' si le réglage vaut 1.
--  * notify_new_parcel : commande à confirmer → l'équipe est prévenue (une fois par commande), pas le vendeur.
--  * fn_parcel_ready : refusé tant que la commande n'est pas confirmée.
--  * fn_console_confirmations (liste pour l'équipe) et fn_console_order_confirm (confirmée / injoignable) ; le vendeur est prévenu
--    à la confirmation. L'annulation d'une commande injoignable passe par fn_parcel_cancel (équipe), comme aujourd'hui.
-- Aucune suppression.

alter table public.orders add column if not exists confirmation text not null default 'confirmee' check (confirmation in ('a_confirmer', 'confirmee'));
alter table public.orders add column if not exists confirm_attempts integer not null default 0 check (confirm_attempts >= 0);
alter table public.orders add column if not exists confirm_last_attempt_at timestamptz;
alter table public.orders add column if not exists confirmed_at timestamptz;
alter table public.orders add column if not exists confirmed_by uuid references auth.users(id) on delete set null;
alter table public.orders add column if not exists confirm_note text check (confirm_note is null or length(confirm_note) <= 300);
grant select (confirmation, confirm_attempts, confirmed_at) on public.orders to authenticated;
create index if not exists orders_a_confirmer_idx on public.orders (created_at) where confirmation = 'a_confirmer';

insert into public.settings (key, value) values ('confirmation_appel', '1') on conflict (key) do nothing;

create or replace function private.order_confirmation_default() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.confirmation := case when private.setting_text('confirmation_appel', '1') = '1' then 'a_confirmer' else 'confirmee' end;
  new.confirm_attempts := 0; new.confirmed_at := null; new.confirmed_by := null;
  return new;
end $$;
revoke all on function private.order_confirmation_default() from public, anon, authenticated;
drop trigger if exists orders_confirmation_default on public.orders;
create trigger orders_confirmation_default before insert on public.orders for each row execute function private.order_confirmation_default();

-- Notification « Nouvelle commande » du vendeur pour un colis (texte inchangé, 2026-10-30), envoyée à la création ou à la confirmation.
create or replace function private.notify_parcel_shop(p_parcel uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.parcels; first_item text; n integer; quartier text;
begin
  select * into p from public.parcels where id = p_parcel;
  if not found then return; end if;
  select count(*) into n from public.order_items where parcel_id = p.id;
  select i.name_snapshot || case when v.label is not null and v.label <> 'Standard' then ' (' || v.label || ')' else '' end
           || case when i.quantity > 1 then ' ×' || i.quantity else '' end
    into first_item
    from public.order_items i left join public.offer_variants v on v.id = i.variant_id
   where i.parcel_id = p.id order by i.price_gnf_snapshot * i.quantity desc, i.name_snapshot limit 1;
  select q.nom into quartier from public.orders o join public.declarations d on d.id = o.delivery_declaration_id
    left join public.quartiers q on q.id = d.quartier_id where o.id = p.order_id;
  perform private.notify_shop(p.shop_id, 'commande', 'Nouvelle commande · ' || public.fn_gnf(p.subtotal_gnf) || ' GNF',
    coalesce(first_item, 'Articles') || case when n > 1 then ' + ' || (n - 1) || case when n > 2 then ' autres articles' else ' autre article' end else '' end
      || coalesce(' · ' || quartier, '') || '. À préparer.',
    '/vendeur/commandes/' || p.id);
end $$;
revoke all on function private.notify_parcel_shop(uuid) from public, anon, authenticated;

create or replace function public.notify_new_parcel()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders;
begin
  if new.kind <> 'cree' then return new; end if;
  select o2.* into o from public.orders o2 join public.parcels p on p.order_id = o2.id where p.id = new.parcel_id;
  if o.confirmation = 'a_confirmer' then
    -- Une seule alerte par commande (une commande peut compter plusieurs colis) : au premier colis.
    if new.parcel_id = (select p.id from public.parcels p where p.order_id = o.id order by p.created_at, p.id limit 1) then
      perform private.notify_admins('commande', 'Commande à confirmer par téléphone', public.fn_gnf(o.total_gnf) || ' GNF · ' ||
        case when o.payment_method = 'livraison' then 'espèces' else 'paiement en ligne' end, '/console/confirmations');
    end if;
    return new;
  end if;
  perform private.notify_parcel_shop(new.parcel_id);
  return new;
end $$;

create or replace function public.fn_parcel_ready(p_parcel uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.parcels;
begin
  select * into p from public.parcels where id = p_parcel for update;
  if not found then raise exception 'colis introuvable'; end if;
  if not (public.is_admin() or public.fn_is_shop_member(p.shop_id)) then raise exception 'droits insuffisants'; end if;
  if p.status <> 'attente_vendeur' then raise exception 'ce colis n''est plus à préparer (%)', p.status; end if;
  if exists (select 1 from public.orders o where o.id = p.order_id and o.payment_method = 'orange_money' and o.payment_status <> 'bloque') then
    raise exception 'paiement en attente : le colis se prépare dès que l''acheteur a payé';
  end if;
  if exists (select 1 from public.orders o where o.id = p.order_id and o.confirmation = 'a_confirmer') then
    raise exception 'commande en attente de la confirmation Hailand : le colis se prépare dès que l''équipe a appelé le client';
  end if;
  update public.parcels set status = 'mission_proposee', ready_at = now() where id = p_parcel;
  insert into public.delivery_events (parcel_id, kind, actor_id) values (p_parcel, 'prepare', auth.uid()), (p_parcel, 'propose', auth.uid());
  return 'mission_proposee';
end $$;
revoke all on function public.fn_parcel_ready(uuid) from public, anon;
grant execute on function public.fn_parcel_ready(uuid) to authenticated;

-- Liste de l'équipe : commandes à confirmer, avec ce qu'il faut pour appeler (nom, numéro, adresse, personne sur place, articles).
create or replace function public.fn_console_confirmations() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  return coalesce((
    select jsonb_agg(x order by (x->>'created_at')) from (
      select jsonb_build_object(
        'id', o.id, 'created_at', o.created_at, 'total_gnf', o.total_gnf, 'delivery_fee_gnf', o.delivery_fee_gnf,
        'payment_method', o.payment_method, 'payment_status', o.payment_status, 'delivery_date', o.delivery_date,
        'attempts', o.confirm_attempts, 'last_attempt_at', o.confirm_last_attempt_at, 'note', o.confirm_note,
        'buyer_name', coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 'Client'), 'buyer_phone', o.buyer_phone,
        'address', jsonb_build_object('code', d.hailand_code, 'quartier', q.nom, 'commune', c.nom, 'located_by', d.located_by,
          'level', public.fn_declaration_level(d.id), 'contact_phone', d.contact_phone, 'landmark', d.declared_landmark, 'temporary', d.temporary_until is not null),
        'parcels', (select jsonb_agg(jsonb_build_object('id', p.id, 'status', p.status, 'shop', s.name, 'subtotal_gnf', p.subtotal_gnf,
            'items', (select string_agg(i.name_snapshot || case when i.quantity > 1 then ' ×' || i.quantity else '' end, ', ' order by i.name_snapshot) from public.order_items i where i.parcel_id = p.id))
            order by s.name) from public.parcels p join public.shops s on s.id = p.shop_id where p.order_id = o.id)
      ) as x
      from public.orders o
      left join auth.users u on u.id = o.buyer_id
      left join public.declarations d on d.id = o.delivery_declaration_id
      left join public.quartiers q on q.id = d.quartier_id
      left join public.communes c on c.id = d.commune_id
      where o.confirmation = 'a_confirmer'
        and exists (select 1 from public.parcels p where p.order_id = o.id and p.status <> 'annule')
    ) t), '[]'::jsonb);
end $$;

-- Résultat de l'appel : « confirmee » (le vendeur est prévenu, le client aussi) ou « injoignable » (essai compté, client prévenu).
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
  end loop;
  perform private.notify(o.buyer_id, 'suivi', 'Commande confirmée', 'Merci ! Le vendeur prépare votre colis.', '/commandes/' || o.id);
  return 'confirmee';
end $$;
revoke all on function public.fn_console_confirmations(), public.fn_console_order_confirm(uuid, text, text) from public, anon;
grant execute on function public.fn_console_confirmations(), public.fn_console_order_confirm(uuid, text, text) to authenticated;

-- Réglage « confirmation_appel » modifiable par le fondateur dans la Console (reprend 2026-11-22, une branche en plus).

create or replace function public.fn_console_setting_update(p_key text, p_value text, p_motif text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old text; v_new text := btrim(coalesce(p_value, ''));
begin
  if not public.fn_is_fondateur() then raise exception 'paramètres : réservé au fondateur'; end if;
  if length(btrim(coalesce(p_motif, ''))) < 3 then raise exception 'paramètres : indiquez un motif'; end if;
  if p_key in ('commission_bps', 'courier_share_bps', 'cancel_fee_accepte_bps', 'cancel_fee_retire_bps') then
    if v_new !~ '^\d{1,5}$' or v_new::int > 10000 then raise exception 'paramètres : valeur hors limites (0 à 100 %%)'; end if;
  elsif p_key in ('delivery_base_gnf', 'delivery_min_gnf') then
    if v_new !~ '^\d{1,7}$' or v_new::int > 1000000 then raise exception 'paramètres : montant hors limites (0 à 1 000 000 GNF)'; end if;
  elsif p_key = 'delivery_per_km_gnf' then
    if v_new !~ '^\d{1,6}$' or v_new::int > 100000 then raise exception 'paramètres : prix par km hors limites (0 à 100 000 GNF)'; end if;
  elsif p_key = 'payment_mode' then
    if v_new not in ('simulation', 'chapchappay_test', 'chapchappay', 'djomy_test', 'djomy') then raise exception 'paramètres : mode de paiement inconnu'; end if;
  elsif p_key = 'livraison_jours' then
    if v_new !~ '^[1-7](,[1-7]){0,6}$' then raise exception 'paramètres : jours de livraison illisibles (1 = lundi … 7 = dimanche)'; end if;
  elsif p_key in ('livraison_debut', 'livraison_fin', 'livraison_heure_limite') then
    if v_new !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'paramètres : heure illisible (ex. 14:00)'; end if;
  elsif p_key = 'confirmation_appel' then
    if v_new not in ('0', '1') then raise exception 'paramètres : appel de confirmation 1 (oui) ou 0 (non)'; end if;
  elsif p_key = 'livraison_communes' then
    if v_new <> '' and (v_new !~ '^[a-z0-9-]+(,[a-z0-9-]+)*$'
        or exists (select 1 from unnest(string_to_array(v_new, ',')) x where not exists (select 1 from public.communes c where c.id = x))) then
      raise exception 'paramètres : commune inconnue';
    end if;
  else
    raise exception 'paramètres : clé inconnue';
  end if;
  select value into v_old from public.settings where key = p_key;
  if not found then raise exception 'paramètres : clé absente de la base'; end if;
  if v_old = v_new then return v_new; end if;
  perform set_config('hailand.motif', p_motif, true);
  update public.settings set value = v_new where key = p_key;
  perform set_config('hailand.motif', '', true);
  return v_new;
end $$;
revoke all on function public.fn_console_setting_update(text, text, text) from public, anon;
grant execute on function public.fn_console_setting_update(text, text, text) to authenticated;
