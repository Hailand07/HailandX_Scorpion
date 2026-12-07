/**
 * Lecture des données : distinguer le réseau coupé, l'erreur du serveur et la réussite (refonte de Flotte lot L0, étendu à
 * HailandX Vendeur au lot V1 — `HAILANDX.md` §104.5). Règle : une erreur n'est jamais affichée comme une liste vide, et la
 * dernière donnée reçue reste visible avec l'heure de sa dernière mise à jour.
 */

/** Ce que vaut le dernier chargement d'une donnée. */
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

/** Première erreur d'une série de réponses Supabase (null si toutes ont réussi). */
export function premiereErreur(...reponses: ({ error?: ErreurSb | null } | null | undefined)[]): ErreurSb | null {
  for (const r of reponses) if (r?.error) return r.error;
  return null;
}

/** « il y a 2 min » pour la dernière mise à jour réussie. */
export function depuis(ms: number | null, maintenant = Date.now()): string {
  if (ms === null) return '';
  const s = Math.max(0, Math.round((maintenant - ms) / 1000));
  if (s < 60) return 'à l’instant';
  const m = Math.round(s / 60);
  return m < 60 ? `il y a ${m} min` : `il y a ${Math.round(m / 60)} h`;
}
