'use client';
import { useEffect, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { Chiffre, Tableau, usePeriode } from '@/components/Periode';

interface Livreur { nom: string; statut: string; acceptees: number; remises: number; echouees: number; gains_gnf: number; distance_km: number; duree_moy_min: number | null; especes_encaissees_gnf: number; especes_reversees_gnf: number; especes_en_main_gnf: number }
interface Zone { quartier: string; livraisons: number; frais_moyens_gnf: number; distance_moy_km: number | null; duree_moy_min: number | null; marge_livraison_gnf: number }
interface Logistique {
  proposees: number; acceptees: number; remises: number; echouees: number; incidents: Record<string, number>; livraison_facturee_gnf: number; part_livreurs_gnf: number;
  marge_livraison_gnf: number; transport_hailand_gnf: number; distance_km: number; duree_moy_min: number | null; livreurs: Livreur[]; zones: Zone[];
}
const INCIDENT: Record<string, string> = { absent: 'client absent', refuse: 'colis refusé', abime: 'colis abîmé' };
const min = (m: number | null) => (m === null ? '—' : m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`);

/** Pôle Flotte et logistique (lot C6, `HAILANDX.md` §104.4) : réussites et échecs, coût réel des livraisons, livreurs, rentabilité par quartier. */
export default function LogistiquePage() {
  const { sb } = useConsole();
  const { p, selecteur } = usePeriode('mois');
  const [l, setL] = useState<Logistique | null>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => { void sb.rpc('fn_console_logistique', { p_debut: p.debut, p_fin: p.fin }).then(({ data, error }) => { setErreur(Boolean(error)); if (!error) setL(data as Logistique); }); }, [sb, p.debut, p.fin]);
  const reussite = l && l.acceptees ? Math.round((l.remises / l.acceptees) * 100) : null;
  const resultat = l ? l.marge_livraison_gnf - l.transport_hailand_gnf : 0;
  const incidents = l ? Object.entries(l.incidents).map(([k, n]) => `${n} ${INCIDENT[k] ?? k}`).join(' · ') : '';
  return (
    <>
      <PageHead title="Livraison" sub={l ? (l.acceptees === 0 ? `${p.libelle} : aucune livraison pour l’instant.` : `${p.libelle} : ${l.remises} colis remis sur ${l.acceptees} acceptés (${Math.round((l.remises / l.acceptees) * 100)} % de réussite)${l.echouees ? `, ${l.echouees} échec${l.echouees > 1 ? 's' : ''}` : ''} · durée moyenne ${min(l.duree_moy_min)} · la livraison rapporte ${formatGnf(l.marge_livraison_gnf)} à Hailand.`) : `${p.libelle} · lecture des livraisons…`} />
      {selecteur}
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Les chiffres de la flotte n’ont pas pu être lus.</p>}
      <section aria-label="Chiffres" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre l="Livraisons réussies" v={l ? `${l.remises}` : '…'} sub={l ? `${l.acceptees} acceptées · ${l.proposees} proposées${reussite !== null ? ` · ${reussite} % de réussite` : ''}` : ''} />
        <Chiffre l="Échecs et incidents" v={l ? String(l.echouees) : '…'} sub={incidents || 'Aucun incident à la porte'} rouge={Boolean(l?.echouees)} />
        <Chiffre l="Distance et temps" v={l ? `${l.distance_km} km` : '…'} sub={l ? `Temps moyen d’une livraison : ${min(l.duree_moy_min)}` : ''} />
        <Chiffre l="Frais de livraison facturés" v={l ? formatGnf(l.livraison_facturee_gnf) : '…'} sub={l ? `Part des livreurs ${formatGnf(l.part_livreurs_gnf, false)}` : ''} />
        <Chiffre l="Marge de livraison" v={l ? formatGnf(l.marge_livraison_gnf) : '…'} sub="Part des frais gardée par Hailand" />
        <Chiffre l="Coût du transport de Hailand" v={l ? formatGnf(l.transport_hailand_gnf) : '…'} sub="Carburant, entretien, usure des véhicules (dépenses)" />
        <Chiffre l="Résultat de la livraison" v={l ? formatGnf(resultat) : '…'} sub="Marge − coût du transport" rouge={resultat < 0} />
        <Chiffre l="Coût moyen d’une livraison" v={l && l.remises ? formatGnf(Math.round((l.part_livreurs_gnf + l.transport_hailand_gnf) / l.remises)) : '—'} sub="Part du livreur + transport de Hailand" />
      </section>
      <Panel title="Livreurs" className="overflow-hidden">
        <Tableau entetes={['Livreur', 'Acceptées', 'Remises', 'Échouées', 'Gains', 'Distance', 'Temps moyen', 'Espèces encaissées', 'Reversées', 'En main']} vide="Aucun livreur sur la période."
          lignes={(l?.livreurs ?? []).map((x) => [x.nom, x.acceptees, x.remises, x.echouees, formatGnf(x.gains_gnf, false), `${x.distance_km} km`, min(x.duree_moy_min), formatGnf(x.especes_encaissees_gnf, false), formatGnf(x.especes_reversees_gnf, false), formatGnf(x.especes_en_main_gnf, false)])} />
      </Panel>
      <Panel title="Rentabilité par quartier de livraison" className="overflow-hidden">
        <Tableau entetes={['Quartier', 'Livraisons', 'Frais moyens', 'Distance moyenne', 'Temps moyen', 'Marge Hailand']} vide="Aucune livraison sur la période."
          lignes={(l?.zones ?? []).map((z) => [z.quartier, z.livraisons, formatGnf(z.frais_moyens_gnf, false), z.distance_moy_km === null ? '—' : `${z.distance_moy_km} km`, min(z.duree_moy_min), formatGnf(z.marge_livraison_gnf, false)])} />
        <p className="border-t border-line-soft px-[18px] py-3 text-[12px] font-semibold text-muted">Sert à l’étude de la tarification par zone (ECONOMIE_HAILAND.md E5) ; le dernier kilomètre (trajets des livreurs) précisera les durées et les difficultés d’accès.</p>
      </Panel>
    </>
  );
}
