-- Lot C8 bis (HAILANDX.md §104.27, demande du fondateur du 2026-12-08) : les DEMANDES DE RETRAIT des vendeurs et des livreurs
-- passent, comme les versements de la semaine (lot C8), par deux temps : un membre de l'équipe PRÉPARE l'envoi (référence), le rôle
-- « finance » (fondateur et associé) l'APPROUVE une fois l'argent réellement envoyé — le versement est alors enregistré et le
-- demandeur prévenu. La même personne peut faire les deux au début (cumul) : permis, marqué « même personne » et signalé dans le
-- contrôle. Le refus d'une demande (qui ne déplace pas d'argent) reste possible pour toute l'équipe.
-- Ce que voit le vendeur ne change pas : sa demande reste « en cours » jusqu'à l'approbation.
-- Le retrait direct (fn_withdraw_done appelé par l'application) est fermé par 2026-12-30_versement_direct_ferme.sql, après la mise
-- en ligne de la Console.

alter table public.payout_requests add column if not exists prepare_par uuid;
alter table public.payout_requests add column if not exists prepare_le timestamptz;
alter table public.payout_requests add column if not exists prepare_ref text;
alter table public.payout_requests add column if not exists meme_personne boolean not null default false;
comment on column public.payout_requests.prepare_par is 'Membre de l''équipe qui a préparé l''envoi (lot C8 bis) ; l''approbation revient au rôle finance.';
comment on column public.payout_requests.meme_personne is 'Préparé et approuvé par la même personne (permis au début, signalé dans Console → Contrôle).';

create or replace function public.fn_withdraw_preparer(p_request uuid, p_ref text default null)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.payout_requests; dispo integer; nom text;
begin
  if not public.is_admin() then raise exception 'retrait : réservé à l''équipe Hailand'; end if;
  select * into r from public.payout_requests where id = p_request for update;
  if not found then raise exception 'retrait : demande introuvable'; end if;
  if r.status <> 'demande' then raise exception 'retrait : cette demande est déjà traitée'; end if;
  if r.prepare_par is not null then raise exception 'retrait : envoi déjà préparé, il attend l''approbation du rôle finance'; end if;
  dispo := private.payable_gnf(case when r.shop_id is not null then 'shop' else 'courier' end, coalesce(r.shop_id, r.courier_id));
  if r.amount_gnf > dispo then raise exception 'retrait : le disponible n''est plus que de % GNF, refusez la demande', dispo; end if;
  update public.payout_requests set prepare_par = auth.uid(), prepare_le = now(), prepare_ref = nullif(btrim(coalesce(p_ref, '')), '') where id = p_request;
  select coalesce((select name from public.shops where id = r.shop_id), (select full_name from public.couriers where user_id = r.courier_id), '—') into nom;
  perform private.journal('retrait_prepare', case when r.shop_id is not null then 'boutique' else 'livreur' end, coalesce(r.shop_id, r.courier_id)::text, jsonb_build_object('montant', r.amount_gnf, 'demande', p_request));
  perform private.notify_admins('argent', 'Retrait à approuver', public.fn_gnf(r.amount_gnf) || ' GNF pour ' || nom || '.', '/console/argent');
end $$;

create or replace function public.fn_withdraw_approuver(p_request uuid, p_ref text default null)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.payout_requests; v uuid;
begin
  if not public.fn_is_finance() then raise exception 'retrait : l''approbation est réservée au rôle finance (fondateur et associé)'; end if;
  select * into r from public.payout_requests where id = p_request for update;
  if not found then raise exception 'retrait : demande introuvable'; end if;
  if r.status <> 'demande' then raise exception 'retrait : cette demande est déjà traitée'; end if;
  if r.prepare_par is null then raise exception 'retrait : préparez d''abord l''envoi'; end if;
  v := public.fn_withdraw_done(p_request, coalesce(nullif(btrim(coalesce(p_ref, '')), ''), r.prepare_ref));
  update public.payout_requests set meme_personne = (prepare_par = auth.uid()) where id = p_request;
  perform private.journal('retrait_approuve', case when r.shop_id is not null then 'boutique' else 'livreur' end, coalesce(r.shop_id, r.courier_id)::text,
    jsonb_build_object('montant', r.amount_gnf, 'demande', p_request, 'meme_personne', r.prepare_par = auth.uid()));
  return v;
end $$;

-- Celui qui a préparé (ou le rôle finance) retire la préparation (erreur de référence, envoi qui n'a pas abouti…).
create or replace function public.fn_withdraw_preparation_retirer(p_request uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.payout_requests;
begin
  if not public.is_admin() then raise exception 'retrait : réservé à l''équipe Hailand'; end if;
  select * into r from public.payout_requests where id = p_request for update;
  if not found or r.status <> 'demande' or r.prepare_par is null then raise exception 'retrait : aucune préparation à retirer'; end if;
  if r.prepare_par <> auth.uid() and not public.fn_is_finance() then raise exception 'retrait : seul celui qui l''a préparé ou le rôle finance peut la retirer'; end if;
  update public.payout_requests set prepare_par = null, prepare_le = null, prepare_ref = null where id = p_request;
  perform private.journal('retrait_preparation_retiree', case when r.shop_id is not null then 'boutique' else 'livreur' end, coalesce(r.shop_id, r.courier_id)::text, jsonb_build_object('demande', p_request));
end $$;

-- Liste de la Console : avec l'état de la préparation (la forme de retour change : la fonction est recréée).
drop function if exists public.fn_withdraw_requests();
create function public.fn_withdraw_requests()
returns table (id uuid, kind text, target_id uuid, name text, amount_gnf integer, payable_gnf integer, method text, account_number text, holder_name text, created_at timestamptz,
               prepare_le timestamptz, prepare_par uuid, prepare_par_nom text, prepare_ref text)
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  return query
  select r.id, case when r.shop_id is not null then 'boutique' else 'livreur' end, coalesce(r.shop_id, r.courier_id),
         coalesce(s.name, c.full_name, '—'), r.amount_gnf,
         private.payable_gnf(case when r.shop_id is not null then 'shop' else 'courier' end, coalesce(r.shop_id, r.courier_id)),
         r.method, r.account_number, r.holder_name, r.created_at,
         r.prepare_le, r.prepare_par, case when r.prepare_par is null then null else coalesce(a.full_name, 'Équipe') end, r.prepare_ref
    from public.payout_requests r
    left join public.shops s on s.id = r.shop_id
    left join public.couriers c on c.user_id = r.courier_id
    left join public.agents a on a.id = r.prepare_par
   where r.status = 'demande'
   order by r.created_at;
end $$;

-- Contrôle : les retraits approuvés comptent comme passés par l'approbation ; « même personne » compte aussi les retraits.
create or replace function public.fn_console_controle()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb; d30 timestamptz := now() - interval '30 days';
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select jsonb_build_object(
    'versements_en_attente', (select count(*) from public.versements_a_approuver where statut = 'a_approuver')
                             + (select count(*) from public.payout_requests where status = 'demande' and prepare_par is not null),
    'versements_en_attente_gnf', (select coalesce(sum(montant_gnf), 0) from public.versements_a_approuver where statut = 'a_approuver')
                                 + (select coalesce(sum(amount_gnf), 0) from public.payout_requests where status = 'demande' and prepare_par is not null),
    'retraits_a_preparer', (select count(*) from public.payout_requests where status = 'demande' and prepare_par is null),
    'versements_meme_personne', (select count(*) from public.versements_a_approuver where statut = 'approuve' and meme_personne and decide_le >= d30)
                                + (select count(*) from public.payout_requests where status = 'envoye' and meme_personne and decided_at >= d30),
    'versements_hors_circuit', (select count(*) from public.payouts p where p.created_at >= d30
                                  and not exists (select 1 from public.versements_a_approuver v where v.payout_id = p.id)
                                  and not exists (select 1 from public.payout_requests q where q.payout_id = p.id and q.prepare_par is not null)),
    'depenses_sans_fournisseur', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'date', date_dep, 'libelle', libelle, 'montant_gnf', montant_gnf, 'sans_compte', compte_id is null and nature = 'charge') order by date_dep desc)
        from public.depenses where statut = 'valide' and date_dep >= d30::date and (coalesce(btrim(fournisseur), '') = '' or (compte_id is null and nature = 'charge'))), '[]'::jsonb),
    'paiements_sans_frais_reels', (select count(*) from public.payments where paid_at >= d30 and provider_fee_gnf is null and provider is not null),
    'rapprochements_en_ecart', (select count(*) from public.rapprochements where statut = 'ecart_a_traiter'),
    'reglages_modifies', coalesce((select jsonb_agg(jsonb_build_object('at', j.created_at, 'qui', coalesce(a.full_name, 'Équipe'), 'cle', j.target_id, 'detail', j.detail, 'motif', j.motif) order by j.created_at desc)
        from public.console_journal j left join public.agents a on a.id = j.actor_id where j.created_at >= d30 and j.target_type = 'parametre'), '[]'::jsonb),
    'equipe', coalesce((select jsonb_agg(jsonb_build_object('nom', full_name, 'role', coalesce(console_role, role), 'finance', finance, 'actif', active) order by finance desc, full_name)
        from public.agents where role = 'admin'), '[]'::jsonb)
  ) into r;
  return r;
end $$;

revoke all on function public.fn_withdraw_preparer(uuid, text), public.fn_withdraw_approuver(uuid, text), public.fn_withdraw_preparation_retirer(uuid),
  public.fn_withdraw_requests(), public.fn_console_controle() from public, anon;
grant execute on function public.fn_withdraw_preparer(uuid, text), public.fn_withdraw_approuver(uuid, text), public.fn_withdraw_preparation_retirer(uuid),
  public.fn_withdraw_requests(), public.fn_console_controle() to authenticated;
