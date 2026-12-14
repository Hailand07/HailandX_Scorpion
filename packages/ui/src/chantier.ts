import type { Map as CarteMapbox } from 'mapbox-gl';
import { CHANTIER } from './designs3d';

/**
 * Chantier de navigation (HAILANDX.md §110, demande du fondateur du 2026-12-09) : autour du livreur, chaque bâtiment de la ville
 * est construit sous ses yeux. Au loin, il est aplati au sol ; quand il entre dans le cercle, son contour se trace au sol, puis
 * son volume s'élève jusqu'à sa hauteur ; quand il en sort, le volume redescend, puis le contour s'efface.
 *
 * Chaque bâtiment porte un état Mapbox (`feature-state`) : `k` (volume, 0 → 1) et `c` (contour, 0 → 1), lus par les couches
 * de `couchesVille` en mode chantier. Mettre à jour un état ne recalcule pas les tuiles (contrairement à une expression de
 * distance changée à chaque instant) : l'animation reste fluide, même sur un téléphone modeste.
 */
interface Etat { k: number; c: number; tk: number; tc: number; posee: [number, number]; attente: number }
interface Moteur { centre: [number, number] | null; etats: Map<string | number, Etat>; centres: Map<string | number, [number, number]>; arret: boolean; dernierScan: number; dernierLu: number; avant: number; aLire: boolean; ecoute?: () => void }
const moteurs = new WeakMap<CarteMapbox, Moteur>();
const SOURCE = { source: 'rues', sourceLayer: 'building' } as const;
const lisse = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const metres = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 111_320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110_574);

/** Démarre le chantier (ou déplace son centre s'il tourne déjà). */
export function centrerChantier(carte: CarteMapbox, centre: [number, number]): void {
  const m = moteurs.get(carte);
  if (m && !m.arret) { m.centre = centre; return; }
  const neuf: Moteur = { centre, etats: new Map(), centres: new Map(), arret: false, dernierScan: 0, dernierLu: 0, avant: performance.now(), aLire: true };
  moteurs.set(carte, neuf);
  // §114 : les bâtiments ne sont relus que lorsque la carte charge de nouvelles tuiles (pas 4 fois par seconde).
  const marquer = (e: { sourceId?: string; tile?: unknown }) => { if (e.sourceId === 'rues' && e.tile) neuf.aLire = true; };
  carte.on('sourcedata', marquer as never);
  neuf.ecoute = () => carte.off('sourcedata', marquer as never);
  const immediat = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const pas = (ms: number) => {
    if (neuf.arret) return;
    try {
      if ((carte as unknown as { _removed?: boolean })._removed || !carte.getSource('rues')) { neuf.arret = true; neuf.ecoute?.(); return; }
      const dt = Math.min(100, ms - neuf.avant); neuf.avant = ms;
      // Nouvelles tuiles : on relit les bâtiments (centre de chacun calculé une seule fois, gardé ensuite).
      // Horloge à part (correctif) : partagée avec le calcul du cercle (toutes les 300 ms), elle ne dépassait jamais 500 ms et les
      // bâtiments des tuiles chargées pendant le trajet n'étaient jamais lus : ils restaient à plat.
      if (neuf.aLire && ms - neuf.dernierLu > 500) {
        neuf.aLire = false; neuf.dernierLu = ms;
        for (const f of carte.querySourceFeatures(SOURCE.source, { sourceLayer: SOURCE.sourceLayer })) {
          const id = f.id; if (id === undefined || neuf.centres.has(id)) continue;
          const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
          const a = (g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0]?.[0] : null) as [number, number][] | null | undefined;
          if (a?.length) neuf.centres.set(id, [a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[1], 0) / a.length]);
        }
      }
      // Tous les 300 ms : quels bâtiments sont dans le cercle (simple calcul de distance sur la liste gardée).
      if (ms - neuf.dernierScan > 300 && neuf.centre) {
        neuf.dernierScan = ms;
        for (const [id, c] of neuf.centres) {
          const d = metres(c, neuf.centre);
          if (d > CHANTIER.RAYON + CHANTIER.TRACE + 15 && !neuf.etats.has(id)) continue; // hors du cercle et au repos : rien à faire
          const e = neuf.etats.get(id) ?? { k: 0, c: 0, tk: 0, tc: 0, posee: [-1, -1] as [number, number], attente: 0 };
          const avant = e.tk;
          // Un peu d'hystérésis : un bâtiment au bord du cercle ne clignote pas.
          e.tk = d < CHANTIER.RAYON ? 1 : d > CHANTIER.RAYON + 15 ? 0 : e.tk;
          e.tc = d < CHANTIER.RAYON + CHANTIER.TRACE ? 1 : d > CHANTIER.RAYON + CHANTIER.TRACE + 15 ? 0 : e.tc;
          // Les voisins ne montent pas tous ensemble : un petit décalage propre à chaque bâtiment (0 à 0,7 s).
          if (e.tk === 1 && avant === 0) e.attente = Number(BigInt.asUintN(32, BigInt(Math.trunc(Number(id) || 0))) % 700n);
          neuf.etats.set(id, e);
        }
      }
      // À chaque image : chaque bâtiment avance vers sa cible — contour d'abord, volume ensuite (l'inverse en sortant).
      // Lent, comme un chantier en accéléré : contour tracé en ~1 s, puis montée en ~2,6 s ; redescente en ~1,8 s.
      const vk = immediat ? 1 : dt / CHANTIER.MONTEE_MS, vd = immediat ? 1 : dt / CHANTIER.DESCENTE_MS, vc = immediat ? 1 : dt / CHANTIER.TRACE_MS;
      for (const [id, e] of neuf.etats) {
        if (e.tc > e.c) e.c = Math.min(1, e.c + vc);
        else if (e.tc < e.c && e.k <= 0.05) e.c = Math.max(0, e.c - vc);
        if (e.tk > e.k && e.c >= 0.6) { if (e.attente > 0) e.attente -= dt; else e.k = Math.min(1, e.k + vk); }
        else if (e.tk < e.k) e.k = Math.max(0, e.k - vd);
        const k = Math.round(lisse(e.k) * 100) / 100, c = Math.round(lisse(e.c) * 100) / 100;
        if (k !== e.posee[0] || c !== e.posee[1]) { e.posee = [k, c]; carte.setFeatureState({ ...SOURCE, id }, { k, c }); }
        // Revenu à plat et hors du cercle : plus rien à animer (la liste reste courte, la boucle légère).
        else if (k === 0 && c === 0 && e.tk === 0 && e.tc === 0) neuf.etats.delete(id);
      }
      requestAnimationFrame(pas);
    } catch { neuf.arret = true; /* carte détruite ou style en cours de remplacement : on s'arrête */ }
  };
  requestAnimationFrame(pas);
}

/** Arrête le chantier : les bâtiments retrouvent leur état normal. */
export function arreterChantier(carte: CarteMapbox): void {
  const m = moteurs.get(carte); if (!m) return;
  m.arret = true; m.ecoute?.(); moteurs.delete(carte);
  try { if (carte.getSource('rues')) carte.removeFeatureState(SOURCE); } catch { /* carte détruite */ }
}
