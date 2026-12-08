-- Refonte de la Console, lot R2 (HAILANDX.md §105.2) : file unique « À traiter » et « Je m'en occupe ».
-- Accord du fondateur le 2026-12-08. Ne modifie aucune donnée existante : une petite table + 3 fonctions.
begin;

-- Qui, dans l'équipe, s'occupe de quel élément de la file. Clé = « sorte:identifiant » (ex. « litige:<uuid> »).
create table if not exists public.prises_en_charge (
  cle text primary key check (cle ~ '^[a-z_]+:[0-9a-zA-Z-]+$'),
  agent_id uuid not null,
  pris_le timestamptz not null default now()
);
alter table public.prises_en_charge enable row level security;
revoke all on public.prises_en_charge from anon, authenticated;
grant select on public.prises_en_charge to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'prises_en_charge' and policyname = 'prises_en_charge_lecture_equipe') then
    create policy prises_en_charge_lecture_equipe on public.prises_en_charge for select to authenticated using (public.is_admin());
  end if;
end $$;

-- « Je m'en occupe » : prend l'élément (ou le reprend à un collègue). Les prises de plus de 7 jours sont oubliées.
create or replace function public.fn_console_prendre(p_cle text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  if p_cle is null or p_cle !~ '^[a-z_]+:[0-9a-zA-Z-]+$' then raise exception 'élément inconnu'; end if;
  delete from public.prises_en_charge where pris_le < now() - interval '7 days';
  insert into public.prises_en_charge (cle, agent_id) values (p_cle, auth.uid())
    on conflict (cle) do update set agent_id = excluded.agent_id, pris_le = now();
end $$;

-- « Libérer » : l'élément redevient libre pour toute l'équipe.
create or replace function public.fn_console_lacher(p_cle text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  delete from public.prises_en_charge where cle = p_cle;
end $$;

-- La file : tout ce qui attend une action de l'équipe, en une seule lecture. L'urgence et le délai sont calculés dans la Console.
create or replace function public.fn_console_a_traiter() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'réservé à l''équipe Hailand'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('sorte', t.sorte, 'id', t.id, 'depuis', t.depuis, 'titre', t.titre, 'detail', t.detail, 'montant_gnf', t.montant,
      'pris_par', pc.agent_id, 'pris_par_nom', coalesce(nullif(btrim(a.full_name), ''), case when pc.agent_id is not null then 'un membre de l''équipe' end), 'pris_le', pc.pris_le,
      'moi', pc.agent_id is not null and pc.agent_id = auth.uid()) order by t.depuis)
    from (
      -- Commandes à confirmer par appel
      select 'confirmation' sorte, o.id::text id, o.created_at depuis, 'Commande à confirmer' titre,
        coalesce(o.buyer_phone, 'Client') || case when o.confirm_attempts > 0 then ' · ' || o.confirm_attempts || ' appel(s) sans réponse' else '' end detail, o.total_gnf::bigint montant
        from public.orders o
       where o.confirmation = 'a_confirmer' and exists (select 1 from public.parcels p where p.order_id = o.id and p.status <> 'annule')
      union all
      -- Colis prêts que personne n'a pris depuis 45 min
      select 'colis_bloque', p.id::text, coalesce(p.ready_at, p.created_at), 'Colis bloqué', s.name || ' · prêt, aucun livreur', p.subtotal_gnf::bigint
        from public.parcels p join public.shops s on s.id = p.shop_id
       where p.status in ('prepare', 'mission_proposee') and coalesce(p.ready_at, p.created_at) < now() - interval '45 minutes'
      union all
      -- Incidents de livraison sur un colis encore en cours
      select 'incident', p.id::text, p.incident_at, 'Incident de livraison', s.name || ' · ' || coalesce(p.incident_kind, 'incident'), p.subtotal_gnf::bigint
        from public.parcels p join public.shops s on s.id = p.shop_id
       where p.incident_kind is not null and p.incident_at is not null and p.status not in ('remis', 'annule', 'litige')
      union all
      select 'litige', d.id::text, d.created_at, 'Litige ouvert', coalesce(s.name, 'Colis') || ' · ' || coalesce(d.reason, 'motif non précisé'), p.subtotal_gnf::bigint
        from public.disputes d left join public.parcels p on p.id = d.parcel_id left join public.shops s on s.id = p.shop_id
       where d.status = 'ouvert'
      union all
      select 'avis_signale', r.id::text, r.created_at, 'Avis signalé', coalesce(s.name, 'Boutique') || ' · ' || coalesce(r.reason, 'signalement'), null::bigint
        from public.review_reports r left join public.shops s on s.id = r.shop_id
       where r.status = 'ouvert'
      union all
      select 'certification', c.declaration_id::text, c.requested_at, 'Certification demandée', coalesce(s.name, 'Boutique'), null::bigint
        from public.certification_priorities c left join public.shops s on s.id = c.shop_id
       where c.status = 'a_verifier'
      union all
      select 'livreur_candidat', c.user_id::text, c.created_at, 'Dossier de livreur', coalesce(nullif(btrim(c.full_name), ''), 'Candidat') || coalesce(' · ' || c.vehicle, ''), null::bigint
        from public.couriers c where c.status = 'candidat'
      union all
      select 'especes', c.user_id::text, coalesce(c.last_seen_at, c.created_at), 'Espèces à récupérer', coalesce(nullif(btrim(c.full_name), ''), 'Livreur') || ' · au-dessus de son plafond', (c.cash_balance_gnf - c.cash_limit_gnf)::bigint
        from public.couriers c where c.cash_balance_gnf > c.cash_limit_gnf
      union all
      select case when r.prepare_par is null then 'retrait_a_preparer' else 'retrait_a_approuver' end, r.id::text, coalesce(r.prepare_le, r.created_at),
        case when r.prepare_par is null then 'Retrait à préparer' else 'Retrait à approuver' end,
        coalesce(s.name, c.full_name, 'Demande') || ' · ' || coalesce(r.method, ''), r.amount_gnf::bigint
        from public.payout_requests r left join public.shops s on s.id = r.shop_id left join public.couriers c on c.user_id = r.courier_id
       where r.status = 'demande'
      union all
      select 'versement_a_approuver', v.id::text, v.prepare_le, 'Versement à approuver',
        coalesce(s.name, c.full_name, 'Bénéficiaire') || coalesce(' · réf. ' || v.reference, ''), v.montant_gnf::bigint
        from public.versements_a_approuver v left join public.shops s on v.kind = 'boutique' and s.id = v.target_id left join public.couriers c on v.kind <> 'boutique' and c.user_id = v.target_id
       where v.statut = 'a_approuver'
      union all
      select 'rapprochement', r.id::text, r.created_at, 'Écart de rapprochement', coalesce(ct.nom, 'Compte') || ' · du ' || to_char(r.debut, 'DD/MM') || ' au ' || to_char(r.fin, 'DD/MM'), abs(r.ecart_gnf)
        from public.rapprochements r left join public.comptes_tresorerie ct on ct.id = r.compte_id
       where r.statut = 'ecart_a_traiter'
    ) t
    left join public.prises_en_charge pc on pc.cle = t.sorte || ':' || t.id
    left join public.agents a on a.id = pc.agent_id
  ), '[]'::jsonb);
end $$;

revoke all on function public.fn_console_prendre(text), public.fn_console_lacher(text), public.fn_console_a_traiter() from public, anon;
grant execute on function public.fn_console_prendre(text), public.fn_console_lacher(text), public.fn_console_a_traiter() to authenticated;

commit;
