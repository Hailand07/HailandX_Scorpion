import type { GeoJSONSource, LayerSpecification, Map as CarteMapbox, Marker } from 'mapbox-gl';
import { COULEUR_CLIENT, REGLAGES_HAILAND, type DesignHailand, type ModeCarte } from './designs3d';

/**
 * Bâtiments Hailand en 3D (HAILANDX.md §107, §110) : les bâtiments enregistrés (retrait, dépôt, boutiques, adresse) se dressent
 * au-dessus de la ville selon l'un des 4 designs choisis par le fondateur (Verre, Blocs, Ossature, Monolithe), découpés en étages
 * et, quand on connaît le nombre d'appartements par étage, en appartements (cloisons verticales). L'appartement du client
 * s'allume et « respire ». La hauteur vient du nombre de niveaux enregistré (3,2 m par niveau) ou du relevé du lieu.
 * Une étiquette flottante (repère rond, tige, nom et Hailand Code, étage et appartement) peut l'accompagner.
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
  /** Logements (relevé du lieu, §108) : découpe en appartements et appartement du client. */
  logements?: Logements | null;
}
export interface Logements {
  /** Étages au-dessus du rez-de-chaussée (sinon : déduits de la hauteur). */
  etages?: number | null;
  /** Appartements par étage (1 si inconnu : l'étage entier). */
  apparts?: number | null;
  /** Le client : niveau (0 = rez-de-chaussée) et rang de sa porte selon la Règle d'Or HailandCode (1 = la plus à droite, vu de face). */
  client?: { niveau: number; appt: number } | null;
  /** Portail ou porte d'entrée : la façade la plus proche est la façade « de face ». */
  entree?: [number, number] | null;
}

type Anneau = [number, number][];
type Pt = [number, number];
const vide: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const ETAGE_M = 3.2;
const SOURCES = ['hx-b3d', 'hx-b3d-bord', 'hx-b3d-etages', 'hx-b3d-piliers', 'hx-b3d-grille', 'hx-b3d-cloisons', 'hx-b3d-pieces', 'hx-b3d-client', 'hx-b3d-clientd', 'hx-b3d-dalles', 'hx-b3d-bande', 'hx-b3d-couronne'] as const;
type Source = (typeof SOURCES)[number];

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
/**
 * Porte du client → rang parmi `n` selon la Règle d'Or HailandCode (de droite à gauche, face au palier : 1 = droite) :
 * « droite / milieu / gauche » (relevé), ou un numéro de porte (« 202 » → 2ᵉ porte de son étage, « 003 » → 3ᵉ du RDC).
 */
export function apptDePorte(porte: string | null | undefined, n: number): number {
  const p = String(porte ?? '').toLowerCase();
  if (n <= 1) return 1;
  if (/droite/.test(p)) return 1;
  if (/gauche/.test(p)) return n;
  if (/milieu|centre/.test(p)) return Math.ceil(n / 2);
  const m = /(\d+)/.exec(p), v = m ? Number(m[1]) : NaN, k = m && m[1]!.length >= 3 ? v % 100 : v;
  return k >= 1 && k <= n ? k : 1;
}
/** Numéro de porte selon la Règle d'Or (comme HailandMap) : RDC → 001… ; 2ᵉ étage → 201, 202… */
export const numeroPorteNiveau = (niveau: number, rang: number) => (niveau === 0 ? String(rang).padStart(3, '0') : `${niveau}${String(rang).padStart(2, '0')}`);
/** « RDC », « E2 », « 2 », « 2e étage » → niveau (0 = rez-de-chaussée), ou `null`. */
export function niveauDe(texte: string | null | undefined): number | null {
  const t = String(texte ?? '').trim().toUpperCase();
  if (!t) return null;
  if (/^(RDC|REZ)/.test(t)) return 0;
  const k = Number.parseInt(t.replace(/^E/, ''), 10); return Number.isFinite(k) && k >= 0 && k <= 60 ? k : null;
}

/**
 * Logements du bâtiment du client, pour allumer son appartement (§110) : la fiche du lieu relevée et approuvée (§108 : étages,
 * appartements à son niveau, étage, porte ou numéro d'appartement, portail = façade de face), sinon l'étage (et la porte) de son
 * adresse — l'étage entier s'allume quand on ne sait pas combien d'appartements il compte.
 */
