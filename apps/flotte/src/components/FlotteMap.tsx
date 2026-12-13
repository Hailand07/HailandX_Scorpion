'use client';
import { useEffect, useRef, useState } from 'react';
import type { LngLat } from '@/lib/nav';
import { NUIT } from '@/lib/hailandNuit';
import { arreterChantier, centrerChantier, centreAnneau, anneaux, DESIGNS_HAILAND, DESIGNS_VILLE, estDesignHailand, estDesignVille, installerBatiments3d, poserBatiments3d, projecteur, retenirDesign, styleCarte, vignetteDesign, villeParDefaut, type DesignHailand, type DesignVille, type Logements } from '@hailandx/ui';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
/** Carte « Hailand Nuit » (style écrit dans `lib/hailandNuit.ts`) ; repli sur le style sombre de Mapbox si elle ne se charge pas. */
const FALLBACK_STYLE = 'mapbox://styles/mapbox/dark-v11';
export const hasMap = Boolean(TOKEN);

export interface Pin { id: string; at: LngLat; kind: 'me' | 'pickup' | 'dropoff' | 'fee'; label?: string; heading?: number | null; active?: boolean; onClick?: () => void }
/** Tracé. `glow` : halo lumineux (itinéraire à suivre) ; `dashed` : pointillé (étape suivante, trajet indicatif). */
export interface Line { id: string; coords: LngLat[]; color: string; dashed?: boolean; width?: number; glow?: boolean }
/**
 * Bâtiment enregistré, dessiné en 3D (§107) : `color` (retrait ambre, dépôt vert), `active` = l'arrêt vers lequel on va maintenant
 * (plus marqué). `lettre` (R, D) : étiquette flottante au-dessus du bâtiment (avec `name`), qui remplace alors le repère au sol.
 */
export interface Area { id: string; geometry: GeoJSON.Geometry & { niveaux?: number }; color?: string; active?: boolean; lettre?: 'R' | 'D'; title?: string; name?: string; logements?: Logements | null }
export type View =
  | { mode: 'fit'; points: LngLat[]; padding?: { top: number; bottom: number; left: number; right: number }; maxZoom?: number }
  | { mode: 'follow'; at: LngLat; bearing: number | null; padding?: { top: number; bottom: number }; zoom?: number };

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
/** Choix du livreur (§109) : carte « Nuit » (par défaut) ou « Papier », gardé sur le téléphone. */
type ModeCarte = 'nuit' | 'papier';
const CLE_MODE = 'hx.flotte.carte';
const lireMode = (): ModeCarte => { try { return localStorage.getItem(CLE_MODE) === 'papier' ? 'papier' : 'nuit'; } catch { return 'nuit'; } };
/** Designs des bâtiments choisis par le livreur (§110) : ville (aucun = selon le mode) et bâtiments Hailand, gardés sur le téléphone. */
interface Designs { ville: DesignVille | null; hailand: DesignHailand }
const CLE_DESIGNS = 'hx.flotte.designs';
const lireDesigns = (): Designs => {
  try { const d = JSON.parse(localStorage.getItem(CLE_DESIGNS) ?? '{}') as Partial<Designs>; return { ville: estDesignVille(d.ville) ? d.ville : null, hailand: estDesignHailand(d.hailand) ? d.hailand : 'verre' }; }
  catch { return { ville: null, hailand: 'verre' }; }
};
const CTRL = 'flex h-11 w-11 items-center justify-center rounded-2xl border border-night-line bg-night-card/95 text-[12px] font-extrabold shadow-[0_6px_18px_rgba(0,0,0,.35)]';
const TRANSPARENT = 'rgba(255,255,255,0)';
/** Bande claire centrée sur x (0 → 1) le long d'une ligne (bornes strictement croissantes). */
const eclat = (t: number) => { const x = 0.03 + t * 0.94; return ['interpolate', ['linear'], ['line-progress'], 0, TRANSPARENT, x - 0.025, TRANSPARENT, x, 'rgba(255,255,255,0.85)', x + 0.025, TRANSPARENT, 1, TRANSPARENT] as unknown as string; };
/** Distance approximative en mètres (assez précise pour décider de déplacer le projecteur). */
const ecart = (a: LngLat, b: LngLat) => Math.hypot((a[0] - b[0]) * 111_320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110_540);

