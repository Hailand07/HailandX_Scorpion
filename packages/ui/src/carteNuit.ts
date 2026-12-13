import type { ExpressionSpecification, LayerSpecification, Map as CarteMapbox, StyleSpecification } from 'mapbox-gl';
import { arreterChantier, centrerChantier } from './chantier';
import { couchesVille, villeParDefaut, type DesignVille, type ModeCarte, type Projecteur } from './designs3d';

/**
 * Cartes Hailand (HAILANDX.md §107, validées par le fondateur le 2026-12-08), écrites ici et versionnées dans le dépôt
 * (aucun réglage dans Mapbox Studio), sur les données Mapbox Streets v8 :
 * - « Hailand Nuit » : fond anthracite, tout le réseau en traits gris fins (plus clairs pour les grands axes), ville en fil de fer
 *   (volumes sombres, contour des toits en trait clair) ; seul ce qui sert ressort (itinéraire vert citron, bâtiments Hailand).
 *   En navigation, un projecteur éclaire les rues autour du livreur et le reste s'éteint (voir `projecteur`).
 * - « Hailand Papier » : maquette blanche, lumière du matin, ombres douces (le jour, pour le client et la Console).
 * Flotte : « Nuit » par défaut, « Papier » au choix (§109) ; bâtiments de la ville et bâtiments Hailand selon le design choisi
 * par le livreur (§110, `designs3d.ts`), avec le chantier autour de lui en navigation (`chantier.ts`).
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

function styleNuit(ville: DesignVille): StyleSpecification {
  const b = couchesVille(ville, 'nuit');
  return {
  version: 8,
  name: 'Hailand Nuit',
  metadata: { 'hailand:ville': ville },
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
    // Bâtiments de la ville (§110) : contour au sol sous les rues, volumes et toits au-dessus, selon le design choisi.
    ...b.sol,
    { id: 'reseau', type: 'line', source: 'rues', 'source-layer': 'road', filter: ROUTES, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleurClasse(NUIT.axe, NUIT.secondaire, NUIT.rue), 'line-width': LARGEUR_NUIT } },
    // Projecteur de navigation : les mêmes rues, plus claires, visibles seulement autour du livreur (opacité réglée par `projecteur`).
    { id: 'reseau-proche', type: 'line', source: 'rues', 'source-layer': 'road', filter: ROUTES, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleurClasse(NUIT.axeProche, NUIT.secondaireProche, NUIT.rueProche), 'line-width': LARGEUR_NUIT, 'line-opacity': 0 } },
    ...b.volumes,
    { id: 'noms-rues', type: 'symbol', source: 'rues', 'source-layer': 'road', minzoom: 14, filter: ROUTES, layout: { 'symbol-placement': 'line', 'text-field': nom, 'text-font': POLICE, 'text-size': zoomed([[14, 10], [18, 12.5]]), 'text-max-angle': 30, 'text-padding': 4 }, paint: { 'text-color': NUIT.texte, 'text-halo-color': NUIT.halo, 'text-halo-width': 1.4 } },
    { id: 'quartiers', type: 'symbol', source: 'rues', 'source-layer': 'place_label', minzoom: 11, maxzoom: 15.5, filter: ['==', ['get', 'class'], 'settlement_subdivision'], layout: { 'text-field': nom, 'text-font': POLICE, 'text-size': zoomed([[11, 10], [15, 12]]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.22, 'text-max-width': 7 }, paint: { 'text-color': NUIT.texteQuartier, 'text-halo-color': NUIT.sol, 'text-halo-width': 1.4 } },
    { id: 'villes', type: 'symbol', source: 'rues', 'source-layer': 'place_label', maxzoom: 13, filter: ['==', ['get', 'class'], 'settlement'], layout: { 'text-field': nom, 'text-font': POLICE_GRASSE, 'text-size': zoomed([[8, 12], [12, 16]]), 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }, paint: { 'text-color': '#a8a8a8', 'text-halo-color': NUIT.sol, 'text-halo-width': 1.6 } },
  ],
  };
}

function stylePapier(ville: DesignVille): StyleSpecification {
  const b = couchesVille(ville, 'papier');
  return {
  version: 8,
  name: 'Hailand Papier',
  metadata: { 'hailand:ville': ville },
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
    // Bâtiments de la ville (§110) selon le design choisi ; par défaut « Maquette » : blancs, arêtes arrondies, ombres portées.
    ...b.sol,
    ...b.volumes,
    { id: 'noms-rues', type: 'symbol', source: 'rues', 'source-layer': 'road', minzoom: 14.5, filter: ['match', ['get', 'class'], [...SECONDAIRES, ...AXES], true, false], layout: { 'symbol-placement': 'line', 'text-field': nom, 'text-font': POLICE, 'text-size': 11, 'text-max-angle': 30 }, paint: { 'text-color': PAPIER.texte, 'text-halo-color': '#f7f7f5', 'text-halo-width': 1.2 } },
    { id: 'quartiers', type: 'symbol', source: 'rues', 'source-layer': 'place_label', maxzoom: 15, filter: ['in', ['get', 'class'], ['literal', ['settlement', 'settlement_subdivision']]], layout: { 'text-field': nom, 'text-font': POLICE, 'text-size': 11, 'text-transform': 'uppercase', 'text-letter-spacing': 0.2 }, paint: { 'text-color': PAPIER.texte, 'text-halo-color': '#f4f4f2', 'text-halo-width': 1.2 } },
  ],
  };
}

/**
 * Carte Hailand d'un mode (nuit / papier) avec le design de ville voulu (§110). Sans design : « Fil de fer » la nuit, « Maquette »
 * le jour. Les styles sont gardés en mémoire (même objet pour les mêmes choix).
 */