export function logementsDepuisFiche(fiche: unknown, etage?: string | null, porte?: string | null): Logements | null {
  type B = { etages?: number; occupation?: string; apparts?: number | null; parNiveau?: Record<string, number> | null; client?: { niveau: string; porte?: string; appt?: number | null } | null };
  const f = fiche && typeof fiche === 'object' ? (fiche as { v?: number; batiments?: B[]; portail?: [number, number] | null }) : null;
  const b = f?.v === 1 && Array.isArray(f.batiments) ? f.batiments.find((x) => x?.client) : undefined;
  if (b?.client) {
    const n = b.occupation === 'logements' ? Math.max(1, Math.round(b.parNiveau?.[b.client.niveau] ?? b.apparts ?? 1)) : 1;
    return { etages: typeof b.etages === 'number' ? b.etages : null, apparts: n, client: { niveau: niveauDe(b.client.niveau) ?? 0, appt: b.client.appt ?? apptDePorte(b.client.porte, n) }, entree: f?.portail ?? null };
  }
  const nv = niveauDe(etage);
  return nv === null ? null : { apparts: 1, client: { niveau: nv, appt: 1 } };
}

// ───────────── Géométrie : étages, appartements (tranches parallèles à la façade), cloisons ─────────────

const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
/** Garde la partie du polygone où dot(p, n) ≥ c. */
function couper(poly: Pt[], n: Pt, c: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!, q = poly[(i + 1) % poly.length]!, dp = dot(p, n) - c, dq = dot(q, n) - c;
    if (dp >= 0) out.push(p);
    if ((dp >= 0) !== (dq >= 0)) { const s = dp / (dp - dq); out.push([p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])]); }
  }
  return out;
}
/** Décale le contour (sens trigonométrique) : g > 0 vers l'intérieur, g < 0 vers l'extérieur. */
function decaler(poly: Pt[], g: number): Pt[] {
  if (!g || poly.length < 3) return poly;
  const n = poly.length, out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = poly[(i - 1 + n) % n]!, b = poly[i]!, c = poly[(i + 1) % n]!;
    const e1: Pt = [b[0] - a[0], b[1] - a[1]], e2: Pt = [c[0] - b[0], c[1] - b[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1: Pt = [e1[1] / l1, -e1[0] / l1], n2: Pt = [e2[1] / l2, -e2[0] / l2];
    const p1: Pt = [a[0] - n1[0] * g, a[1] - n1[1] * g], p2: Pt = [b[0] - n2[0] * g, b[1] - n2[1] * g];
    const det = e1[0] * e2[1] - e1[1] * e2[0];
    if (Math.abs(det) < 1e-9) { out.push([b[0] - n2[0] * g, b[1] - n2[1] * g]); continue; }
    const s = ((p2[0] - p1[0]) * e2[1] - (p2[1] - p1[1]) * e2[0]) / det;
    out.push([p1[0] + s * e1[0], p1[1] + s * e1[1]]);
  }
  return out;
}

export interface Decoupe {
  hauteur: number; niveaux: number; apparts: number;
  /** Tranches d'appartements (en mètres locaux), dans l'ordre de la Règle d'Or : de droite à gauche vu de face. */
  tranches: Pt[][];
  /** Points où chaque cloison coupe le contour. */
  coupures: Pt[][];
  /** Contour en mètres locaux (sens trigonométrique) et conversion inverse. */
  contour: Pt[]; versLngLat: (p: Pt) => Pt;
  client: { niveau: number; appt: number } | null;
}
/**
 * Découpe un bâtiment : niveaux (au moins 1), tranches d'appartements parallèles à la façade d'entrée (la plus proche de
 * `entree`, sinon la plus longue), numérotées comme les portes de la Règle d'Or HailandCode : de droite à gauche, vu de face.
 */
export function decouper(a: Anneau, niveauxContour: number | undefined, l?: Logements | null): Decoupe {
  const ring = a.slice(0, -1) as Pt[], [x0, y0] = ring[0]!, k = Math.cos((y0 * Math.PI) / 180);
  const vers = ([x, y]: Pt): Pt => [(x - x0) * k * 111_320, (y - y0) * 110_574];
  const versLngLat = ([x, y]: Pt): Pt => [x0 + x / (k * 111_320), y0 + y / 110_574];
  let P = ring.map(vers);
  const aire = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  if (aire < 0) P = P.reverse();
  // Façade de face : la plus proche de l'entrée, sinon la plus longue.
  const e = l?.entree ? vers(l.entree) : null;
  let fi = 0, best = Infinity;
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length]!;
    const v = e ? Math.hypot((p[0] + q[0]) / 2 - e[0], (p[1] + q[1]) / 2 - e[1]) : -Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (v < best) { best = v; fi = i; }
  });
  const A = P[fi]!, B = P[(fi + 1) % P.length]!, L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
  const u: Pt = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], nu: Pt = [-u[0], -u[1]];
  // Debout dehors, face à la façade, la droite est vers +u : la porte 1 (Règle d'Or) a les plus grandes positions le long de u.
  const ts = P.map((p) => dot(p, u)), tmin = Math.min(...ts), tmax = Math.max(...ts);
  const N = Math.max(1, Math.min(12, Math.round(Number(l?.apparts) || 1))), w = (tmax - tmin) / N;
  const niveaux = l?.etages != null && l.etages >= 0 ? Math.min(61, Math.round(l.etages) + 1) : Math.max(1, Math.round(hauteurBatiment(niveauxContour) / ETAGE_M));
  const tranches = Array.from({ length: N }, (_, j) => { const i = N - 1 - j; return couper(couper(P, u, tmin + i * w), nu, -(tmin + (i + 1) * w)); });
  const coupures: Pt[][] = [];
  for (let i = 1; i < N; i++) {
    const t = tmin + i * w, pts: Pt[] = [];
    for (let j = 0; j < P.length; j++) { const p = P[j]!, q = P[(j + 1) % P.length]!, dp = dot(p, u) - t, dq = dot(q, u) - t; if ((dp >= 0) !== (dq >= 0)) { const s = dp / (dp - dq); pts.push([p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])]); } }
    coupures.push(pts);
  }
  const c = l?.client;
  const client = c && c.niveau >= 0 ? { niveau: Math.min(niveaux - 1, Math.round(c.niveau)), appt: Math.max(1, Math.min(N, Math.round(c.appt || 1))) } : null;
  return { hauteur: Math.max(4, niveaux * ETAGE_M), niveaux, apparts: N, tranches, coupures, contour: P, versLngLat, client };
}

