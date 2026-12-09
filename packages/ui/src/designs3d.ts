import type { ExpressionSpecification, LayerSpecification } from 'mapbox-gl';

/**
 * Designs des bâtiments (HAILANDX.md §110, choisis par le fondateur le 2026-12-09 dans l'« Atelier des bâtiments » : « je les
 * veux exactement tous tels quels ») : 5 designs pour la ville (bâtiments OSM de Mapbox Streets) et 4 pour les bâtiments
 * enregistrés par Hailand. Chaque design a sa version de nuit et de jour (papier). Le livreur choisit dans Flotte.
 */
export type ModeCarte = 'nuit' | 'papier';
export type DesignVille = 'fil' | 'maquette' | 'empreinte' | 'projecteur' | 'terre';
export type DesignHailand = 'verre' | 'blocs' | 'ossature' | 'monolithe';

export const DESIGNS_VILLE: { id: DesignVille; nom: string; desc: string }[] = [
  { id: 'fil', nom: 'Fil de fer', desc: 'Volumes voilés, toits tracés' },
  { id: 'maquette', nom: 'Maquette', desc: 'Plâtre d’architecte, arêtes douces' },
  { id: 'empreinte', nom: 'Empreintes', desc: 'Ville aplatie, le bâtiment Hailand domine' },
  { id: 'projecteur', nom: 'Projecteur', desc: 'Net autour de vous, la ville s’efface au loin' },
  { id: 'terre', nom: 'Terre de Conakry', desc: 'Sable à latérite selon la hauteur' },
];
export const DESIGNS_HAILAND: { id: DesignHailand; nom: string; desc: string }[] = [
  { id: 'verre', nom: 'Verre', desc: 'Cage de verre, l’appartement brille dedans' },
  { id: 'blocs', nom: 'Blocs', desc: 'Un bloc par appartement, celui du client s’allume' },
  { id: 'ossature', nom: 'Ossature', desc: 'Poteaux et dalles, comme un plan de chantier' },
  { id: 'monolithe', nom: 'Monolithe', desc: 'Bloc plein, couronne, l’étage du client cerclé' },
];
export const estDesignVille = (x: unknown): x is DesignVille => DESIGNS_VILLE.some((d) => d.id === x);
export const estDesignHailand = (x: unknown): x is DesignHailand => DESIGNS_HAILAND.some((d) => d.id === x);
/** Sans choix du livreur : « Fil de fer » la nuit, « Maquette » le jour (les cartes validées le 2026-12-08). */
export const villeParDefaut = (mode: ModeCarte): DesignVille => (mode === 'papier' ? 'maquette' : 'fil');

const LIME = '#c8f25a', ORANGE = '#ff9b3d';
/** Couleur de l'appartement du client (orange, distinct du vert citron du bâtiment). */
export const COULEUR_CLIENT = { nuit: ORANGE, papier: '#ff7a00' } as const;

