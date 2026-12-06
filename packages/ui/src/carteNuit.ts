import type { ExpressionSpecification, StyleSpecification } from 'mapbox-gl';

/**
 * Carte « Hailand Nuit » (maquettes v5, planche N, validée le 2026-10-20) — Hailand Flotte, et la carte de suivi du client (§97).
 * Style écrit ici (versionné dans le dépôt) sur les données Mapbox Streets v8 : la ville s'efface, seul ce qui sert au livreur
 * ressort (itinéraire vert citron, repères, sa position). Aucun réglage dans Mapbox Studio n'est nécessaire.
 * « Ville vivante » (§103.27) : ciel étoilé en vue inclinée, clair de lune, bâtiments en relief variés avec fenêtres allumées,
 * lueur et circulation sur les grands axes, rivage dessiné.
 */
export const NUIT = {
  mer: '#070b16',
  sol: '#10172a',
  verdure: '#132a24',
  equipement: '#141c32',
  rue: '#1b2440',
  secondaire: '#222c4a',
  axe: '#2b3656',
  axeCentre: '#3a4670',
  bati: '#161e36',
  batiRelief: '#19213b',
  texte: '#7d87a8',
  texteQuartier: '#8a93b3',
  halo: '#0b1020',
  itineraire: '#c8f25a',
  /** Bâtiment de retrait (boutique) : ambre ; bâtiment de dépôt (client) : vert citron, comme le repère D. */
  retrait: '#ffb547',
  depot: '#c8f25a',
  parcouru: '#3a4462',
  /** « Ville vivante » (§103.27) : lueur des grands axes, rivage, fenêtres allumées, ciel. */
  lueurAxe: '#3d52b8',
  flux: '#6f86e8',
  rivage: '#24427a',
  fenetre: '#7a6038',
  ciel: '#26326e',
  horizon: '#141c38',
  espace: '#04060d',
} as const;

const zoomed = (pairs: [number, number][]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...pairs.flat()] as unknown as number;
const nom: ExpressionSpecification = ['coalesce', ['get', 'name_fr'], ['get', 'name']];
const POLICE = ['DIN Pro Medium', 'Arial Unicode MS Regular'];
const POLICE_GRASSE = ['DIN Pro Bold', 'Arial Unicode MS Bold'];

const MINEURES = ['street', 'street_limited', 'service', 'track', 'pedestrian', 'path'];
const SECONDAIRES = ['secondary', 'tertiary', 'secondary_link', 'tertiary_link'];
const AXES = ['motorway', 'trunk', 'primary', 'motorway_link', 'trunk_link', 'primary_link'];
/**
 * Hauteur des bâtiments : Mapbox donne 3 m à presque tous ceux de Conakry (ville plate). Au-delà de 3,5 m on garde la sienne ;
 * sinon une hauteur fixe tirée de l'identifiant du bâtiment : surtout 1 à 2 niveaux, quelques immeubles plus hauts.
 */
const HAUTEUR = ['case', ['>', ['coalesce', ['get', 'height'], 0], 3.5], ['get', 'height'],
  ['+', 3, ['*', 13, ['^', ['random', 0, 1, ['id']], 2.6]]]] as unknown as ExpressionSpecification;
/** Environ un bâtiment sur six a des fenêtres allumées (lueur chaude discrète), toujours les mêmes. */
const ALLUME = ['<', ['random', 0, 1, ['+', ['id'], 7]], 0.17] as unknown as ExpressionSpecification;

