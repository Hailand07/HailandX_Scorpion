'use client';
import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as turf from '@turf/turf';
import { osmPolygonsAround } from '../osmDetection';
import { certifiedBuildingsNear, type BuildingsClient } from '../certifiedBuildings';
import { IMPRECISE_ACCURACY_M, SCAN_RADIUS_M, bboxOf, detectAtTap, detectBuilding, maxTapDistance, type CandidateInput, type Detection, type TapResult } from '../buildingDetection';
import { Ico } from './ui';
import { type DeclarationRecord } from './declarations';
import { ownMatchForCandidate, ownMatchForPoint, ownOutlines } from './ownBuilding';
import { searchQuartiers, type QuartierHit } from '../quartierSearch';

/** Vue satellite de l'enregistrement guidé (images + rues), comme NavigationX. */
const MAPBOX_SATELLITE_STYLE = 'mapbox://styles/mapbox/satellite-streets-v12';

interface Props {
  /** Client Supabase de l'application (lecture publique des bâtiments certifiés). */
  sb: SupabaseClient;
  /** Jeton public Mapbox de l'application (`NEXT_PUBLIC_MAPBOX_TOKEN`). */
  token: string;
  position: [number, number];
  accuracy: number;
  /** Ligne d'adresse administrative (résolue par le parent). */
  adminLine: string;
  /** Adresses déjà enregistrées par l'utilisateur : leur bâtiment est toujours « chez lui » (notification, rien à enregistrer). */
  homes: DeclarationRecord[];
  /** Résultat de l'analyse, dès qu'il est connu (pour l'adresse administrative et l'enregistrement). */
  onDetected: (d: Detection) => void;
  /** « Confirmer ce bâtiment » (ou « Continuer » quand rien n'est trouvé). */
  onConfirm: () => void;
  /** Bâtiment (ou zone) montré par l'utilisateur après « Ce n'est pas le mien » ou « aucun bâtiment ». */
  onPicked: (p: PickedBuilding) => void;
  onRetry: () => void;
  onClose: () => void;
  /**
   * Désignation libre : `'hors_cercle'` (plusieurs tentatives GPS ont échoué, l'utilisateur est sur place mais le GPS est faux)
   * ou `'a_distance'` (il n'est pas sur place). Pas d'analyse automatique ni de cercle limite : il montre son bâtiment.
   * Aucun rattachement à un bâtiment certifié dans ces modes (la base le refuse aussi) : le livreur confirmera.
   */
  free?: 'hors_cercle' | 'a_distance' | null;
  /** « Ma maison n'est pas dans le cercle » : relancer la récupération avec des consignes renforcées. */
  onOutside?: () => void;
  /** Le bâtiment est déjà l'une des adresses du compte : on la réutilise (rien n'est enregistré une seconde fois). */
  onUseExisting: (d: DeclarationRecord) => void;
}

/** Désignation par touche : contour OSM retenu (niveau 2) ou zone touchée (niveau 1). */
export interface PickedBuilding {
  point: [number, number];
  polygon: GeoJSON.Polygon | null;
  osmId: string | null;
  /** Bâtiment certifié Hailand désigné (rattachement officiel après confirmation visuelle). */
  certifiedId: string | null;
}

type Phase = 'loading' | 'scanning' | 'result' | 'pick';
type Rect = { x: number; y: number; w: number; h: number };

const OSM_FILL = 'reg-osm-fill';
const OSM_LINE = 'reg-osm-line';

/**
 * Contours des bâtiments OSM sur la vue satellite (demande du fondateur, HAILANDX.md §80) : ils ne doivent jamais gêner la vue.
 * Presque invisibles par défaut ; ils ressortent seulement quand ils servent : au passage du balayage (l'analyse), et quand le
 * client montre lui-même son bâtiment (il voit ce qu'il peut toucher). Le bâtiment détecté ou touché a sa propre couleur.
 * Opacité du trait selon le moment ; un peu moins quand la carte est éloignée (les contours y sont serrés).
 */
const OSM_OPACITE: Record<'discret' | 'balayage' | 'choix', number> = { discret: 0.1, balayage: 0.5, choix: 0.3 };
const osmOpacite = (v: number) => ['interpolate', ['linear'], ['zoom'], 15, v * 0.5, 18, v] as unknown as number;
const HUD_CYAN = '#38bdf8';
const COLOR_L3 = '#22c55e';
const COLOR_L2 = '#f5a524';
const COLOR_OWN = '#c084fc'; // « chez vous »
const SHEET_PAD = 300; // marge initiale pour la feuille du bas (ajustée ensuite à sa hauteur réelle)

const empty: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const fc = (polys: GeoJSON.Polygon[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: polys.map((geometry) => ({ type: 'Feature', properties: {}, geometry })),
});

/** Mètres par pixel à la latitude et au zoom courants. */
const metersPerPx = (map: mapboxgl.Map, lat: number) => (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());

/**
 * Étape « Identification » : vue satellite, lignes de précision graduées en mètres, cercle de précision, balayage, contours
 * examinés un à un, puis crochets resserrés sur le bâtiment retenu. Tout ce qui est affiché vient du calcul (`buildingDetection.ts`).
 */
