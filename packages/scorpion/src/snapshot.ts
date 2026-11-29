/**
 * Vue satellite de l'adresse pour l'écran « Adresse prête » (flux client cible, `HAILANDX.md` §68, lot B) : une image fixe
 * Mapbox (API Static Images, jeton public) centrée sur le bâtiment, son contour en bleu s'il est connu, et une épingle.
 * L'URL est bornée : un contour trop détaillé est laissé de côté plutôt que de dépasser la longueur admise.
 */
const MAX_URL = 7800;
const r6 = (v: number) => Math.round(v * 1e6) / 1e6;

export function satelliteSnapshotUrl(token: string, point: [number, number], polygon: GeoJSON.Polygon | null = null, size: [number, number] = [600, 320], zoom = 18): string | null {
  if (!token || !point.every(Number.isFinite)) return null;
  const [lng, lat] = point.map(r6) as [number, number];
  const pin = `pin-l+2563eb(${lng},${lat})`;
  const base = `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/static/`;
  const tail = `/${lng},${lat},${zoom},0/${size[0]}x${size[1]}@2x?access_token=${encodeURIComponent(token)}&attribution=false&logo=false`;
  if (polygon) {
    const feature = { type: 'Feature', properties: { stroke: '#2563eb', 'stroke-width': 3, fill: '#2563eb', 'fill-opacity': 0.18 }, geometry: { type: 'Polygon', coordinates: polygon.coordinates.map((ring) => ring.map(([x, y]) => [r6(x!), r6(y!)])) } };
    const url = `${base}geojson(${encodeURIComponent(JSON.stringify(feature))}),${pin}${tail}`;
    if (url.length <= MAX_URL) return url;
  }
  return `${base}${pin}${tail}`;
}

/** Texte partagé avec le Hailand Code (WhatsApp, SMS) : de quoi le donner à un proche ou à un autre vendeur. */
export function hailandCodeShareText(code: string, place: string): string {
  return `Mon adresse Hailand : ${code}${place ? ` (${place})` : ''}. Un livreur de la Flotte Hailand trouve ma porte avec ce code.`;
}