/** Déplace doucement un marqueur vers sa nouvelle position (≈ 0,9 s) au lieu de le faire sauter d'un point GPS à l'autre. */
const glides = new WeakMap<object, number>();
function glide(mk: import('mapbox-gl').Marker, to: LngLat, ms = 900) {
  const from = mk.getLngLat();
  const stop = glides.get(mk); if (stop) cancelAnimationFrame(stop);
  if (Math.abs(from.lng - to[0]) + Math.abs(from.lat - to[1]) > 0.01) { mk.setLngLat(to); return; } // saut (> ~1 km) : pas d'animation
  const t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / ms), e = k * (2 - k);
    mk.setLngLat([from.lng + (to[0] - from.lng) * e, from.lat + (to[1] - from.lat) * e]);
    if (k < 1) glides.set(mk, requestAnimationFrame(step)); else glides.delete(mk);
  };
  glides.set(mk, requestAnimationFrame(step));
}

function pinElement(p: Pin): HTMLElement {
  const el = document.createElement(p.onClick ? 'button' : 'div');
  if (p.onClick) { (el as HTMLButtonElement).type = 'button'; el.addEventListener('click', (e) => { e.stopPropagation(); p.onClick?.(); }); }
  paint(el, p);
  return el;
}

function paint(el: HTMLElement, p: Pin) {
  el.setAttribute('aria-label', p.kind === 'me' ? 'Votre position' : p.kind === 'pickup' ? `Retrait${p.label ? ` : ${p.label}` : ''}` : p.kind === 'dropoff' ? 'Dépôt' : `Mission ${p.label ?? ''}`);
  if (p.kind === 'me') {
    // Curseur du livreur (§107, cartes validées le 2026-12-08) : flèche vert citron lumineuse, debout face à l'écran (elle ne se
    // couche pas avec l'inclinaison) et tournée comme la route ; sans cap connu, un point citron. Rotation faite par Mapbox.
    const fleche = p.heading !== null && p.heading !== undefined;
    el.style.cssText = 'width:40px;height:40px;display:flex;align-items:center;justify-content:center;pointer-events:none';
    el.innerHTML = fleche
      ? `<svg width="36" height="36" viewBox="0 0 24 24" style="filter:drop-shadow(0 0 8px rgba(200,242,90,.85))"><path d="M12 2 20 21 12 16.5 4 21z" fill="${NUIT.itineraire}" stroke="#f4ffd6" stroke-width=".8"/></svg>`
      : `<span style="width:16px;height:16px;border-radius:50%;background:${NUIT.itineraire};border:2px solid #f4ffd6;box-shadow:0 0 10px rgba(200,242,90,.8)"></span>`;
  } else if (p.kind === 'pickup' || p.kind === 'dropoff') {
    const d = p.kind === 'dropoff';
    el.style.cssText = `width:32px;height:32px;border-radius:${d ? '16px' : '9px'};background:${d ? NUIT.depot : NUIT.retrait};color:#12141c;font:800 14px Manrope,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.45);border:2px solid #12141c`;
    el.textContent = d ? 'D' : 'R';
  } else {
    el.style.cssText = `height:30px;padding:0 10px;border-radius:15px;background:${p.active ? '#c8f25a' : '#fff'};color:#12141c;font:800 12.5px Manrope,system-ui,sans-serif;display:flex;align-items:center;box-shadow:0 2px 8px rgba(0,0,0,.45);border:${p.active ? '2px solid #12141c' : '0'};cursor:pointer;white-space:nowrap`;
    el.textContent = p.label ?? '';
  }
}

/**
 * Carte Mapbox plein cadre de Flotte : repères (position, retrait R, dépôt D, missions), tracés, contours de bâtiments.
 * `view` : cadrer des points, ou suivre le livreur (carte orientée dans son sens de marche, inclinée).
 * `onUserMove` : le livreur a déplacé la carte à la main (on cesse de le suivre jusqu'à « Recentrer »).
 */
