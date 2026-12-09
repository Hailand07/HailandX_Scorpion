import type { ExpressionSpecification, Map as CarteMapbox, StyleSpecification } from 'mapbox-gl';

/**
 * Cartes Hailand (HAILANDX.md §107, validées par le fondateur le 2026-12-08), écrites ici et versionnées dans le dépôt
 * (aucun réglage dans Mapbox Studio), sur les données Mapbox Streets v8 :
 * - « Hailand Nuit » : fond anthracite, tout le réseau en traits gris fins (plus clairs pour les grands axes), ville en fil de fer
 *   (volumes sombres, contour des toits en trait clair) ; seul ce qui sert ressort (itinéraire vert citron, bâtiments Hailand).
 *   En navigation, un projecteur éclaire les rues autour du livreur et le reste s'éteint (voir `projecteur`).
 * - « Hailand Papier » : maquette blanche, lumière du matin, ombres douces (le jour, pour le client et la Console).
 * Flotte reste toujours en « Nuit » (l'application du livreur est sombre, plus lisible en roulant).
 */
export const NUIT = {
  mer: '#0c0c0c',
  sol: '#151515',
  verdure: '#171917',
  equipement: '#181818',
  rue: '#353535',
  secondaire: '#474747',
  axe: '#5b5b5b',
  /** Rues éclairées par le projecteur de navigation. */
  rueProche: '#5e5e5e',
  secondaireProche: '#767676',
  axeProche: '#9a9a9a',
  bati: '#242424',
  batiRelief: '#262626',
  /** Contour des toits (ville en fil de fer). */
  batiArete: '#7d7d7d',
  texte: '#7a7a7a',
  texteQuartier: '#6a6a6a',
  halo: '#121212',
  itineraire: '#c8f25a',
  /** Bâtiment de retrait (boutique) : ambre ; bâtiment de dépôt (client) : vert citron, comme le repère D. */
  retrait: '#ffb547',
  depot: '#c8f25a',
  parcouru: '#5e5e5e',
} as const;

/** Couleurs de « Hailand Papier » (le jour). */
export const PAPIER = {
  sol: '#e9e9e6',
  mer: '#dcdfe2',
  rueBord: '#d4d4d0',
  rue: '#f7f7f5',
  bati: '#fbfbfa',
  texte: '#8a8a86',
  halo: '#1d2116',
  itineraire: '#c8f25a',
  retrait: '#ffb547',
  depot: '#c8f25a',
  parcouru: '#a3a39e',
} as const;

const nom: ExpressionSpecification = ['coalesce', ['get', 'name_fr'], ['get', 'name']];
const POLICE = ['DIN Pro Medium', 'Arial Unicode MS Regular'];
const POLICE_GRASSE = ['DIN Pro Bold', 'Arial Unicode MS Bold'];

const MINEURES = ['street', 'street_limited', 'service', 'track', 'pedestrian', 'path'];
const SECONDAIRES = ['secondary', 'tertiary', 'secondary_link', 'tertiary_link'];
const AXES = ['motorway', 'trunk', 'primary', 'motorway_link', 'trunk_link', 'primary_link'];
const ROUTES: ExpressionSpecification = ['match', ['get', 'class'], [...MINEURES, ...SECONDAIRES, ...AXES], true, false];

const zoomed = (pairs: [number, number][]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...pairs.flat()] as unknown as number;
/** Valeur selon le zoom et la classe de route : [zoom, axe, secondaire, petite rue] (le zoom doit rester en tête de l'expression). */
const parClasse = (stops: [number, number, number, number][]) =>
  ['interpolate', ['exponential', 1.5], ['zoom'], ...stops.flatMap(([z, a, b, c]) => [z, ['match', ['get', 'class'], AXES, a, SECONDAIRES, b, c]])] as unknown as number;
const couleurClasse = (axe: string, secondaire: string, rue: string) => ['match', ['get', 'class'], AXES, axe, SECONDAIRES, secondaire, rue] as unknown as string;
const LARGEUR_NUIT = parClasse([[11, 1.4, 0.8, 0.35], [14, 2.6, 1.6, 0.9], [17, 6, 4, 2.2], [19, 12, 8, 4.5]]);
/** Hauteur des bâtiments de la ville : celle de Mapbox, sinon une hauteur plausible (5 à 18 m) tirée de l'identifiant. */
const HAUTEUR = ['coalesce', ['get', 'height'], ['case', ['>', ['to-number', ['get', 'id'], 0], 0], ['+', 5, ['%', ['to-number', ['get', 'id'], 0], 14]], 7]] as unknown as number;
const SURFACE: ExpressionSpecification = ['!=', ['get', 'underground'], 'true'];
const TOITS = ['interpolate', ['linear'], ['zoom'], 15.6, 0, 16.1, 0.75] as unknown as number;