export const HAILAND_NUIT: StyleSpecification = {
  version: 8,
  name: 'Hailand Nuit',
  glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
  sources: { rues: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' } },
  // Ciel de nuit quand la carte s'incline (navigation) : dégradé bleu nuit vers l'horizon, quelques étoiles.
  fog: { range: [0.8, 9], color: NUIT.horizon, 'high-color': NUIT.ciel, 'horizon-blend': 0.12, 'space-color': NUIT.espace, 'star-intensity': 0.35 },
  // Clair de lune froid sur les bâtiments seulement (le reste de la carte et l'itinéraire gardent leurs couleurs) : chaque façade a sa nuance.
  light: { anchor: 'map', color: '#c3ceff', intensity: 0.24, position: [1.3, 210, 40] },
  layers: [
    { id: 'sol', type: 'background', paint: { 'background-color': NUIT.sol } },
    { id: 'verdure', type: 'fill', source: 'rues', 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['park', 'grass', 'cemetery', 'pitch', 'wood', 'scrub'], true, false], paint: { 'fill-color': NUIT.verdure, 'fill-opacity': 0.9 } },
    { id: 'equipements', type: 'fill', source: 'rues', 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['hospital', 'school', 'commercial_area', 'industrial', 'airport'], true, false], paint: { 'fill-color': NUIT.equipement } },
    { id: 'mer', type: 'fill', source: 'rues', 'source-layer': 'water', paint: { 'fill-color': NUIT.mer } },
    // Rivage : un liseré bleu qui dessine la côte de Conakry.
    { id: 'rivage', type: 'line', source: 'rues', 'source-layer': 'water', paint: { 'line-color': NUIT.rivage, 'line-width': zoomed([[9, 0.6], [14, 1.6], [18, 3]]), 'line-blur': 1.2, 'line-opacity': 0.85, 'line-emissive-strength': 1 } },
    { id: 'cours-eau', type: 'line', source: 'rues', 'source-layer': 'waterway', paint: { 'line-color': NUIT.mer, 'line-width': zoomed([[12, 1], [18, 6]]) } },
    { id: 'bati', type: 'fill', source: 'rues', 'source-layer': 'building', minzoom: 14, maxzoom: 15.5, filter: ['!=', ['get', 'underground'], 'true'], paint: { 'fill-color': NUIT.bati, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.6, 1] } },
    { id: 'rues', type: 'line', source: 'rues', 'source-layer': 'road', filter: ['match', ['get', 'class'], MINEURES, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.rue, 'line-width': zoomed([[12, 0.5], [14, 2], [17, 9], [19, 22]]) } },
    { id: 'secondaires', type: 'line', source: 'rues', 'source-layer': 'road', filter: ['match', ['get', 'class'], SECONDAIRES, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.secondaire, 'line-width': zoomed([[10, 0.8], [14, 3.5], [17, 13], [19, 28]]) } },
    // Lueur des grands axes : la ville « éclairée » la nuit.
    { id: 'axes-lueur', type: 'line', source: 'rues', 'source-layer': 'road', filter: ['match', ['get', 'class'], AXES, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.lueurAxe, 'line-width': zoomed([[8, 3], [12, 8], [14, 14], [17, 40], [19, 80]]), 'line-blur': zoomed([[8, 3], [12, 7], [17, 26], [19, 50]]), 'line-opacity': 0.3, 'line-emissive-strength': 1 } },
    { id: 'axes', type: 'line', source: 'rues', 'source-layer': 'road', filter: ['match', ['get', 'class'], AXES, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.axe, 'line-width': zoomed([[8, 1], [12, 3], [14, 5.5], [17, 18], [19, 36]]) } },
    { id: 'axes-centre', type: 'line', source: 'rues', 'source-layer': 'road', minzoom: 12, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false], layout: { 'line-cap': 'round' }, paint: { 'line-color': NUIT.axeCentre, 'line-width': zoomed([[12, 0.5], [17, 1.5]]) } },
    // Circulation : des tirets lumineux qui avancent sur les grands axes (animés par la carte de Flotte, immobiles ailleurs).
    { id: 'axes-flux', type: 'line', source: 'rues', 'source-layer': 'road', minzoom: 12.5, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.flux, 'line-width': zoomed([[12.5, 1], [15, 2], [18, 4.5]]), 'line-dasharray': [0, 4, 3], 'line-opacity': 0.55, 'line-emissive-strength': 1 } },
    // Bâtiments en relief (dès que l'on zoome sur un quartier) : hauteurs variées, ombre au pied des murs, fenêtres allumées.
    { id: 'bati-relief', type: 'fill-extrusion', source: 'rues', 'source-layer': 'building', minzoom: 15, filter: ['!=', ['get', 'underground'], 'true'], paint: {
      'fill-extrusion-color': ['case', ALLUME, NUIT.fenetre, ['interpolate', ['linear'], HAUTEUR, 3, NUIT.batiRelief, 14, '#262f52']],
      'fill-extrusion-emissive-strength': ['case', ALLUME, 0.55, 0],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 15, 0, 15.6, HAUTEUR], 'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
      'fill-extrusion-opacity': 0.92, 'fill-extrusion-vertical-gradient': true,
      'fill-extrusion-ambient-occlusion-intensity': 0.45, 'fill-extrusion-ambient-occlusion-radius': 3.5,
    } },
    { id: 'noms-rues', type: 'symbol', source: 'rues', 'source-layer': 'road', minzoom: 13.5, filter: ['match', ['get', 'class'], [...MINEURES, ...SECONDAIRES, ...AXES], true, false], layout: { 'symbol-placement': 'line', 'text-field': nom, 'text-font': POLICE, 'text-size': zoomed([[13, 10], [18, 13]]), 'text-max-angle': 30, 'text-padding': 4 }, paint: { 'text-color': NUIT.texte, 'text-halo-color': NUIT.halo, 'text-halo-width': 1.4, 'text-emissive-strength': 1 } },
    { id: 'noms-axes', type: 'symbol', source: 'rues', 'source-layer': 'road', minzoom: 11.5, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false], layout: { 'symbol-placement': 'line', 'text-field': nom, 'text-font': POLICE_GRASSE, 'text-size': zoomed([[12, 10], [18, 14]]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.08, 'text-max-angle': 30 }, paint: { 'text-color': NUIT.texte, 'text-halo-color': NUIT.halo, 'text-halo-width': 1.6, 'text-emissive-strength': 1 } },
    { id: 'lieux-utiles', type: 'symbol', source: 'rues', 'source-layer': 'poi_label', minzoom: 15.5, filter: ['match', ['get', 'class'], ['medical', 'food_and_drink_stores', 'commercial_services', 'religion', 'education', 'public_facilities'], true, false], layout: { 'text-field': nom, 'text-font': POLICE, 'text-size': 11, 'text-max-width': 8 }, paint: { 'text-color': '#5d6788', 'text-halo-color': NUIT.halo, 'text-halo-width': 1.2, 'text-emissive-strength': 1 } },
    { id: 'quartiers', type: 'symbol', source: 'rues', 'source-layer': 'place_label', minzoom: 11, maxzoom: 16.5, filter: ['==', ['get', 'class'], 'settlement_subdivision'], layout: { 'text-field': nom, 'text-font': POLICE_GRASSE, 'text-size': zoomed([[11, 10], [15, 14]]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.18, 'text-max-width': 7 }, paint: { 'text-color': NUIT.texteQuartier, 'text-halo-color': NUIT.halo, 'text-halo-width': 1.4, 'text-emissive-strength': 1 } },
    { id: 'villes', type: 'symbol', source: 'rues', 'source-layer': 'place_label', maxzoom: 13, filter: ['==', ['get', 'class'], 'settlement'], layout: { 'text-field': nom, 'text-font': POLICE_GRASSE, 'text-size': zoomed([[8, 12], [12, 17]]) }, paint: { 'text-color': '#c9cede', 'text-halo-color': NUIT.halo, 'text-halo-width': 1.6, 'text-emissive-strength': 1 } },
  ],
};
