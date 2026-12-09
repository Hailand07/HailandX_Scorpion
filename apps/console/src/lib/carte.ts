import type { Batiment3D } from '@hailandx/ui';
import type { Point, Trace } from '@/components/CarteConsole';

/** Carte en direct et trajets (lots C11 et C12, `HAILANDX.md` §104.4) : forme des données et construction des couches. */
/** `contour` (§107) : bâtiment enregistré, avec son nombre d'étages, dessiné en 3D. */
export type Contour = { type: string; coordinates?: unknown; niveaux?: number } | null;
export interface Lieu { lat: number | null; lng: number | null; contour?: Contour }
export interface CarteDirect {
  livreurs: { id: string; nom: string; lat: number; lng: number; vu_le: string | null; disponible: boolean; vehicule: string | null; especes_gnf: number; mission: { id: string; statut: string } | null }[];
  missions: { id: string; statut: string; livreur: string | null; boutique: string; cree_le: string; retrait: Lieu; depot: Lieu }[];
  boutiques: { id: string; nom: string; vendeur: string; statut: string; lat: number; lng: number; contour?: Contour }[];
  a: string;
}
export interface Domicile { client: string; adresse: string; nom: string; quartier: string | null; lat: number; lng: number; commandes: number; derniere: string }
export interface Couches { livreurs: boolean; missions: boolean; boutiques: boolean; domiciles: boolean }

export const COULEUR = { enMission: '#2563eb', disponible: '#16a34a', horsService: '#a3a8b8', perdu: '#3f4556', boutique: '#d97706', retrait: '#d97706', depot: '#dc2626', domicile: '#db2777', trajet: '#2563eb', libre: '#8a90a2' };

/** Un livreur dont la position date de plus de 10 minutes est « perdu de vue » (application fermée, pas de réseau). */
export const perdu = (vu: string | null, maintenant = Date.now()) => !vu || maintenant - new Date(vu).getTime() > 10 * 60_000;
const ok = (l: Lieu): l is { lat: number; lng: number } => l.lat != null && l.lng != null;

export function couchesCarte(c: CarteDirect | null, dom: Domicile[] | null, voir: Couches, livreurSeul: string | null, maintenant = Date.now()): { points: Point[]; traces: Trace[] } {
  if (!c) return { points: [], traces: [] };
  const points: Point[] = []; const traces: Trace[] = [];
  const missions = c.missions.filter((m) => !livreurSeul || m.livreur === livreurSeul);
  if (voir.domiciles && dom && !livreurSeul) for (const d of dom) points.push({ id: `d:${d.adresse}`, lng: d.lng, lat: d.lat, couleur: COULEUR.domicile, rayon: 4, contour: '#fff0f6' });
  if (voir.boutiques && !livreurSeul) for (const b of c.boutiques) points.push({ id: `b:${b.id}`, lng: b.lng, lat: b.lat, couleur: COULEUR.boutique, rayon: 6, titre: b.nom });
  if (voir.missions) for (const m of missions) {
    if (ok(m.retrait) && ok(m.depot)) traces.push({ id: `m:${m.id}`, coords: [[m.retrait.lng, m.retrait.lat], [m.depot.lng, m.depot.lat]], couleur: m.livreur ? COULEUR.enMission : '#7c6f9e', largeur: 2.5, pointille: true });
    if (ok(m.depot)) points.push({ id: `m:${m.id}`, lng: m.depot.lng, lat: m.depot.lat, couleur: COULEUR.depot, rayon: 5, titre: `HX-${m.id.slice(0, 4).toUpperCase()}` });
  }
  if (voir.livreurs) for (const l of c.livreurs) {
    if (livreurSeul && l.id !== livreurSeul) continue;
    const couleur = perdu(l.vu_le, maintenant) ? COULEUR.perdu : l.mission ? COULEUR.enMission : l.disponible ? COULEUR.disponible : COULEUR.horsService;
    points.push({ id: `l:${l.id}`, lng: l.lng, lat: l.lat, couleur, rayon: 9, titre: l.nom.split(' ')[0] });
  }
  return { points, traces };
}

export interface Trajet {
  livreur: { id: string; nom: string; vehicule: string | null } | null; jour: string;
  points: [number, number, number, string, string | null][];
  resume: { points: number; debut: string | null; fin: string | null; distance_km: number; en_mission_min: number; libre_min: number };
  missions: { id: string; code: string; statut: string; boutique: string; accepte_le: string | null; retire_le: string | null; remis_le: string | null; frais_gnf: number; distance_km: number | null; incident: string | null; retrait: Lieu; depot: Lieu }[];
  jours: string[];
}

