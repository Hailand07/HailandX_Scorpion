/**
 * Gains du livreur par période (refonte, lot L6 — `FLOTTE_SPECIFICATIONS.md` §5).
 * Source : `ledger_entries` (compte `courier`, sortes `gain_livreur` et `gain_retour`), que le livreur lit déjà (règle `ledger_read`).
 * Une annulation tardive y écrit aussi un `gain_livreur` (le déplacement payé, §45) : il compte donc dans les gains (décision §103).
 */
export type Periode = 'jour' | 'semaine' | 'mois';
export const PERIODES: { id: Periode; label: string }[] = [
  { id: 'jour', label: 'Aujourd’hui' },
  { id: 'semaine', label: 'Semaine' },
  { id: 'mois', label: 'Mois' },
];
export const SORTES_GAIN = ['gain_livreur', 'gain_retour'] as const;

export interface LigneGain {
  id: number | string;
  kind: string;
  amount_gnf: number;
  created_at: string;
  parcels: { status: string; distance_km: number | null; shops: { name: string } | null } | null;
}
export type Nature = 'livraison' | 'deplacement' | 'retour';

/** Début de la période (heure locale) : aujourd'hui 0 h, lundi 0 h, le 1er du mois 0 h. */
export function debutPeriode(p: Periode, now = new Date()): Date {
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  if (p === 'semaine') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (p === 'mois') d.setDate(1);
  return d;
}
/** La date la plus ancienne à charger pour pouvoir afficher les trois périodes. */
export function debutChargement(now = new Date()): Date {
  const s = debutPeriode('semaine', now), m = debutPeriode('mois', now);
  return s < m ? s : m;
}

export function natureDe(l: LigneGain): Nature {
  if (l.kind === 'gain_retour') return 'retour';
  return l.parcels?.status === 'remis' ? 'livraison' : 'deplacement';
}

export interface Resume { total: number; livraisons: number; km: number; deplacements: number; retours: number; lignes: LigneGain[] }
export function resumer(lignes: LigneGain[], debut: Date): Resume {
  const r: Resume = { total: 0, livraisons: 0, km: 0, deplacements: 0, retours: 0, lignes: [] };
  for (const l of lignes) {
    if (l.amount_gnf <= 0 || new Date(l.created_at) < debut) continue;
    r.lignes.push(l); r.total += l.amount_gnf;
    const n = natureDe(l);
    if (n === 'livraison') { r.livraisons += 1; r.km += Number(l.parcels?.distance_km ?? 0); }
    else if (n === 'deplacement') r.deplacements += 1;
    else r.retours += 1;
  }
  r.km = Math.round(r.km * 10) / 10;
  return r;
}

/** « 3 livraisons · 12,4 km · 1 déplacement payé · 1 retour » (les zéros sont omis, sauf les livraisons). */
export function phraseResume(r: Resume): string {
  const pl = (n: number, s: string) => `${n} ${s}${n > 1 ? 's' : ''}`;
  return [
    pl(r.livraisons, 'livraison'),
    r.km > 0 ? `${r.km.toLocaleString('fr-FR')} km` : null,
    r.deplacements > 0 ? `${pl(r.deplacements, 'déplacement')} payé${r.deplacements > 1 ? 's' : ''}` : null,
    r.retours > 0 ? pl(r.retours, 'retour') : null,
  ].filter(Boolean).join(' · ');
}
