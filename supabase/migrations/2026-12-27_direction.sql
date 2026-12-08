-- Lot C4 (HAILANDX.md §104.4, ECONOMIE_HAILAND.md E9, E10) : le tableau de bord de direction de la Console — les 5 questions et
-- les 12 indicateurs sur une période, et le détail de chaque chiffre. Autorisé par le fondateur le 2026-12-07.
-- Définitions (ECONOMIE_HAILAND.md) :
--  • Généré (chiffre d'affaires de Hailand) = commission sur les articles + marge de livraison (+ autres revenus positifs).
--  • Dépensé = charges fixes + charges variables + usure des investissements sur la période + frais de paiement + autres coûts.
--  • Résultat = généré − dépensé. Marge contributive = généré − frais de paiement − charges variables − autres coûts.
--  • Usure d'un investissement = montant ÷ (durée en mois × 30,44 jours) × jours de la période où il s'use.
--  • Seuil de rentabilité = charges fixes du mois ÷ marge contributive par colis remis.
-- Ce que Hailand doit et possède est lu par fn_console_tresorerie (lot C3) : c'est l'état à l'instant, pas sur la période.

create or replace function public.fn_console_direction(p_debut timestamptz, p_fin timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  com bigint; marge bigint; frais bigint; autres_pos bigint; autres_neg bigint; fixes bigint; variables bigint; usure bigint; marketing bigint;
  commande bigint; colis integer; annules integer; remis integer; remis_gnf bigint; livraison bigint; gain_livreurs bigint;
  actifs integer; nouveaux integer; t jsonb; genere bigint; depense bigint; contributive bigint; fixes_mois bigint; d0 date := p_debut::date; d1 date := p_fin::date;
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  select coalesce(sum(amount_gnf) filter (where kind in ('commission', 'annulation_commission', 'remboursement_partiel_commission')), 0),
         coalesce(sum(amount_gnf) filter (where kind = 'marge_livraison'), 0),
         coalesce(sum(amount_gnf) filter (where kind in ('frais_paiement', 'frais_paiement_ajustement', 'frais_paiement_annulation')), 0),
         coalesce(sum(amount_gnf) filter (where kind not in ('commission', 'annulation_commission', 'remboursement_partiel_commission', 'marge_livraison', 'frais_paiement', 'frais_paiement_ajustement', 'frais_paiement_annulation') and amount_gnf > 0), 0),
         coalesce(sum(amount_gnf) filter (where kind not in ('commission', 'annulation_commission', 'remboursement_partiel_commission', 'marge_livraison', 'frais_paiement', 'frais_paiement_ajustement', 'frais_paiement_annulation') and amount_gnf < 0), 0)
    into com, marge, frais, autres_pos, autres_neg
    from public.ledger_entries where account = 'platform' and created_at >= p_debut and created_at < p_fin;
  select coalesce(sum(montant_gnf) filter (where type_charge = 'fixe'), 0), coalesce(sum(montant_gnf) filter (where type_charge = 'variable'), 0),
         coalesce(sum(montant_gnf) filter (where categorie = 'marketing'), 0)
    into fixes, variables, marketing
    from public.depenses where statut = 'valide' and nature = 'charge' and date_dep >= d0 and date_dep < d1;
  select coalesce(round(sum(montant_gnf::numeric / (amortissement_mois * 30.4375)
           * greatest(0, least(d1, (date_dep + make_interval(months => amortissement_mois))::date) - greatest(d0, date_dep)))), 0)
    into usure from public.depenses where statut = 'valide' and nature = 'investissement';
  select coalesce(sum(subtotal_gnf) filter (where status <> 'annule'), 0), count(*) filter (where status <> 'annule'), count(*) filter (where status = 'annule')
    into commande, colis, annules from public.parcels where created_at >= p_debut and created_at < p_fin;
  select count(*), coalesce(sum(subtotal_gnf), 0), coalesce(sum(delivery_fee_gnf), 0)
    into remis, remis_gnf, livraison from public.parcels where status = 'remis' and delivered_at >= p_debut and delivered_at < p_fin;
  select coalesce(sum(amount_gnf), 0) into gain_livreurs from public.ledger_entries where account = 'courier' and kind = 'gain_livreur' and created_at >= p_debut and created_at < p_fin;
  select count(distinct buyer_id) into actifs from public.orders where created_at >= p_debut and created_at < p_fin;
  select count(*) into nouveaux from (select buyer_id from public.orders group by buyer_id having min(created_at) >= p_debut and min(created_at) < p_fin) x;
  t := public.fn_console_tresorerie();
  fixes_mois := (t->>'charges_fixes_mois_gnf')::bigint;
  genere := com + marge + autres_pos;
  depense := fixes + variables + usure - frais - autres_neg;
  contributive := com + marge + autres_pos + frais + autres_neg - variables;
  return jsonb_build_object(
    'genere_gnf', genere, 'commission_gnf', com, 'marge_livraison_gnf', marge, 'autres_revenus_gnf', autres_pos,
    'depense_gnf', depense, 'charges_fixes_gnf', fixes, 'charges_variables_gnf', variables, 'usure_gnf', usure, 'frais_paiement_gnf', -frais, 'autres_couts_gnf', -autres_neg,
    'resultat_gnf', genere - depense, 'marge_contributive_gnf', contributive,
    'gmv_gnf', commande, 'colis', colis, 'colis_annules', annules, 'colis_remis', remis, 'remis_gnf', remis_gnf, 'livraison_facturee_gnf', livraison,
    'marge_par_colis_gnf', case when remis > 0 then round(contributive::numeric / remis) end,
    'cout_livraison_gnf', case when remis > 0 then round(gain_livreurs::numeric / remis) end,
    'clients_actifs', actifs, 'nouveaux_clients', nouveaux, 'marketing_gnf', marketing,
    'cac_gnf', case when nouveaux > 0 then round(marketing::numeric / nouveaux) end,
    'charges_fixes_mois_gnf', fixes_mois,
    'seuil_colis_mois', case when remis > 0 and contributive > 0 then ceil(fixes_mois::numeric / (contributive::numeric / remis)) end,
    'tresorerie', t
  );
end $$;

-- Détail d'un chiffre : les opérations qui le composent (500 au plus, les plus récentes d'abord).
create or replace function public.fn_console_detail(p_quoi text, p_debut timestamptz, p_fin timestamptz)
returns table (at timestamptz, libelle text, montant_gnf bigint, ref text) language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'console : réservé à l''équipe Hailand'; end if;
  if p_quoi = 'revenus' then
    return query select l.created_at, l.kind, l.amount_gnf::bigint, coalesce('HX-' || upper(left(l.parcel_id::text, 4)), 'commande ' || upper(left(l.order_id::text, 4)), '')
      from public.ledger_entries l where l.account = 'platform' and l.created_at >= p_debut and l.created_at < p_fin order by l.created_at desc limit 500;
  elsif p_quoi = 'depenses' then
    return query select d.date_dep::timestamptz, d.categorie || ' · ' || d.libelle || case when d.nature = 'investissement' then ' (investissement, ' || d.amortissement_mois || ' mois)' else ' (' || d.type_charge || ')' end,
        d.montant_gnf, coalesce(d.fournisseur, '')
      from public.depenses d where d.statut = 'valide' and (d.date_dep >= p_debut::date and d.date_dep < p_fin::date or d.nature = 'investissement') order by d.date_dep desc limit 500;
  elsif p_quoi = 'commandes' then
    return query select p.created_at, s.name || ' · ' || p.status, p.subtotal_gnf::bigint, 'HX-' || upper(left(p.id::text, 4))
      from public.parcels p join public.shops s on s.id = p.shop_id where p.created_at >= p_debut and p.created_at < p_fin order by p.created_at desc limit 500;
  elsif p_quoi = 'livraisons' then
    return query select p.delivered_at, s.name || ' · frais facturés ' || p.delivery_fee_gnf, coalesce((select l.amount_gnf from public.ledger_entries l where l.parcel_id = p.id and l.account = 'courier' and l.kind = 'gain_livreur' limit 1), 0)::bigint, 'HX-' || upper(left(p.id::text, 4))
      from public.parcels p join public.shops s on s.id = p.shop_id where p.status = 'remis' and p.delivered_at >= p_debut and p.delivered_at < p_fin order by p.delivered_at desc limit 500;
  elsif p_quoi = 'clients' then
    return query select min(o.created_at), 'Client ' || upper(left(o.buyer_id::text, 4)) || ' · ' || count(*) || ' commande' || case when count(*) > 1 then 's' else '' end,
        sum(o.subtotal_gnf)::bigint, case when min(o.created_at) >= p_debut and (select min(o2.created_at) from public.orders o2 where o2.buyer_id = o.buyer_id) >= p_debut then 'nouveau' else '' end
      from public.orders o where o.created_at >= p_debut and o.created_at < p_fin group by o.buyer_id order by 1 desc limit 500;
  else
    raise exception 'console : détail inconnu';
  end if;
end $$;

revoke all on function public.fn_console_direction(timestamptz, timestamptz), public.fn_console_detail(text, timestamptz, timestamptz) from public, anon;
grant execute on function public.fn_console_direction(timestamptz, timestamptz), public.fn_console_detail(text, timestamptz, timestamptz) to authenticated;
