-- 2026-12-18 — HAILANDX.md §95 : étape 4 du plan anti-fraude (choix et écrans validés par le fondateur le 2026-12-03).
-- 1. Remboursement après retour du produit : l'équipe décide « Rembourser après retour » ; un livreur Hailand récupère le produit
--    chez le client (photo) et le rapporte à la boutique ; le client est remboursé quand la boutique confirme l'avoir reçu.
--    Course du retour : payée par la boutique (produit reçu), par Hailand si la boutique constate un mauvais produit ou un produit
--    abîmé, ou si le client ne rend pas le produit (litige alors tranché contre le client, pas de remboursement).
-- 2. Historique du client pour l'équipe (commandes, litiges, refus et absences à la porte).
-- 3. Paiement à la livraison : coupé automatiquement après 2 colis refusés ou absents, ou 2 litiges tranchés contre le client,
--    en 90 jours ; nouveau client : 1 000 000 GNF au plus ; l'équipe peut l'autoriser ou le couper à la main. Seuils réglables.
-- fn_resolve_dispute reprend 2026-11-01 à l'identique (contrôle de l'équipe), le cœur passe dans private.trancher_litige.
-- fn_proof_writable reprend 2026-12-15, plus les photos du livreur de retour. Ajouts seulement ; aucune donnée existante modifiée.

insert into public.settings (key, value) values
  ('especes_fenetre_jours', '90'), ('especes_seuil_incidents', '2'), ('especes_seuil_litiges', '2'),
  ('especes_premiere_max_gnf', '1000000'), ('retour_frais_gnf', '15000')
on conflict (key) do nothing;

-- ── 1. Retours ───────────────────────────────────────────────────────────────────────────────────────────────────────────
alter table public.disputes drop constraint if exists disputes_status_check;
alter table public.disputes add constraint disputes_status_check check (status in ('ouvert', 'retour', 'resolu'));

create table if not exists public.retours (
  id uuid primary key default gen_random_uuid(),
  dispute_id uuid not null unique references public.disputes(id) on delete cascade,
  parcel_id uuid not null references public.parcels(id) on delete cascade,
  refund_gnf integer not null check (refund_gnf > 0),
  frais_gnf integer not null check (frais_gnf >= 0),
  statut text not null default 'a_recuperer' check (statut in ('a_recuperer', 'accepte', 'en_route', 'recu', 'non_rendu', 'non_conforme')),
  courier_id uuid references auth.users(id),
  photo_path text,
  note text check (note is null or length(note) <= 500),
  cree_le timestamptz not null default now(),
  accepte_le timestamptz,
  recupere_le timestamptz,
  termine_le timestamptz
);
comment on table public.retours is 'Retour d''un produit après un litige gagné par le client : le livreur le récupère, la boutique confirme, puis le client est remboursé (§95)';
comment on column public.retours.statut is 'a_recuperer, accepte (livreur choisi), en_route (récupéré, photo), recu (remboursé), non_rendu, non_conforme';
comment on column public.retours.frais_gnf is 'Course du livreur : payée par la boutique si reçu, par Hailand sinon';
alter table public.retours enable row level security;
revoke all on public.retours from public, anon, authenticated;
grant select on public.retours to authenticated;
drop policy if exists retours_lecture on public.retours;
create policy retours_lecture on public.retours for select to authenticated using (
  courier_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.parcels p join public.orders o on o.id = p.order_id
              where p.id = parcel_id and (o.buyer_id = auth.uid() or public.fn_is_shop_member(p.shop_id))));

