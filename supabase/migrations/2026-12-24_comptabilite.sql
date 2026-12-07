-- Lot C3 (HAILANDX.md §104.4, ECONOMIE_HAILAND.md E3, E8, E11, E12) : la comptabilité de l'entreprise dans la Console.
-- Autorisé par le fondateur le 2026-12-07 (toutes les migrations du plan §104).
--  1. Rôle « finance » (décision du fondateur, Phase 0 n° 6) : le fondateur et son associé. Seul ce rôle écrit en comptabilité ;
--     toute l'équipe (administrateurs) peut lire.
--  2. Trésorerie : les comptes réels de Hailand (caisse, Orange Money, MTN, banque, solde chez un prestataire de paiement) et leurs
--     mouvements. Le solde d'un compte = la somme de ses mouvements. Un mouvement ne s'efface jamais : il s'annule par un mouvement
--     inverse (« annulation »).
--  3. Dépenses : registre des charges (8 catégories, fixes ou variables) et des investissements (avec leur durée d'usure en mois).
--     Une dépense payée depuis un compte crée le mouvement de sortie ; l'annuler crée le mouvement inverse.
--  4. Rapprochement : pour un prestataire et une période, ce que la base attend (payé − frais) face au relevé du prestataire ;
--     l'écart est gardé et doit être expliqué.
--  5. fn_console_tresorerie() : trésorerie réelle, argent des autres (vendeurs, livreurs, clients, séquestre, portefeuilles),
--     argent libre, réserve cible (3 mois de charges fixes, ECONOMIE_HAILAND.md E11).

-- 1. Rôle « finance ».
alter table public.agents add column if not exists finance boolean not null default false;
comment on column public.agents.finance is 'Rôle finance (HAILANDX.md §104.4, C3) : peut écrire en comptabilité (trésorerie, dépenses, rapprochements). Décision du fondateur : le fondateur et son associé.';
update public.agents a set finance = true
 where a.role = 'admin' and a.active and (a.console_role = 'fondateur' or exists (select 1 from auth.users u where u.id = a.id and u.phone like '%623770166'));

create or replace function public.fn_is_finance() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.agents a where a.id = auth.uid() and a.active and a.role = 'admin' and a.finance)
$$;
revoke all on function public.fn_is_finance() from public, anon;
grant execute on function public.fn_is_finance() to authenticated;

create or replace function private.exiger_finance() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.fn_is_finance() then raise exception 'comptabilité : réservé au rôle finance (fondateur et associé)'; end if;
end $$;
revoke all on function private.exiger_finance() from public, anon, authenticated;

-- 2. Comptes de trésorerie et mouvements.
create table if not exists public.comptes_tresorerie (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique check (length(btrim(nom)) between 2 and 60),
  type text not null check (type in ('caisse', 'orange_money', 'mtn_momo', 'banque', 'prestataire', 'autre')),
  prestataire text check (prestataire in ('chapchappay', 'djomy')),
  actif boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  check ((type = 'prestataire') = (prestataire is not null))
);
comment on table public.comptes_tresorerie is 'Comptes réels de Hailand (caisse, Orange Money, MTN, banque, solde chez un prestataire de paiement) — lot C3, HAILANDX.md §104.4.';

create table if not exists public.depenses (
  id uuid primary key default gen_random_uuid(),
  date_dep date not null,
  categorie text not null check (categorie in ('transport', 'personnel', 'technologie', 'communication', 'marketing', 'administration', 'paiements', 'logistique')),
  type_charge text not null default 'variable' check (type_charge in ('fixe', 'variable')),
  nature text not null default 'charge' check (nature in ('charge', 'investissement')),
  libelle text not null check (length(btrim(libelle)) between 2 and 160),
  fournisseur text,
  montant_gnf bigint not null check (montant_gnf > 0),
  amortissement_mois integer check (amortissement_mois between 1 and 240),
  compte_id uuid references public.comptes_tresorerie (id),
  justificatif text,
  statut text not null default 'valide' check (statut in ('valide', 'annulee')),
  motif_annulation text,
  annulee_par uuid,
  annulee_le timestamptz,
  saisi_par uuid,
  created_at timestamptz not null default now(),
  check (nature = 'charge' or amortissement_mois is not null)
);
create index if not exists depenses_date on public.depenses (date_dep);
comment on table public.depenses is 'Registre des dépenses et investissements de Hailand (lot C3, ECONOMIE_HAILAND.md E3) : 8 catégories, charge fixe ou variable ; un investissement s''use sur amortissement_mois. Jamais effacée : annulée avec un motif.';