// ───────────── Couches de chaque design ─────────────

const choix = new WeakMap<CarteMapbox, { design: DesignHailand; mode: ModeCarte }>();
const COULEUR = ['get', 'couleur'] as unknown as string;
const B = ['get', 'b'] as unknown as number, Hh = ['get', 'h'] as unknown as number, Z = ['get', 'z'] as unknown as number;

/** Couches d'un design (identifiants `hx-b3d-…`). */
export function couchesHailand(design: DesignHailand, mode: ModeCarte): LayerSpecification[] {
  const r = REGLAGES_HAILAND[design][mode] as Record<string, never>, orange = COULEUR_CLIENT[mode];
  const ext = (id: string, source: Source, paint: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ id, type: 'fill-extrusion', source, paint, ...extra }) as LayerSpecification;
  const ligne = (id: string, source: Source, z: unknown, paint: Record<string, unknown>) => ({ id, type: 'line', source, layout: { 'line-z-offset': z, 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, ...paint } }) as LayerSpecification;
  const lueur: LayerSpecification[] = Number(r.sol) > 0 ? [{ id: 'hx-b3d-lueur', type: 'line', source: 'hx-b3d-bord', paint: { 'line-color': COULEUR, 'line-width': ['case', ['get', 'actif'], Number(r.sol), Number(r.sol) * 0.6] as unknown as number, 'line-blur': ['case', ['get', 'actif'], Number(r.sol) * 0.75, Number(r.sol) * 0.45] as unknown as number, 'line-opacity': Number(r.solOpacite) } }] : [];
  const piece = (id: string, source: Source, couleur: unknown, paint: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ext(id, source, { 'fill-extrusion-color': couleur, 'fill-extrusion-base': B, 'fill-extrusion-height': Hh, ...paint }, extra);
  switch (design) {
    case 'verre': return [
      ...lueur,
      piece('hx-b3d-client', 'hx-b3d-client', orange, { 'fill-extrusion-emissive-strength': r.clientLumiere }),
      ligne('hx-b3d-etages', 'hx-b3d-etages', Z, { 'line-color': COULEUR, 'line-width': r.etagesEpaisseur, 'line-opacity': r.etagesOpacite }),
      ligne('hx-b3d-grille', 'hx-b3d-grille', Z, { 'line-color': COULEUR, 'line-width': r.etagesEpaisseur, 'line-opacity': r.etagesOpacite }),
      ligne('hx-b3d-toit-lueur', 'hx-b3d-bord', ['+', Hh, 0.25], { 'line-color': COULEUR, 'line-width': r.halo, 'line-blur': Number(r.halo) * 0.7, 'line-opacity': r.haloOpacite }),
      ligne('hx-b3d-toit', 'hx-b3d-bord', ['+', Hh, 0.25], { 'line-color': String(r.toitCouleur), 'line-width': r.toitEpaisseur }),
      ext('hx-b3d-cloisons', 'hx-b3d-cloisons', { 'fill-extrusion-color': COULEUR, 'fill-extrusion-height': Hh, 'fill-extrusion-emissive-strength': 1 }),
      ext('hx-b3d-aretes', 'hx-b3d-piliers', { 'fill-extrusion-color': COULEUR, 'fill-extrusion-height': Hh, 'fill-extrusion-emissive-strength': 1 }),
      ext('hx-b3d-verre', 'hx-b3d', { 'fill-extrusion-color': COULEUR, 'fill-extrusion-height': Hh, 'fill-extrusion-opacity': r.verre, 'fill-extrusion-emissive-strength': r.lumiere }),
    ];
    case 'blocs': return [
      ...lueur,
      piece('hx-b3d-blocs', 'hx-b3d-pieces', String(r.corps), { 'fill-extrusion-opacity': r.opacite, 'fill-extrusion-ambient-occlusion-intensity': 0.3 }, { filter: ['!', ['get', 'client']], layout: { 'fill-extrusion-edge-radius': 0.25 } }),
      ligne('hx-b3d-etages', 'hx-b3d-etages', Z, { 'line-color': COULEUR, 'line-width': 1, 'line-opacity': r.liseretOpacite }),
      piece('hx-b3d-client', 'hx-b3d-client', COULEUR, { 'fill-extrusion-emissive-strength': r.clientLumiere }, { layout: { 'fill-extrusion-edge-radius': 0.25 } }),
    ];
    case 'ossature': return [
      ...lueur,
      piece('hx-b3d-client', 'hx-b3d-client', orange, { 'fill-extrusion-opacity': r.clientOpacite, 'fill-extrusion-emissive-strength': 1 }),
      piece('hx-b3d-dalles', 'hx-b3d-dalles', COULEUR, { 'fill-extrusion-opacity': r.dalleOpacite, 'fill-extrusion-emissive-strength': 0.6 }),
      ligne('hx-b3d-etages', 'hx-b3d-etages', Z, { 'line-color': COULEUR, 'line-width': 1.4, 'line-opacity': r.etagesOpacite }),
      ligne('hx-b3d-toit', 'hx-b3d-bord', Hh, { 'line-color': COULEUR, 'line-width': 1.6, 'line-opacity': r.etagesOpacite }),
      ligne('hx-b3d-grille', 'hx-b3d-grille', Z, { 'line-color': COULEUR, 'line-width': 1, 'line-opacity': Number(r.etagesOpacite) * 0.8 }),
      ext('hx-b3d-poteaux', 'hx-b3d-piliers', { 'fill-extrusion-color': COULEUR, 'fill-extrusion-height': ['+', Hh, Number(r.dalle)], 'fill-extrusion-emissive-strength': 0.9 }),
      ext('hx-b3d-cloisons', 'hx-b3d-cloisons', { 'fill-extrusion-color': COULEUR, 'fill-extrusion-height': Hh, 'fill-extrusion-emissive-strength': 0.9, 'fill-extrusion-opacity': 0.9 }),
    ];
    case 'monolithe': return [
      ext('hx-b3d-corps', 'hx-b3d', { 'fill-extrusion-color': String(r.corps), 'fill-extrusion-height': Hh, 'fill-extrusion-ambient-occlusion-intensity': r.occlusion, 'fill-extrusion-ambient-occlusion-wall-radius': 3, 'fill-extrusion-ambient-occlusion-ground-radius': 5 }, { layout: { 'fill-extrusion-edge-radius': Number(r.arrondi) } }),
      piece('hx-b3d-couronne', 'hx-b3d-couronne', COULEUR, { 'fill-extrusion-emissive-strength': 1 }),
      piece('hx-b3d-bande', 'hx-b3d-bande', orange, { 'fill-extrusion-opacity': r.bandeOpacite, 'fill-extrusion-emissive-strength': 0.8 }),
      piece('hx-b3d-client', 'hx-b3d-clientd', orange, { 'fill-extrusion-emissive-strength': r.clientLumiere }),
      ligne('hx-b3d-etages', 'hx-b3d-etages', Z, { 'line-color': String(r.trait), 'line-width': 1, 'line-opacity': r.etagesOpacite, 'line-emissive-strength': 0 }),
      ext('hx-b3d-cloisons', 'hx-b3d-cloisons', { 'fill-extrusion-color': String(r.trait), 'fill-extrusion-height': Hh, 'fill-extrusion-opacity': r.cloisonsOpacite }),
    ];
  }
}

