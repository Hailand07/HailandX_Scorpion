/**
 * Erreurs de Flotte en phrases claires (refonte, lot L0 — `FLOTTE_SPECIFICATIONS.md` §3.4, §4.4, §9).
 * Règle : une erreur n'est jamais affichée comme « aucune mission » ; un réseau coupé n'est jamais affiché comme « mission perdue ».
 */

import { depuis, estReseau, etatDe, type ErreurSb, type EtatChargement } from '@hailandx/kit/src/lecture';

// Fonctions communes déplacées dans `@hailandx/kit` (lot V1) : Flotte et Vendeur lisent leurs données de la même façon.
export { depuis, estReseau, etatDe };
export type { ErreurSb, EtatChargement };

/** Textes exacts des états (spécifications §9). */
export const TEXTES = {
  aucune_mission: (rayonKm: number, alertes: boolean) => `Aucune mission à moins de ${rayonKm} km pour l’instant. ${alertes ? 'Vous serez prévenu (son et vibration) dès qu’une arrive.' : 'La liste se met à jour toute seule.'}`,
  position_recherche: 'Recherche de votre position…',
  position_refusee: 'Localisation refusée : Flotte ne peut pas trouver les missions autour de vous.',
  hors_ligne: 'Connexion perdue. Les informations se mettront à jour au retour du réseau.',
  erreur_missions: 'Impossible de récupérer les missions.',
  mission_prise: 'Mission prise par un autre livreur.',
  mission_annulee: 'Le client a annulé cette commande.',
  mission_remise: 'Cette livraison est déjà terminée.',
  mission_autre: 'Cette mission ne vous est plus confiée : l’équipe Hailand l’a reprise ou confiée à un autre livreur.',
  mission_hors_ligne: 'Connexion perdue : la mission reste affichée. Vos actions seront vérifiées au retour du réseau.',
} as const;

/** Message de la base (« ERREUR : mission déjà prise… ») traduit en phrase claire pour le livreur. */
export function messageErreur(e: ErreurSb | null | undefined): string {
  if (!e) return '';
  if (estReseau(e)) return TEXTES.hors_ligne;
  const brut = (e.message ?? '').replace(/^.*?:\s*/, '').trim();
  if (/déjà prise|indisponible/.test(brut) && /mission/.test(brut)) return TEXTES.mission_prise;
  return brut ? brut.charAt(0).toUpperCase() + brut.slice(1) : 'Une erreur est survenue. Réessayez.';
}
