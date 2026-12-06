import type { ExpressionSpecification, LightsSpecification, StyleSpecification } from 'mapbox-gl';

/**
 * Laboratoire « Conakry vivante » (`HAILANDX.md` §103.26) : un style Hailand écrit ici, sur Mapbox Streets v8, avec quatre
 * ambiances (aube, jour, crépuscule, nuit) qui se fondent l'une dans l'autre : sol, mer, routes, bâtiments en 3D, ciel, lumière
 * du soleil et ombres. Rien n'est réglé dans Mapbox Studio : tout est versionné dans le dépôt.
 */
export type Ambiance = 'aube' | 'jour' | 'crepuscule' | 'nuit';
export interface Palette {
  sol: string; mer: string; verdure: string; equipement: string;
  rue: string; secondaire: string; axe: string; axeLueur: string;
  bati: string; batiHaut: string; fenetre: string; texte: string; halo: string;
  brume: string; ciel: string; espace: string; etoiles: number;
  ambiante: string; ambianteForce: number; soleil: string; soleilForce: number;
  /** 0 le jour, 1 la nuit : lueurs des routes, fenêtres allumées, lumière au pied des immeubles. */
  nuit: number;
}

export const PALETTES: Record<Ambiance, Palette> = {
  aube: {
    sol: '#e9dccf', mer: '#8fb3d9', verdure: '#bfd3a8', equipement: '#e4d3c6',
    rue: '#fbf3ea', secondaire: '#ffe9d1', axe: '#ffd3a6', axeLueur: '#ffb47a',
    bati: '#d9c3b8', batiHaut: '#f2dccd', fenetre: '#ffd28a', texte: '#6a5a6e', halo: '#f6ece2',
    brume: '#f6cdb4', ciel: '#9b8fe0', espace: '#3b3f86', etoiles: 0.1,
    ambiante: '#ffd9c2', ambianteForce: 0.55, soleil: '#ffb98a', soleilForce: 0.55, nuit: 0.15,
  },
  jour: {
    sol: '#eef1ec', mer: '#7cc4f0', verdure: '#bfe3a6', equipement: '#e8ece4',
    rue: '#ffffff', secondaire: '#fff6dc', axe: '#ffe08a', axeLueur: '#ffc94d',
    bati: '#d6dce6', batiHaut: '#f4f6fa', fenetre: '#ffffff', texte: '#4d5872', halo: '#ffffff',
    brume: '#e4eefb', ciel: '#5fa8ff', espace: '#2f7ae5', etoiles: 0,
    ambiante: '#ffffff', ambianteForce: 0.6, soleil: '#fff4dd', soleilForce: 0.7, nuit: 0,
  },
  crepuscule: {
    sol: '#2f2540', mer: '#2c2f63', verdure: '#33364a', equipement: '#36294a',
    rue: '#5b4767', secondaire: '#8a5a6a', axe: '#ff9a6a', axeLueur: '#ff7a4d',
    bati: '#4a3550', batiHaut: '#7a4f62', fenetre: '#ffb35c', texte: '#d9bfd0', halo: '#2a1f36',
    brume: '#f08a5d', ciel: '#5b3f9a', espace: '#1c1440', etoiles: 0.25,
    ambiante: '#c89ad6', ambianteForce: 0.45, soleil: '#ff8a5c', soleilForce: 0.6, nuit: 0.6,
  },
  nuit: {
    sol: '#0d1326', mer: '#050912', verdure: '#0f2220', equipement: '#121a30',
    rue: '#1e2a4d', secondaire: '#2a3a6b', axe: '#3d5bd9', axeLueur: '#6f8cff',
    bati: '#141c36', batiHaut: '#1f2a52', fenetre: '#ffc86b', texte: '#8f9bc4', halo: '#070b16',
    brume: '#121a3a', ciel: '#1a2560', espace: '#03050d', etoiles: 0.85,
    ambiante: '#6f7fc8', ambianteForce: 0.35, soleil: '#9fb0ff', soleilForce: 0.15, nuit: 1,
  },
};

/** Ordre du cycle d'une journée, et l'heure de Conakry (UTC+0) au centre de chaque ambiance. */
export const CYCLE: Ambiance[] = ['aube', 'jour', 'crepuscule', 'nuit'];
export const NOMS: Record<Ambiance, string> = { aube: 'Aube', jour: 'Jour', crepuscule: 'Crépuscule', nuit: 'Nuit' };