create table if not exists public.mouvements_tresorerie (
  id bigint generated always as identity primary key,
  compte_id uuid not null references public.comptes_tresorerie (id),
  date_op date not null,
  montant_gnf bigint not null check (montant_gnf <> 0),
  nature text not null check (nature in ('solde_ouverture', 'apport', 'depense', 'investissement', 'encaissement', 'versement_vendeur', 'versement_livreur',
    'remboursement_client', 'especes_livreur', 'virement', 'frais', 'retrait_associes', 'ajustement', 'annulation')),
  libelle text not null,
  reference text,
  depense_id uuid references public.depenses (id),
  annule_id bigint references public.mouvements_tresorerie (id),
  saisi_par uuid,
  created_at timestamptz not null default now()
);
create index if not exists mouvements_tresorerie_compte on public.mouvements_tresorerie (compte_id, date_op);
create unique index if not exists mouvements_tresorerie_une_annulation on public.mouvements_tresorerie (annule_id) where annule_id is not null;
comment on table public.mouvements_tresorerie is 'Mouvements des comptes réels de Hailand (lot C3) : solde d''un compte = somme de ses mouvements. Jamais effacé ni modifié : annulé par un mouvement inverse.';

create table if not exists public.rapprochements (
  id uuid primary key default gen_random_uuid(),
  compte_id uuid not null references public.comptes_tresorerie (id),
  debut date not null,
  fin date not null check (fin >= debut),
  base_brut_gnf bigint not null,
  base_frais_gnf bigint not null,
  base_net_gnf bigint not null,
  releve_net_gnf bigint not null,
  ecart_gnf bigint generated always as (releve_net_gnf - base_net_gnf) stored,
  statut text not null check (statut in ('ok', 'ecart_explique', 'ecart_a_traiter')),
  note text,
  saisi_par uuid,
  created_at timestamptz not null default now()
);
comment on table public.rapprochements is 'Rapprochements (lot C3, ECONOMIE_HAILAND.md E11) : pour un prestataire et une période, ce que la base attend (payé − frais) comparé au relevé du prestataire ; l''écart doit être expliqué.';

-- Lecture : toute l'équipe ; écriture : uniquement par les fonctions ci-dessous (rôle finance).
alter table public.comptes_tresorerie enable row level security;
alter table public.depenses enable row level security;
alter table public.mouvements_tresorerie enable row level security;
alter table public.rapprochements enable row level security;
create policy comptes_tresorerie_lecture on public.comptes_tresorerie for select to authenticated using (public.is_admin());
create policy depenses_lecture on public.depenses for select to authenticated using (public.is_admin());
create policy mouvements_tresorerie_lecture on public.mouvements_tresorerie for select to authenticated using (public.is_admin());
create policy rapprochements_lecture on public.rapprochements for select to authenticated using (public.is_admin());
revoke all on public.comptes_tresorerie, public.depenses, public.mouvements_tresorerie, public.rapprochements from anon;
revoke insert, update, delete, truncate, references, trigger on public.comptes_tresorerie, public.depenses, public.mouvements_tresorerie, public.rapprochements from authenticated;

-- Comptes.
create or replace function public.fn_tresorerie_compte_ajouter(p_nom text, p_type text, p_prestataire text, p_solde_ouverture bigint, p_date date)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v uuid;
begin
  perform private.exiger_finance();
  insert into public.comptes_tresorerie (nom, type, prestataire, created_by) values (btrim(p_nom), p_type, nullif(p_prestataire, ''), auth.uid()) returning id into v;
  if coalesce(p_solde_ouverture, 0) <> 0 then
    insert into public.mouvements_tresorerie (compte_id, date_op, montant_gnf, nature, libelle, saisi_par)
    values (v, coalesce(p_date, current_date), p_solde_ouverture, 'solde_ouverture', 'Solde à l''ouverture du compte dans la Console', auth.uid());
  end if;
  perform private.journal('tresorerie_compte', 'compte_tresorerie', v::text, jsonb_build_object('nom', p_nom, 'type', p_type, 'solde_ouverture', p_solde_ouverture));
  return v;
end $$;

create or replace function public.fn_tresorerie_compte_actif(p_compte uuid, p_actif boolean)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.exiger_finance();
  update public.comptes_tresorerie set actif = p_actif where id = p_compte;
  if not found then raise exception 'comptabilité : compte introuvable'; end if;
  perform private.journal(case when p_actif then 'tresorerie_compte_rouvert' else 'tresorerie_compte_ferme' end, 'compte_tresorerie', p_compte::text);
end $$;

