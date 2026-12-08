-- Lot C2 (HAILANDX.md §104.4, rapport C1 §104.10) : des chiffres justes pour la Console. Autorisé par le fondateur le 2026-12-07.
--  1. Grand livre : la ligne « commission » de Hailand ne contient plus que la commission sur les articles ; la part des frais de
--     livraison gardée par Hailand devient une ligne « marge_livraison ». (Avant : une seule ligne « commission » mélangeait les deux.)
--  2. Frais de paiement : enregistrés en charge de Hailand (compte platform, sorte « frais_paiement », montant négatif) dès qu'un
--     paiement en ligne est payé : frais réels transmis par le prestataire (Djomy) sinon tarif connu (Chap Chap Pay : 2 % + 200 GNF,
--     carte 2,5 % + 200 GNF). Si les frais réels arrivent ou changent ensuite, une ligne « frais_paiement_ajustement » corrige l'écart
--     (on ne modifie jamais une écriture). La « frais_paiement_annulation » existante (frais retenus à l'acheteur qui annule) compense
--     désormais cette charge au lieu de passer pour un revenu.
--  3. fn_console_chiffres(début, fin) : chiffres de la Console lus dans le grand livre et les colis (commandé, payé, remis, gagné…).
--  4. fn_console_soldes() : soldes de tous les comptes par sorte d'écriture, calculés par la base (fin de la limite de 20 000 lignes).
-- Rien n'est réécrit dans le passé : les écritures déjà passées gardent leur forme (la base a été vidée de ses essais le 2026-12-07).

-- 1. Une seule fois par colis aussi pour la marge de livraison.
drop index if exists public.ledger_once;
create unique index ledger_once on public.ledger_entries (parcel_id, account, kind) where kind in (
  'reglement_vendeur', 'gain_livreur', 'commission', 'marge_livraison', 'liberation', 'encaissement_especes', 'annulation_vendeur',
  'annulation_commission', 'remboursement', 'remboursement_escrow', 'especes_encaissees', 'remboursement_partiel_vendeur',
  'remboursement_partiel_commission');

create or replace function public.parcel_money_after()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  o public.orders; bps integer; cshare integer; commission integer; shop_net integer; courier_gain integer; platform_gain integer; total integer; settled boolean; refunded integer; fee_back integer;
  comp integer; prov integer; keep integer;
begin
  select * into o from public.orders where id = new.order_id;
  total := new.subtotal_gnf + new.delivery_fee_gnf;

  if new.status = 'remis' and old.status is distinct from 'remis' then
    bps := private.setting_int('commission_bps', 800); cshare := private.setting_int('courier_share_bps', 8000);
    commission := round(new.subtotal_gnf * bps / 10000.0)::integer;
    shop_net := new.subtotal_gnf - commission;
    courier_gain := round(new.delivery_fee_gnf * cshare / 10000.0)::integer;
    platform_gain := commission + new.delivery_fee_gnf - courier_gain;
    if o.payment_method = 'livraison' then
      insert into public.ledger_entries (account, parcel_id, order_id, kind, amount_gnf) values ('escrow', new.id, o.id, 'encaissement_especes', total) on conflict do nothing;
      -- L'argent est dans la poche du livreur jusqu'à ce qu'il le reverse à l'équipe (fn_courier_cash_settle).
      if new.cod_amount_gnf > 0 and new.courier_id is not null then
        insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf)
        values ('courier_cash', new.courier_id, new.id, o.id, 'especes_encaissees', new.cod_amount_gnf) on conflict do nothing;
      end if;
    end if;
    -- C2 (§104.4) : la commission sur les articles et la part de la livraison gardée par Hailand sont deux lignes distinctes.
    insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf) values
      ('shop', new.shop_id, new.id, o.id, 'reglement_vendeur', shop_net),
      ('courier', new.courier_id, new.id, o.id, 'gain_livreur', courier_gain),
      ('platform', null, new.id, o.id, 'commission', commission),
      ('escrow', null, new.id, o.id, 'liberation', -total)
      on conflict do nothing;
    if platform_gain - commission <> 0 then
      insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf)
      values ('platform', null, new.id, o.id, 'marge_livraison', platform_gain - commission) on conflict do nothing;
    end if;
    -- §48 : sur une commande en espèces, le livreur garde son gain sur l'argent encaissé (il ne reverse que le reste).
    if o.payment_method = 'livraison' and new.cod_amount_gnf > 0 and new.courier_id is not null and courier_gain > 0 then
      insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf) values
        ('courier', new.courier_id, new.id, o.id, 'gain_garde_especes', -courier_gain),
        ('courier_cash', new.courier_id, new.id, o.id, 'gain_garde_especes', -courier_gain)
        on conflict do nothing;
    end if;
    if not exists (select 1 from public.parcels where order_id = o.id and status not in ('remis', 'annule')) then
      update public.orders set payment_status = 'libere' where id = o.id and payment_status in ('bloque', 'en_attente');
    end if;

  elsif new.status = 'annule' and old.status is distinct from 'annule' then
    settled := exists (select 1 from public.ledger_entries where parcel_id = new.id and kind = 'reglement_vendeur');
    if settled then
      bps := private.setting_int('commission_bps', 800);
      commission := round(new.subtotal_gnf * bps / 10000.0)::integer;
      shop_net := new.subtotal_gnf - commission;
      -- H4 : litige tranché pour l'acheteur → les frais de livraison lui sont rendus, repris à la boutique.
      fee_back := case when exists (select 1 from public.disputes d where d.parcel_id = new.id and d.status = 'resolu' and d.resolution = 'acheteur')
                       then new.delivery_fee_gnf else 0 end;
      insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf) values
        ('shop', new.shop_id, new.id, o.id, 'annulation_vendeur', -(shop_net + fee_back)),
        ('platform', null, new.id, o.id, 'annulation_commission', -commission),
        ('buyer', o.buyer_id, new.id, o.id, 'remboursement', new.subtotal_gnf + fee_back)
        on conflict do nothing;
    else
      -- §45 : indemnité du livreur parti (old.courier_id : fn_parcel_cancel vide courier_id) et frais de paiement retenus.
      comp := case when old.courier_id is not null then new.cancel_courier_gnf else 0 end;
      prov := new.cancel_provider_gnf;
      if comp > 0 then
        insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf)
        values ('courier', old.courier_id, new.id, o.id, 'gain_livreur', comp) on conflict do nothing;
      end if;
      if o.payment_method in ('orange_money', 'hailandpay') and o.payment_status = 'bloque' then
        keep := case when new.cancelled_by = 'acheteur' then least(total, comp + prov) else 0 end;
        insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf)
        values ('escrow', null, new.id, o.id, 'remboursement_escrow', -total) on conflict do nothing;
        if total - keep > 0 then
          insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf)
          values ('buyer', o.buyer_id, new.id, o.id, 'remboursement', total - keep) on conflict do nothing;
        end if;
        if new.cancelled_by = 'acheteur' and prov > 0 then
          insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf)
          values ('platform', null, new.id, o.id, 'frais_paiement_annulation', prov) on conflict do nothing;
        end if;
        update public.payments set refunded_gnf = refunded_gnf + (total - keep) where order_id = o.id;
        if not exists (select 1 from public.parcels where order_id = o.id and status <> 'annule') then
          update public.payments set status = 'rembourse' where order_id = o.id;
          update public.orders set payment_status = 'rembourse' where id = o.id;
        elsif not exists (select 1 from public.parcels where order_id = o.id and status not in ('remis', 'annule')) then
          update public.orders set payment_status = 'libere' where id = o.id;
        end if;
      else
        keep := 0;  -- espèces (ou paiement en ligne pas encore reçu) : rien à retenir sur l'acheteur
      end if;
      -- Qui paie l'indemnité qui n'a pas été retenue sur l'acheteur : la boutique si elle a annulé, sinon Hailand.
      if comp > 0 and keep < comp + prov then
        if new.cancelled_by = 'vendeur' then
          insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf)
          values ('shop', new.shop_id, new.id, o.id, 'annulation_vendeur', -comp) on conflict do nothing;
        else
          insert into public.ledger_entries (account, account_id, parcel_id, order_id, kind, amount_gnf)
          values ('platform', null, new.id, o.id, 'indemnite_livreur', -comp) on conflict do nothing;
        end if;
      end if;
    end if;
  end if;
  return new;