const memo = new Map<string, StyleSpecification>();
export function styleCarte(mode: ModeCarte, ville?: DesignVille | null): StyleSpecification {
  const v = ville ?? villeParDefaut(mode), cle = `${mode}|${v}`;
  if (!memo.has(cle)) memo.set(cle, mode === 'papier' ? stylePapier(v) : styleNuit(v));
  return memo.get(cle)!;
}
export const HAILAND_NUIT: StyleSpecification = styleCarte('nuit');
export const HAILAND_PAPIER: StyleSpecification = styleCarte('papier');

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

/** Design et mode de la carte, gardés pour le projecteur (le style ne se relit pas à chaque image). */
const enCours = new WeakMap<CarteMapbox, { ville: DesignVille; mode: ModeCarte; cle: string }>();
/** À appeler après chaque chargement de style : le projecteur saura quel design régler. */
export function retenirDesign(carte: CarteMapbox, mode: ModeCarte, ville?: DesignVille | null): void {
  enCours.set(carte, { ville: ville ?? villeParDefaut(mode), mode, cle: '' });
  oublierAmbiance(carte);
}

/** Lumières du style, gardées pour les remettre en quittant la navigation. */
const lumieres = new WeakMap<CarteMapbox, unknown>();
/** Navigation : brouillard (le lointain s'efface, comme un projecteur) et pas d'ombres portées ; hors navigation : comme avant. */
function ambianceNavigation(carte: CarteMapbox, mode: ModeCarte, actif: boolean): void {
  const c = carte as unknown as { setFog?: (f: unknown) => void; getLights?: () => unknown; setLights?: (l: unknown) => void };
  const deja = lumieres.has(carte);
  if (actif === deja) return; // rien ne change : aucun appel (Mapbox ne recalcule rien)
  try {
    if (actif) {
      const sol = mode === 'papier' ? PAPIER.sol : NUIT.sol;
      c.setFog?.({ range: [1.2, 5], color: sol, 'high-color': sol, 'horizon-blend': 0.12, 'space-color': sol, 'star-intensity': 0 });
      const l = (c.getLights?.() ?? null) as { id: string; type: string; properties?: Record<string, unknown> }[] | null;
      lumieres.set(carte, l);
      if (l) c.setLights?.(l.map((x) => (x.type === 'directional' ? { ...x, properties: { ...x.properties, 'cast-shadows': false } } : x)));
      if (carte.getLayer('reseau-proche')) { carte.setPaintProperty('reseau-proche', 'line-opacity', 0); carte.setPaintProperty('reseau', 'line-opacity', 1); }
    } else {
      c.setFog?.(null);
      const l = lumieres.get(carte); lumieres.delete(carte);
      if (l) c.setLights?.(l);
    }
  } catch { lumieres.delete(carte); /* style en cours de remplacement : la prochaine navigation réessaie */ }
}
/** Nouveau style chargé : il repart sans brouillard ni lumières modifiées. */
export function oublierAmbiance(carte: CarteMapbox): void { lumieres.delete(carte); }

/**
 * Projecteur (§107, §110). En navigation (`chantier`), autour du livreur : les rues proches s'éclairent (carte de nuit) et les
 * bâtiments se construisent — contour tracé au sol puis volume qui s'élève en entrant dans le cercle, l'inverse en sortant ;
 * au loin, ils restent aplatis au sol. Hors navigation, seul le design « Projecteur » suit le centre donné (l'arrêt).
 * `at = null` : tout revient à l'état normal. À rappeler tous les ~8 m (rues) ; entre deux appels, `centrerChantier` suffit.
 */
export function projecteur(carte: CarteMapbox, at: [number, number] | null, chantier = true): void {
  const d = enCours.get(carte) ?? { ville: 'fil' as DesignVille, mode: 'nuit' as ModeCarte, cle: '' };
  const p: Projecteur = { at, chantier: Boolean(at) && chantier };
  // §114 (fluidité) : les rues ne sont plus éclairées par une expression de distance changée tous les 8 m (Mapbox recalculait
  // alors toutes les tuiles à chaque fois, d'où les saccades) ; en navigation, un brouillard calculé par la carte elle-même
  // assombrit le lointain autour du livreur, et les ombres portées (très coûteuses en mouvement) sont coupées.
  ambianceNavigation(carte, d.mode, p.chantier);
  // Couches des bâtiments : seules les propriétés qui changent sont envoyées à Mapbox (une propriété identique est ignorée).
  // En chantier, elles lisent l'état de chaque bâtiment, animé par `chantier.ts` (rien n'est recalculé quand le livreur avance).
  const { sol, volumes } = couchesVille(d.ville, d.mode, p);
  if (p.chantier && at) centrerChantier(carte, at); else arreterChantier(carte);
  for (const l of [...sol, ...volumes] as (LayerSpecification & { paint?: Record<string, unknown>; layout?: Record<string, unknown> })[]) {
    if (!carte.getLayer(l.id)) continue;
    for (const [k, v] of Object.entries(l.paint ?? {})) carte.setPaintProperty(l.id, k as never, v as never);
    for (const [k, v] of Object.entries(l.layout ?? {})) carte.setLayoutProperty(l.id, k as never, v as never);
  }
}
