import { haversine } from './nav';

/** Mesure brute du GPS. */
export interface Raw { lat: number; lng: number; accuracy: number; speed: number | null; at: number }

/** Précision au-delà de laquelle une mesure est ignorée tant qu'une meilleure, récente, existe (mètres). */
export const MAX_ACC_M = 80;
/** Une meilleure mesure reste « récente » pendant ce délai (ms) : au-delà, on accepte même une mesure imprécise. */
export const FRESH_MS = 30_000;
/** Vitesse impossible en ville pour un livreur (m/s, ≈ 144 km/h) : un tel saut est une erreur du GPS. */
export const MAX_SPEED_MS = 40;

/**
 * Faut-il garder cette mesure (flux client cible, `HAILANDX.md` §73, lot F) ? Écarte :
 * - une mesure imprécise (> 80 m) quand une mesure correcte de moins de 30 s existe déjà (les antennes « sautent » en intérieur) ;
 * - un saut impossible (plus de 40 m/s depuis la dernière mesure gardée), au-delà de ce qu'expliquent les deux précisions.
 * La toute première mesure est toujours gardée : mieux vaut une position approximative que rien.
 */
export function acceptFix(prev: Raw | null, next: Raw): boolean {
  if (!prev) return true;
  const age = next.at - prev.at;
  if (next.accuracy > MAX_ACC_M && prev.accuracy <= MAX_ACC_M && age < FRESH_MS) return false;
  const dt = Math.max(age, 1) / 1000;
  const d = haversine([prev.lng, prev.lat], [next.lng, next.lat]);
  return d - prev.accuracy - next.accuracy <= MAX_SPEED_MS * dt;
}

/**
 * Lissage (filtre de Kalman simplifié, une dimension par axe) : à l'arrêt ou au pas, la position tremble de quelques mètres ;
 * on la moyenne en donnant plus de poids à la mesure la plus précise. En mouvement (> 3 m/s, soit 11 km/h), la mesure est prise
 * telle quelle pour ne pas retarder le guidage virage par virage.
 */
export function smoothFix(prev: Raw | null, next: Raw): Raw {
  if (!prev || (next.speed ?? 0) > 3) return next;
  const dt = Math.max(next.at - prev.at, 0) / 1000;
  // L'incertitude de la position lissée grandit avec le temps écoulé (déplacement possible d'environ 1,5 m/s au pas).
  const p = prev.accuracy ** 2 + (1.5 * dt) ** 2;
  const r = next.accuracy ** 2;
  const k = p / (p + r);
  return {
    lat: prev.lat + k * (next.lat - prev.lat),
    lng: prev.lng + k * (next.lng - prev.lng),
    accuracy: Math.sqrt((1 - k) * p),
    speed: next.speed,
    at: next.at,
  };
}
