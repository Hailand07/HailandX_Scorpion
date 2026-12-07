-- Lot C8 (HAILANDX.md §104.4, ECONOMIE_HAILAND.md E12) : administration et contrôle. Autorisé par le fondateur le 2026-12-07
-- (toutes les migrations du plan §104).
--  1. Versement en deux temps : un membre de l'équipe PRÉPARE le versement d'une boutique ou d'un livreur ; le rôle « finance »
--     (fondateur et associé) l'APPROUVE (le versement est alors enregistré, le destinataire prévenu) ou le REFUSE avec un motif.
--     Décision du fondateur : la même personne peut préparer et approuver au début (cumul) ; c'est permis, mais marqué
--     « même personne » et visible dans le contrôle. Le retrait de l'appel direct à fn_payout_record est dans
--     2026-12-30_versement_direct_ferme.sql, à appliquer APRÈS la mise en ligne de la Console qui passe par l'approbation.
--  2. fn_console_controle() : ce qui demande une vérification (versements en attente ou approuvés par la même personne,
--     dépenses sans fournisseur ou sans compte, paiements en ligne sans frais réels, rapprochements en écart, réglages modifiés).

create table if not exists public.versements_a_approuver (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('boutique', 'livreur')),
  target_id uuid not null,
  montant_gnf integer not null check (montant_gnf > 0),
  reference text,
  prepare_par uuid not null default auth.uid(),
  prepare_le timestamptz not null default now(),
  statut text not null default 'a_approuver' check (statut in ('a_approuver', 'approuve', 'refuse', 'annule')),
  decide_par uuid,
  decide_le timestamptz,
  motif text,
  payout_id uuid,               -- versement enregistré (payouts.id) ; sans clé étrangère pour que la remise à zéro puisse vider payouts
  meme_personne boolean not null default false
);
comment on table public.versements_a_approuver is 'Versements préparés par l''équipe et approuvés par le rôle finance (HAILANDX.md §104.4, lot C8). Gardés pour toujours.';
create unique index if not exists versements_a_approuver_un on public.versements_a_approuver (kind, target_id) where statut = 'a_approuver';
create index if not exists versements_a_approuver_date on public.versements_a_approuver (prepare_le desc);
alter table public.versements_a_approuver enable row level security;
drop policy if exists versements_a_approuver_lire on public.versements_a_approuver;
create policy versements_a_approuver_lire on public.versements_a_approuver for select to authenticated using (public.is_admin());
revoke insert, update, delete, truncate on public.versements_a_approuver from anon, authenticated;

create or replace function public.fn_versement_preparer(p_kind text, p_target uuid, p_montant integer, p_ref text default null)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare acc text := case p_kind when 'boutique' then 'shop' when 'livreur' then 'courier' end; m public.payout_methods; pay integer; v uuid; nom text;
begin
  if not public.is_admin() then raise exception 'versement : réservé à l''équipe Hailand'; end if;
  if acc is null then raise exception 'versement : destinataire inconnu'; end if;
  if p_montant is null or p_montant <= 0 then raise exception 'versement : montant invalide'; end if;
  select * into m from public.payout_methods
   where (acc = 'shop' and shop_id = p_target) or (acc = 'courier' and courier_id = p_target) order by created_at desc limit 1;
  if not found then raise exception 'versement : aucun moyen de versement enregistré'; end if;
  if m.usable_from > now() then raise exception 'versement : moyen de versement modifié récemment, utilisable à partir du %', to_char(m.usable_from, 'DD/MM à HH24:MI'); end if;
  pay := private.payable_gnf(acc, p_target);
  if p_montant > pay then raise exception 'versement : montant supérieur au disponible (% GNF)', pay; end if;
  if exists (select 1 from public.versements_a_approuver where kind = p_kind and target_id = p_target and statut = 'a_approuver') then
    raise exception 'versement : un versement est déjà en attente d''approbation pour ce destinataire';
  end if;
  insert into public.versements_a_approuver (kind, target_id, montant_gnf, reference) values (p_kind, p_target, p_montant, nullif(btrim(coalesce(p_ref, '')), ''))
  returning id into v;
  select coalesce((select name from public.shops where id = p_target), (select full_name from public.couriers where user_id = p_target), '—') into nom;
  perform private.journal('versement_prepare', p_kind, p_target::text, jsonb_build_object('montant', p_montant, 'versement', v));
  perform private.notify_admins('argent', 'Versement à approuver', public.fn_gnf(p_montant) || ' GNF pour ' || nom || ' (' || p_kind || ').', '/console/argent');
  return v;
end $$;