end $$;

-- 2. Frais de paiement d'une commande payée en ligne (GNF) : frais réels s'ils sont connus, sinon tarif du prestataire.
create or replace function private.frais_paiement(p public.payments) returns integer
language sql immutable set search_path = public, pg_temp as $$
  select case
    when p.paid_at is null then 0
    when p.provider_fee_gnf is not null then p.provider_fee_gnf
    when p.provider = 'chapchappay' then
      (round(p.amount_gnf * case when lower(coalesce(p.provider_method, '')) in ('card', 'carte', 'bank_card', 'visa', 'mastercard') then 250 else 200 end / 10000.0) + 200)::integer
    else 0 end
$$;
revoke all on function private.frais_paiement(public.payments) from public, anon, authenticated;

create or replace function private.payments_frais_after()
returns trigger language plpgsql security definer set search_path = public, private, pg_temp as $$
declare cible integer; deja integer; n integer;
begin
  cible := private.frais_paiement(new);
  select coalesce(sum(amount_gnf), 0), count(*) into deja, n from public.ledger_entries
   where order_id = new.order_id and account = 'platform' and kind in ('frais_paiement', 'frais_paiement_ajustement');
  if -cible <> deja then
    insert into public.ledger_entries (account, order_id, kind, amount_gnf)
    values ('platform', new.order_id, case when n = 0 then 'frais_paiement' else 'frais_paiement_ajustement' end, -cible - deja);
  end if;
  return new;
