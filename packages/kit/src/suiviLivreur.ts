/**
 * Suivi du livreur côté client (demande du fondateur, 2026-12-08) : le client voit le même itinéraire que le livreur.
 * L'itinéraire part de la position du livreur (comme dans Flotte, même profil Mapbox) et est recalculé dès que le livreur s'en écarte
 * (il a pris un autre chemin) ; la flèche est accrochée à l'itinéraire et orientée comme la route, puis détachée au bout du trajet
 * (dernier kilomètre jusqu'à la porte) ou hors route. Calculs purs, testés dans suiviLivreur.test.ts.
 */
export type Pt = [number, number];

const R = 6371008.8;
const RAD = Math.PI / 180;
export function distanceM(a: Pt, b: Pt): number {
  const dLa = (b[1] - a[1]) * RAD, dLo = (b[0] - a[0]) * RAD;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function capDe(a: Pt, b: Pt): number {
  const y = Math.sin((b[0] - a[0]) * RAD) * Math.cos(b[1] * RAD);
  const x = Math.cos(a[1] * RAD) * Math.sin(b[1] * RAD) - Math.sin(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((b[0] - a[0]) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** Écart au-delà duquel le livreur a quitté l'itinéraire (même seuil que Flotte). */
export const HORS_ROUTE_M = 40;
/** Distance de la fin de l'itinéraire à partir de laquelle la flèche suit la vraie position (dernier kilomètre). */
export const DETACHE_M = 30;

export interface Accroche { point: Pt; cap: number; ecart: number; parcouru: number; reste: number; index: number }

/** Projette la position sur l'itinéraire : point le plus proche, cap de la route à cet endroit, écart, distance parcourue et restante. */
export function accrocher(coords: Pt[], pos: Pt): Accroche | null {
  if (coords.length < 2) return null;
  const k = Math.cos(pos[1] * RAD) * R * RAD, kl = R * RAD;
  let best = { i: 0, t: 0, d: Infinity };
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i]!, b = coords[i + 1]!;
    const ax = (a[0] - pos[0]) * k, ay = (a[1] - pos[1]) * kl, bx = (b[0] - pos[0]) * k, by = (b[1] - pos[1]) * kl;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < best.d) best = { i, t, d };
  }
  const a = coords[best.i]!, b = coords[best.i + 1]!;
  const point: Pt = [a[0] + (b[0] - a[0]) * best.t, a[1] + (b[1] - a[1]) * best.t];
  let avant = 0;
  for (let i = 0; i < best.i; i++) avant += distanceM(coords[i]!, coords[i + 1]!);
  const parcouru = avant + distanceM(a, point);
  let total = avant;
  for (let i = best.i; i < coords.length - 1; i++) total += distanceM(coords[i]!, coords[i + 1]!);
  return { point, cap: capDe(a, b), ecart: best.d, parcouru, reste: Math.max(0, total - parcouru), index: best.i };
}

/** Où dessiner la flèche du livreur et vers où la tourner. */
export function flecheLivreur(coords: Pt[] | null, pos: Pt, capGps: number): { at: Pt; cap: number; accrochee: boolean } {
  const a = coords ? accrocher(coords, pos) : null;
  if (!a || a.ecart > HORS_ROUTE_M || a.reste <= DETACHE_M) return { at: pos, cap: capGps, accrochee: false };
  return { at: a.point, cap: a.cap, accrochee: true };
}

/** Faut-il recalculer l'itinéraire ? Oui s'il n'y en a pas ou si le livreur s'en est écarté (autre chemin). */
export const aRecalculer = (coords: Pt[] | null, pos: Pt): boolean => {
  if (!coords || coords.length < 2) return true;
  const a = accrocher(coords, pos);
  return !a || a.ecart > HORS_ROUTE_M;
};

/** Partie déjà parcourue (grise) et restante (citron) de l'itinéraire, coupées à la position accrochée. */
export function couper(coords: Pt[], pos: Pt): { fait: Pt[]; reste: Pt[] } {
  const a = accrocher(coords, pos);
  if (!a) return { fait: [], reste: coords };
  return { fait: [...coords.slice(0, a.index + 1), a.point], reste: [a.point, ...coords.slice(a.index + 1)] };
}

/**
 * Secondes restantes sur le vrai trajet (§106.2) : durée de l'itinéraire × part qui reste à parcourir, depuis la position accrochée.
 * null si le livreur est trop loin de l'itinéraire (plus de 80 m) : on se rabat alors sur l'estimation à vol d'oiseau.
 */
export function secondesRestantes(coords: Pt[] | null, duree_s: number, pos: Pt): number | null {
  if (!coords || duree_s <= 0) return null;
  const a = accrocher(coords, pos);
  if (!a || a.ecart > 80) return null;
  return Math.round(duree_s * Math.min(1, a.reste / Math.max(1, a.parcouru + a.reste)));
}