/**
 * Couches des bâtiments Hailand (à appeler une fois le style chargé ; `avant` : couche au-dessous de laquelle les placer, ex.
 * l'itinéraire). `design` et `mode` : par défaut « Verre » de nuit. Rappeler avec un autre design remplace les couches.
 */
export function installerBatiments3d(carte: CarteMapbox, avant?: string, design: DesignHailand = 'verre', mode: ModeCarte = 'nuit'): void {
  const prec = choix.get(carte);
  if (carte.getSource('hx-b3d') && prec && prec.design === design && prec.mode === mode) return;
  const sous = avant && carte.getLayer(avant) ? avant : undefined;
  for (const l of carte.getStyle()?.layers ?? []) if (l.id.startsWith('hx-b3d')) carte.removeLayer(l.id);
  for (const s of SOURCES) if (!carte.getSource(s)) carte.addSource(s, { type: 'geojson', data: vide });
  for (const l of couchesHailand(design, mode)) carte.addLayer(l, sous);
  choix.set(carte, { design, mode });
}

/** Élément de l'étiquette flottante : repère rond, tige jusqu'au bâtiment, texte à droite dans un cartouche sombre (lisible de jour comme de nuit). */
function elementEtiquette(b: Batiment3D, tige: number, detail: string | null): HTMLElement {
  const e = b.etiquette!;
  const el = document.createElement('div');
  el.setAttribute('aria-label', [e.titre, e.nom, detail, e.code].filter(Boolean).join(' · ') || e.lettre);
  el.style.cssText = 'position:relative;width:0;height:0;pointer-events:none';
  const t = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  el.innerHTML = `<div style="position:absolute;left:-1px;bottom:0;width:2px;height:${tige}px;background:linear-gradient(to top,${b.couleur},rgba(0,0,0,0));opacity:.95"></div>`
    + `<div style="position:absolute;left:-15px;bottom:${tige - 2}px;width:30px;height:30px;border-radius:50%;background:${b.couleur};display:flex;align-items:center;justify-content:center;box-shadow:0 0 16px ${b.couleur};border:2px solid #12141c;font:800 14px Manrope,system-ui,sans-serif;color:#12141c">${t(e.lettre)}</div>`
    + (e.titre || e.nom || e.code || detail ? `<div style="position:absolute;left:22px;bottom:${tige - 12}px;white-space:nowrap;line-height:1.25;padding:5px 9px 6px;border-radius:9px;background:rgba(18,18,18,.86);border:1px solid rgba(255,255,255,.12)">`
      + (e.titre ? `<small style="display:block;font:700 10px Manrope,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:${b.couleur}">${t(e.titre)}</small>` : '')
      + (e.nom ? `<span style="display:block;font:700 13.5px Manrope,system-ui,sans-serif;color:#fff">${t(e.nom)}</span>` : '')
      + (detail ? `<span style="display:block;font:700 12px Manrope,system-ui,sans-serif;color:#ffb86b">${t(detail)}</span>` : '')
      + (e.code ? `<span style="display:block;font:600 11px ui-monospace,monospace;color:#cfcfcf">${t(e.code)}</span>` : '') + '</div>' : '');
  return el;
}