end $$;
revoke all on function private.payments_frais_after() from public, anon, authenticated;
drop trigger if exists payments_frais on public.payments;
create trigger payments_frais after insert or update of status, paid_at, provider_fee_gnf, provider_method, amount_gnf on public.payments
  for each row execute function private.payments_frais_after();

-- 3. Chiffres de la Console sur une période (bornes incluse / exclue). Réservé à l'équipe.
create or replace function public.fn_console_chiffres(p_debut timestamptz, p_fin timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select jsonb_build_object(
    'commandes', (select count(*) from public.orders where created_at >= p_debut and created_at < p_fin),
    'commande_gnf', (select coalesce(sum(subtotal_gnf), 0) from public.parcels where created_at >= p_debut and created_at < p_fin and status <> 'annule'),
    'colis_annules', (select count(*) from public.parcels where created_at >= p_debut and created_at < p_fin and status = 'annule'),
    'paye_en_ligne_gnf', (select coalesce(sum(amount_gnf), 0) from public.payments where paid_at >= p_debut and paid_at < p_fin and provider not in ('simulation')),
    'especes_encaissees_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'escrow' and kind = 'encaissement_especes' and created_at >= p_debut and created_at < p_fin),
    'colis_remis', (select count(*) from public.parcels where delivered_at >= p_debut and delivered_at < p_fin and status = 'remis'),
    'remis_gnf', (select coalesce(sum(subtotal_gnf), 0) from public.parcels where delivered_at >= p_debut and delivered_at < p_fin and status = 'remis'),
    'livraison_facturee_gnf', (select coalesce(sum(delivery_fee_gnf), 0) from public.parcels where delivered_at >= p_debut and delivered_at < p_fin and status = 'remis'),
    'commission_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'platform' and kind in ('commission', 'annulation_commission', 'remboursement_partiel_commission') and created_at >= p_debut and created_at < p_fin),
    'marge_livraison_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'platform' and kind = 'marge_livraison' and created_at >= p_debut and created_at < p_fin),
    'frais_paiement_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'platform' and kind in ('frais_paiement', 'frais_paiement_ajustement', 'frais_paiement_annulation') and created_at >= p_debut and created_at < p_fin),
    'autres_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'platform' and kind not in ('commission', 'annulation_commission', 'remboursement_partiel_commission', 'marge_livraison', 'frais_paiement', 'frais_paiement_ajustement', 'frais_paiement_annulation') and created_at >= p_debut and created_at < p_fin),
    'net_hailand_gnf', (select coalesce(sum(amount_gnf), 0) from public.ledger_entries where account = 'platform' and created_at >= p_debut and created_at < p_fin)
  ) into r;
  return r;
end $$;
revoke all on function public.fn_console_chiffres(timestamptz, timestamptz) from public, anon;
grant execute on function public.fn_console_chiffres(timestamptz, timestamptz) to authenticated;

-- 4. Soldes de tous les comptes du grand livre, par sorte d'écriture (calculés par la base, sans limite de lignes).
create or replace function public.fn_console_soldes()
returns table (account text, kind text, total_gnf bigint, lignes bigint) language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  return query select l.account, l.kind, sum(l.amount_gnf)::bigint, count(*)::bigint from public.ledger_entries l group by l.account, l.kind order by l.account, l.kind;
end $$;
revoke all on function public.fn_console_soldes() from public, anon;
grant execute on function public.fn_console_soldes() to authenticated;