-- Cœur de la décision d'un litige (repris de fn_resolve_dispute, 2026-11-01), sans contrôle de l'appelant : utilisé par l'équipe
-- (fn_resolve_dispute) et par la boutique quand elle confirme la réception d'un retour. Accepte un litige ouvert ou en retour.
create or replace function private.trancher_litige(p_dispute uuid, p_in_favor_of text, p_note text default null, p_refund_gnf integer default null)
returns text language plpgsql security definer set search_path = public, private, pg_temp as $$
declare d public.disputes; p public.parcels; o public.orders; new_status text; v_refund integer; bps integer; comm integer;
begin
  if p_in_favor_of not in ('acheteur', 'vendeur') then raise exception 'décision inconnue'; end if;
  select * into d from public.disputes where id = p_dispute for update;
  if not found then raise exception 'litige introuvable'; end if;
  if d.status not in ('ouvert', 'retour') then raise exception 'ce litige est déjà tranché'; end if;
  select * into p from public.parcels where id = d.parcel_id for update;
  select * into o from public.orders where id = p.order_id;
  if p_in_favor_of = 'acheteur' then
    if p_refund_gnf is not null and p_refund_gnf <= 0 then raise exception 'montant du remboursement invalide'; end if;
    v_refund := least(coalesce(p_refund_gnf, p.subtotal_gnf), p.subtotal_gnf);
  end if;
  new_status := case when p_in_favor_of = 'acheteur' and v_refund >= p.subtotal_gnf then 'annule' else 'remis' end;
  update public.disputes set status = 'resolu', resolution = p_in_favor_of, note = coalesce(nullif(btrim(p_note), ''), note), refund_gnf = v_refund,
    resolved_by = auth.uid(), resolved_at = now() where id = p_dispute;
  update public.parcels set status = new_status, delivered_at = coalesce(delivered_at, now()) where id = d.parcel_id;
  if new_status = 'annule' then
    update public.offer_variants v set stock = v.stock + i.quantity from public.order_items i where i.parcel_id = p.id and i.variant_id = v.id;
  end if;
  if p_in_favor_of = 'acheteur' and new_status = 'remis' then
    bps := private.setting_int('commission_bps', 800);
    comm := round(v_refund * bps / 10000.0)::integer;
    insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf) values
      ('shop', p.shop_id, p.id, o.id, 'remboursement_partiel_vendeur', -(v_refund - comm)),
      ('platform', null, p.id, o.id, 'remboursement_partiel_commission', -comm),
      ('buyer', o.buyer_id, p.id, o.id, 'remboursement', v_refund)
      on conflict do nothing;
  end if;
  insert into public.delivery_events (parcel_id, kind, actor_id) values (d.parcel_id, new_status, auth.uid());
  return new_status;
end $$;
revoke all on function private.trancher_litige(uuid, text, text, integer) from public, anon, authenticated;

create or replace function public.fn_resolve_dispute(p_dispute uuid, p_in_favor_of text, p_note text default null, p_refund_gnf integer default null)
returns text language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  if exists (select 1 from public.disputes where id = p_dispute and status = 'retour') then
    raise exception 'un retour est en cours : la boutique le termine en confirmant la réception';
  end if;
  return private.trancher_litige(p_dispute, p_in_favor_of, p_note, p_refund_gnf);
end $$;