export const HAILAND_NUIT: StyleSpecification = {
  version: 8,
  name: 'Hailand Nuit',
  glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
  sources: { rues: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' } },
  lights: [
    { id: 'ambiante', type: 'ambient', properties: { color: '#ffffff', intensity: 0.5 } },
    { id: 'lune', type: 'directional', properties: { color: '#ffffff', intensity: 0.5, direction: [200, 45] } },
  ],
  layers: [
    { id: 'sol', type: 'background', paint: { 'background-color': NUIT.sol } },
    { id: 'verdure', type: 'fill', source: 'rues', 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['park', 'grass', 'cemetery', 'pitch', 'wood', 'scrub'], true, false], paint: { 'fill-color': NUIT.verdure } },
    { id: 'mer', type: 'fill', source: 'rues', 'source-layer': 'water', paint: { 'fill-color': NUIT.mer } },
    { id: 'cote', type: 'line', source: 'rues', 'source-layer': 'water', paint: { 'line-color': '#3a3a3a', 'line-width': 1.2 } },
    { id: 'cours-eau', type: 'line', source: 'rues', 'source-layer': 'waterway', paint: { 'line-color': '#2c2c2c', 'line-width': zoomed([[12, 1], [18, 8]]) } },
    // Bâtiments : contour au sol, puis volumes sombres translucides et contour des toits (fil de fer) quand on zoome.
    { id: 'bati', type: 'line', source: 'rues', 'source-layer': 'building', minzoom: 14.5, filter: SURFACE, paint: { 'line-color': '#2c2c2c', 'line-width': 0.7, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.2, 1] } },
    { id: 'reseau', type: 'line', source: 'rues', 'source-layer': 'road', filter: ROUTES, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleurClasse(NUIT.axe, NUIT.secondaire, NUIT.rue), 'line-width': LARGEUR_NUIT } },
    // Projecteur de navigation : les mêmes rues, plus claires, visibles seulement autour du livreur (opacité réglée par `projecteur`).
    { id: 'reseau-proche', type: 'line', source: 'rues', 'source-layer': 'road', filter: ROUTES, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleurClasse(NUIT.axeProche, NUIT.secondaireProche, NUIT.rueProche), 'line-width': LARGEUR_NUIT, 'line-opacity': 0 } },
    { id: 'bati-relief', type: 'fill-extrusion', source: 'rues', 'source-layer': 'building', minzoom: 15, filter: SURFACE, paint: { 'fill-extrusion-color': NUIT.batiRelief, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 15, 0, 15.6, HAUTEUR] as unknown as number, 'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0], 'fill-extrusion-opacity': 0.55 } },
    { id: 'bati-toit', type: 'line', source: 'rues', 'source-layer': 'building', minzoom: 15.6, filter: SURFACE, layout: { 'line-z-offset': HAUTEUR }, paint: { 'line-color': NUIT.batiArete, 'line-width': 0.9, 'line-opacity': TOITS } },
    { id: 'noms-rues', type: 'symbol', source: 'rues', 'source-layer': 'road', minzoom: 14, filter: ROUTES, layout: { 'symbol-placement': 'line', 'text-field': nom, 'text-font': POLICE, 'text-size': zoomed([[14, 10], [18, 12.5]]), 'text-max-angle': 30, 'text-padding': 4 }, paint: { 'text-color': NUIT.texte, 'text-halo-color': NUIT.halo, 'text-halo-width': 1.4 } },
    { id: 'quartiers', type: 'symbol', source: 'rues', 'source-layer': 'place_label', minzoom: 11, maxzoom: 15.5, filter: ['==', ['get', 'class'], 'settlement_subdivision'], layout: { 'text-field': nom, 'text-font': POLICE, 'text-size': zoomed([[11, 10], [15, 12]]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.22, 'text-max-width': 7 }, paint: { 'text-color': NUIT.texteQuartier, 'text-halo-color': NUIT.sol, 'text-halo-width': 1.4 } },
    { id: 'villes', type: 'symbol', source: 'rues', 'source-layer': 'place_label', maxzoom: 13, filter: ['==', ['get', 'class'], 'settlement'], layout: { 'text-field': nom, 'text-font': POLICE_GRASSE, 'text-size': zoomed([[8, 12], [12, 16]]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }, paint: { 'text-color': '#a8a8a8', 'text-halo-color': NUIT.sol, 'text-halo-width': 1.6 } },
  ],
};

export const HAILAND_PAPIER: StyleSpecification = {
  version: 8,
  name: 'Hailand Papier',
  glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
  sources: { rues: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' } },
  lights: [
    { id: 'ambiante', type: 'ambient', properties: { color: '#ffffff', intensity: 0.55 } },
    { id: 'soleil', type: 'directional', properties: { color: '#ffffff', intensity: 0.6, direction: [210, 40], 'cast-shadows': true, 'shadow-intensity': 0.35 } },
  ],
  layers: [
    { id: 'sol', type: 'background', paint: { 'background-color': PAPIER.sol } },
    { id: 'mer', type: 'fill', source: 'rues', 'source-layer': 'water', paint: { 'fill-color': PAPIER.mer } },
    { id: 'verdure', type: 'fill', source: 'rues', 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['park', 'grass', 'wood', 'scrub', 'pitch', 'cemetery'], true, false], paint: { 'fill-color': '#ececea' } },
    { id: 'rues-bord', type: 'line', source: 'rues', 'source-layer': 'road', filter: ROUTES, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': PAPIER.rueBord, 'line-width': parClasse([[10, 2, 1.4, 0.4], [14, 7, 5, 2.5], [17, 26, 18, 10], [19, 60, 44, 26]]) } },
    { id: 'rues', type: 'line', source: 'rues', 'source-layer': 'road', filter: ROUTES, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': PAPIER.rue, 'line-width': parClasse([[10, 1.2, 0.8, 0.2], [14, 5, 3.6, 1.6], [17, 22, 15, 7.5], [19, 54, 38, 21]]) } },
    // Bâtiments blancs, arêtes arrondies, ombrage au pied des murs et ombres portées par le soleil.
    { id: 'bati', type: 'fill-extrusion', source: 'rues', 'source-layer': 'building', minzoom: 13, filter: SURFACE, layout: { 'fill-extrusion-edge-radius': 0.6 }, paint: {
      'fill-extrusion-color': PAPIER.bati, 'fill-extrusion-height': HAUTEUR, 'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0], 'fill-extrusion-opacity': 1,
      'fill-extrusion-ambient-occlusion-wall-radius': 4, 'fill-extrusion-ambient-occlusion-ground-radius': 6, 'fill-extrusion-ambient-occlusion-ground-attenuation': 0.6, 'fill-extrusion-ambient-occlusion-intensity': 0.35, 'fill-extrusion-vertical-gradient': false } },
    { id: 'noms-rues', type: 'symbol', source: 'rues', 'source-layer': 'road', minzoom: 14.5, filter: ['match', ['get', 'class'], [...SECONDAIRES, ...AXES], true, false], layout: { 'symbol-placement': 'line', 'text-field': nom, 'text-font': POLICE, 'text-size': 11, 'text-max-angle': 30 }, paint: { 'text-color': PAPIER.texte, 'text-halo-color': '#f7f7f5', 'text-halo-width': 1.2 } },
    { id: 'quartiers', type: 'symbol', source: 'rues', 'source-layer': 'place_label', maxzoom: 15, filter: ['in', ['get', 'class'], ['literal', ['settlement', 'settlement_subdivision']]], layout: { 'text-field': nom, 'text-font': POLICE, 'text-size': 11, 'text-transform': 'uppercase', 'text-letter-spacing': 0.2 }, paint: { 'text-color': PAPIER.texte, 'text-halo-color': '#f4f4f2', 'text-halo-width': 1.2 } },
  ],
};

/** Jour (6 h 30 – 18 h 30, heure de Conakry = UTC) : « Papier » ; sinon « Nuit ». */
export function estLeJour(d = new Date()): boolean {
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  return h >= 6.5 && h < 18.5;
}
/** Style et couleurs de la carte selon l'heure (client et Console). */
export function carteDuMoment(d = new Date()): { style: StyleSpecification; jour: boolean; halo: string; parcouru: string } {
  const jour = estLeJour(d);
  return jour ? { style: HAILAND_PAPIER, jour, halo: PAPIER.halo, parcouru: PAPIER.parcouru } : { style: HAILAND_NUIT, jour, halo: NUIT.halo, parcouru: NUIT.parcouru };
}

/**
 * Projecteur de navigation (carte « Nuit ») : les rues à moins de 200 m du livreur sont pleinement éclairées, puis s'éteignent
 * en douceur jusqu'à 600 m ; le reste du réseau baisse. `null` éteint le projecteur (vue d'ensemble).
 * L'appelant le recalcule tous les ~8 m parcourus : le cercle glisse avec le livreur sans saut visible.
 */
export function projecteur(carte: CarteMapbox, at: [number, number] | null): void {
  if (!carte.getLayer('reseau-proche')) return;
  if (!at) {
    carte.setPaintProperty('reseau-proche', 'line-opacity', 0);
    carte.setPaintProperty('reseau', 'line-opacity', 1);
    carte.setPaintProperty('bati-toit', 'line-opacity', TOITS);
    return;
  }
  const ici = { type: 'Point' as const, coordinates: at };
  carte.setPaintProperty('reseau-proche', 'line-opacity', ['interpolate', ['linear'], ['distance', ici], 200, 1, 600, 0]);
  carte.setPaintProperty('reseau', 'line-opacity', 0.55);
  carte.setPaintProperty('bati-toit', 'line-opacity', ['interpolate', ['linear'], ['distance', ici], 150, 0.9, 450, 0.12]);
}