type Reglage = Record<string, number | string | boolean>;
/** Réglages de chaque design (valeurs de l'atelier, telles que validées). */
export const REGLAGES_VILLE: Record<DesignVille, Record<ModeCarte, Reglage>> = {
  fil: {
    nuit: { couleur: '#262626', opacite: 0.55, toitCouleur: '#7d7d7d', toitEpaisseur: 0.9, toitOpacite: 0.75, solCouleur: '#2c2c2c', solOpacite: 1, hauteur: 1, trait: '#7d7d7d' },
    papier: { couleur: '#f4f4f2', opacite: 0.55, toitCouleur: '#9a9a95', toitEpaisseur: 0.8, toitOpacite: 0.9, solCouleur: '#c9c9c4', solOpacite: 1, hauteur: 1, trait: '#9a9a95' },
  },
  maquette: {
    nuit: { couleur: '#3a3e45', arrondi: 0.6, occlusion: 0.5, degrade: true, hauteur: 1, trait: '#6a6f78' },
    papier: { couleur: '#fbfbfa', arrondi: 0.6, occlusion: 0.35, degrade: false, hauteur: 1, trait: '#b9b9b4' },
  },
  empreinte: {
    nuit: { couleur: '#2a2d31', socle: 1.2, opacite: 0.95, contour: '#4a4f57', contourOpacite: 0.9, trait: '#4a4f57' },
    papier: { couleur: '#e4e4df', socle: 1.2, opacite: 1, contour: '#c4c4be', contourOpacite: 1, trait: '#c4c4be' },
  },
  projecteur: {
    nuit: { rayon: 60, pres: '#5f646d', loin: '#1b1c1e', hauteurLoin: 0.15, opacite: 0.92, toitCouleur: LIME, toitOpacite: 0.35, toitEpaisseur: 1, trait: LIME },
    papier: { rayon: 60, pres: '#ffffff', loin: '#e2e2de', hauteurLoin: 0.15, opacite: 1, toitCouleur: '#8fae2a', toitOpacite: 0.35, toitEpaisseur: 1, trait: '#8fae2a' },
  },
  terre: {
    nuit: { bas: '#3b2f26', milieu: '#6b4a33', haut: '#a2643f', opacite: 0.95, arrondi: 0.3, occlusion: 0.4, degrade: true, trait: '#8a6a4f' },
    papier: { bas: '#f1e6d3', milieu: '#e3c49c', haut: '#cf8f5f', opacite: 1, arrondi: 0.4, occlusion: 0.3, degrade: false, trait: '#c9a57a' },
  },
};
export const REGLAGES_HAILAND: Record<DesignHailand, Record<ModeCarte, Reglage>> = {
  verre: {
    nuit: { verre: 0.4, lumiere: 0.9, etagesOpacite: 0.75, etagesEpaisseur: 1.2, cloison: 0.18, toitCouleur: '#ffffff', toitEpaisseur: 2, halo: 9, haloOpacite: 0.8, sol: 26, solOpacite: 0.5, clientLumiere: 1 },
    papier: { verre: 0.45, lumiere: 0.5, etagesOpacite: 0.9, etagesEpaisseur: 1.2, cloison: 0.18, toitCouleur: '#1d2116', toitEpaisseur: 1.6, halo: 6, haloOpacite: 0.5, sol: 22, solOpacite: 0.35, clientLumiere: 0.6 },
  },
  blocs: {
    nuit: { corps: '#3b4250', opacite: 0.95, ecartH: 0.5, ecartV: 0.35, clientLumiere: 1, liseretOpacite: 0.5, sol: 22, solOpacite: 0.4 },
    papier: { corps: '#f6f7f2', opacite: 1, ecartH: 0.5, ecartV: 0.35, clientLumiere: 0.5, liseretOpacite: 0.6, sol: 18, solOpacite: 0.3 },
  },
  ossature: {
    nuit: { poteau: 0.35, dalle: 0.25, dalleOpacite: 0.35, etagesOpacite: 0.9, cloison: 0.14, clientOpacite: 0.85, sol: 18, solOpacite: 0.35 },
    papier: { poteau: 0.35, dalle: 0.25, dalleOpacite: 0.3, etagesOpacite: 0.9, cloison: 0.14, clientOpacite: 0.85, sol: 0, solOpacite: 0 },
  },
  monolithe: {
    nuit: { corps: '#d9dde3', arrondi: 0.4, occlusion: 0.4, couronne: 0.6, bandeOpacite: 0.35, clientLumiere: 1, etagesOpacite: 0.25, cloisonsOpacite: 0.5, trait: '#3a3f47' },
    papier: { corps: '#ffffff', arrondi: 0.4, occlusion: 0.35, couronne: 0.6, bandeOpacite: 0.3, clientLumiere: 0.6, etagesOpacite: 0.3, cloisonsOpacite: 0.6, trait: '#8d918a' },
  },
};

// ───────────── Bâtiments de la ville ─────────────

const SURFACE: ExpressionSpecification = ['!=', ['get', 'underground'], 'true'];
/**
 * Hauteur des bâtiments de la ville : celle de Mapbox, sinon une hauteur plausible (5 à 18 m) tirée de l'identifiant du bâtiment
 * (Conakry en a très peu dans OpenStreetMap ; avant §110 l'expression lisait une propriété absente : tout faisait 7 m).
 */
export const HAUTEUR_VILLE = ['coalesce', ['get', 'height'], ['case', ['>', ['to-number', ['id'], 0], 0], ['+', 5, ['%', ['to-number', ['id'], 0], 14]], 7]] as unknown as ExpressionSpecification;
/** Les volumes montent entre les zooms 15 et 15,6 (le zoom doit rester en tête de l'expression). */
const auZoom = (h: unknown, z0 = 15, z1 = 15.6) => ['interpolate', ['linear'], ['zoom'], z0, 0, z1, h] as unknown as number;
const TOITS_ZOOM = (o: unknown) => ['interpolate', ['linear'], ['zoom'], 15.6, 0, 16.1, o] as unknown as number;

