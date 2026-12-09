import type { GeoJSONSource, Map as CarteMapbox, Marker } from 'mapbox-gl';

/**
 * Bâtiments Hailand en 3D (HAILANDX.md §107, demande du fondateur du 2026-12-08) : les bâtiments enregistrés (retrait, dépôt,
 * boutiques, adresse) se dressent en volume de verre coloré — un trait lumineux à chaque étage, arêtes verticales et toit lumineux,
 * lueur au sol — au-dessus de la ville. La hauteur vient du nombre d'étages enregistré dans le cadastre (`niveaux`, 3,2 m par étage).
 * Une étiquette flottante (repère rond, tige jusqu'au bâtiment, nom et Hailand Code) peut l'accompagner.
 */
export interface Batiment3D {
  id: string;
  /** Contour GeoJSON (Polygon ou MultiPolygon), tel que renvoyé par la base (membre `niveaux` en plus). */
  contour: { type: string; coordinates?: unknown; niveaux?: number } | null | undefined;
  couleur: string;
  /** Plus marqué : l'arrêt vers lequel on va maintenant. */
  actif?: boolean;
  /** Étiquette flottante : lettre du repère (R, D…), petit titre, nom, code. Sans `etiquette`, le volume seul. */
  etiquette?: { lettre: string; titre?: string; nom?: string; code?: string };
}

type Anneau = [number, number][];
const vide: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const ETAGE_M = 3.2;

/** Anneaux extérieurs d'un contour (Polygon, MultiPolygon) ; rien pour toute autre forme. */
export function anneaux(contour: Batiment3D['contour']): Anneau[] {
  if (!contour || !Array.isArray(contour.coordinates)) return [];
  if (contour.type === 'Polygon') return [(contour.coordinates as Anneau[])[0]].filter((a): a is Anneau => Array.isArray(a) && a.length >= 4);
  if (contour.type === 'MultiPolygon') return (contour.coordinates as Anneau[][]).map((p) => p[0]).filter((a): a is Anneau => Array.isArray(a) && a.length >= 4);
  return [];
}
/** Hauteur du volume (m) : 3,2 m par étage, au moins 4 m pour rester lisible. */
export function hauteurBatiment(niveaux: number | undefined): number {
  const n = Math.max(1, Math.min(60, Math.round(Number(niveaux) || 1)));
  return Math.max(4, n * ETAGE_M);
}
/** Centre (moyenne des sommets) d'un anneau. */
export function centreAnneau(a: Anneau): [number, number] {
  const n = a.length - 1 || 1, pts = a.slice(0, n);
  return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
}

