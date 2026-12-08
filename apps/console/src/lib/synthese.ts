/**
 * Pilotage → Synthèse (refonte §105.5) : la page de direction répond au lieu de poser des questions.
 * Une phrase-verdict (gagne ou perd, combien, comparé à quand) et l'objectif de rentabilité (colis remis par jour face au seuil).
 */
import { formatGnf } from '@hailandx/commerce';
import { variation, type Direction, type Periode } from './direction';

const pct = (v: number | null, p: Periode) => (v === null ? '' : v === 0 ? ` (stable par rapport ${p.comparaison})` : ` (${v > 0 ? '+' : ''}${v} % par rapport ${p.comparaison})`);

export function verdict(d: Direction, avant: Direction | null, p: Periode): string {
  if (!d.genere_gnf && !d.depense_gnf) return `${p.libelle} : aucune activité enregistrée pour l’instant.`;
  const gagne = d.resultat_gnf >= 0;
  const vG = avant ? variation(d.genere_gnf, avant.genere_gnf) : null;
  const vD = avant ? variation(d.depense_gnf, avant.depense_gnf) : null;
  const tete = `${p.libelle}, Hailand ${gagne ? 'gagne' : 'perd'} ${formatGnf(Math.abs(d.resultat_gnf))} : elle a généré ${formatGnf(d.genere_gnf)}${pct(vG, p)} et dépensé ${formatGnf(d.depense_gnf)}${pct(vD, p)}.`;
  if (d.seuil_colis_mois != null) return `${tete} Elle est rentable à partir de ${d.seuil_colis_mois} colis remis par mois (${Math.ceil(d.seuil_colis_mois / 30)} par jour).`;
  if (d.marge_par_colis_gnf != null && d.marge_par_colis_gnf <= 0) return `${tete} Chaque commande coûte encore plus qu’elle ne rapporte : la marge par commande est à rendre positive.`;
  return tete;
}

/** Objectif de rentabilité : colis remis par jour sur la période écoulée, face au seuil par jour. */
export function objectif(d: Direction, p: Periode, maintenant = Date.now()): { parJour: number; cible: number; part: number } | null {
  if (d.seuil_colis_mois == null) return null;
  const debut = Date.parse(p.debut);
  const fin = Math.min(Date.parse(p.fin), maintenant);
  const jours = Math.max(1, Math.ceil((fin - debut) / 86_400_000));
  const parJour = Math.round((d.colis_remis / jours) * 10) / 10;
  const cible = Math.ceil(d.seuil_colis_mois / 30);
  return { parJour, cible, part: cible ? parJour / cible : 0 };
}