/**
 * Chantier (navigation, demande du fondateur du 2026-12-09) : autour du livreur, les bâtiments sont construits ; au loin, ils sont
 * aplatis au sol. Un bâtiment qui entre dans le cercle (`RAYON`) voit d'abord son contour se tracer au sol, puis son volume
 * s'élever lentement jusqu'à sa hauteur ; en sortant, l'inverse. Au-delà de `RAYON + TRACE`, le contour s'efface. L'animation est
 * faite bâtiment par bâtiment (`chantier.ts`, état de chaque bâtiment `k` = volume, `c` = contour, de 0 à 1).
 * Réglages du fondateur (2026-12-09, après la 1ʳᵉ vidéo : « trop rapide et instantané », « réduis un peu le rayon ») :
 * cercle de 90 m (au lieu de 120), contour en 1 s, montée en 2,6 s, redescente en 1,8 s.
 */
export const CHANTIER = { RAYON: 90, TRACE: 60, MONTEE_MS: 2600, DESCENTE_MS: 1800, TRACE_MS: 1000 } as const;

export interface Projecteur {
  /** Centre (livreur en navigation, bâtiment de l'arrêt en vue d'ensemble), ou `null`. */
  at: [number, number] | null;
  /** Navigation : effet chantier (construction et déconstruction). Sinon seul le design « Projecteur » réagit au centre. */
  chantier: boolean;
}

/**
 * Couches des bâtiments de la ville pour un design : `sol` (sous les rues) et `volumes` (au-dessus). Identifiants fixes —
 * `bati` (contour au sol), `bati-relief` (volumes), `bati-toit` (contour des toits) — pour que `projecteur` les règle.
 */
export function couchesVille(design: DesignVille, mode: ModeCarte, p: Projecteur = { at: null, chantier: false }): { sol: LayerSpecification[]; volumes: LayerSpecification[] } {
  const r = REGLAGES_VILLE[design][mode] as Record<string, never>;
  const src = { source: 'rues', 'source-layer': 'building', filter: SURFACE } as const;
  const chantier = p.chantier;
  // Projecteur hors navigation : distance au centre (recalculée seulement quand le centre change, c'est-à-dire rarement).
  const D = p.at && !chantier ? (['distance', { type: 'Point', coordinates: p.at }] as unknown as ExpressionSpecification) : null;
  const rp = Math.max(10, Number(r.rayon) || 60);
  // État de chantier de chaque bâtiment (posé par `chantier.ts`) : k = volume construit, c = contour tracé.
  // (Mapbox ignore l'état d'un bâtiment dans une expression qui dépend aussi du zoom : en chantier, pas de montée au zoom —
  // la navigation est toujours assez proche pour voir les volumes.)
  const K = ['coalesce', ['feature-state', 'k'], 0], C = ['coalesce', ['feature-state', 'c'], 0];
  // Hauteur propre au design.
  let H: unknown = ['*', HAUTEUR_VILLE, Number(r.hauteur ?? 1)];
  if (design === 'empreinte') H = Number(r.socle) || 1;
  if (design === 'projecteur' && D) H = ['*', HAUTEUR_VILLE, ['interpolate', ['linear'], D, rp, 1, rp * 2, Number(r.hauteurLoin)]];
  if (design === 'projecteur' && chantier) H = ['*', HAUTEUR_VILLE, ['max', Number(r.hauteurLoin), K]];
  const Hf = chantier && design !== 'projecteur' ? ['*', H, K] : H;
  const toitOp = Number(r.toitOpacite ?? 0);
  const traitOp = mode === 'nuit' ? 0.85 : 0.9;
  // En chantier, le trait du toit n'apparaît qu'une fois le bâtiment construit ; le contour au sol se trace avant.
  const opToit = chantier ? ['case', ['>=', K, 0.97], toitOp, 0] : toitOp;
  const couleurToit = String(r.toitCouleur ?? r.trait);
  const solNormal = ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.2, design === 'fil' ? Number(r.solOpacite) : 0];
  const sol: LayerSpecification[] = [{ id: 'bati', type: 'line', ...src, minzoom: 14.5, paint: {
    'line-color': String(chantier ? r.trait : (r.solCouleur ?? r.contour ?? r.trait)),
    'line-width': chantier ? 1.1 : design === 'empreinte' ? 0 : 0.7,
    'line-opacity': (chantier ? ['*', traitOp, C] : solNormal) as unknown as number } }];
  const relief: LayerSpecification = { id: 'bati-relief', type: 'fill-extrusion', ...src, minzoom: 14.8, paint: { 'fill-extrusion-height': (chantier ? Hf : auZoom(Hf)) as number, 'fill-extrusion-base': 0 } };
  const paint = relief.paint as Record<string, unknown>;
  if (design === 'fil') Object.assign(paint, { 'fill-extrusion-color': r.couleur, 'fill-extrusion-opacity': r.opacite });
  if (design === 'maquette' || design === 'terre') {
    relief.layout = { 'fill-extrusion-edge-radius': Number(r.arrondi) };
    Object.assign(paint, { 'fill-extrusion-vertical-gradient': Boolean(r.degrade), 'fill-extrusion-ambient-occlusion-intensity': r.occlusion, 'fill-extrusion-ambient-occlusion-wall-radius': 4, 'fill-extrusion-ambient-occlusion-ground-radius': 6 });
    if (design === 'maquette') paint['fill-extrusion-color'] = r.couleur;
    else Object.assign(paint, { 'fill-extrusion-color': ['interpolate', ['linear'], HAUTEUR_VILLE, 3, r.bas, 7, r.milieu, 13, r.haut], 'fill-extrusion-opacity': r.opacite });
  }
  if (design === 'empreinte') Object.assign(paint, { 'fill-extrusion-color': r.couleur, 'fill-extrusion-opacity': r.opacite });
  if (design === 'projecteur') Object.assign(paint, { 'fill-extrusion-color': chantier ? ['interpolate', ['linear'], K, 0, r.loin, 1, r.pres] : D ? ['interpolate', ['linear'], D, rp, r.pres, rp * 2, r.loin] : r.pres, 'fill-extrusion-opacity': r.opacite, 'fill-extrusion-ambient-occlusion-intensity': 0.3 });
  // Trait des toits (posé à la hauteur du volume). « Empreintes » : contour du socle ; « Projecteur » : toits proches seulement.
  let opacite: unknown = opToit;
  if (!chantier && design === 'empreinte') opacite = Number(r.contourOpacite);
  if (!chantier && design === 'projecteur' && D) opacite = ['interpolate', ['linear'], D, rp * 0.8, toitOp, rp * 1.6, 0];
  if (chantier && design === 'projecteur') opacite = ['*', toitOp, K];
  const toit: LayerSpecification = { id: 'bati-toit', type: 'line', ...src, minzoom: 15.6, layout: { 'line-z-offset': (design === 'empreinte' ? Number(r.socle) + 0.02 : H) as number }, paint: { 'line-color': design === 'empreinte' && !chantier ? String(r.contour) : couleurToit, 'line-width': Number(r.toitEpaisseur ?? 0.8), 'line-opacity': (chantier ? opacite : TOITS_ZOOM(opacite)) as number } };
  return { sol, volumes: [relief, toit] };
}