-- Mouvement saisi à la main (apport, encaissement, versements faits, frais, retrait des associés…). Montant signé : + entrée, − sortie.
create or replace function public.fn_tresorerie_mouvement(p_compte uuid, p_date date, p_montant bigint, p_nature text, p_libelle text, p_reference text)
returns bigint language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v bigint;
begin
  perform private.exiger_finance();
  if p_nature in ('depense', 'investissement', 'annulation', 'solde_ouverture', 'virement') then
    raise exception 'comptabilité : une dépense, un virement ou une annulation passe par sa propre action';
  end if;
  if not exists (select 1 from public.comptes_tresorerie where id = p_compte and actif) then raise exception 'comptabilité : compte introuvable ou fermé'; end if;
  if coalesce(btrim(p_libelle), '') = '' then raise exception 'comptabilité : libellé obligatoire'; end if;
  insert into public.mouvements_tresorerie (compte_id, date_op, montant_gnf, nature, libelle, reference, saisi_par)
  values (p_compte, coalesce(p_date, current_date), p_montant, p_nature, btrim(p_libelle), nullif(btrim(p_reference), ''), auth.uid()) returning id into v;
  perform private.journal('tresorerie_mouvement', 'mouvement_tresorerie', v::text, jsonb_build_object('nature', p_nature, 'montant', p_montant));
  return v;
end $$;

