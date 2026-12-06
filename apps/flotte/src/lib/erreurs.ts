/**
 * Erreurs de Flotte en phrases claires (refonte, lot L0 — `FLOTTE_SPECIFICATIONS.md` §3.4, §4.4, §9).
 * Règle : une erreur n'est jamais affichée comme « aucune mission » ; un réseau coupé n'est jamais affiché comme « mission perdue ».
 */

/** Ce que vaut le dernier chargement d'une liste. */
export type EtatChargement = 'chargement' | 'ok' | 'hors_ligne' | 'erreur';

/** Erreur renvoyée par Supabase (ou par le réseau) : message et code éventuels. */
export interface ErreurSb { message?: string; code?: string; details?: string | null }

/** Vrai si l'échec vient du réseau (téléphone hors ligne, requête qui n'est pas partie ou n'a pas abouti). */
export function estReseau(e: ErreurSb | null | undefined, enLigne: boolean = typeof navigator === 'undefined' || navigator.onLine !== false): boolean {
  if (!enLigne) return true;
  const m = `${e?.message ?? ''} ${e?.details ?? ''}`.toLowerCase();
  return /failed to fetch|fetch failed|networkerror|network request failed|load failed|timeout|timed out|aborted/.test(m);
}

/** État d'un chargement selon son erreur (null = réussi). */
export function etatDe(e: ErreurSb | null | undefined, enLigne?: boolean): EtatChargement {
  if (!e) return 'ok';
  return estReseau(e, enLigne) ? 'hors_ligne' : 'erreur';
}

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

/** « il y a 2 min » pour la dernière mise à jour réussie. */
export function depuis(ms: number | null, maintenant = Date.now()): string {
  if (ms === null) return '';
  const s = Math.max(0, Math.round((maintenant - ms) / 1000));
  if (s < 60) return 'à l’instant';
  const m = Math.round(s / 60);
  return m < 60 ? `il y a ${m} min` : `il y a ${Math.round(m / 60)} h`;
}