// ───────────── Vignettes (maquettes isométriques des designs, pour le choix dans Flotte) ─────────────

const iso = (x: number, y: number, z: number) => [60 + (x - y) * 8.6, 50 + (x + y) * 5 - z * 9];
const pts = (a: [number, number, number][]) => a.map((p) => iso(...p).map((v) => v.toFixed(1)).join(',')).join(' ');
interface Faces { haut: string; gauche: string; droite: string; trait?: string; op?: number; tw?: number }
function boite(x: number, y: number, z: number, w: number, d: number, h: number, c: Faces): string {
  const f = (p: [number, number, number][], fill: string) => `<polygon points="${pts(p)}" fill="${fill}" fill-opacity="${c.op ?? 1}" stroke="${c.trait ?? 'none'}" stroke-width="${c.tw ?? 0.8}" stroke-linejoin="round"/>`;
  return f([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], c.gauche) + f([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], c.droite) + f([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], c.haut);
}
const trait = (a: [number, number, number], b: [number, number, number], c: string, w: number) => { const [x1, y1] = iso(...a), [x2, y2] = iso(...b); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}"/>`; };
const SOMBRE: Faces = { haut: '#262626', gauche: '#262626', droite: '#262626', op: 0.6, trait: '#8a8a8a' };
const BLANC: Faces = { haut: '#f4f4f2', gauche: '#c9cac6', droite: '#e1e2de' };
const PLAT: Faces = { haut: '#3a3e45', gauche: '#2a2d31', droite: '#31343a', trait: '#5a5f68', tw: 0.5 };
const LOIN: Faces = { haut: '#26282b', gauche: '#1d1e20', droite: '#222325' };
const PRES: Faces = { haut: '#8a909a', gauche: '#5f646d', droite: '#737882', trait: LIME, tw: 0.6 };
const CLIENT: Faces = { haut: '#ffc27d', gauche: '#ff8a1f', droite: ORANGE };
const VIGNETTES: Record<DesignVille | DesignHailand, () => string> = {
  fil: () => boite(-3, -1, 0, 2, 2, 1.2, SOMBRE) + boite(0, 1, 0, 2.4, 1.6, 2.2, SOMBRE) + boite(1, -2, 0, 1.6, 1.6, 1.6, SOMBRE),
  maquette: () => boite(-3, -1, 0, 2, 2, 1.2, BLANC) + boite(1, -2, 0, 1.6, 1.6, 1.6, BLANC) + boite(0, 1, 0, 2.4, 1.6, 2.2, BLANC),
  empreinte: () => boite(-3, -1, 0, 2, 2, 0.25, PLAT) + boite(1, -2, 0, 1.6, 1.6, 0.25, PLAT) + boite(-1, -1, 0, 1.4, 1.4, 2.6, { haut: LIME, gauche: '#8fb03a', droite: '#a9cf45' }) + boite(0, 2, 0, 2.4, 1.6, 0.25, PLAT),
  projecteur: () => boite(-4, -2, 0, 1.6, 1.6, 0.3, LOIN) + boite(2, -3, 0, 1.6, 1.6, 0.3, LOIN) + boite(-1, -1, 0, 1.6, 1.6, 2.2, PRES) + boite(1, 1, 0, 1.6, 1.6, 1.6, PRES) + boite(-2, 3, 0, 1.6, 1.6, 0.3, LOIN),
  terre: () => boite(-3, -1, 0, 2, 2, 1, { haut: '#f1e6d3', gauche: '#d6c6ab', droite: '#e6d8c0' }) + boite(1, -2, 0, 1.6, 1.6, 2.6, { haut: '#e0a072', gauche: '#b8714a', droite: '#cf8f5f' }) + boite(0, 1, 0, 2.4, 1.6, 1.7, { haut: '#ecd0a8', gauche: '#c9a57a', droite: '#e3c49c' }),
  verre: () => boite(-1.5 + 1.1 + 0.08, -0.72, 1.65, 0.94, 1.44, 0.7, CLIENT) + boite(-1.5, -0.8, 0, 3.3, 1.6, 3.2, { haut: LIME, gauche: LIME, droite: LIME, op: 0.28, trait: LIME, tw: 1 })
    + [1, 2, 3].map((n) => `<polyline points="${pts([[-1.5, 0.8, n * 0.8], [1.8, 0.8, n * 0.8], [1.8, -0.8, n * 0.8]])}" fill="none" stroke="${LIME}" stroke-width="0.8"/>`).join('')
    + [1, 2].map((i) => trait([-1.5 + i * 1.1, 0.8, 0], [-1.5 + i * 1.1, 0.8, 3.2], LIME, 1.1)).join(''),
  blocs: () => { let s = ''; for (let n = 0; n < 4; n++) for (let i = 0; i < 3; i++) s += boite(-1.5 + i * 1.12, -0.8, n * 0.82, 0.98, 1.6, 0.68, n === 2 && i === 1 ? { haut: '#e4ff9a', gauche: '#a9cf45', droite: LIME } : { haut: '#59606d', gauche: '#353b46', droite: '#454c59', trait: 'rgba(200,242,90,.5)', tw: 0.5 }); return s; },
  ossature: () => { let s = boite(-0.3, -0.7, 1.65, 0.9, 1.4, 0.7, { ...CLIENT, op: 0.9 }); for (let n = 0; n <= 4; n++) s += boite(-1.5, -0.8, n * 0.8, 3.3, 1.6, 0.12, { haut: LIME, gauche: '#8fb03a', droite: '#a9cf45', op: 0.35, trait: LIME, tw: 0.6 }); for (const [a, b] of [[-1.5, 0.8], [1.8, 0.8], [1.8, -0.8], [-0.4, 0.8], [0.7, 0.8]] as const) s += trait([a, b, 0], [a, b, 3.3], LIME, 1.6); return s; },
  monolithe: () => boite(-1.5, -0.8, 0, 3.3, 1.6, 3.2, { haut: '#e9ecf0', gauche: '#b9bec6', droite: '#d2d6dc' }) + boite(-1.55, -0.85, 1.6, 3.4, 1.7, 0.8, { haut: 'none', gauche: ORANGE, droite: ORANGE, op: 0.35 }) + boite(-0.4, -0.7, 1.65, 1.1, 1.55, 0.7, CLIENT) + boite(-1.5, -0.8, 3.2, 3.3, 1.6, 0.25, { haut: '#e4ff9a', gauche: '#a9cf45', droite: LIME }),
};
/** Vignette SVG d'un design (dessin fixe, sans donnée extérieure). */
export function vignetteDesign(id: DesignVille | DesignHailand): string {
  const ville = estDesignVille(id);
  return `<svg viewBox="${ville ? '6 4 108 70' : '24 12 72 50'}" width="100%" height="100%" aria-hidden="true">${VIGNETTES[id]()}</svg>`;
}