/** « 2ᵉ étage · porte 202 » (la porte seulement s'il y a plusieurs appartements à l'étage). */
export function texteLogement(c: { niveau: number; appt: number }, apparts: number): string {
  const niv = c.niveau === 0 ? 'Rez-de-chaussée' : c.niveau === 1 ? '1er étage' : `${c.niveau}ᵉ étage`;
  return apparts > 1 ? `${niv} · porte ${numeroPorteNiveau(c.niveau, c.appt)}` : niv;
}

/**
 * Pose les bâtiments (remplace les précédents). `marqueurs` garde les étiquettes d'un appel à l'autre ; `mb` : le module Mapbox.
 * Renvoie le nombre de bâtiments dessinés (0 si aucun contour : l'appelant garde alors ses repères habituels).
 */
export function poserBatiments3d(carte: CarteMapbox, mb: { Marker: typeof Marker }, liste: Batiment3D[], marqueurs: Map<string, { m: Marker; cle: string }>): number {
  if (!carte.getSource('hx-b3d')) return 0;
  const { design, mode } = choix.get(carte) ?? { design: 'verre' as DesignHailand, mode: 'nuit' as ModeCarte };
  const r = REGLAGES_HAILAND[design][mode] as Record<string, number>;
  const f = Object.fromEntries(SOURCES.map((s) => [s, [] as GeoJSON.Feature[]])) as Record<Source, GeoJSON.Feature[]>;
  const vus = new Set<string>();
  let n = 0, aClient = false;
  for (const b of liste) {
    const as = anneaux(b.contour); if (!as.length) continue;
    n++;
    let ancre: Pt | null = null, detail: string | null = null, hMax = 0;
    as.forEach((a, ia) => {
      const d = decouper(a, b.contour?.niveaux, ia === 0 ? b.logements : { etages: b.logements?.etages ?? null });
      const props = { couleur: b.couleur, h: d.hauteur, actif: b.actif !== false };
      const he = d.hauteur / d.niveaux, H = d.hauteur; hMax = Math.max(hMax, H);
      const anneau = (pts: Pt[]) => { const ll = pts.map(d.versLngLat); return [...ll, ll[0]!]; };
      const poly = (pts: Pt[], p: Record<string, unknown>): GeoJSON.Feature => ({ type: 'Feature', properties: { ...props, ...p }, geometry: { type: 'Polygon', coordinates: [anneau(pts)] } });
      const ligne = (pts: Pt[], p: Record<string, unknown>, ferme = true): GeoJSON.Feature => ({ type: 'Feature', properties: { ...props, ...p }, geometry: { type: 'LineString', coordinates: ferme ? anneau(pts) : pts.map(d.versLngLat) } });
      const carre = ([x, y]: Pt, c: number): Pt[] => [[x - c, y - c], [x + c, y - c], [x + c, y + c], [x - c, y + c]];
      const P = d.contour;
      f['hx-b3d'].push(poly(P, {}));
      f['hx-b3d-bord'].push(ligne(P, {}));
      for (let k = 1; k < d.niveaux; k++) f['hx-b3d-etages'].push(ligne(P, { z: k * he }));
      const poteau = design === 'ossature' ? Number(r.poteau) / 2 : 0.35;
      for (const p of P) f['hx-b3d-piliers'].push(poly(carre(p, poteau), {}));
      const cl = Number(r.cloison ?? 0.16) / 2;
      for (const pts of d.coupures) {
        for (const p of pts) f['hx-b3d-cloisons'].push(poly(carre(p, cl), {}));
        if (pts.length >= 2) for (let k = 1; k <= d.niveaux; k++) f['hx-b3d-grille'].push(ligne(pts.slice(0, 2), { z: k * he }, false));
      }
      const blocs = design === 'blocs', ecH = blocs ? Number(r.ecartH) / 2 : 0.12, ecV = blocs ? Number(r.ecartV) / 2 : 0.06;
      for (let k = 0; k < d.niveaux; k++) d.tranches.forEach((t, i) => {
        const base = decaler(t, ecH); if (base.length < 3) return;
        const estClient = Boolean(d.client && d.client.niveau === k && d.client.appt === i + 1);
        const feat = poly(base, { b: k * he + ecV, h: (k + 1) * he - ecV, client: estClient });
        f['hx-b3d-pieces'].push(feat);
        if (estClient) f['hx-b3d-client'].push(feat);
      });
      for (let k = 0; k <= d.niveaux; k++) f['hx-b3d-dalles'].push(poly(P, { b: k * he, h: k * he + Number(r.dalle ?? 0.25) }));
      f['hx-b3d-couronne'].push(poly(decaler(P, -0.05), { b: H, h: H + Number(r.couronne ?? 0.6) }));
      if (d.client) {
        aClient = true;
        const t = d.tranches[d.client.appt - 1]!, k = d.client.niveau;
        f['hx-b3d-bande'].push(poly(decaler(P, -0.14), { b: k * he + 0.05, h: (k + 1) * he - 0.05 }));
        f['hx-b3d-clientd'].push(poly(decaler(t, -0.26), { b: k * he + 0.12, h: (k + 1) * he - 0.12 }));
        if (ia === 0 && t.length) { ancre = d.versLngLat(t.reduce<Pt>((s, p) => [s[0] + p[0] / t.length, s[1] + p[1] / t.length], [0, 0])); detail = texteLogement(d.client, d.apparts); }
      }
    });
    if (b.etiquette) {
      vus.add(b.id);
      const at = ancre ?? centreAnneau(as[0]!), tige = Math.round(56 + hMax * 2.2);
      const cle = `${b.couleur}|${b.etiquette.lettre}|${b.etiquette.titre ?? ''}|${b.etiquette.nom ?? ''}|${b.etiquette.code ?? ''}|${detail ?? ''}|${tige}`;
      const cur = marqueurs.get(b.id);
      if (cur && cur.cle === cle) cur.m.setLngLat(at);
      else { cur?.m.remove(); marqueurs.set(b.id, { m: new mb.Marker({ element: elementEtiquette(b, tige, detail), anchor: 'bottom' }).setLngLat(at).addTo(carte), cle }); }
    }
  }
  for (const [id, v] of marqueurs) if (!vus.has(id)) { v.m.remove(); marqueurs.delete(id); }
  for (const s of SOURCES) (carte.getSource(s) as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: f[s] });
  if (aClient) respirer(carte);
  return n;
}

/** L'appartement du client « respire » doucement (≈ 15 images/s), sauf si le téléphone demande moins d'animations. */
const respirations = new WeakSet<CarteMapbox>();
function respirer(carte: CarteMapbox): void {
  if (respirations.has(carte) || typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  respirations.add(carte);
  let avant = 0;
  const pas = (ms: number) => {
    try {
      if ((carte as unknown as { _removed?: boolean })._removed) { respirations.delete(carte); return; }
      if (ms - avant > 100) { // ≈ 10 images/s : assez pour une respiration douce, léger pour le téléphone
        avant = ms;
        const c = choix.get(carte);
        if (c && carte.getLayer('hx-b3d-client')) {
          const base = Number((REGLAGES_HAILAND[c.design][c.mode] as Record<string, number>).clientLumiere ?? 1);
          carte.setPaintProperty('hx-b3d-client', 'fill-extrusion-emissive-strength', base * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(ms / 420))));
        }
      }
      requestAnimationFrame(pas);
    } catch { respirations.delete(carte); /* carte détruite : on s'arrête */ }
  };
  requestAnimationFrame(pas);
}
