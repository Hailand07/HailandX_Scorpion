'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { Chiffre, Tableau } from '@/components/Periode';
import type { Direction } from '@/lib/direction';
import { moisPrecedents } from '@/lib/controle';

interface Controle {
  versements_en_attente: number; versements_en_attente_gnf: number; retraits_a_preparer?: number; versements_meme_personne: number; versements_hors_circuit: number;
  depenses_sans_fournisseur: { id: string; date: string; libelle: string; montant_gnf: number; sans_compte: boolean }[];
  paiements_sans_frais_reels: number; rapprochements_en_ecart: number;
  reglages_modifies: { at: string; qui: string; cle: string; detail: { avant?: unknown; apres?: unknown }; motif: string | null }[];
  equipe: { nom: string; role: string; finance: boolean; actif: boolean }[];
}
const g = (n: number) => formatGnf(n, false);
const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Pôle 6 Administration et contrôle (lot C8, `HAILANDX.md` §104.4) : ce qui demande une vérification et les rapports financiers mensuels. */
export default function ControlePage() {
  const { sb } = useConsole();
  const [c, setC] = useState<Controle | null>(null);
  const [erreur, setErreur] = useState(false);
  const [rapports, setRapports] = useState<{ libelle: string; d: Direction | null }[] | null>(null);
  useEffect(() => {
    void sb.rpc('fn_console_controle').then(({ data, error }) => { setErreur(Boolean(error)); if (!error) setC(data as Controle); });
    const mois = moisPrecedents(new Date(), 12);
    void Promise.all(mois.map((m) => sb.rpc('fn_console_direction', { p_debut: m.debut, p_fin: m.fin })))
      .then((rs) => setRapports(mois.map((m, i) => ({ libelle: m.libelle, d: rs[i].error ? null : (rs[i].data as Direction) }))));
  }, [sb]);
  const points = c ? c.versements_en_attente + c.versements_meme_personne + c.versements_hors_circuit + c.depenses_sans_fournisseur.length + c.rapprochements_en_ecart : 0;
  return (
    <>
      <PageHead title="Administration et contrôle" sub="Vérifications des 30 derniers jours, équipe, rapports financiers mensuels" />
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Le contrôle n’a pas pu être lu.</p>}
      <section aria-label="Vérifications" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre l="Versements et retraits à approuver" v={c ? String(c.versements_en_attente) : '…'} sub={c ? `${g(c.versements_en_attente_gnf)} · ${c.retraits_a_preparer ?? 0} retrait${(c.retraits_a_preparer ?? 0) > 1 ? 's' : ''} à préparer · Argent` : ''} />
        <Chiffre l="Préparés et approuvés par la même personne" v={c ? String(c.versements_meme_personne) : '…'} sub="Permis au début, à éviter ensuite" rouge={Boolean(c?.versements_meme_personne)} />
        <Chiffre l="Versements hors approbation" v={c ? String(c.versements_hors_circuit) : '…'} sub="Enregistrés sans passer par l’approbation" rouge={Boolean(c?.versements_hors_circuit)} />
        <Chiffre l="Rapprochements en écart" v={c ? String(c.rapprochements_en_ecart) : '…'} sub={c ? `${c.paiements_sans_frais_reels} paiement${c.paiements_sans_frais_reels > 1 ? 's' : ''} sans frais réels du prestataire` : ''} rouge={Boolean(c?.rapprochements_en_ecart)} />
      </section>
      {c && points === 0 && <p className="rounded-2xl bg-[#e6f2ea] px-4 py-3 text-[13.5px] font-bold text-[#1f6b3a]">Rien à vérifier pour le moment.</p>}
      <Panel title="Dépenses à compléter" className="overflow-hidden">
        <Tableau entetes={['Dépense', 'Date', 'Manque', 'Montant']} vide="Toutes les dépenses des 30 derniers jours ont un fournisseur et un compte."
          lignes={(c?.depenses_sans_fournisseur ?? []).map((d) => [d.libelle, jour(`${d.date}T12:00:00Z`), d.sans_compte ? 'compte payeur' : 'fournisseur', g(d.montant_gnf)])} />
        <p className="border-t border-line-soft px-[18px] py-3 text-[12.5px] font-semibold text-muted">À corriger dans <Link href="/argent/depenses" className="underline">Argent → Dépenses</Link> (annuler puis saisir de nouveau : une écriture ne se modifie pas).</p>
      </Panel>
      <Panel title="Rapports financiers mensuels" className="overflow-hidden">
        <Tableau entetes={['Mois', 'Généré', 'Dépensé', 'Résultat', 'Colis remis', 'Ventes', 'Clients actifs', 'Marge par colis']} vide="Lecture en cours…"
          lignes={(rapports ?? []).map(({ libelle, d }) => d ? [libelle, g(d.genere_gnf), g(d.depense_gnf),
            <span key="r" className={d.resultat_gnf < 0 ? 'text-danger-ink' : 'text-[#1f6b3a]'}>{d.resultat_gnf > 0 ? '+' : ''}{g(d.resultat_gnf)}</span>,
            d.colis_remis, g(d.gmv_gnf), d.clients_actifs, d.marge_par_colis_gnf == null ? '—' : g(d.marge_par_colis_gnf)] : [libelle, 'lecture impossible', '', '', '', '', '', ''])} />
        <p className="border-t border-line-soft px-[18px] py-3 text-[12.5px] font-semibold text-muted">Chaque mois se détaille dans <Link href="/direction" className="underline">Direction</Link> (Période… du 1er au dernier jour).</p>
      </Panel>
      <Panel title="Réglages modifiés (30 jours)" className="overflow-hidden">
        <Tableau entetes={['Réglage', 'Quand', 'Qui', 'Avant → après', 'Motif']} vide="Aucun réglage modifié."
          lignes={(c?.reglages_modifies ?? []).map((r) => [r.cle, jour(r.at), r.qui, `${String(r.detail?.avant ?? '—')} → ${String(r.detail?.apres ?? '—')}`, r.motif ?? '—'])} />
      </Panel>
      <Panel title="Équipe et autorisations" className="overflow-hidden">
        <Tableau entetes={['Membre', 'Rôle', 'Finance', 'Compte']} vide="—"
          lignes={(c?.equipe ?? []).map((a) => [a.nom, a.role, a.finance ? 'oui' : '—', a.actif ? 'actif' : 'désactivé'])} />
        <p className="border-t border-line-soft px-[18px] py-3 text-[12.5px] font-semibold text-muted">Le rôle finance (comptabilité, approbation des versements) est réservé au fondateur et à son associé. Comptes : <Link href="/equipe" className="underline">Comptes et équipe</Link> · historique complet : <Link href="/journal" className="underline">Journal</Link>.</p>
      </Panel>
    </>
  );
}