export function FlotteMap({ pins, lines = [], areas = [], view, onUserMove, className = '' }: { pins: Pin[]; lines?: Line[]; areas?: Area[]; view: View | null; onUserMove?: () => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<import('mapbox-gl').Map | null>(null);
  const mb = useRef<typeof import('mapbox-gl').default | null>(null);
  const marks = useRef<Map<string, { m: import('mapbox-gl').Marker; key: string }>>(new Map());
  const etiquettes = useRef<Map<string, { m: import('mapbox-gl').Marker; cle: string }>>(new Map());
  // Projecteur : dernière position éclairée (recalculé tous les ~8 m).
  const phare = useRef<LngLat | null>(null);
  const moveCb = useRef(onUserMove);
  moveCb.current = onUserMove;
  const [ready, setReady] = useState(false);
  // Change à chaque (re)chargement du style (bascule jour / nuit) : les couches Hailand sont remises et redessinées.
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<ModeCarte>('nuit');
  // §109 : vue inclinée (3D) hors navigation, au choix du livreur.
  const [relief, setRelief] = useState(false);
  // §114 : caméra de navigation au choix — « immersion » (au ras du sol, comme assis dans le véhicule : les bâtiments proches
  // se construisent autour de soi) ou « éloignée » (vue d'avant, plus haute, pour voir loin). Gardée sur le téléphone.
  const [camNav, setCamNav] = useState<'immersion' | 'eloignee'>('immersion');
  useEffect(() => { try { if (localStorage.getItem('hx.flotte.camera') === 'eloignee') setCamNav('eloignee'); } catch { /* sans stockage : immersion */ } }, []);
  const changerCam = () => setCamNav((c) => { const n = c === 'immersion' ? 'eloignee' : 'immersion'; try { localStorage.setItem('hx.flotte.camera', n); } catch { /* choix pour cette page */ } return n; });
  const [designs, setDesigns] = useState<Designs>({ ville: null, hailand: 'verre' });
  const [choixOuvert, setChoixOuvert] = useState(false);
  // Ce que le style chargé affiche (lu par `setup` à chaque chargement, et pour savoir s'il faut recharger).
  const charge = useRef<{ mode: ModeCarte; designs: Designs } | null>(null);
  // Navigation en cours : le projecteur suit la caméra image par image (effet chantier fluide).
  const suiviRef = useRef(false);
  useEffect(() => { setMode(lireMode()); setDesigns(lireDesigns()); }, []);

  useEffect(() => {
    if (!TOKEN || !box.current) return;
    let cancelled = false; let loaded = false; let fellBack = false;
    (async () => {
      const m = (await import('mapbox-gl')).default;
      await import('mapbox-gl/dist/mapbox-gl.css');
      if (cancelled || !box.current) return;
      m.accessToken = TOKEN; mb.current = m;
      charge.current = { mode: lireMode(), designs: lireDesigns() };
      const mp = new m.Map({ container: box.current, style: styleCarte(charge.current.mode, charge.current.designs.ville), center: [-13.6773, 9.537], zoom: 13, attributionControl: false, pitchWithRotate: false });
      mp.addControl(new m.AttributionControl({ compact: true }), 'bottom-left');
      const setup = () => {
        const c = charge.current ?? { mode: 'nuit' as ModeCarte, designs: { ville: null, hailand: 'verre' as DesignHailand } };
        arreterChantier(mp); // nouveau style : le chantier repart de zéro (relancé par le cadrage)
        retenirDesign(mp, c.mode, c.designs.ville);
        if (!mp.getSource('hx-lines')) {
          // Bâtiments de retrait et de dépôt en 3D (§107), selon le design choisi (§110), sous les tracés.
          installerBatiments3d(mp, undefined, c.designs.hailand, c.mode);
          mp.addSource('hx-lines', { type: 'geojson', data: EMPTY });
          mp.addLayer({ id: 'hx-lines-glow', type: 'line', source: 'hx-lines', filter: ['==', ['get', 'glow'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['+', ['get', 'width'], 16], 'line-blur': 10, 'line-opacity': 0.42 } });
          mp.addLayer({ id: 'hx-lines-casing', type: 'line', source: 'hx-lines', filter: ['!=', ['get', 'dashed'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.halo, 'line-width': ['+', ['get', 'width'], 4], 'line-opacity': 0.7 } });
          mp.addLayer({ id: 'hx-lines', type: 'line', source: 'hx-lines', filter: ['!=', ['get', 'dashed'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'] } });
          mp.addLayer({ id: 'hx-lines-dash', type: 'line', source: 'hx-lines', filter: ['==', ['get', 'dashed'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-dasharray': [0.1, 2] } });
          // Une bande de lumière parcourt l'itinéraire à suivre toutes les 3 s (seule animation de la carte).
          mp.addSource('hx-eclat', { type: 'geojson', lineMetrics: true, data: EMPTY });
          mp.addLayer({ id: 'hx-eclat', type: 'line', source: 'hx-eclat', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': ['get', 'width'], 'line-gradient': eclat(0) } });
        }
        loaded = true; phare.current = null; setTick((t) => t + 1); setReady(true);
      };
      mp.on('style.load', setup);
      // Carte Hailand Nuit inaccessible (jeton, réseau) : on bascule une fois sur le style sombre de Mapbox.
      mp.on('error', (e) => {
        const status = (e.error as { status?: number } | undefined)?.status;
        if (!loaded && !fellBack && (status === 401 || status === 403 || status === 404)) { fellBack = true; mp.setStyle(FALLBACK_STYLE); return; }
        if (!loaded && fellBack) setFailed(true);
      });
      // §110 : en navigation, le centre du chantier suit la caméra (qui glisse d'un point GPS à l'autre) ; coût négligeable.
      mp.on('move', () => { if (suiviRef.current && loaded) { const c = mp.getCenter(); centrerChantier(mp, [c.lng, c.lat]); } });
      mp.on('dragstart', (e) => { if ((e as { originalEvent?: unknown }).originalEvent) moveCb.current?.(); });
      mp.on('zoomstart', (e) => { if ((e as { originalEvent?: unknown }).originalEvent) moveCb.current?.(); });
      map.current = mp;
    })().catch(() => setFailed(true));
    const marksNow = marks.current, etiquettesNow = etiquettes.current;
    return () => { cancelled = true; map.current?.remove(); map.current = null; marksNow.clear(); etiquettesNow.clear(); };
  }, []);

  // Repères : créés, déplacés ou repeints selon leur identifiant.
  useEffect(() => {
    const mp = map.current, m = mb.current; if (!mp || !m || !ready) return;
    const seen = new Set<string>();
    // Un bâtiment en 3D avec étiquette (R, D) remplace le repère au sol du même arrêt.
    const enVolume = new Set(areas.filter((a) => a.lettre && (a.geometry.type === 'Polygon' || a.geometry.type === 'MultiPolygon')).map((a) => a.lettre));
    for (const p of pins) {
      if ((p.kind === 'pickup' && enVolume.has('R')) || (p.kind === 'dropoff' && enVolume.has('D'))) continue;
      seen.add(p.id);
      const isMe = p.kind === 'me';
      // Pour le curseur, la clé ne change qu'entre flèche et point : la rotation est appliquée à part (sans repeindre).
      const key = `${p.kind}|${p.label ?? ''}|${p.active ? 1 : 0}|${isMe ? (p.heading === null || p.heading === undefined ? '-' : 'f') : ''}`;
      const cur = marks.current.get(p.id);
      if (cur) {
        if (isMe) glide(cur.m, p.at); else cur.m.setLngLat(p.at);
        if (cur.key !== key) { paint(cur.m.getElement(), p); cur.key = key; }
      } else {
        const opts = isMe ? { element: pinElement(p), rotationAlignment: 'map' as const, pitchAlignment: 'viewport' as const } : { element: pinElement(p) };
        marks.current.set(p.id, { m: new m.Marker(opts).setLngLat(p.at).addTo(mp), key });
      }
      if (isMe) marks.current.get(p.id)!.m.setRotation(p.heading ?? 0);
    }
    for (const [id, v] of marks.current) if (!seen.has(id)) { v.m.remove(); marks.current.delete(id); }
  }, [pins, areas, ready, tick]);

  useEffect(() => {
    const mp = map.current; if (!mp || !ready) return;
    (mp.getSource('hx-lines') as import('mapbox-gl').GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: lines.filter((l) => l.coords.length > 1).map((l) => ({ type: 'Feature', properties: { color: l.color, dashed: Boolean(l.dashed), glow: Boolean(l.glow), width: l.width ?? 6 }, geometry: { type: 'LineString', coordinates: l.coords } })) });
    const glow = lines.filter((l) => l.glow && !l.dashed && l.coords.length > 1);
    (mp.getSource('hx-eclat') as import('mapbox-gl').GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: glow.map((l) => ({ type: 'Feature', properties: { width: l.width ?? 6 }, geometry: { type: 'LineString', coordinates: l.coords } })) });
    const m = mb.current;
    if (m) poserBatiments3d(mp, m, areas.map((a) => ({ id: a.id, contour: a.geometry as { type: string; coordinates?: unknown; niveaux?: number }, couleur: a.color ?? NUIT.depot, actif: a.active !== false, logements: a.logements ?? null,
      etiquette: a.lettre ? { lettre: a.lettre, titre: a.title ?? (a.lettre === 'R' ? 'Retrait' : 'Dépôt'), nom: a.name } : undefined })), etiquettes.current);
  }, [lines, areas, ready, tick]);

  // Bande de lumière sur l'itinéraire (≈ 20 images/s), arrêtée si le téléphone demande moins d'animations ou sans itinéraire.
  const aEclat = lines.some((l) => l.glow && !l.dashed && l.coords.length > 1);
  useEffect(() => {
    const mp = map.current; if (!mp || !ready || !aEclat) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0, avant = 0;
    const tour = (ms: number) => {
      if (ms - avant > 90 && mp.getLayer('hx-eclat')) { avant = ms; mp.setPaintProperty('hx-eclat', 'line-gradient', eclat((ms / 3000) % 1)); }
      id = requestAnimationFrame(tour);
    };
    id = requestAnimationFrame(tour);
    return () => cancelAnimationFrame(id);
  }, [ready, aEclat, tick]);

  // §109 : bascule jour / nuit à la demande du livreur (le style est remplacé ; `style.load` remet les couches Hailand).
  // §110 : de même pour un autre design de bâtiments (ville ou Hailand).
  useEffect(() => {
    const mp = map.current, c = charge.current; if (!mp || !ready || !c) return;
    if (c.mode === mode && c.designs.ville === designs.ville && c.designs.hailand === designs.hailand) return;
    charge.current = { mode, designs };
    // diff: false — rechargement complet, pour que « style.load » remette les couches Hailand (itinéraire, bâtiments 3D).
    mp.setStyle(styleCarte(mode, designs.ville), { diff: false } as Parameters<typeof mp.setStyle>[1]);
  }, [mode, designs, ready]);
  const choisir = (d: Partial<Designs>) => setDesigns((cur) => { const n = { ...cur, ...d }; try { localStorage.setItem(CLE_DESIGNS, JSON.stringify(n)); } catch { /* stockage refusé */ } return n; });
  const basculer = () => setMode((m) => { const n = m === 'nuit' ? 'papier' : 'nuit'; try { localStorage.setItem(CLE_MODE, n); } catch { /* stockage refusé : le choix vaut pour cette page */ } return n; });

  // Cadrage : suivi du livreur (orienté, incliné), ou ensemble des points utiles.
  const viewKey = view ? (view.mode === 'follow' ? `f|${view.at[0].toFixed(5)}|${view.at[1].toFixed(5)}|${Math.round((view.bearing ?? 0) / 4)}|${(view.zoom ?? 0).toFixed(1)}` : `b|${view.points.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join(';')}|${Math.round((view.padding?.bottom ?? 0) / 40)}`) : '';
  useEffect(() => {
    suiviRef.current = view?.mode === 'follow';
    const mp = map.current, m = mb.current; if (!mp || !m || !ready || !view) return;
    if (view.mode === 'follow') {
      // Projecteur (§107) et chantier (§110) : rues éclairées et bâtiments construits autour du livreur ; la caméra prend le relais.
      if (!phare.current || ecart(phare.current, view.at) > 8) { phare.current = view.at; projecteur(mp, view.at, true); }
      // Caméra de navigation : inclinée, orientée dans le sens de marche, zoom selon la vitesse ; glissement linéaire entre deux points GPS.
      // Immersion : très inclinée et proche (zoom de la vitesse + 2, entre 17,6 et 19,3), flèche plus bas pour voir devant soi.
      const imm = camNav === 'immersion', z = view.zoom ?? 16.5;
      mp.easeTo({ center: view.at, bearing: view.bearing ?? mp.getBearing(), pitch: imm ? 76 : 52, zoom: imm ? Math.min(19.3, Math.max(17.6, z + 2)) : z,
        padding: { top: (view.padding?.top ?? 170) + (imm ? 140 : 0), bottom: view.padding?.bottom ?? 150, left: 0, right: 0 }, duration: 1000, easing: (t) => t });
      return;
    }
    // Vue d'ensemble : chantier éteint ; le design « Projecteur » éclaire l'arrêt en cours (ou le premier repère).
    const villeVue = designs.ville ?? villeParDefaut(mode);
    if (villeVue === 'projecteur') {
      const actif = areas.find((a) => a.active) ?? areas[0], ring = actif ? anneaux(actif.geometry as { type: string; coordinates?: unknown })[0] : undefined;
      const centre = ring ? centreAnneau(ring) : view.points[view.points.length - 1] ?? null;
      phare.current = null; projecteur(mp, centre, false);
    } else { phare.current = null; projecteur(mp, null); }
    if (view.points.length === 1) {
      mp.easeTo({ center: view.points[0], zoom: 16, bearing: relief ? -20 : 0, pitch: relief ? 58 : 0, duration: 600 });
    } else if (view.points.length > 1) {
      const b = new m.LngLatBounds(view.points[0], view.points[0]);
      view.points.forEach((p) => b.extend(p));
      // Le cadre doit tenir dans la carte même quand le panneau du bas est haut.
      const H = mp.getContainer().clientHeight, W = mp.getContainer().clientWidth;
      const pad = view.padding ?? { top: 90, bottom: 330, left: 50, right: 50 };
      const bottom = Math.min(pad.bottom, Math.max(0, H - pad.top - 120));
      mp.fitBounds(b, { padding: { ...pad, bottom, left: Math.min(pad.left, W / 4), right: Math.min(pad.right, W / 4) }, maxZoom: view.maxZoom ?? 16.5, bearing: relief ? -20 : 0, pitch: relief ? 55 : 0, duration: 700 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey, ready, tick, relief, areas, camNav]);

  if (!TOKEN || failed) {
    return <div className={`flex items-center justify-center bg-night-card px-8 text-center text-[13px] font-semibold text-night-muted ${className}`}>Carte indisponible (jeton Mapbox ou réseau). Les adresses et les appels restent ci-dessous.</div>;
  }
  // Cadre séparé : la feuille de style de Mapbox impose `position: relative` au conteneur de la carte, ce qui annulerait le plein écran.
  const suivi = view?.mode === 'follow';
  return (
    <div className={`${mode === 'papier' ? 'bg-[#e9e9e6]' : 'bg-night'} ${/\b(absolute|fixed)\b/.test(className) ? '' : 'relative'} ${className}`} role="region" aria-label="Carte">
      <div ref={box} className="h-full w-full" />
      {/* §109 : jour / nuit au choix, et vue 3D hors navigation (en navigation, la carte est déjà inclinée). */}
      <div className="absolute left-3 top-[38%] z-10 flex flex-col gap-2">
        <button type="button" onClick={basculer} aria-label={mode === 'nuit' ? 'Carte de jour (papier)' : 'Carte de nuit'} title={mode === 'nuit' ? 'Carte de jour' : 'Carte de nuit'} className={CTRL}>
          {mode === 'nuit'
            ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
            : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>}
        </button>
        <button type="button" onClick={() => setChoixOuvert((o) => !o)} aria-expanded={choixOuvert} aria-label="Design des bâtiments" title="Design des bâtiments" className={`${CTRL} ${choixOuvert ? 'text-lime' : ''}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"><path d="M4 20V9l5-3v14M9 20V4l7 3v13M16 20v-9l4 2v7M2.5 20h19" /></svg>
        </button>
        {suivi && (
          <button type="button" onClick={changerCam} aria-pressed={camNav === 'immersion'} aria-label={camNav === 'immersion' ? 'Vue éloignée' : 'Vue immersive'} title={camNav === 'immersion' ? 'Vue éloignée' : 'Vue immersive'} className={`${CTRL} ${camNav === 'immersion' ? 'text-lime' : ''}`}>
            {camNav === 'immersion'
              ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 20 12 4l9 16" /><path d="M7.5 13h9" /></svg>
              : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="2.5" /></svg>}
          </button>
        )}
        {!suivi && <button type="button" onClick={() => setRelief((r) => !r)} aria-pressed={relief} aria-label={relief ? 'Vue de dessus' : 'Vue en 3D'} className={`${CTRL} ${relief ? 'text-lime' : ''}`}>{relief ? '2D' : '3D'}</button>}
      </div>
      {choixOuvert && <ChoixDesigns designs={designs} mode={mode} onChoisir={choisir} onFermer={() => setChoixOuvert(false)} />}
    </div>
  );
}

/** Choix du design des bâtiments (§110) : la ville et les bâtiments Hailand, chacun avec sa vignette. */
function ChoixDesigns({ designs, mode, onChoisir, onFermer }: { designs: Designs; mode: ModeCarte; onChoisir: (d: Partial<Designs>) => void; onFermer: () => void }) {
  const ville = designs.ville ?? villeParDefaut(mode);
  const carte = (actif: boolean) => `flex w-[132px] shrink-0 snap-start flex-col rounded-2xl border p-2 text-left ${actif ? 'border-lime shadow-[inset_0_0_0_1px_#c8f25a]' : 'border-night-line'} bg-[#14171b]`;
  return (
    <div className="absolute inset-x-2 bottom-2 z-20 rounded-3xl border border-night-line bg-night-card/95 p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_10px_30px_rgba(0,0,0,.5)] backdrop-blur" role="dialog" aria-label="Design des bâtiments">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[15px] font-extrabold">Design des bâtiments</p>
        <button type="button" onClick={onFermer} className="rounded-xl px-3 py-1.5 text-[13px] font-bold text-night-muted">Fermer</button>
      </div>
      {([['La ville', DESIGNS_VILLE, ville, (id: string) => onChoisir({ ville: id as DesignVille })], ['Bâtiments Hailand', DESIGNS_HAILAND, designs.hailand, (id: string) => onChoisir({ hailand: id as DesignHailand })]] as const).map(([titre, liste, actif, choisir]) => (
        <div key={titre} className="mb-2">
          <p className="mb-1.5 text-[12px] font-bold text-night-muted">{titre}</p>
          <div className="flex snap-x gap-2 overflow-x-auto pb-1">
            {liste.map((d) => (
              <button key={d.id} type="button" aria-pressed={d.id === actif} onClick={() => choisir(d.id)} className={carte(d.id === actif)}>
                <span className="block h-[64px] w-full" dangerouslySetInnerHTML={{ __html: vignetteDesign(d.id) }} />
                <span className="mt-1 text-[13px] font-extrabold">{d.nom}</span>
                <span className="text-[11px] leading-snug text-night-muted">{d.desc}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
