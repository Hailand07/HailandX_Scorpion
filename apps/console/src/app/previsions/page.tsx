'use client';
import { useEffect, useMemo, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { Chiffre, Tableau } from '@/components/Periode';
import type { Direction } from '@/lib/direction';
import { PALIERS, reserve, seuilColisJour, simuler, type Hypotheses } from '@/lib/prevision';

const DEFAUT: Hypotheses = {
  panierGnf: 150_000, livraisonGnf: 20_000, commissionPct: 8, partLivreurPct: 90, enLignePct: 30, fraisPaiementPct: 2, fraisPaiementFixeGnf: 200,
  variablesParColisGnf: 0, annulationPct: 5, chargesFixesMoisGnf: 0, usureMoisGnf: 0, fixesPar100Gnf: 0,
};
const CHAMPS: { k: keyof Hypotheses; l: string; unite: string; aide: string }[] = [
  { k: 'panierGnf', l: 'Panier moyen', unite: 'GNF', aide: 'Articles d’un colis' },
  { k: 'livraisonGnf', l: 'Livraison facturée', unite: 'GNF', aide: 'Par colis, en moyenne' },
  { k: 'commissionPct', l: 'Commission', unite: '%', aide: 'Sur les articles (réglage)' },
  { k: 'partLivreurPct', l: 'Part du livreur', unite: '%', aide: 'Des frais de livraison (réglage)' },
  { k: 'enLignePct', l: 'Payé en ligne', unite: '%', aide: 'Le reste en espèces' },
  { k: 'fraisPaiementPct', l: 'Frais de paiement', unite: '%', aide: 'Du montant payé en ligne' },
  { k: 'fraisPaiementFixeGnf', l: 'Frais fixes par paiement', unite: 'GNF', aide: 'Chap Chap Pay : 200 GNF' },
  { k: 'variablesParColisGnf', l: 'Autres coûts par colis', unite: 'GNF', aide: 'Emballage, SMS, carburant pris en charge…' },
  { k: 'annulationPct', l: 'Colis annulés', unite: '%', aide: 'Ne rapportent rien' },
  { k: 'chargesFixesMoisGnf', l: 'Charges fixes par mois', unite: 'GNF', aide: 'Loyers, salaires, abonnements' },
  { k: 'usureMoisGnf', l: 'Usure des investissements', unite: 'GNF / mois', aide: 'Motos, téléphones, matériel' },
  { k: 'fixesPar100Gnf', l: 'Charges en plus par 100 colis / jour', unite: 'GNF / mois', aide: 'Équipe, locaux… au-delà des 100 premiers colis' },
];
const champ = 'h-10 w-full rounded-[12px] border border-line bg-card px-3 text-right text-[14px] font-bold outline-none focus:border-ink';
const g = (n: number) => formatGnf(n, false);

/** Prévisions (lot C9, `HAILANDX.md` §104.4) : budget, seuil de rentabilité, simulations à 10 / 100 / 500 / 1 000 colis par jour. */
export default function PrevisionsPage() {
  const { sb } = useConsole();
  const [h, setH] = useState<Hypotheses>(DEFAUT);
  const [source, setSource] = useState<string>('Valeurs par défaut');
  const [perso, setPerso] = useState('');
  useEffect(() => {
    const fin = new Date(); const debut = new Date(fin.getTime() - 90 * 86_400_000);
    void Promise.all([
      sb.from('settings').select('key,value').in('key', ['commission_bps', 'courier_share_bps']),
      sb.rpc('fn_console_direction', { p_debut: debut.toISOString(), p_fin: fin.toISOString() }),
    ]).then(([s, d]) => {
      const reg = Object.fromEntries(((s.data ?? []) as { key: string; value: unknown }[]).map((x) => [x.key, Number(x.value)]));
      const dir = d.data as Direction | null;
      setH((avant) => {
        const n = { ...avant };
        if (Number.isFinite(reg.commission_bps)) n.commissionPct = reg.commission_bps / 100;
        if (Number.isFinite(reg.courier_share_bps)) n.partLivreurPct = reg.courier_share_bps / 100;
        if (dir) {
          if (dir.colis_remis > 0) { n.panierGnf = Math.round(dir.remis_gnf / dir.colis_remis); n.livraisonGnf = Math.round(dir.livraison_facturee_gnf / dir.colis_remis); n.variablesParColisGnf = Math.round(dir.charges_variables_gnf / dir.colis_remis); }
          if (dir.colis + dir.colis_annules > 0) n.annulationPct = Math.round((dir.colis_annules / (dir.colis + dir.colis_annules)) * 100);
          n.chargesFixesMoisGnf = dir.charges_fixes_mois_gnf || n.chargesFixesMoisGnf;
          n.usureMoisGnf = Math.round(dir.usure_gnf / 3);
        }
        return n;
      });
      setSource(dir?.colis_remis ? `Préremplies avec les réglages et les ${dir.colis_remis} colis remis des 90 derniers jours` : 'Préremplies avec les réglages (pas encore assez de colis remis pour les moyennes)');
    });
  }, [sb]);
  const paliers = useMemo(() => { const p: number[] = [...PALIERS]; const x = Number(perso); if (x > 0 && !p.includes(x)) p.push(x); return p.sort((a, b) => a - b); }, [perso]);
  const sims = paliers.map((n) => simuler(h, n));
  const seuil = seuilColisJour(h);
  const un = simuler(h, 1);
  return (
    <>
      <PageHead title="Prévisions" sub={seuil === null ? 'Avec les hypothèses actuelles, chaque colis fait perdre de l’argent : Hailand n’est jamais rentable. Revoyez les hypothèses ci-dessous.' : `Hailand est rentable à partir de ${seuil} colis remis par jour (${seuil * 30} par mois), avec ${g(un.margeParColisGnf)} de marge par colis. Simulations de 10 à 1 000 colis par jour ci-dessous.`} />
      <section aria-label="Repères" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre l="Seuil de rentabilité" v={seuil === null ? 'Jamais' : `${seuil} colis / jour`} sub={seuil === null ? 'Chaque colis fait perdre de l’argent : revoir les hypothèses' : `${seuil * 30} colis par mois`} rouge={seuil === null} />
        <Chiffre l="Marge par colis remis" v={g(un.margeParColisGnf)} sub="Après livreur, paiement et coûts variables" rouge={un.margeParColisGnf < 0} />
        <Chiffre l="Charges fixes du mois" v={g(h.chargesFixesMoisGnf + h.usureMoisGnf)} sub={h.fixesPar100Gnf ? `Aujourd’hui · ${g(h.fixesPar100Gnf)} en plus par tranche de 100 colis / jour` : 'Usure comprise · ne grandissent pas avec le volume (hypothèse ci-dessous)'} />
        <Chiffre l="Réserve de sécurité" v={g(reserve(h))} sub={`3 mois de charges · ${g(reserve(h, true))} avant une expansion`} />
      </section>
      <Panel title="Simulations sur un mois (30 jours)" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-[18px] pb-3 text-[13px] font-semibold text-muted">
          <label htmlFor="perso">Ajouter un palier :</label>
          <input id="perso" inputMode="numeric" value={perso} onChange={(e) => setPerso(e.target.value.replace(/\D/g, ''))} placeholder="colis / jour" className="h-9 w-32 rounded-[12px] border border-line bg-card px-3 text-[13.5px] font-bold outline-none focus:border-ink" />
        </div>
        <Tableau entetes={['Colis par jour', 'Colis remis / mois', 'Ventes', 'Commission', 'Marge de livraison', 'Frais de paiement', 'Autres coûts', 'Charges fixes', 'Résultat']} vide=""
          lignes={sims.map((s) => [
            seuil !== null && s.colisJour >= seuil ? String(s.colisJour) : `${s.colisJour} (sous le seuil)`, s.remisMois, g(s.ventesGnf), g(s.commissionGnf), g(s.margeLivraisonGnf), `−${g(s.fraisPaiementGnf)}`, `−${g(s.variablesGnf)}`, `−${g(s.fixesGnf)}`,
            <span key="r" className={s.resultatGnf < 0 ? 'text-danger-ink' : 'text-[#1f6b3a]'}>{s.resultatGnf < 0 ? '' : '+'}{g(s.resultatGnf)}</span>,
          ])} />
      </Panel>
      <Panel title="Hypothèses">
        <p className="px-[18px] pb-3 text-[13px] font-semibold text-muted">{source}. Modifiez-les pour tester un autre scénario (rien n’est enregistré, les réglages réels ne changent pas).</p>
        <div className="grid grid-cols-1 gap-3 px-[18px] pb-[18px] sm:grid-cols-2 lg:grid-cols-3">
          {CHAMPS.map((c) => (
            <label key={c.k} className="flex flex-col gap-1">
              <span className="text-[12.5px] font-semibold">{c.l} <span className="font-semibold text-muted">({c.unite})</span></span>
              <input inputMode="decimal" value={String(h[c.k]).replace('.', ',')} className={champ}
                onChange={(e) => { const v = Number(e.target.value.replace(/\s/g, '').replace(',', '.')); if (Number.isFinite(v) && v >= 0) setH({ ...h, [c.k]: v }); }} />
              <span className="text-[11.5px] font-semibold text-muted">{c.aide}</span>
            </label>
          ))}
        </div>
        <div className="flex justify-end px-[18px] pb-[18px]"><button type="button" onClick={() => { setH(DEFAUT); setSource('Valeurs par défaut'); }} className="h-10 rounded-full border border-line bg-card px-4 text-[13.5px] font-semibold">Revenir aux valeurs par défaut</button></div>
      </Panel>
    </>
  );
}