-- Virement entre deux comptes de Hailand : deux mouvements, la trésorerie totale ne change pas.
create or replace function public.fn_tresorerie_virement(p_de uuid, p_vers uuid, p_date date, p_montant bigint, p_libelle text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.exiger_finance();
  if p_montant is null or p_montant <= 0 then raise exception 'comptabilité : montant positif attendu'; end if;
  if p_de = p_vers then raise exception 'comptabilité : choisissez deux comptes différents'; end if;
  if (select count(*) from public.comptes_tresorerie where id in (p_de, p_vers) and actif) <> 2 then raise exception 'comptabilité : compte introuvable ou fermé'; end if;
  insert into public.mouvements_tresorerie (compte_id, date_op, montant_gnf, nature, libelle, saisi_par) values
    (p_de, coalesce(p_date, current_date), -p_montant, 'virement', coalesce(nullif(btrim(p_libelle), ''), 'Virement entre comptes'), auth.uid()),
    (p_vers, coalesce(p_date, current_date), p_montant, 'virement', coalesce(nullif(btrim(p_libelle), ''), 'Virement entre comptes'), auth.uid());
  perform private.journal('tresorerie_virement', 'compte_tresorerie', p_de::text, jsonb_build_object('vers', p_vers, 'montant', p_montant));
end $$;

-- Annuler un mouvement saisi par erreur : un mouvement inverse, le premier reste visible.
create or replace function public.fn_tresorerie_annuler(p_mouvement bigint, p_motif text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare m public.mouvements_tresorerie;
begin
  perform private.exiger_finance();
  if coalesce(btrim(p_motif), '') = '' then raise exception 'comptabilité : motif obligatoire'; end if;
  select * into m from public.mouvements_tresorerie where id = p_mouvement;
  if not found then raise exception 'comptabilité : mouvement introuvable'; end if;
  if m.nature = 'annulation' then raise exception 'comptabilité : une annulation ne s''annule pas'; end if;
  if m.depense_id is not null then raise exception 'comptabilité : annulez la dépense elle-même'; end if;
  if exists (select 1 from public.mouvements_tresorerie where annule_id = m.id) then raise exception 'comptabilité : mouvement déjà annulé'; end if;
  insert into public.mouvements_tresorerie (compte_id, date_op, montant_gnf, nature, libelle, annule_id, saisi_par)
  values (m.compte_id, current_date, -m.montant_gnf, 'annulation', 'Annulation : ' || btrim(p_motif), m.id, auth.uid());
  perform private.journal('tresorerie_annulation', 'mouvement_tresorerie', m.id::text, jsonb_build_object('montant', m.montant_gnf), p_motif);
end $$;

-- 3. Dépenses.
create or replace function public.fn_depense_ajouter(p_date date, p_categorie text, p_type_charge text, p_nature text, p_libelle text, p_fournisseur text,
  p_montant bigint, p_amortissement_mois integer, p_compte uuid, p_justificatif text)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare v uuid;
begin
  perform private.exiger_finance();
  if p_compte is not null and not exists (select 1 from public.comptes_tresorerie where id = p_compte and actif) then raise exception 'comptabilité : compte introuvable ou fermé'; end if;
  insert into public.depenses (date_dep, categorie, type_charge, nature, libelle, fournisseur, montant_gnf, amortissement_mois, compte_id, justificatif, saisi_par)
  values (coalesce(p_date, current_date), p_categorie, coalesce(p_type_charge, 'variable'), coalesce(p_nature, 'charge'), btrim(p_libelle), nullif(btrim(p_fournisseur), ''),
          p_montant, case when coalesce(p_nature, 'charge') = 'investissement' then p_amortissement_mois end, p_compte, nullif(btrim(p_justificatif), ''), auth.uid())
  returning id into v;
  if p_compte is not null then
    insert into public.mouvements_tresorerie (compte_id, date_op, montant_gnf, nature, libelle, depense_id, saisi_par)
    values (p_compte, coalesce(p_date, current_date), -p_montant, case when coalesce(p_nature, 'charge') = 'investissement' then 'investissement' else 'depense' end, btrim(p_libelle), v, auth.uid());
  end if;
  perform private.journal('depense_ajout', 'depense', v::text, jsonb_build_object('categorie', p_categorie, 'montant', p_montant, 'nature', coalesce(p_nature, 'charge')));
  return v;
end $$;

create or replace function public.fn_depense_annuler(p_depense uuid, p_motif text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare d public.depenses; m public.mouvements_tresorerie;
begin
  perform private.exiger_finance();
  if coalesce(btrim(p_motif), '') = '' then raise exception 'comptabilité : motif obligatoire'; end if;
  select * into d from public.depenses where id = p_depense for update;
  if not found then raise exception 'comptabilité : dépense introuvable'; end if;
  if d.statut = 'annulee' then raise exception 'comptabilité : dépense déjà annulée'; end if;
  update public.depenses set statut = 'annulee', motif_annulation = btrim(p_motif), annulee_par = auth.uid(), annulee_le = now() where id = d.id;
  select * into m from public.mouvements_tresorerie where depense_id = d.id and nature <> 'annulation' limit 1;
  if found then
    insert into public.mouvements_tresorerie (compte_id, date_op, montant_gnf, nature, libelle, depense_id, annule_id, saisi_par)
    values (m.compte_id, current_date, -m.montant_gnf, 'annulation', 'Annulation de la dépense : ' || btrim(p_motif), d.id, m.id, auth.uid());
  end if;
  perform private.journal('depense_annulation', 'depense', d.id::text, jsonb_build_object('montant', d.montant_gnf), p_motif);
end $$;

-- 4. Rapprochement avec un prestataire de paiement.
create or replace function public.fn_rapprochement_calcul(p_compte uuid, p_debut date, p_fin date)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare prov text; brut bigint; frais bigint; n integer;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select prestataire into prov from public.comptes_tresorerie where id = p_compte;
  if prov is null then raise exception 'comptabilité : choisissez un compte de prestataire de paiement'; end if;
  select coalesce(sum(p.amount_gnf), 0), count(*) into brut, n from public.payments p
   where p.provider = prov and p.paid_at >= p_debut and p.paid_at < p_fin + 1;
  select coalesce(-sum(l.amount_gnf), 0) into frais from public.ledger_entries l
   where l.account = 'platform' and l.kind in ('frais_paiement', 'frais_paiement_ajustement')
     and l.order_id in (select p.order_id from public.payments p where p.provider = prov and p.paid_at >= p_debut and p.paid_at < p_fin + 1);
  return jsonb_build_object('prestataire', prov, 'paiements', n, 'brut_gnf', brut, 'frais_gnf', frais, 'net_gnf', brut - frais);
end $$;

create or replace function public.fn_rapprochement_enregistrer(p_compte uuid, p_debut date, p_fin date, p_releve_net bigint, p_note text)
returns uuid language plpgsql security definer set search_path = public, private, pg_temp as $$
declare c jsonb; v uuid; ecart bigint;
begin
  perform private.exiger_finance();
  c := public.fn_rapprochement_calcul(p_compte, p_debut, p_fin);
  ecart := p_releve_net - (c->>'net_gnf')::bigint;
  insert into public.rapprochements (compte_id, debut, fin, base_brut_gnf, base_frais_gnf, base_net_gnf, releve_net_gnf, statut, note, saisi_par)
  values (p_compte, p_debut, p_fin, (c->>'brut_gnf')::bigint, (c->>'frais_gnf')::bigint, (c->>'net_gnf')::bigint, p_releve_net,
          case when ecart = 0 then 'ok' when coalesce(btrim(p_note), '') <> '' then 'ecart_explique' else 'ecart_a_traiter' end, nullif(btrim(p_note), ''), auth.uid())
  returning id into v;
  perform private.journal('rapprochement', 'rapprochement', v::text, jsonb_build_object('ecart', ecart, 'debut', p_debut, 'fin', p_fin), p_note);
  return v;
end $$;

-- 5. Trésorerie : ce que Hailand possède, ce qui appartient aux autres, ce qui est libre, la réserve cible.
create or replace function public.fn_console_tresorerie()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare comptes jsonb; total bigint; vendeurs bigint; livreurs bigint; clients bigint; sequestre bigint; portefeuilles bigint; especes bigint;
        fixes_moy bigint; mois_complets integer; debut_mois date := date_trunc('month', current_date)::date;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom, 'type', c.type, 'prestataire', c.prestataire, 'actif', c.actif,
           'solde_gnf', coalesce((select sum(m.montant_gnf) from public.mouvements_tresorerie m where m.compte_id = c.id), 0)) order by c.actif desc, c.nom), '[]'::jsonb)
    into comptes from public.comptes_tresorerie c;
  select coalesce(sum(montant_gnf), 0) into total from public.mouvements_tresorerie;
  select coalesce(sum(amount_gnf) filter (where account = 'shop'), 0), coalesce(sum(amount_gnf) filter (where account = 'courier'), 0),
         coalesce(sum(amount_gnf) filter (where account = 'buyer'), 0), coalesce(sum(amount_gnf) filter (where account = 'escrow'), 0),
         coalesce(sum(amount_gnf) filter (where account = 'courier_cash'), 0)
    into vendeurs, livreurs, clients, sequestre, especes from public.ledger_entries;
  select coalesce(sum(balance), 0) into portefeuilles from public.wallets;
  -- Charges fixes moyennes : les 3 derniers mois complets ; à défaut (début d'activité), le mois en cours.
  select count(distinct date_trunc('month', date_dep)) into mois_complets from public.depenses
   where statut = 'valide' and nature = 'charge' and type_charge = 'fixe' and date_dep >= (debut_mois - interval '3 months') and date_dep < debut_mois;
  if mois_complets > 0 then
    select coalesce(sum(montant_gnf), 0) / mois_complets into fixes_moy from public.depenses
     where statut = 'valide' and nature = 'charge' and type_charge = 'fixe' and date_dep >= (debut_mois - interval '3 months') and date_dep < debut_mois;
  else
    select coalesce(sum(montant_gnf), 0) into fixes_moy from public.depenses
     where statut = 'valide' and nature = 'charge' and type_charge = 'fixe' and date_dep >= debut_mois;
  end if;
  return jsonb_build_object(
    'comptes', comptes,
    'tresorerie_gnf', total,
    'autres', jsonb_build_object('vendeurs_gnf', vendeurs, 'livreurs_gnf', livreurs, 'clients_gnf', clients, 'sequestre_gnf', sequestre, 'portefeuilles_gnf', portefeuilles),
    'autres_total_gnf', vendeurs + livreurs + clients + sequestre + portefeuilles,
    'a_recevoir_livreurs_gnf', especes,
    'libre_gnf', total - (vendeurs + livreurs + clients + sequestre + portefeuilles),
    'charges_fixes_mois_gnf', fixes_moy,
    'reserve_cible_gnf', 3 * fixes_moy,
    'depenses_mois_gnf', (select coalesce(sum(montant_gnf), 0) from public.depenses where statut = 'valide' and date_dep >= debut_mois),
    'finance', public.fn_is_finance()
  );
end $$;

revoke all on function public.fn_tresorerie_compte_ajouter(text, text, text, bigint, date), public.fn_tresorerie_compte_actif(uuid, boolean),
  public.fn_tresorerie_mouvement(uuid, date, bigint, text, text, text), public.fn_tresorerie_virement(uuid, uuid, date, bigint, text),
  public.fn_tresorerie_annuler(bigint, text), public.fn_depense_ajouter(date, text, text, text, text, text, bigint, integer, uuid, text),
  public.fn_depense_annuler(uuid, text), public.fn_rapprochement_calcul(uuid, date, date), public.fn_rapprochement_enregistrer(uuid, date, date, bigint, text),
  public.fn_console_tresorerie() from public, anon;
grant execute on function public.fn_tresorerie_compte_ajouter(text, text, text, bigint, date), public.fn_tresorerie_compte_actif(uuid, boolean),
  public.fn_tresorerie_mouvement(uuid, date, bigint, text, text, text), public.fn_tresorerie_virement(uuid, uuid, date, bigint, text),
  public.fn_tresorerie_annuler(bigint, text), public.fn_depense_ajouter(date, text, text, text, text, text, bigint, integer, uuid, text),
  public.fn_depense_annuler(uuid, text), public.fn_rapprochement_calcul(uuid, date, date), public.fn_rapprochement_enregistrer(uuid, date, date, bigint, text),
  public.fn_console_tresorerie() to authenticated;