export const BuildingScan: React.FC<Props> = ({ sb, token, position, accuracy, adminLine, homes, onDetected, onConfirm, onPicked, onRetry, onClose, onUseExisting, free = null, onOutside }) => {
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [det, setDet] = useState<Detection | null>(null);
  const [center, setCenter] = useState<{ x: number; y: number } | null>(null);
  const [pxPerM, setPxPerM] = useState(0);
  const [target, setTarget] = useState<Rect | null>(null);
  const [size, setSize] = useState({ w: 390, h: 844 });
  const [tap, setTap] = useState<{ point: [number, number]; result: TapResult } | null>(null);
  /** Vue satellite indisponible (réseau faible, Mapbox injoignable) : on continue sans elle plutôt que de bloquer le client. */
  const [noSatellite, setNoSatellite] = useState(false);
  /** Raison donnée par Mapbox quand la vue satellite échoue (affichée pour diagnostiquer : jeton, adresse autorisée, réseau). */
  const [satError, setSatError] = useState<string | null>(null);
  const phaseRef = useRef<Phase>('loading');
  phaseRef.current = phase;
  // Recherche du quartier (adresse montrée à distance, §69) : saisie, résultats, quartier retenu (ses limites sont dessinées).
  const [qText, setQText] = useState('');
  const [qHits, setQHits] = useState<QuartierHit[]>([]);
  const [qPicked, setQPicked] = useState<QuartierHit | null>(null);
  useEffect(() => {
    if (free !== 'a_distance' || qText.trim().length < 2 || qPicked?.nom === qText) { setQHits([]); return; }
    let alive = true;
    const t = window.setTimeout(() => { void searchQuartiers(sb, qText).then((h) => { if (alive) setQHits(h); }); }, 300);
    return () => { alive = false; window.clearTimeout(t); };
  }, [qText, free, sb, qPicked]);
  const pickQuartier = (h: QuartierHit) => {
    setQPicked(h); setQText(h.nom); setQHits([]);
    const map = mapRef.current;
    if (!map) return;
    (map.getSource('reg-quartier') as mapboxgl.GeoJSONSource | undefined)?.setData({ type: 'Feature', properties: {}, geometry: h.geom });
    map.fitBounds([[h.bbox[0], h.bbox[1]], [h.bbox[2], h.bbox[3]]], { padding: { top: 90, bottom: 200, left: 20, right: 20 }, duration: 800, maxZoom: 18 });
  };
  /** Contour encadré par les crochets (recalculé à chaque déplacement de la carte). */
  const targetRef = useRef<GeoJSON.Polygon | null>(null);
  const hailandRef = useRef<CandidateInput[]>([]);
  const homesRef = useRef(homes);
  homesRef.current = homes;
  /** Feuille du bas : sa hauteur réelle sert de marge à la carte pour garder la cible visible pendant l'analyse. */
  const sheetRef = useRef<HTMLDivElement>(null);
  /** L'utilisateur manipule la carte : la feuille se réduit au bouton principal, puis revient après 3 s de calme. */
  const [busy, setBusy] = useState(false);
  const busyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Flèche « afficher les détails » : la feuille revient tout de suite, sans attendre la fin du délai. */
  const reveal = () => { clearTimeout(busyTimer.current); setBusy(false); };
  /** Alerte brève (ex. toucher hors du cercle) : chaque nouveau toucher la relance. */
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  // Contours OSM : visibles au balayage et quand le client montre son bâtiment ; discrets le reste du temps (§80).
  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer(OSM_LINE)) return;
    map.setPaintProperty(OSM_LINE, 'line-opacity', osmOpacite(OSM_OPACITE[phase === 'scanning' ? 'balayage' : phase === 'pick' ? 'choix' : 'discret']));
  }, [phase]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    const el = mapDivRef.current;
    if (!el) return;
    const rest = () => {
      clearTimeout(busyTimer.current);
      busyTimer.current = setTimeout(() => setBusy(false), 3000);
    };
    const start = () => {
      if (phaseRef.current !== 'result' && phaseRef.current !== 'pick') return;
      clearTimeout(busyTimer.current);
      setBusy(true);
    };
    const wheel = () => {
      start();
      rest();
    };
    el.addEventListener('pointerdown', start);
    el.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('pointerup', rest);
    window.addEventListener('pointercancel', rest);
    return () => {
      clearTimeout(busyTimer.current);
      el.removeEventListener('pointerdown', start);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('pointerup', rest);
      window.removeEventListener('pointercancel', rest);
    };
  }, []);
  const sheetHRef = useRef(SHEET_PAD);
  useEffect(() => {
    const el = sheetRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (Math.abs(h - sheetHRef.current) < 4) return;
      sheetHRef.current = h;
      const map = mapRef.current;
      // Hors du mode « montrer » (où l'utilisateur déplace la carte), la position reste centrée au-dessus de la feuille.
      if (map && (phaseRef.current === 'loading' || phaseRef.current === 'scanning')) map.easeTo({ center: position, padding: { top: 40, bottom: h, left: 0, right: 0 }, duration: 300 });
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapDivRef.current) return;
    let cancelled = false;
    const timers: number[] = [];
    if (!token) {
      // Sans jeton, la carte ne peut pas être créée : même repli que lorsque la vue satellite ne se charge pas.
      setSatError('Jeton Mapbox absent (variable NEXT_PUBLIC_MAPBOX_TOKEN non posée lors du déploiement)');
      setNoSatellite(true);
      if (free) { setPhase('pick'); return; }
      void certifiedBuildingsNear(sb as unknown as BuildingsClient, position).then((hailand) => {
        if (cancelled) return;
        const d = detectBuilding(position, accuracy, hailand);
        setDet(d); onDetected(d); setPhase('result');
      });
      return () => { cancelled = true; };
    }
    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: mapDivRef.current,
      style: MAPBOX_SATELLITE_STYLE,
      center: position,
      zoom: free === 'a_distance' ? 16 : 18.6,
      pitch: 0,
      bearing: 0,
      interactive: false,
      attributionControl: false,
    });
    mapRef.current = map;
    map.setPadding({ top: 40, bottom: SHEET_PAD, left: 0, right: 0 });

    const measureScreen = () => {
      const p = map.project(position);
      setCenter({ x: p.x, y: p.y });
      setPxPerM(1 / metersPerPx(map, position[1]));
      const c = map.getContainer();
      setSize({ w: c.clientWidth, h: c.clientHeight });
      const t = targetRef.current;
      if (t) {
        const [w, s, e, n] = bboxOf(t);
        const a = map.project([w, n]);
        const b = map.project([e, s]);
        setTarget({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });
      } else setTarget(null);
    };
    map.on('resize', measureScreen);
    map.on('move', measureScreen);

    const whenSettled = (cb: () => void, maxMs = 3000) => {
      let fired = false;
      const go = () => {
        if (fired || cancelled) return;
        fired = true;
        cb();
      };
      map.once('idle', go);
      timers.push(window.setTimeout(go, maxMs));
    };

    // Repli : sans vue satellite après 15 s (ou en cas d'erreur avant le chargement), seuls les bâtiments certifiés Hailand
    // sont examinés ; sinon l'adresse est une zone de niveau 1 autour de la position mesurée (jamais de position inventée).
    let loaded = false;
    const fallback = () => {
      if (loaded || cancelled) return;
      loaded = true;
      setNoSatellite(true);
      if (free) { setPhase('pick'); return; } // sans carte, rien à toucher : le bandeau d'erreur explique
      void certifiedBuildingsNear(sb as unknown as BuildingsClient, position).then((hailand) => {
        if (cancelled) return;
        const d = detectBuilding(position, accuracy, hailand);
        setDet(d);
        onDetected(d);
        setPhase('result');
      });
    };
    timers.push(window.setTimeout(fallback, 15000));
    map.on('error', (e) => {
      const err = (e as { error?: { status?: number; message?: string } }).error;
      const st = err?.status;
      setSatError((cur) => cur ?? (st === 401 ? 'Mapbox 401 : jeton absent ou invalide'
        // 403 : le jeton est valable mais limité à certaines adresses web (réglage du compte Mapbox) : on nomme l'adresse à ajouter.
        : st === 403 ? `Mapbox 403 : jeton refusé pour ${typeof window !== 'undefined' ? window.location.origin : 'cette adresse web'}. Ajoutez cette adresse aux « URL restrictions » du jeton sur account.mapbox.com`
        : st ? `Mapbox ${st} : ${err?.message ?? 'erreur'}` : `Mapbox : ${err?.message ?? 'erreur inconnue'}`));
      if (!map.loaded()) fallback();
    });

    map.on('load', () => {
      if (cancelled || loaded) return;
      loaded = true;
      measureScreen();
      // Limites du quartier cherché (adresse montrée à distance, §69) : sous les contours des bâtiments.
      map.addSource('reg-quartier', { type: 'geojson', data: empty });
      map.addLayer({ id: 'reg-quartier-fill', type: 'fill', source: 'reg-quartier', paint: { 'fill-color': '#2563eb', 'fill-opacity': 0.05 } });
      map.addLayer({ id: 'reg-quartier-line', type: 'line', source: 'reg-quartier', paint: { 'line-color': '#60a5fa', 'line-width': 1.6, 'line-opacity': 0.85 } });
      // Contours OSM (tuiles Mapbox Streets) dessinés par-dessus l'image satellite.
      map.addSource('reg-osm', { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' });
      // Remplissage quasi invisible : il sert seulement à retrouver les contours (`osmPolygonsAround`), pas à être vu.
      map.addLayer({ id: OSM_FILL, type: 'fill', source: 'reg-osm', 'source-layer': 'building', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.01 } });
      map.addLayer({ id: OSM_LINE, type: 'line', source: 'reg-osm', 'source-layer': 'building', paint: { 'line-color': '#ffffff', 'line-opacity': osmOpacite(OSM_OPACITE.discret), 'line-opacity-transition': { duration: 700, delay: 0 }, 'line-width': 1 } });
      map.addSource('reg-hailand', { type: 'geojson', data: empty });
      map.addLayer({ id: 'reg-hailand-line', type: 'line', source: 'reg-hailand', paint: { 'line-color': COLOR_L3, 'line-width': 1, 'line-opacity': 0.4 } });
      map.addSource('reg-own', { type: 'geojson', data: empty });
      map.addLayer({ id: 'reg-own-fill', type: 'fill', source: 'reg-own', paint: { 'fill-color': COLOR_OWN, 'fill-opacity': 0.06 } });
      map.addLayer({ id: 'reg-own-line', type: 'line', source: 'reg-own', paint: { 'line-color': COLOR_OWN, 'line-width': 1.5, 'line-opacity': 0.85 } });
      map.addSource('reg-scan', { type: 'geojson', data: empty });
      map.addLayer({ id: 'reg-scan-line', type: 'line', source: 'reg-scan', paint: { 'line-color': HUD_CYAN, 'line-width': 1.4, 'line-opacity': 0.8 } });
      map.addSource('reg-chosen', { type: 'geojson', data: empty });
      map.addLayer({ id: 'reg-chosen-fill', type: 'fill', source: 'reg-chosen', paint: { 'fill-color': COLOR_L2, 'fill-opacity': 0.08 } });
      map.addLayer({ id: 'reg-chosen-line', type: 'line', source: 'reg-chosen', paint: { 'line-color': COLOR_L2, 'line-width': 2 } });
      // Limite de désignation par touche (cercle pointillé), affichée seulement en mode « montrer mon bâtiment ».
      // Voile sombre hors du cercle : le regard va vers l'intérieur, là où le bâtiment doit être touché.
      map.addSource('reg-mask', { type: 'geojson', data: empty });
      map.addLayer({ id: 'reg-mask-fill', type: 'fill', source: 'reg-mask', paint: { 'fill-color': '#05070d', 'fill-opacity': 0.3 } });
      map.addSource('reg-limit', { type: 'geojson', data: empty });
      map.addLayer({ id: 'reg-limit-line', type: 'line', source: 'reg-limit', paint: { 'line-color': '#ffffff', 'line-width': 1.2, 'line-dasharray': [2, 2], 'line-opacity': 0.7 } });
      map.addSource('reg-tap', { type: 'geojson', data: empty });
      map.addLayer({ id: 'reg-tap-fill', type: 'fill', source: 'reg-tap', paint: { 'fill-color': COLOR_L2, 'fill-opacity': 0.08 } });
      map.addLayer({ id: 'reg-tap-line', type: 'line', source: 'reg-tap', paint: { 'line-color': COLOR_L2, 'line-width': 2 } });

      const hailandP = certifiedBuildingsNear(sb as unknown as BuildingsClient, position).then((list) => {
        if (cancelled) return list;
        hailandRef.current = list;
        (map.getSource('reg-hailand') as mapboxgl.GeoJSONSource | undefined)?.setData(fc(list.map((b) => b.polygon)));
        // Ses propres adresses sont dessinées « chez vous » (violet), pour qu'il les reconnaisse tout de suite.
        (map.getSource('reg-own') as mapboxgl.GeoJSONSource | undefined)?.setData(fc(ownOutlines(homesRef.current, list)));
        return list;
      });

      let tries = 0;
      const analyse = async () => {
        if (cancelled) return;
        const osm = osmPolygonsAround(map, position, SCAN_RADIUS_M, [OSM_FILL]);
        // Tuiles pas encore chargées : on attend un peu (3 essais au plus).
        if (osm.length === 0 && tries < 2) {
          tries += 1;
          whenSettled(() => timers.push(window.setTimeout(analyse, 500)));
          return;
        }
        const hailand = await hailandP;
        if (cancelled) return;
        const d = detectBuilding(position, accuracy, [...hailand, ...osm.map((o) => ({ source: 'osm' as const, id: o.id, polygon: o.polygon }))]);
        setDet(d);
        onDetected(d);
        setPhase('scanning');
        // Contours examinés allumés un à un, du plus proche au plus éloigné (2 s au plus).
        const n = d.examined.length;
        const step = n ? Math.max(40, Math.min(140, 2000 / n)) : 0;
        let i = 0;
        const next = () => {
          if (cancelled) return;
          i += 1;
          (map.getSource('reg-scan') as mapboxgl.GeoJSONSource | undefined)?.setData(fc(d.examined.slice(0, i).map((c) => c.polygon)));
          if (i < n) timers.push(window.setTimeout(next, step));
          else timers.push(window.setTimeout(() => finish(d), 450));
        };
        if (n) next();
        else timers.push(window.setTimeout(() => finish(d), 1200));
      };

      const finish = (d: Detection) => {
        if (cancelled) return;
        (map.getSource('reg-scan') as mapboxgl.GeoJSONSource | undefined)?.setData(empty);
        if (d.chosen) {
          const color = d.chosen.source === 'hailand' ? COLOR_L3 : COLOR_L2;
          map.setPaintProperty('reg-chosen-fill', 'fill-color', color);
          map.setPaintProperty('reg-chosen-line', 'line-color', color);
          (map.getSource('reg-chosen') as mapboxgl.GeoJSONSource | undefined)?.setData(fc([d.chosen.polygon]));
          targetRef.current = d.chosen.polygon;
          measureScreen();
        }
        // Le résultat se regarde sur la carte : on peut la déplacer et l'agrandir (la feuille se réduit pendant ce temps).
        map.dragPan.enable();
        map.scrollZoom.enable();
        map.touchZoomRotate.enable();
        map.touchZoomRotate.disableRotation();
        setPhase('result');
      };

      if (free) {
        // Désignation libre : pas d'analyse autour du GPS, l'utilisateur déplace la carte et touche son bâtiment.
        void hailandP;
        map.dragPan.enable(); map.scrollZoom.enable(); map.touchZoomRotate.enable(); map.touchZoomRotate.disableRotation();
        map.setPadding({ top: 40, bottom: 220, left: 0, right: 0 });
        setPhase('pick');
        return;
      }
      whenSettled(() => timers.push(window.setTimeout(analyse, 300)));
    });

    // Mode « montrer mon bâtiment » : nouvelle recherche autour du point touché (`detectAtTap`).
    map.on('click', (e) => {
      if (phaseRef.current !== 'pick') return;
      const point: [number, number] = [e.lngLat.lng, e.lngLat.lat];
      const osm = osmPolygonsAround(map, point, 30, [OSM_FILL]).map((o) => ({ source: 'osm' as const, id: o.id, polygon: o.polygon }));
      // Tolérance du doigt ≈ 12 pixels à l'écran, convertie en mètres au zoom courant.
      // Désignation libre : pas de limite de distance, et les bâtiments certifiés ne sont pas proposés (pas de rattachement sans GPS fiable).
      const result = free
        ? detectAtTap(point, position, accuracy, osm, 12 * metersPerPx(map, point[1]), Infinity)
        : detectAtTap(point, position, accuracy, [...hailandRef.current, ...osm], 12 * metersPerPx(map, point[1]));
      setTap({ point, result });
      if (result.kind === 'trop_loin') {
        setToast({ id: Date.now(), text: `Hors du cercle (${Math.round(result.distance)} m de votre position). Touchez un bâtiment à l’intérieur ; s’il est vraiment dehors, touchez « Mon bâtiment est hors du cercle ».` });
      } else setToast(null);
      let shape: GeoJSON.Polygon | null = null;
      let color = COLOR_L2;
      if (result.kind === 'osm') shape = result.candidate.polygon;
      else if (result.kind === 'certifie') {
        shape = result.candidate.polygon;
        color = COLOR_L3;
      } else if (result.kind === 'zone') shape = turf.circle(point, 3, { units: 'meters', steps: 32 }).geometry;
      map.setPaintProperty('reg-tap-fill', 'fill-color', color);
      map.setPaintProperty('reg-tap-line', 'line-color', color);
      (map.getSource('reg-tap') as mapboxgl.GeoJSONSource | undefined)?.setData(shape ? fc([shape]) : empty);
      targetRef.current = shape;
      measureScreen();
    });

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position[0], position[1], accuracy, free]);

  /** Passe en mode « montrer mon bâtiment » : carte déplaçable, cercle limite, ancien résultat effacé. */
  const startPick = () => {
    const map = mapRef.current;
    if (!map) return;
    setTap(null);
    targetRef.current = null;
    (map.getSource('reg-chosen') as mapboxgl.GeoJSONSource | undefined)?.setData(empty);
    (map.getSource('reg-tap') as mapboxgl.GeoJSONSource | undefined)?.setData(empty);
    const limit = turf.circle(position, maxTapDistance(accuracy), { units: 'meters', steps: 72 }).geometry;
    (map.getSource('reg-limit') as mapboxgl.GeoJSONSource | undefined)?.setData(fc([limit]));
    // Voile : un grand rectangle percé du cercle (anneau intérieur en sens inverse).
    const [cx, cy] = position;
    const outer: [number, number][] = [[cx - 1, cy - 1], [cx + 1, cy - 1], [cx + 1, cy + 1], [cx - 1, cy + 1], [cx - 1, cy - 1]];
    const hole = [...(limit.coordinates[0] as [number, number][])].reverse();
    (map.getSource('reg-mask') as mapboxgl.GeoJSONSource | undefined)?.setData(fc([{ type: 'Polygon', coordinates: [outer, hole] }]));
    // Vue élargie pour voir tout le cercle limite ; l'utilisateur agrandit ensuite à son bâtiment.
    const [w, so, e, n] = bboxOf(limit);
    map.fitBounds([w, so, e, n], { padding: { top: 70, bottom: sheetHRef.current + 10, left: 16, right: 16 }, duration: 600 });
    map.dragPan.enable();
    map.scrollZoom.enable();
    map.touchZoomRotate.enable();
    map.touchZoomRotate.disableRotation();
    map.getCanvas().style.cursor = 'crosshair';
    setTarget(null);
    setPhase('pick');
  };
  const confirmPick = () => {
    if (!tap) return;
    const r = tap.result;
    if (r.kind === 'osm') onPicked({ point: tap.point, polygon: r.candidate.polygon, osmId: r.candidate.id.startsWith('osm-') ? null : r.candidate.id, certifiedId: null });
    else if (r.kind === 'certifie') onPicked({ point: tap.point, polygon: null, osmId: null, certifiedId: r.candidate.id });
    else if (r.kind === 'zone') onPicked({ point: tap.point, polygon: null, osmId: null, certifiedId: null });
  };

  const chosen = det?.chosen ?? null;
  const isL3 = chosen?.source === 'hailand';
  // Position trop imprécise (ex. relevé d'ordinateur à ±500 m) : on ne valide pas le bâtiment deviné, on le fait montrer.
  const imprecise = accuracy > IMPRECISE_ACCURACY_M;
  // Le bâtiment (ou la zone) retenu est-il l'un de ceux de l'utilisateur ? Alors on l'en informe, sans rien enregistrer.
  const tr0 = tap?.result;
  const ownDetected = phase === 'result' ? (chosen ? ownMatchForCandidate(chosen, homes) : ownMatchForPoint(position, homes)) : null;
  const ownTapped =
    phase === 'pick' && tap && tr0 && tr0.kind !== 'trop_loin'
      ? tr0.kind === 'zone'
        ? ownMatchForPoint(tap.point, homes)
        : ownMatchForCandidate(tr0.candidate, homes)
      : null;
  const own = ownTapped ?? ownDetected;
  const rPx = Math.max(accuracy * pxPerM, 6);
  // Crochets : cadre large autour de la position pendant l'analyse, resserré sur le bâtiment retenu ensuite.
  const pad = 14;
  const frame: Rect | null = center
    ? phase === 'pick'
      ? target
        ? { x: target.x - pad, y: target.y - pad, w: target.w + 2 * pad, h: target.h + 2 * pad }
        : null
      : phase === 'result' && target
      ? { x: target.x - pad, y: target.y - pad, w: target.w + 2 * pad, h: target.h + 2 * pad }
      : { x: center.x - Math.max(rPx * 1.6, 70), y: center.y - Math.max(rPx * 1.6, 70), w: 2 * Math.max(rPx * 1.6, 70), h: 2 * Math.max(rPx * 1.6, 70) }
    : null;
  const tr = tap?.result;
  const locked = !!own || (phase === 'result' && !!chosen) || (phase === 'pick' && !!tr && tr.kind !== 'trop_loin');
  // Le bâtiment retenu ou touché, quand c'est « chez vous », est coloré en violet sur la carte.
  const ownKey = own ? 'own' : '';
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer('reg-chosen-fill')) return;
    const c = own ? COLOR_OWN : isL3 ? COLOR_L3 : COLOR_L2;
    map.setPaintProperty('reg-chosen-fill', 'fill-color', c);
    map.setPaintProperty('reg-chosen-line', 'line-color', c);
    map.setPaintProperty('reg-tap-fill', 'fill-color', own ? COLOR_OWN : tr?.kind === 'certifie' ? COLOR_L3 : COLOR_L2);
    map.setPaintProperty('reg-tap-line', 'line-color', own ? COLOR_OWN : tr?.kind === 'certifie' ? COLOR_L3 : COLOR_L2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownKey, phase, isL3, tr?.kind]);
  const frameColor =
    own
      ? COLOR_OWN
      : phase === 'pick'
      ? tr?.kind === 'certifie'
        ? COLOR_L3
        : COLOR_L2
      : phase === 'result' && chosen
        ? isL3
          ? COLOR_L3
          : COLOR_L2
        : '#ffffff';
  const primaryCls = 'mt-2.5 flex h-[52px] w-full items-center justify-center rounded-[18px] bg-blue text-[16px] font-bold text-white active:opacity-80 disabled:opacity-40';
  const btn = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className={primaryCls}>
      {label}
    </button>
  );
  // Feuille du bas (§81, demande du fondateur) : le strict nécessaire, pour ne jamais perdre l'utilisateur — un repère discret
  // (certifié, chez vous), un titre, une ligne au plus, le bouton. Pas de chiffres techniques (surface, recouvrement, niveau…).
  /** Notification « c'est déjà votre emplacement » : aucune action d'enregistrement, on prévient seulement. */
  const ownSheet = (d: DeclarationRecord, more: { links?: Link[]; hint?: string }) => ({
    details: <Tete tag="Chez vous" tagColor="#9333ea" titre="C’est déjà votre adresse" ligne={[d.declared.label, d.hailandCode].filter(Boolean).join(' · ')} />,
    primary: btn('Utiliser cette adresse', () => onUseExisting(d)),
    ...more,
  });
  const sheet: { details: React.ReactNode; primary?: React.ReactNode; links?: Link[]; hint?: string } =
    own && phase === 'pick'
      ? ownSheet(own, { hint: 'Touchez ailleurs pour changer.' })
      : own && phase === 'result'
      ? ownSheet(own, { links: [{ label: 'Relancer la localisation', onClick: onRetry }, { label: 'Choisir un autre bâtiment', onClick: startPick, tone: 'blue' }] })
      : phase === 'pick'
      ? !tr
        ? {
            details: <Tete titre="Touchez votre bâtiment" ligne={free ? 'Déplacez la carte, puis touchez votre toit.' : 'Il se trouve dans le cercle.'} />,
            links: !free && onOutside ? [{ label: 'Mon bâtiment est hors du cercle', onClick: onOutside, tone: 'blue' }] : undefined,
          }
        : tr.kind === 'trop_loin'
          ? {
              details: <Tete titre="Trop loin de vous" ligne="Touchez un bâtiment dans le cercle." />,
              primary: onOutside ? btn('Mon bâtiment est hors du cercle', onOutside) : undefined,
            }
          : {
              details: (
                <Tete
                  tag={tr.kind === 'certifie' ? 'Certifié Hailand' : undefined}
                  tagColor="#15803d"
                  titre={tr.kind === 'certifie' ? tr.candidate.label || 'Bâtiment certifié' : tr.kind === 'osm' ? 'Est-ce votre bâtiment ?' : 'Votre emplacement'}
                  ligne={tr.kind === 'zone' ? 'Repère posé à l’endroit touché.' : adminLine || undefined}
                />
              ),
              primary: btn(tr.kind === 'zone' ? 'Confirmer cet emplacement' : 'Confirmer ce bâtiment', confirmPick),
              hint: 'Touchez ailleurs pour changer.',
            }
      : phase !== 'result'
        ? { details: <Tete titre={phase === 'loading' ? 'Chargement…' : 'Recherche de votre bâtiment…'} /> }
        : chosen
          ? {
              details: (
                <Tete
                  tag={isL3 ? 'Certifié Hailand' : undefined}
                  tagColor="#15803d"
                  titre={isL3 ? chosen.label || 'Bâtiment certifié' : 'Est-ce votre bâtiment ?'}
                  ligne={adminLine || undefined}
                  alerte={imprecise ? 'Position peu précise : vérifiez que c’est bien le vôtre.' : undefined}
                />
              ),
              primary: btn('Confirmer ce bâtiment', onConfirm),
              links: [{ label: 'Relancer la localisation', onClick: onRetry }, ...(!noSatellite ? [{ label: 'Choisir un autre bâtiment', onClick: startPick, tone: 'blue' as const }] : [])],
            }
          : {
              details: noSatellite
                ? <Tete titre="Vue satellite indisponible" ligne="On garde votre position ; le livreur vous appellera en arrivant." />
                : <Tete titre="Bâtiment non trouvé" ligne="Montrez-le sur la carte." />,
              primary: noSatellite ? btn('Continuer avec cette position', onConfirm) : btn('Indiquer mon bâtiment', startPick),
              links: [{ label: 'Relancer la localisation', onClick: onRetry }],
            };

  return (
    <div className="fixed inset-0 z-[60] mx-auto max-w-md overflow-hidden bg-black font-sans text-ink">
      <div className="absolute inset-0">
        <div ref={mapDivRef} className="h-full w-full" />
      </div>

      {/* Affichage d'analyse (au-dessus de la carte, non cliquable) */}
      {center && !free && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden="true">
          <defs>
            <linearGradient id="reg-sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={HUD_CYAN} stopOpacity="0" />
              <stop offset="1" stopColor={HUD_CYAN} stopOpacity="0.22" />
            </linearGradient>
          </defs>
          {/* Balayage pendant l'analyse */}
          {(phase === 'loading' || phase === 'scanning') && (
            <g className="motion-safe:animate-[spin_2.4s_linear_infinite]" style={{ transformOrigin: `${center.x}px ${center.y}px` }}>
              <path
                d={`M ${center.x} ${center.y} L ${center.x + Math.max(rPx * 2.4, 120)} ${center.y} A ${Math.max(rPx * 2.4, 120)} ${Math.max(rPx * 2.4, 120)} 0 0 0 ${center.x + Math.max(rPx * 2.4, 120) * Math.cos(-0.7)} ${center.y + Math.max(rPx * 2.4, 120) * Math.sin(-0.7)} Z`}
                fill="url(#reg-sweep)"
              />
            </g>
          )}
          {/* Cercle de précision : un trait fin, sans fond (la vue d'abord, §81) ; l'anneau tournant seulement pendant l'analyse. */}
          <circle cx={center.x} cy={center.y} r={rPx} fill="none" stroke={HUD_CYAN} strokeOpacity={0.75} strokeWidth={1.2} />
          {phase !== 'result' && (
            <g className="motion-safe:animate-[spin_6s_linear_infinite]" style={{ transformOrigin: `${center.x}px ${center.y}px` }}>
              <circle cx={center.x} cy={center.y} r={rPx + 9} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={1} strokeDasharray="2 7" />
            </g>
          )}
          <circle cx={center.x} cy={center.y} r={4.5} fill="#fff" stroke={HUD_CYAN} strokeWidth={2} />
        </svg>
      )}

      {/* Crochets d'angle (transition vers le bâtiment retenu) */}
      {frame && (
        <div
          className="pointer-events-none absolute transition-all duration-700 ease-out motion-reduce:transition-none"
          style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }}
          aria-hidden="true"
        >
          {(['left-0 top-0 border-l-[1.5px] border-t-[1.5px]', 'right-0 top-0 border-r-[1.5px] border-t-[1.5px]', 'left-0 bottom-0 border-l-[1.5px] border-b-[1.5px]', 'right-0 bottom-0 border-r-[1.5px] border-b-[1.5px]'] as const).map((c) => (
            <span key={c} className={`absolute h-4 w-4 ${c} ${locked ? '' : 'motion-safe:animate-pulse'}`} style={{ borderColor: frameColor, opacity: 0.85 }} />
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={onClose}
        aria-label="Fermer"
        className="absolute left-3.5 top-5 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-card shadow-[0_6px_24px_rgba(0,0,0,0.16)]"
      >
        <Ico name="x" size={22} stroke={2.4} />
      </button>
      {free === 'a_distance' ? (
        <div className="absolute left-[76px] right-3.5 top-5 z-20 flex flex-col gap-1.5">
          <input value={qText} onChange={(e) => { setQText(e.target.value); setQPicked(null); }} type="search" enterKeyHint="search" placeholder="Votre quartier (ex. Nongo, Kipé…)" aria-label="Chercher votre quartier"
            className="h-12 w-full rounded-full bg-card px-4 text-[16px] font-semibold shadow-[0_6px_24px_rgba(0,0,0,0.16)] outline-none placeholder:text-muted" />
          {qHits.length > 0 && (
            <ul className="max-h-[42dvh] overflow-y-auto rounded-2xl bg-card p-1 shadow-[0_8px_28px_rgba(0,0,0,0.25)]">
              {qHits.map((h) => (
                <li key={h.id}><button type="button" onClick={() => pickQuartier(h)} className="flex w-full flex-col items-start rounded-xl px-3 py-2.5 text-left active:bg-bg">
                  <span className="text-[15px] font-extrabold">{h.nom}</span>{h.commune && <span className="text-[12.5px] font-semibold text-muted">{h.commune}</span>}
                </button></li>
              ))}
            </ul>
          )}
          {qPicked && qHits.length === 0 && <span className="w-fit rounded-full bg-black/70 px-3 py-1.5 text-[12.5px] font-bold text-white backdrop-blur">Quartier {qPicked.nom} : cherchez votre maison dans le contour bleu, puis touchez-la.</span>}
        </div>
      ) : null}
      {toast && (
        <p key={toast.id} role="alert" className="absolute inset-x-4 top-[72px] z-20 rounded-xl bg-[#3a2a0a]/92 px-3.5 py-2.5 text-center text-[13px] font-bold leading-snug text-[#fcd38a] shadow-lg backdrop-blur motion-safe:animate-[pulse_0.6s_ease-out_1]">
          {toast.text}
        </p>
      )}
      {satError && (
        <p role="status" className="absolute inset-x-4 top-[72px] z-10 rounded-xl bg-[#3a1a1a]/90 px-3 py-2 text-center text-[12px] font-bold text-[#ffb4a8]">
          Vue satellite indisponible — {satError}
        </p>
      )}

      {/* Feuille du bas : complète au repos ; dès que l'utilisateur manipule la carte, elle se réduit au seul bouton principal,
          puis revient après quelques secondes de calme (même principe que le panneau « Mon domicile »). */}
      <div ref={sheetRef} data-scan-sheet className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-12">
        {/* Fondu : opaque en bas, transparent en haut ; il s'efface quand la feuille se réduit. */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-500 ease-out ${busy ? 'opacity-0' : 'opacity-100'}`}
          style={{ background: 'linear-gradient(to top, var(--color-card) 0%, color-mix(in srgb, var(--color-card) 94%, transparent) 62%, transparent 100%)' }}
        />
        <div className="relative">
          <Collapse hidden={busy}>{sheet.details}</Collapse>
          {/* Feuille réduite : une petite flèche rouvre les détails tout de suite, sans attendre le délai. */}
          {sheet.details && (
            <Collapse hidden={!busy}>
              <div className="flex justify-center pb-1.5">
                <button type="button" onClick={reveal} aria-label="Afficher les détails" className="flex h-9 w-14 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
                </button>
              </div>
            </Collapse>
          )}
          {sheet.primary && <div className="pointer-events-auto">{sheet.primary}</div>}
          {/* Actions secondaires : en clair quand la feuille est ouverte, en pastilles discrètes quand elle est réduite. */}
          <Collapse hidden={busy}>
            {sheet.hint && <p className="mt-2 text-center text-[13px] font-semibold text-muted">{sheet.hint}</p>}
            {sheet.links && sheet.links.length > 0 && (
              <div className={`mt-1 flex items-center ${sheet.links.length > 1 ? 'justify-between' : 'justify-center'}`}>
                {sheet.links.map((l) => <button key={l.label} type="button" onClick={l.onClick} className={`h-11 px-1 text-[14.5px] font-bold ${l.tone === 'blue' ? 'text-blue' : 'text-muted'}`}>{l.label}</button>)}
              </div>
            )}
          </Collapse>
          {sheet.links && sheet.links.length > 0 && (
            <Collapse hidden={!busy}>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {sheet.links.map((l) => <button key={l.label} type="button" onClick={l.onClick} className={`h-9 rounded-full px-3.5 text-[13px] font-bold backdrop-blur ${l.tone === 'blue' ? 'bg-blue/85 text-white' : 'bg-black/60 text-white'}`}>{l.label}</button>)}
              </div>
            </Collapse>
          )}
        </div>
      </div>
    </div>
  );
};

/** En-tête de la feuille du bas (§81) : repère discret, titre, une ligne au plus, alerte éventuelle. */
const Tete: React.FC<{ tag?: string; tagColor?: string; titre: string; ligne?: string; alerte?: string }> = ({ tag, tagColor, titre, ligne, alerte }) => (
  <div role="status">
    {tag && (
      <span className="mb-1.5 inline-flex items-center gap-1 text-[12.5px] font-extrabold tracking-[0.04em]" style={{ color: tagColor }}>
        <Ico name="check" size={13} stroke={3} />
        {tag}
      </span>
    )}
    <div className="text-[22px] font-bold leading-tight">{titre}</div>
    {ligne && <p className="mt-1 text-[15px] font-medium leading-snug text-muted">{ligne}</p>}
    {alerte && <p role="alert" className="mt-2 rounded-2xl bg-[#f5a524]/15 px-3 py-2 text-[13.5px] font-semibold leading-snug text-[#8a5a00]">{alerte}</p>}
  </div>
);

/** Action secondaire de la feuille (relancer, choisir un autre bâtiment…). */
type Link = { label: string; onClick: () => void; tone?: 'blue' };

/** Bloc qui se replie en hauteur et en opacité (transition fluide). */
const Collapse: React.FC<{ hidden: boolean; children?: React.ReactNode }> = ({ hidden, children }) =>
  children ? (
    <div aria-hidden={hidden} className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out ${hidden ? 'grid-rows-[0fr] opacity-0' : 'pointer-events-auto grid-rows-[1fr] opacity-100'}`}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  ) : null;
