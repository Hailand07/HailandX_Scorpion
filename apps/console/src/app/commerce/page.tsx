'use client';
import { useEffect, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { Chiffre, Tableau, usePeriode } from '@/components/Periode';

interface Boutique { nom: string; statut: string; colis: number; gmv_gnf: number; annules: number; annules_boutique: number; preparation_min: number | null; litiges: number; produits_actifs: number; ruptures: number; commission_gnf: number }
interface Ligne { nom: string; quantite: number; gmv_gnf: number }
interface Commerce { gmv_gnf: number; colis: number; commandes: number; commission_gnf: number; boutiques_inscrites: number; boutiques_ouvertes: number; boutiques_actives: number; litiges_ouverts: number; produits: Ligne[]; categories: Ligne[]; boutiques: Boutique[] }
const STATUT: Record<string, string> = { ouverte: 'ouverte', preparation: 'en préparation', bientot: 'bientôt', suspendue: 'suspendue' };
const min = (m: number | null) => (m === null ? '—' : m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`);

/** Pôle Commerce (lot C5, `HAILANDX.md` §104.4) : ventes, boutiques, commissions, produits et catégories, performance de chaque boutique. */
export default function CommercePage() {
  const { sb } = useConsole();
  const { p, selecteur } = usePeriode('mois');
  const [c, setC] = useState<Commerce | null>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => { void sb.rpc('fn_console_commerce', { p_debut: p.debut, p_fin: p.fin }).then(({ data, error }) => { setErreur(Boolean(error)); if (!error) setC(data as Commerce); }); }, [sb, p.debut, p.fin]);
  const tete = [...(c?.boutiques ?? [])].sort((x, y) => y.gmv_gnf - x.gmv_gnf).find((b) => b.gmv_gnf > 0);
  const totalCat = (c?.categories ?? []).reduce((n, x) => n + x.gmv_gnf, 0);
  return (
    <>
      <PageHead title="Ventes" sub={c ? (c.colis === 0 ? `${p.libelle} : aucune vente pour l’instant · ${c.boutiques_ouvertes} boutique${c.boutiques_ouvertes > 1 ? 's' : ''} ouverte${c.boutiques_ouvertes > 1 ? 's' : ''}.` : `${p.libelle} : ${formatGnf(c.gmv_gnf)} de ventes sur ${c.colis} colis, ${formatGnf(c.commission_gnf)} de commissions pour Hailand · ${c.boutiques_actives} boutique${c.boutiques_actives > 1 ? 's' : ''} active${c.boutiques_actives > 1 ? 's' : ''} sur ${c.boutiques_ouvertes} ouverte${c.boutiques_ouvertes > 1 ? 's' : ''}${tete ? ` · en tête : ${tete.nom}` : ''}.`) : `${p.libelle} · lecture des ventes…`} />
      {selecteur}
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Les chiffres du commerce n’ont pas pu être lus.</p>}
      <section aria-label="Chiffres" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre l="Volume des ventes" v={c ? formatGnf(c.gmv_gnf) : '…'} sub={c ? `${c.colis} colis · ${c.commandes} commandes` : ''} />
        <Chiffre l="Commissions générées" v={c ? formatGnf(c.commission_gnf) : '…'} sub="Gagnées à la remise des colis" />
        <Chiffre l="Boutiques" v={c ? `${c.boutiques_actives} actives` : '…'} sub={c ? `${c.boutiques_ouvertes} ouvertes · ${c.boutiques_inscrites} inscrites` : ''} />
        <Chiffre l="Litiges" v={c ? String(c.litiges_ouverts) : '…'} sub="Ouverts sur la période" />
      </section>
      <Panel title="Performance des boutiques" className="overflow-hidden">
        <Tableau entetes={['Boutique', 'Colis', 'Ventes', 'Commission', 'Annulés (par elle)', 'Préparation', 'Ruptures', 'Litiges']} vide="Aucune boutique."
          lignes={(c?.boutiques ?? []).map((b) => [<span key="n">{b.nom}<span className="block text-[11.5px] font-semibold text-muted">{STATUT[b.statut] ?? b.statut}</span></span>, b.colis, formatGnf(b.gmv_gnf, false), formatGnf(b.commission_gnf, false), `${b.annules} (${b.annules_boutique})`, min(b.preparation_min), `${b.ruptures} / ${b.produits_actifs}`, b.litiges])} />
      </Panel>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Produits les plus vendus" className="overflow-hidden">
          <Tableau entetes={['Produit', 'Quantité', 'Ventes']} vide="Pas encore de vente sur la période." lignes={(c?.produits ?? []).map((x) => [x.nom, x.quantite, formatGnf(x.gmv_gnf, false)])} />
        </Panel>
        <Panel title="Ventes par catégorie" className="overflow-hidden">
          <Tableau entetes={['Catégorie', 'Quantité', 'Ventes', 'Part']} vide="Pas encore de vente sur la période." lignes={(c?.categories ?? []).map((x) => [x.nom, x.quantite, formatGnf(x.gmv_gnf, false), totalCat ? `${Math.round((x.gmv_gnf / totalCat) * 100)} %` : '—'])} />
          <p className="border-t border-line-soft px-[18px] py-3 text-[12px] font-semibold text-muted">Sert à l’étude de la commission par catégorie (ECONOMIE_HAILAND.md E4) : à comparer avec la marge des vendeurs de chaque catégorie.</p>
        </Panel>
      </div>
    </>
  );
}