-- Équipe : « Rembourser après retour du produit ».
create or replace function public.fn_console_litige_retour(p_dispute uuid, p_refund_gnf integer default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare d public.disputes; p public.parcels; o public.orders; v_refund integer; r uuid;
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand' using errcode = '42501'; end if;
  select * into d from public.disputes where id = p_dispute for update;
  if not found then raise exception 'litige introuvable'; end if;
  if d.status <> 'ouvert' then raise exception 'ce litige n''est plus ouvert'; end if;
  select * into p from public.parcels where id = d.parcel_id;
  select * into o from public.orders where id = p.order_id;
  if p.delivered_at is null then raise exception 'un retour suppose un colis remis'; end if;
  if p_refund_gnf is not null and p_refund_gnf <= 0 then raise exception 'montant du remboursement invalide'; end if;
  v_refund := least(coalesce(p_refund_gnf, p.subtotal_gnf), p.subtotal_gnf);
  update public.disputes set status = 'retour', note = nullif(btrim(p_note), '') where id = p_dispute;
  insert into public.retours (dispute_id, parcel_id, refund_gnf, frais_gnf) values (p_dispute, p.id, v_refund, private.setting_int('retour_frais_gnf', 15000))
  returning id into r;
  perform private.journal('litige_retour', 'litige', p_dispute::text, jsonb_build_object('remboursement_gnf', v_refund), p_note);
  perform private.notify(o.buyer_id, 'litige', 'Hailand vous donne raison',
    'Un livreur vient récupérer le produit. Vous serez remboursé dès que la boutique l''aura reçu.', '/commandes/' || o.id);
  perform private.notify_shop(p.shop_id, 'litige', 'Retour décidé par Hailand', 'Un livreur vous rapporte le produit. Confirmez sa réception.', '/commandes/' || p.id);
  return r;
end $$;
revoke all on function public.fn_console_litige_retour(uuid, integer, text) from public, anon;
grant execute on function public.fn_console_litige_retour(uuid, integer, text) to authenticated;

-- Livreurs : retours à faire (libres) et les siens.
create or replace function public.fn_retours_disponibles()
returns table (id uuid, statut text, frais_gnf integer, produit text, boutique text, quartier_client text, quartier_boutique text, cree_le timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.id, r.statut, r.frais_gnf,
         coalesce((select oi.name_snapshot from public.disputes d join public.order_items oi on oi.id = d.order_item_id where d.id = r.dispute_id),
                  (select oi.name_snapshot from public.order_items oi where oi.parcel_id = r.parcel_id order by oi.name_snapshot limit 1)),
         s.name, bq.nom, sq.nom, r.cree_le
    from public.retours r
    join public.parcels p on p.id = r.parcel_id
    join public.shops s on s.id = p.shop_id
    join public.orders o on o.id = p.order_id
    left join public.declarations bd on bd.id = o.delivery_declaration_id left join public.quartiers bq on bq.id = bd.quartier_id
    left join public.declarations sd on sd.id = s.declaration_id left join public.quartiers sq on sq.id = sd.quartier_id
   where exists (select 1 from public.couriers c where c.user_id = auth.uid() and c.status = 'valide')
     and (r.statut = 'a_recuperer' or (r.courier_id = auth.uid() and r.statut in ('accepte', 'en_route')))
   order by r.cree_le
$$;
revoke all on function public.fn_retours_disponibles() from public, anon;
grant execute on function public.fn_retours_disponibles() to authenticated;

create or replace function public.fn_retour_accepter(p_retour uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.couriers c where c.user_id = auth.uid() and c.status = 'valide') then raise exception 'réservé aux livreurs de la Flotte'; end if;
  update public.retours set statut = 'accepte', courier_id = auth.uid(), accepte_le = now() where id = p_retour and statut = 'a_recuperer';
  if not found then raise exception 'ce retour est déjà pris'; end if;
end $$;
revoke all on function public.fn_retour_accepter(uuid) from public, anon;
grant execute on function public.fn_retour_accepter(uuid) to authenticated;

-- Détail pour le livreur du retour : chez le client (départ), puis la boutique (arrivée).
create or replace function public.fn_retour_detail(p_retour uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'id', r.id, 'statut', r.statut, 'frais_gnf', r.frais_gnf, 'parcel_id', r.parcel_id, 'photo', r.photo_path,
    'produit', coalesce((select oi.name_snapshot from public.order_items oi where oi.id = d.order_item_id),
                        (select string_agg(oi.name_snapshot, ', ') from public.order_items oi where oi.parcel_id = r.parcel_id)),
    'motif', d.reason,
    'client', jsonb_build_object('phone', o.buyer_phone, 'lat', st_y(public.fn_declaration_point(bd.id)), 'lng', st_x(public.fn_declaration_point(bd.id)),
      'quartier', bq.nom, 'code', bd.hailand_code, 'landmark', bd.declared_landmark),
    'boutique', jsonb_build_object('name', s.name, 'phone', s.whatsapp, 'lat', st_y(public.fn_declaration_point(sd.id)), 'lng', st_x(public.fn_declaration_point(sd.id)),
      'quartier', sq.nom, 'code', sd.hailand_code))
    from public.retours r
    join public.disputes d on d.id = r.dispute_id
    join public.parcels p on p.id = r.parcel_id
    join public.shops s on s.id = p.shop_id
    join public.orders o on o.id = p.order_id
    left join public.declarations bd on bd.id = o.delivery_declaration_id left join public.quartiers bq on bq.id = bd.quartier_id
    left join public.declarations sd on sd.id = s.declaration_id left join public.quartiers sq on sq.id = sd.quartier_id
   where r.id = p_retour and r.courier_id = auth.uid() and r.statut in ('accepte', 'en_route')
$$;
revoke all on function public.fn_retour_detail(uuid) from public, anon;
grant execute on function public.fn_retour_detail(uuid) to authenticated;

-- Le livreur a récupéré le produit (photo obligatoire, dans <livreur>/<colis>/retour-…).
create or replace function public.fn_retour_recupere(p_retour uuid, p_photo text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.retours; o public.orders;
begin
  select * into r from public.retours where id = p_retour for update;
  if not found or r.courier_id is distinct from auth.uid() then raise exception 'retour introuvable'; end if;
  if r.statut <> 'accepte' then raise exception 'ce retour n''est pas à récupérer'; end if;
  if split_part(coalesce(p_photo, ''), '/', 1) <> auth.uid()::text or split_part(p_photo, '/', 2) <> r.parcel_id::text or split_part(p_photo, '/', 3) not like 'retour-%' then
    raise exception 'PHOTO_REQUISE' using hint = 'Prenez le produit en photo.';
  end if;
  update public.retours set statut = 'en_route', photo_path = p_photo, recupere_le = now() where id = p_retour;
  select oo.* into o from public.parcels pp join public.orders oo on oo.id = pp.order_id where pp.id = r.parcel_id;
  perform private.notify_shop((select shop_id from public.parcels where id = r.parcel_id), 'litige', 'Retour en route vers vous', 'Le livreur vous rapporte le produit.', '/commandes/' || r.parcel_id);
  perform private.notify(o.buyer_id, 'litige', 'Produit récupéré', 'Vous serez remboursé dès que la boutique l''aura reçu.', '/commandes/' || o.id);
end $$;
revoke all on function public.fn_retour_recupere(uuid, text) from public, anon;
grant execute on function public.fn_retour_recupere(uuid, text) to authenticated;

-- Course du livreur de retour : payée par la boutique (p_par_boutique) ou par Hailand.
create or replace function private.payer_retour(r public.retours, p_par_boutique boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.parcels;
begin
  if r.courier_id is null or r.frais_gnf <= 0 then return; end if;
  select * into p from public.parcels where id = r.parcel_id;
  insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf) values
    (case when p_par_boutique then 'shop' else 'platform' end, case when p_par_boutique then p.shop_id end, p.id, p.order_id, 'frais_retour', -r.frais_gnf),
    ('courier', r.courier_id, p.id, p.order_id, 'gain_retour', r.frais_gnf)
  on conflict do nothing;
end $$;
revoke all on function private.payer_retour(public.retours, boolean) from public, anon, authenticated;

-- Le client ne rend pas le produit : pas de remboursement, litige tranché contre lui ; la course est payée par Hailand.
create or replace function public.fn_retour_non_rendu(p_retour uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.retours;
begin
  select * into r from public.retours where id = p_retour for update;
  if not found or not (r.courier_id = auth.uid() or public.is_admin()) then raise exception 'retour introuvable'; end if;
  if r.statut not in ('a_recuperer', 'accepte') then raise exception 'ce retour n''est plus à récupérer'; end if;
  update public.retours set statut = 'non_rendu', note = nullif(btrim(p_note), ''), termine_le = now() where id = p_retour;
  perform private.trancher_litige(r.dispute_id, 'vendeur', 'Le client n''a pas rendu le produit.');
  perform private.payer_retour(r, false);
end $$;
revoke all on function public.fn_retour_non_rendu(uuid, text) from public, anon;
grant execute on function public.fn_retour_non_rendu(uuid, text) to authenticated;

-- La boutique a reçu le produit : le client est remboursé ; la course est payée par la boutique.
create or replace function public.fn_retour_recu(p_retour uuid)
returns text language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.retours; s text;
begin
  select * into r from public.retours where id = p_retour for update;
  if not found or not (public.is_admin() or exists (select 1 from public.parcels p where p.id = r.parcel_id and public.fn_is_shop_member(p.shop_id))) then raise exception 'retour introuvable'; end if;
  if r.statut <> 'en_route' then raise exception 'le produit n''a pas encore été récupéré'; end if;
  update public.retours set statut = 'recu', termine_le = now() where id = p_retour;
  s := private.trancher_litige(r.dispute_id, 'acheteur', 'Produit rendu et reçu par la boutique.', r.refund_gnf);
  perform private.payer_retour(r, true);
  perform private.notify((select o.buyer_id from public.parcels p join public.orders o on o.id = p.order_id where p.id = r.parcel_id), 'litige', 'Vous êtes remboursé',
    'La boutique a reçu le produit.', '/commandes/' || (select order_id from public.parcels where id = r.parcel_id));
  return s;
end $$;
revoke all on function public.fn_retour_recu(uuid) from public, anon;
grant execute on function public.fn_retour_recu(uuid) to authenticated;

-- La boutique constate un mauvais produit ou un produit abîmé : le litige revient à l'équipe ; la course est payée par Hailand.
create or replace function public.fn_retour_non_conforme(p_retour uuid, p_note text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.retours;
begin
  select * into r from public.retours where id = p_retour for update;
  if not found or not exists (select 1 from public.parcels p where p.id = r.parcel_id and public.fn_is_shop_member(p.shop_id)) then raise exception 'retour introuvable'; end if;
  if r.statut <> 'en_route' then raise exception 'le produit n''a pas encore été récupéré'; end if;
  if length(btrim(coalesce(p_note, ''))) < 3 then raise exception 'MOTIF_REQUIS' using hint = 'Dites ce qui ne va pas.'; end if;
  update public.retours set statut = 'non_conforme', note = btrim(p_note), termine_le = now() where id = p_retour;
  update public.disputes set status = 'ouvert', note = 'Retour non conforme selon la boutique : ' || btrim(p_note) where id = r.dispute_id;
  perform private.payer_retour(r, false);
  perform private.notify_admins('litige', 'Retour contesté par la boutique', btrim(p_note), '/litiges');
end $$;
revoke all on function public.fn_retour_non_conforme(uuid, text) from public, anon;
grant execute on function public.fn_retour_non_conforme(uuid, text) to authenticated;

-- Photos du livreur de retour : <livreur>/<colis>/retour-… tant qu'il a le retour en charge (reprend 2026-12-15).
create or replace function public.fn_proof_writable(p_path text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(split_part(p_path, '/', 1) = auth.uid()::text and (
      exists (select 1 from public.parcels p where p.id::text = split_part(p_path, '/', 2) and p.courier_id = auth.uid() and p.status = 'retire')
      or (split_part(p_path, '/', 3) like 'litige-%'
          and exists (select 1 from public.parcels p join public.orders o on o.id = p.order_id
                       where p.id::text = split_part(p_path, '/', 2) and o.buyer_id = auth.uid() and p.status in ('retire', 'remis')))
      or (split_part(p_path, '/', 3) like 'retour-%'
          and exists (select 1 from public.retours r where r.parcel_id::text = split_part(p_path, '/', 2) and r.courier_id = auth.uid() and r.statut = 'accepte'))), false)
$$;

-- ── 2 et 3. Historique du client et paiement à la livraison ──────────────────────────────────────────────────────────────
create table if not exists public.clients_especes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  regle text not null check (regle in ('autorise', 'coupe')),
  motif text check (motif is null or length(motif) <= 300),
  modifie_par uuid references auth.users(id),
  modifie_le timestamptz not null default now()
);
comment on table public.clients_especes is 'Paiement à la livraison réglé à la main par l''équipe pour un client (sinon : règle automatique) (§95)';
comment on column public.clients_especes.regle is 'autorise (toujours permis, sans plafond) ou coupe (paiement en ligne seulement)';
alter table public.clients_especes enable row level security;
revoke all on public.clients_especes from public, anon, authenticated;

-- Historique d'un client sur la fenêtre (90 jours par défaut) et état de son paiement à la livraison.
create or replace function private.client_historique(p_user uuid) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  with f as (select now() - make_interval(days => private.setting_int('especes_fenetre_jours', 90)) depuis),
  c as (
    select
      (select count(*) from public.orders o where o.buyer_id = p_user) commandes,
      (select count(*) from public.parcels p join public.orders o on o.id = p.order_id where o.buyer_id = p_user and p.status = 'remis') remises,
      (select count(*) from public.parcels p join public.orders o on o.id = p.order_id, f
        where o.buyer_id = p_user and p.incident_kind in ('absent', 'refuse') and coalesce(p.incident_at, p.created_at) >= f.depuis) incidents,
      (select count(*) from public.disputes d, f where d.opened_by = p_user and d.created_at >= f.depuis) litiges,
      (select count(*) from public.disputes d where d.opened_by = p_user and d.status = 'resolu' and d.resolution = 'acheteur') pour,
      (select count(*) from public.disputes d, f where d.opened_by = p_user and d.status = 'resolu' and d.resolution = 'vendeur' and d.resolved_at >= f.depuis) contre,
      (select regle from public.clients_especes e where e.user_id = p_user) regle,
      (select motif from public.clients_especes e where e.user_id = p_user) motif_equipe
  )
  select jsonb_build_object(
    'commandes', c.commandes, 'remises', c.remises, 'incidents', c.incidents, 'litiges', c.litiges, 'pour', c.pour, 'contre', c.contre,
    'fenetre_jours', private.setting_int('especes_fenetre_jours', 90),
    'a_surveiller', c.incidents >= private.setting_int('especes_seuil_incidents', 2) or c.contre >= private.setting_int('especes_seuil_litiges', 2) or c.litiges >= 3,
    'regle', coalesce(c.regle, 'auto'), 'motif_equipe', c.motif_equipe,
    'especes', case
      when c.regle = 'autorise' then jsonb_build_object('autorise', true, 'raison', 'equipe', 'max_gnf', null)
      when c.regle = 'coupe' then jsonb_build_object('autorise', false, 'raison', 'equipe', 'max_gnf', null)
      when c.incidents >= private.setting_int('especes_seuil_incidents', 2) then jsonb_build_object('autorise', false, 'raison', 'incidents', 'max_gnf', null)
      when c.contre >= private.setting_int('especes_seuil_litiges', 2) then jsonb_build_object('autorise', false, 'raison', 'litiges', 'max_gnf', null)
      when c.remises = 0 then jsonb_build_object('autorise', true, 'raison', 'nouveau', 'max_gnf', private.setting_int('especes_premiere_max_gnf', 1000000))
      else jsonb_build_object('autorise', true, 'raison', null, 'max_gnf', null) end)
  from c
$$;
revoke all on function private.client_historique(uuid) from public, anon, authenticated;

-- Le client : son droit au paiement à la livraison (page Paiement).
create or replace function public.fn_especes_etat()
returns jsonb language sql stable security definer set search_path = public, private, pg_temp as $$
  select private.client_historique(auth.uid())->'especes' where auth.uid() is not null
$$;
revoke all on function public.fn_especes_etat() from public, anon;
grant execute on function public.fn_especes_etat() to authenticated;

-- L'équipe : fiche d'un client (par identifiant ou par numéro).
create or replace function public.fn_console_client(p_user uuid default null, p_phone text default null)
returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare u auth.users;
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand' using errcode = '42501'; end if;
  if p_user is not null then select * into u from auth.users where id = p_user;
  else select * into u from auth.users where phone = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') and length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 9;
  end if;
  if not found then return null; end if;
  return private.client_historique(u.id) || jsonb_build_object('id', u.id, 'nom', coalesce(u.raw_user_meta_data->>'full_name', ''), 'phone', u.phone, 'depuis', u.created_at);
end $$;
revoke all on function public.fn_console_client(uuid, text) from public, anon;
grant execute on function public.fn_console_client(uuid, text) to authenticated;

-- L'équipe : autoriser, couper, ou rendre la règle automatique (p_regle = 'auto'), inscrit au journal.
create or replace function public.fn_console_especes(p_user uuid, p_regle text, p_motif text default null)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand' using errcode = '42501'; end if;
  if p_regle not in ('auto', 'autorise', 'coupe') then raise exception 'règle inconnue'; end if;
  if p_regle = 'auto' then delete from public.clients_especes where user_id = p_user;
  else
    insert into public.clients_especes (user_id, regle, motif, modifie_par) values (p_user, p_regle, nullif(btrim(p_motif), ''), auth.uid())
    on conflict (user_id) do update set regle = excluded.regle, motif = excluded.motif, modifie_par = excluded.modifie_par, modifie_le = now();
  end if;
  perform private.journal('paiement_livraison', 'client', p_user::text, jsonb_build_object('regle', p_regle), p_motif);
end $$;
revoke all on function public.fn_console_especes(uuid, text, text) from public, anon;
grant execute on function public.fn_console_especes(uuid, text, text) to authenticated;

-- Contrôle par la base : une commande payée à la livraison est refusée si le client n'y a plus droit, ou au-delà de son plafond.
create or replace function private.verifier_especes() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare e jsonb;
begin
  if new.payment_method <> 'livraison' or auth.uid() is null or auth.uid() <> new.buyer_id then return new; end if;
  e := private.client_historique(new.buyer_id)->'especes';
  if not (e->>'autorise')::boolean then
    raise exception 'ESPECES_INDISPONIBLE' using hint = 'Le paiement à la livraison n''est plus proposé pour ce compte. Payez en ligne.';
  end if;
  if e->>'max_gnf' is not null and coalesce(new.total_gnf, 0) > (e->>'max_gnf')::integer then
    raise exception 'ESPECES_PLAFOND' using hint = 'Première commande : paiement à la livraison jusqu''à ' || public.fn_gnf((e->>'max_gnf')::integer) || ' GNF. Au-delà, payez en ligne.';
  end if;
  return new;
end $$;
revoke all on function private.verifier_especes() from public, anon, authenticated;
drop trigger if exists orders_verifier_especes on public.orders;
create trigger orders_verifier_especes before insert or update of payment_method, total_gnf on public.orders for each row execute function private.verifier_especes();