/** Couches des volumes (à appeler une fois le style chargé ; `avant` : couche au-dessous de laquelle les placer, ex. l'itinéraire). */
export function installerBatiments3d(carte: CarteMapbox, avant?: string): void {
  if (carte.getSource('hx-b3d')) return;
  const sous = avant && carte.getLayer(avant) ? avant : undefined;
  for (const s of ['hx-b3d', 'hx-b3d-bord', 'hx-b3d-etages', 'hx-b3d-piliers']) carte.addSource(s, { type: 'geojson', data: vide });
  const couleur = ['get', 'couleur'] as unknown as string;
  carte.addLayer({ id: 'hx-b3d-lueur', type: 'line', source: 'hx-b3d-bord', paint: { 'line-color': couleur, 'line-width': ['case', ['get', 'actif'], 26, 16] as unknown as number, 'line-blur': ['case', ['get', 'actif'], 20, 12] as unknown as number, 'line-opacity': 0.55 } }, sous);
  carte.addLayer({ id: 'hx-b3d-sol', type: 'fill', source: 'hx-b3d', paint: { 'fill-color': couleur, 'fill-opacity': 0.35 } }, sous);
  // Étages et toit avant le verre : visibles à travers le volume translucide.
  carte.addLayer({ id: 'hx-b3d-etages', type: 'line', source: 'hx-b3d-etages', layout: { 'line-z-offset': ['get', 'z'] as unknown as number }, paint: { 'line-color': couleur, 'line-width': 1.2, 'line-opacity': 0.75, 'line-emissive-strength': 1 } }, sous);
  carte.addLayer({ id: 'hx-b3d-toit-lueur', type: 'line', source: 'hx-b3d-bord', layout: { 'line-z-offset': ['get', 'h'] as unknown as number }, paint: { 'line-color': couleur, 'line-width': 9, 'line-blur': 6, 'line-opacity': 0.8, 'line-emissive-strength': 1 } }, sous);
  carte.addLayer({ id: 'hx-b3d-toit', type: 'line', source: 'hx-b3d-bord', layout: { 'line-z-offset': ['get', 'h'] as unknown as number }, paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-emissive-strength': 1 } }, sous);
  carte.addLayer({ id: 'hx-b3d-verre', type: 'fill-extrusion', source: 'hx-b3d', paint: { 'fill-extrusion-color': couleur, 'fill-extrusion-height': ['get', 'h'] as unknown as number, 'fill-extrusion-opacity': 0.5, 'fill-extrusion-emissive-strength': 0.9 } }, sous);
  carte.addLayer({ id: 'hx-b3d-aretes', type: 'fill-extrusion', source: 'hx-b3d-piliers', paint: { 'fill-extrusion-color': couleur, 'fill-extrusion-height': ['get', 'h'] as unknown as number, 'fill-extrusion-emissive-strength': 1 } }, sous);
}

/** Élément de l'étiquette flottante : repère rond, tige jusqu'au bâtiment, texte à droite dans un cartouche sombre (lisible de jour comme de nuit). */
function elementEtiquette(b: Batiment3D, tige: number): HTMLElement {
  const e = b.etiquette!;
  const el = document.createElement('div');
  el.setAttribute('aria-label', [e.titre, e.nom, e.code].filter(Boolean).join(' · ') || e.lettre);
  el.style.cssText = 'position:relative;width:0;height:0;pointer-events:none';
  const t = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  el.innerHTML = `<div style="position:absolute;left:-1px;bottom:0;width:2px;height:${tige}px;background:linear-gradient(to top,${b.couleur},rgba(0,0,0,0));opacity:.95"></div>`
    + `<div style="position:absolute;left:-15px;bottom:${tige - 2}px;width:30px;height:30px;border-radius:50%;background:${b.couleur};display:flex;align-items:center;justify-content:center;box-shadow:0 0 16px ${b.couleur};border:2px solid #12141c;font:800 14px Manrope,system-ui,sans-serif;color:#12141c">${t(e.lettre)}</div>`
    + (e.titre || e.nom || e.code ? `<div style="position:absolute;left:22px;bottom:${tige - 12}px;white-space:nowrap;line-height:1.25;padding:5px 9px 6px;border-radius:9px;background:rgba(18,18,18,.86);border:1px solid rgba(255,255,255,.12)">`
      + (e.titre ? `<small style="display:block;font:700 10px Manrope,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:${b.couleur}">${t(e.titre)}</small>` : '')
      + (e.nom ? `<span style="display:block;font:700 13.5px Manrope,system-ui,sans-serif;color:#fff">${t(e.nom)}</span>` : '')
      + (e.code ? `<span style="display:block;font:600 11px ui-monospace,monospace;color:#cfcfcf">${t(e.code)}</span>` : '') + '</div>' : '');
  return el;
}

/**
 * Pose les bâtiments (remplace les précédents). `marqueurs` garde les étiquettes d'un appel à l'autre ; `mb` : le module Mapbox.
 * Renvoie le nombre de bâtiments dessinés (0 si aucun contour : l'appelant garde alors ses repères habituels).
 */
export function poserBatiments3d(carte: CarteMapbox, mb: { Marker: typeof Marker }, liste: Batiment3D[], marqueurs: Map<string, { m: Marker; cle: string }>): number {
  if (!carte.getSource('hx-b3d')) return 0;
  const volumes: GeoJSON.Feature[] = [], bords: GeoJSON.Feature[] = [], etages: GeoJSON.Feature[] = [], piliers: GeoJSON.Feature[] = [];
  const vus = new Set<string>();
  let n = 0;
  for (const b of liste) {
    const as = anneaux(b.contour); if (!as.length) continue;
    n++;
    const h = hauteurBatiment(b.contour?.niveaux), niveaux = Math.round(h / ETAGE_M);
    const props = { couleur: b.couleur, h, actif: b.actif !== false };
    for (const a of as) {
      volumes.push({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [a] } });
      bords.push({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: a } });
      for (let k = 1; k < niveaux; k++) etages.push({ type: 'Feature', properties: { ...props, z: k * ETAGE_M }, geometry: { type: 'LineString', coordinates: a } });
      // Arêtes verticales : de fins piliers (≈ 0,7 m) à chaque coin.
      const d = 0.0000032;
      for (const [x, y] of a.slice(0, -1)) piliers.push({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [[[x - d, y - d], [x + d, y - d], [x + d, y + d], [x - d, y + d], [x - d, y - d]]] } });
    }
    if (b.etiquette) {
      vus.add(b.id);
      const at = centreAnneau(as[0]!), tige = Math.round(56 + h * 2.2);
      const cle = `${b.couleur}|${b.etiquette.lettre}|${b.etiquette.titre ?? ''}|${b.etiquette.nom ?? ''}|${b.etiquette.code ?? ''}|${tige}`;
      const cur = marqueurs.get(b.id);
      if (cur && cur.cle === cle) cur.m.setLngLat(at);
      else { cur?.m.remove(); marqueurs.set(b.id, { m: new mb.Marker({ element: elementEtiquette(b, tige), anchor: 'bottom' }).setLngLat(at).addTo(carte), cle }); }
    }
  }
  for (const [id, v] of marqueurs) if (!vus.has(id)) { v.m.remove(); marqueurs.delete(id); }
  const poser = (s: string, f: GeoJSON.Feature[]) => (carte.getSource(s) as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: f });
  poser('hx-b3d', volumes); poser('hx-b3d-bord', bords); poser('hx-b3d-etages', etages); poser('hx-b3d-piliers', piliers);
  return n;
}