/** Ambiance (et mélange vers la suivante) pour une heure décimale de Conakry : 0 → minuit. */
export function ambianceDe(h: number): { de: Ambiance; vers: Ambiance; t: number } {
  // Repères : nuit 21 h → 5 h 30, aube 5 h 30 → 7 h 30, jour 7 h 30 → 18 h, crépuscule 18 h → 21 h. Transitions d'une heure.
  const reperes: [number, Ambiance][] = [[5.5, 'aube'], [7.5, 'jour'], [18, 'crepuscule'], [20, 'nuit']];
  for (let i = 0; i < reperes.length; i++) {
    const [debut, amb] = reperes[i]!;
    if (h >= debut - 0.75 && h < debut + 0.25) {
      const avant = reperes[(i + reperes.length - 1) % reperes.length]![1];
      return { de: avant, vers: amb, t: (h - (debut - 0.75)) };
    }
  }
  const amb = h >= 20.25 || h < 4.75 ? 'nuit' : h < 7.25 ? 'aube' : h < 17.25 ? 'jour' : 'crepuscule';
  return { de: amb, vers: amb, t: 0 };
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const versHex = (v: number[]) => '#' + v.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
export function melange(a: Palette, b: Palette, t: number): Palette {
  const out = {} as Record<string, string | number>;
  for (const k of Object.keys(a) as (keyof Palette)[]) {
    const x = a[k], y = b[k];
    out[k] = typeof x === 'number' ? x + ((y as number) - x) * t : versHex(hex(x).map((v, i) => v + (hex(y as string)[i]! - v) * t));
  }
  return out as unknown as Palette;
}

const zoomed = (pairs: [number, number][]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...pairs.flat()] as unknown as number;
const nom: ExpressionSpecification = ['coalesce', ['get', 'name_fr'], ['get', 'name']];
const MINEURES = ['street', 'street_limited', 'service', 'track', 'pedestrian', 'path'];
const SECONDAIRES = ['secondary', 'tertiary', 'secondary_link', 'tertiary_link'];
const AXES = ['motorway', 'trunk', 'primary', 'motorway_link', 'trunk_link', 'primary_link'];
/**
 * Hauteur des bâtiments : à Conakry, Mapbox donne 3 m à presque tous (ville plate). Au-delà de 3,5 m on garde sa hauteur ;
 * sinon une hauteur tirée de l'identifiant du bâtiment (toujours la même pour un bâtiment), surtout 1 à 2 niveaux, parfois 5.
 */
const HAUTEUR = ['case', ['>', ['coalesce', ['get', 'height'], 0], 3.5], ['get', 'height'],
  ['+', 3, ['*', 15, ['^', ['random', 0, 1, ['id']], 2.4]]]] as unknown as ExpressionSpecification;
/** Environ un bâtiment sur trois a ses fenêtres allumées la nuit (tirage fixe par bâtiment). */
const ALLUMEE = ['<', ['random', 0, 1, ['+', ['id'], 7]], 0.33] as unknown as ExpressionSpecification;

/** Couleurs qui changent avec l'ambiance : [couche, propriété, valeur]. */
export function peintures(p: Palette): [string, string, unknown][] {
  return [
    ['sol', 'background-color', p.sol],
    ['verdure', 'fill-color', p.verdure],
    ['equipements', 'fill-color', p.equipement],
    ['mer', 'fill-color', p.mer],
    ['cours-eau', 'line-color', p.mer],
    ['rues', 'line-color', p.rue],
    ['secondaires', 'line-color', p.secondaire],
    ['axes', 'line-color', p.axe],
    ['axes-lueur', 'line-color', p.axeLueur],
    ['axes-lueur', 'line-opacity', 0.15 + 0.5 * p.nuit],
    ['axes-flux', 'line-color', p.axeLueur],
    ['axes-flux', 'line-opacity', 0.35 + 0.55 * p.nuit],
    ['bati-3d', 'fill-extrusion-color', ['case', ALLUMEE, p.nuit > 0.3 ? p.fenetre : p.batiHaut, ['interpolate', ['linear'], HAUTEUR, 3, p.bati, 16, p.batiHaut]]],
    ['bati-3d', 'fill-extrusion-emissive-strength', ['case', ALLUMEE, 0.85 * p.nuit, 0]],
    ['bati-3d', 'fill-extrusion-flood-light-intensity', 0.18 * p.nuit],
    ['bati-3d', 'fill-extrusion-flood-light-color', p.fenetre],
    ['noms-axes', 'text-color', p.texte], ['noms-axes', 'text-halo-color', p.halo],
    ['quartiers', 'text-color', p.texte], ['quartiers', 'text-halo-color', p.halo],
    ['villes', 'text-color', p.texte], ['villes', 'text-halo-color', p.halo],
  ];
}

export function brume(p: Palette) {
  return { range: [1, 14] as [number, number], color: p.brume, 'high-color': p.ciel, 'space-color': p.espace, 'horizon-blend': 0.12, 'star-intensity': p.etoiles };
}

/** Soleil : direction [azimut, angle depuis le zénith] selon l'heure ; ombres portées tant qu'il fait jour. */
export function lumieres(p: Palette, heure: number): LightsSpecification[] {
  const az = ((heure - 6) / 12) * 180 + 90;
  const polaire = Math.min(80, 20 + Math.abs(heure - 12.5) * 8);
  return [
    { id: 'ambiante', type: 'ambient', properties: { color: p.ambiante, intensity: p.ambianteForce } },
    { id: 'soleil', type: 'directional', properties: { color: p.soleil, intensity: p.soleilForce, direction: [az, polaire], 'cast-shadows': p.nuit < 0.5, 'shadow-intensity': 0.65 } },
  ] as LightsSpecification[];
}

export function styleVivant(p: Palette): StyleSpecification {
  const s: StyleSpecification = {
    version: 8,
    name: 'Hailand Vivante (labo)',
    glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
    sources: { rues: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' } },
    layers: [
      { id: 'sol', type: 'background', paint: { 'background-color': p.sol } },
      { id: 'verdure', type: 'fill', source: 'rues', 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['park', 'grass', 'cemetery', 'pitch', 'wood', 'scrub'], true, false], paint: { 'fill-color': p.verdure } },
      { id: 'equipements', type: 'fill', source: 'rues', 'source-layer': 'landuse', filter: ['match', ['get', 'class'], ['hospital', 'school', 'commercial_area', 'industrial', 'airport'], true, false], paint: { 'fill-color': p.equipement } },
      { id: 'mer', type: 'fill', source: 'rues', 'source-layer': 'water', paint: { 'fill-color': p.mer } },
      { id: 'cours-eau', type: 'line', source: 'rues', 'source-layer': 'waterway', paint: { 'line-color': p.mer, 'line-width': zoomed([[12, 1], [18, 6]]) } },
      { id: 'rues', type: 'line', source: 'rues', 'source-layer': 'road', filter: ['match', ['get', 'class'], MINEURES, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.rue, 'line-width': zoomed([[12, 0.4], [15, 2.5], [18, 10]]), 'line-emissive-strength': 0.6 } },
      { id: 'secondaires', type: 'line', source: 'rues', 'source-layer': 'road', filter: ['match', ['get', 'class'], SECONDAIRES, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.secondaire, 'line-width': zoomed([[11, 0.8], [15, 4], [18, 16]]), 'line-emissive-strength': 0.8 } },
      { id: 'axes-lueur', type: 'line', source: 'rues', 'source-layer': 'road', filter: ['match', ['get', 'class'], AXES, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.axeLueur, 'line-width': zoomed([[10, 4], [15, 18], [18, 46]]), 'line-blur': zoomed([[10, 3], [15, 12], [18, 30]]), 'line-opacity': 0.5, 'line-emissive-strength': 1 } },
      { id: 'axes', type: 'line', source: 'rues', 'source-layer': 'road', filter: ['match', ['get', 'class'], AXES, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.axe, 'line-width': zoomed([[10, 1.2], [15, 6], [18, 22]]), 'line-emissive-strength': 1 } },
      // Le « flux » : des tirets qui avancent le long des grands axes (la circulation), animés par la page.
      { id: 'axes-flux', type: 'line', source: 'rues', 'source-layer': 'road', minzoom: 12, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.axeLueur, 'line-width': zoomed([[12, 1], [15, 2.4], [18, 6]]), 'line-dasharray': [0, 4, 3], 'line-opacity': 0.8, 'line-emissive-strength': 1 } },
      { id: 'bati-3d', type: 'fill-extrusion', source: 'rues', 'source-layer': 'building', minzoom: 14, filter: ['!=', ['get', 'underground'], 'true'], paint: {
        'fill-extrusion-color': p.bati, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, HAUTEUR], 'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
        'fill-extrusion-opacity': 0.95, 'fill-extrusion-vertical-gradient': true, 'fill-extrusion-ambient-occlusion-intensity': 0.4, 'fill-extrusion-ambient-occlusion-radius': 4,
        'fill-extrusion-flood-light-color': p.fenetre, 'fill-extrusion-flood-light-intensity': 0.18 * p.nuit, 'fill-extrusion-flood-light-ground-radius': 5,
      } },
      { id: 'noms-axes', type: 'symbol', source: 'rues', 'source-layer': 'road', minzoom: 13, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false], layout: { 'symbol-placement': 'line', 'text-field': nom, 'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'], 'text-size': 12 }, paint: { 'text-color': p.texte, 'text-halo-color': p.halo, 'text-halo-width': 1.4, 'text-emissive-strength': 1 } },
      { id: 'quartiers', type: 'symbol', source: 'rues', 'source-layer': 'place_label', minzoom: 11, maxzoom: 16.5, filter: ['==', ['get', 'class'], 'settlement_subdivision'], layout: { 'text-field': ['upcase', nom], 'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'], 'text-size': zoomed([[11, 10], [15, 13]]), 'text-letter-spacing': 0.18 }, paint: { 'text-color': p.texte, 'text-halo-color': p.halo, 'text-halo-width': 1.6, 'text-emissive-strength': 1 } },
      { id: 'villes', type: 'symbol', source: 'rues', 'source-layer': 'place_label', maxzoom: 13, filter: ['==', ['get', 'class'], 'settlement'], layout: { 'text-field': nom, 'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'], 'text-size': 15 }, paint: { 'text-color': p.texte, 'text-halo-color': p.halo, 'text-halo-width': 1.6, 'text-emissive-strength': 1 } },
    ],
  };
  // Peintures qui dépendent d'expressions (fenêtres allumées) : on part des mêmes valeurs que celles appliquées en direct.
  for (const [id, prop, v] of peintures(p)) {
    const l = s.layers.find((x) => x.id === id) as { paint?: Record<string, unknown> } | undefined;
    if (l) l.paint = { ...l.paint, [prop]: v };
  }
  return s;
}