create or replace function public.fn_versement_decider(p_id uuid, p_approuver boolean, p_ref text default null, p_motif text default null)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare x public.versements_a_approuver; pay uuid;
begin
  if not public.fn_is_finance() then raise exception 'versement : l''approbation est réservée au rôle finance (fondateur et associé)'; end if;
  select * into x from public.versements_a_approuver where id = p_id for update;
  if not found then raise exception 'versement : introuvable'; end if;
  if x.statut <> 'a_approuver' then raise exception 'versement : déjà traité'; end if;
  if p_approuver then
    pay := public.fn_payout_record(x.kind, x.target_id, x.montant_gnf, coalesce(nullif(btrim(coalesce(p_ref, '')), ''), x.reference));
    update public.versements_a_approuver set statut = 'approuve', decide_par = auth.uid(), decide_le = now(), payout_id = pay,
           reference = coalesce(nullif(btrim(coalesce(p_ref, '')), ''), reference), meme_personne = (prepare_par = auth.uid())
     where id = p_id;
    perform private.journal('versement_approuve', x.kind, x.target_id::text, jsonb_build_object('montant', x.montant_gnf, 'versement', p_id, 'meme_personne', x.prepare_par = auth.uid()));
    return pay;
  end if;
  if length(btrim(coalesce(p_motif, ''))) < 3 then raise exception 'versement : indiquez le motif du refus'; end if;
  update public.versements_a_approuver set statut = 'refuse', decide_par = auth.uid(), decide_le = now(), motif = btrim(p_motif) where id = p_id;
  perform private.journal('versement_refuse', x.kind, x.target_id::text, jsonb_build_object('montant', x.montant_gnf, 'versement', p_id), p_motif);
  return null;
end $$;

-- Celui qui a préparé (ou le rôle finance) peut retirer un versement encore en attente, par exemple après une erreur de montant.
create or replace function public.fn_versement_annuler(p_id uuid)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare x public.versements_a_approuver;
begin
  select * into x from public.versements_a_approuver where id = p_id for update;
  if not found or not public.is_admin() then raise exception 'versement : introuvable'; end if;
  if x.prepare_par <> auth.uid() and not public.fn_is_finance() then raise exception 'versement : seul celui qui l''a préparé ou le rôle finance peut le retirer'; end if;
  if x.statut <> 'a_approuver' then raise exception 'versement : déjà traité'; end if;
  update public.versements_a_approuver set statut = 'annule', decide_par = auth.uid(), decide_le = now() where id = p_id;
  perform private.journal('versement_annule', x.kind, x.target_id::text, jsonb_build_object('montant', x.montant_gnf, 'versement', p_id));
end $$;

-- Liste lisible des versements (en attente et 100 derniers traités), avec les noms.
create or replace function public.fn_versements_liste()
returns table (id uuid, kind text, target_id uuid, nom text, montant_gnf integer, reference text, statut text, motif text, meme_personne boolean,
               prepare_le timestamptz, prepare_par_nom text, decide_le timestamptz, decide_par_nom text, moyen text, compte text, titulaire text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'versement : réservé à l''équipe Hailand'; end if;
  return query
  select v.id, v.kind, v.target_id, coalesce(s.name, c.full_name, '—'), v.montant_gnf, v.reference, v.statut, v.motif, v.meme_personne,
         v.prepare_le, coalesce(a1.full_name, 'Équipe'), v.decide_le, a2.full_name, m.method, m.account_number, m.holder_name
    from (select * from public.versements_a_approuver w where w.statut = 'a_approuver'
          union all (select * from public.versements_a_approuver w where w.statut <> 'a_approuver' order by w.decide_le desc nulls last limit 100)) v
    left join public.shops s on v.kind = 'boutique' and s.id = v.target_id
    left join public.couriers c on v.kind = 'livreur' and c.user_id = v.target_id
    left join public.agents a1 on a1.id = v.prepare_par
    left join public.agents a2 on a2.id = v.decide_par
    left join lateral (select pm.method, pm.account_number, pm.holder_name from public.payout_methods pm
       where (v.kind = 'boutique' and pm.shop_id = v.target_id) or (v.kind = 'livreur' and pm.courier_id = v.target_id) order by pm.created_at desc limit 1) m on true
   order by (v.statut = 'a_approuver') desc, coalesce(v.decide_le, v.prepare_le) desc;
end $$;

create or replace function public.fn_console_controle()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb; d30 timestamptz := now() - interval '30 days';
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select jsonb_build_object(
    'versements_en_attente', (select count(*) from public.versements_a_approuver where statut = 'a_approuver'),
    'versements_en_attente_gnf', (select coalesce(sum(montant_gnf), 0) from public.versements_a_approuver where statut = 'a_approuver'),
    'versements_meme_personne', (select count(*) from public.versements_a_approuver where statut = 'approuve' and meme_personne and decide_le >= d30),
    'versements_hors_circuit', (select count(*) from public.payouts p where p.created_at >= d30 and not exists (select 1 from public.versements_a_approuver v where v.payout_id = p.id)),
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

revoke all on function public.fn_versement_preparer(text, uuid, integer, text), public.fn_versement_decider(uuid, boolean, text, text),
  public.fn_versement_annuler(uuid), public.fn_versements_liste(), public.fn_console_controle() from public, anon;
grant execute on function public.fn_versement_preparer(text, uuid, integer, text), public.fn_versement_decider(uuid, boolean, text, text),
  public.fn_versement_annuler(uuid), public.fn_versements_liste(), public.fn_console_controle() to authenticated;