/**
 * Trajet rejoué jusqu'à l'instant `jusqua` (secondes) : le tracé est coupé en morceaux de même phase (libre en gris, en mission en
 * bleu), et coupé aussi à chaque trou de plus de 10 minutes (application fermée) pour ne pas relier deux points éloignés en ligne droite.
 */
export function couchesTrajet(t: Trajet | null, jusqua: number | null, missionChoisie: string | null): { points: Point[]; traces: Trace[]; ici: [number, number] | null } {
  if (!t) return { points: [], traces: [], ici: null };
  const pts = t.points.filter((p) => jusqua == null || p[2] <= jusqua);
  const traces: Trace[] = []; let cur: [number, number][] = []; let phase = ''; let avant = 0; let n = 0;
  const fermer = () => { if (cur.length > 1) traces.push({ id: `t${n++}`, coords: cur, couleur: phase === 'libre' ? COULEUR.libre : COULEUR.trajet, largeur: phase === 'libre' ? 3 : 4.5 }); };
  for (const p of pts) {
    const ph = p[3] === 'libre' ? 'libre' : 'mission';
    if (cur.length && (ph !== phase || p[2] - avant > 600)) { const dernier = cur[cur.length - 1]!; fermer(); cur = p[2] - avant > 600 ? [] : [dernier]; }
    phase = ph; avant = p[2]; cur.push([p[0], p[1]]);
  }
  fermer();
  const points: Point[] = [];
  for (const m of t.missions) {
    if (missionChoisie && m.id !== missionChoisie) continue;
    if (ok(m.retrait)) points.push({ id: `r:${m.id}`, lng: m.retrait.lng, lat: m.retrait.lat, couleur: COULEUR.retrait, rayon: 7, titre: `Retrait ${m.code}` });
    if (ok(m.depot)) points.push({ id: `d:${m.id}`, lng: m.depot.lng, lat: m.depot.lat, couleur: COULEUR.depot, rayon: 7, titre: `Dépôt ${m.code}` });
  }
  const dernier = pts[pts.length - 1];
  const ici: [number, number] | null = dernier ? [dernier[0], dernier[1]] : null;
  if (ici) points.push({ id: 'ici', lng: ici[0], lat: ici[1], couleur: '#111827', rayon: 8, contour: '#c8f25a' });
  return { points, traces, ici };
}

/** Couleurs des bâtiments en 3D (§107), les mêmes que dans Flotte : retrait ambre, dépôt vert citron. */
export const VOLUME = { retrait: '#ffb547', depot: '#c8f25a' };

/**
 * Bâtiments en 3D de la carte en direct (§107) : boutiques et, pour les colis en cours, bâtiments de retrait et de dépôt.
 * Le colis choisi (`choisi` = « m:<id> ») est plus marqué, avec son étiquette flottante (R, D).
 */
export function batimentsCarte(c: CarteDirect | null, voir: Couches, livreurSeul: string | null, choisi: string | null): Batiment3D[] {
  if (!c) return [];
  const out: Batiment3D[] = [];
  const vus = new Set<string>();
  const ajouter = (b: Batiment3D) => { if (!b.contour || vus.has(b.id)) return; vus.add(b.id); out.push(b); };
  if (voir.missions) for (const m of c.missions.filter((x) => !livreurSeul || x.livreur === livreurSeul)) {
    const sel = choisi === `m:${m.id}`;
    ajouter({ id: `r:${m.id}`, contour: m.retrait.contour, couleur: VOLUME.retrait, actif: sel, etiquette: sel ? { lettre: 'R', titre: 'Retrait', nom: m.boutique } : undefined });
    ajouter({ id: `d:${m.id}`, contour: m.depot.contour, couleur: VOLUME.depot, actif: sel, etiquette: sel ? { lettre: 'D', titre: 'Dépôt', code: `HX-${m.id.slice(0, 4).toUpperCase()}` } : undefined });
  }
  if (voir.boutiques && !livreurSeul) for (const b of c.boutiques) {
    const sel = choisi === `b:${b.id}`;
    ajouter({ id: `b:${b.id}`, contour: b.contour, couleur: VOLUME.retrait, actif: sel, etiquette: sel ? { lettre: 'B', titre: 'Boutique', nom: b.nom } : undefined });
  }
  return out;
}
