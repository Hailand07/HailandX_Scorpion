/**
 * Distance et heure d'arrivée du livreur montrées au client pendant la livraison (lot E, `HAILANDX.md` §72).
 * Distance à vol d'oiseau × 1,3 (la route fait environ 1,3 fois plus, §46), à 20 km/h en ville (scooter, embouteillages).
 */
export const ROUTE_FACTOR = 1.3;
export const CITY_KMH = 20;

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** « Le livreur est à 1,2 km · arrivée dans ≈ 5 min » ; « Le livreur est presque arrivé » à moins de 150 m. */
export function arriveeTexte(distanceM: number): string {
  if (!Number.isFinite(distanceM)) return '';
  if (distanceM < 150) return 'Le livreur est presque arrivé : préparez votre code de remise.';
  const km = distanceM / 1000;
  const minutes = Math.max(1, Math.round(((km * ROUTE_FACTOR) / CITY_KMH) * 60));
  const d = km < 1 ? `${Math.round(distanceM / 50) * 50} m` : `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
  return `Le livreur est à ${d} · arrivée dans ≈ ${minutes} min`;
}
