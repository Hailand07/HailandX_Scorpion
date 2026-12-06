'use client';
import { useEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MapboxMap } from 'mapbox-gl';
import { ambianceDe, brume, CYCLE, lumieres, melange, NOMS, PALETTES, peintures, styleVivant, type Ambiance, type Palette } from '@/lib/carteVivante';

/**
 * Laboratoire « Conakry vivante » (`HAILANDX.md` §103.26) — page de démonstration, reliée à aucun écran ni à la base.
 * La ville bouge : cycle jour / nuit à l'heure réelle de Conakry (ou en accéléré), bâtiments en 3D avec ombres et fenêtres
 * allumées la nuit, circulation animée sur les grands axes, motos Hailand **simulées** qui roulent sur les vraies routes avec leur
 * traînée, commandes qui s'allument chez les boutiques et livraisons qui éclatent chez le client, pluie, survol en douceur.
 */
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
type LngLat = [number, number];

/** Lieux de Conakry pour les trajets simulés (Kaloum, Dixinn, Matam, Ratoma…). */
const LIEUX: LngLat[] = [
  [-13.7125, 9.5098], [-13.7030, 9.5165], [-13.6930, 9.5260], [-13.6795, 9.5355], [-13.6690, 9.5470], [-13.6560, 9.5560],
  [-13.6870, 9.5440], [-13.6640, 9.5690], [-13.6475, 9.5790], [-13.6720, 9.5205], [-13.6560, 9.5330], [-13.6400, 9.5480],
  [-13.6980, 9.5360], [-13.6330, 9.5680], [-13.6210, 9.5900], [-13.7080, 9.5230],
];
const BOUTIQUES: LngLat[] = [[-13.7072, 9.5128], [-13.6955, 9.5232], [-13.6812, 9.5339], [-13.6705, 9.5459], [-13.6578, 9.5548], [-13.6649, 9.5679], [-13.6741, 9.5218], [-13.6417, 9.5471], [-13.6862, 9.5452], [-13.6486, 9.5781]];
const NB_MOTOS = 9;
const VITESSE = 140; // m/s à l'écran : accéléré pour la démonstration
const TRAINEE = 420; // m

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const R = 6371000;
const dist = (a: LngLat, b: LngLat) => {
  const p = Math.PI / 180, dl = (b[1] - a[1]) * p, dg = (b[0] - a[0]) * p;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * p) * Math.cos(b[1] * p) * Math.sin(dg / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
interface Trajet { coords: LngLat[]; cumul: number[]; total: number }
const trajetDe = (coords: LngLat[]): Trajet => { const cumul = [0]; for (let i = 1; i < coords.length; i++) cumul.push(cumul[i - 1]! + dist(coords[i - 1]!, coords[i]!)); return { coords, cumul, total: cumul[cumul.length - 1]! }; };
function pointA(t: Trajet, d: number): LngLat {
  let i = 1; while (i < t.cumul.length - 1 && t.cumul[i]! < d) i++;
  const a = t.coords[i - 1]!, b = t.coords[i]!, seg = t.cumul[i]! - t.cumul[i - 1]! || 1, k = Math.max(0, Math.min(1, (d - t.cumul[i - 1]!) / seg));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
function morceau(t: Trajet, d0: number, d1: number): LngLat[] {
  const out: LngLat[] = [pointA(t, d0)];
  for (let i = 0; i < t.coords.length; i++) if (t.cumul[i]! > d0 && t.cumul[i]! < d1) out.push(t.coords[i]!);
  out.push(pointA(t, d1));
  return out;
}
const hasard = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]!;

async function itineraire(a: LngLat, b: LngLat): Promise<Trajet> {
  try {
    const r = await fetch(`https://api.mapbox.com/directions/v5/mapbox/driving/${a.join(',')};${b.join(',')}?geometries=geojson&overview=full&access_token=${TOKEN}`);
    const j = await r.json() as { routes?: { geometry: { coordinates: LngLat[] } }[] };
    const c = j.routes?.[0]?.geometry.coordinates;
    if (c && c.length > 1) return trajetDe(c);
  } catch { /* hors ligne : ligne droite */ }
  return trajetDe([a, b]);
}

interface Moto { trajet: Trajet; d: number; pause: number; arrivee: LngLat }
interface Eclat { at: LngLat; debut: number; sorte: 'commande' | 'livre' }

export default function LaboCarte() {
  const box = useRef<HTMLDivElement | null>(null);
  const carte = useRef<MapboxMap | null>(null);
  const [mode, setMode] = useState<'reel' | 'cycle' | Ambiance>('reel');
  const [heure, setHeure] = useState(0);
  const [pluie, setPluie] = useState(false);
  const [vie, setVie] = useState(true);
  const [survol, setSurvol] = useState(true);
  const [pret, setPret] = useState(false);
  const [stats, setStats] = useState({ route: 0, commandes: 0, livrees: 0 });
  const etat = useRef({ mode: 'reel' as typeof mode, vie: true, survol: true, cycle0: 0, derniereCouleur: 0 });
  etat.current.mode = mode; etat.current.vie = vie; etat.current.survol = survol;

  useEffect(() => {
    if (!TOKEN || !box.current) return;
    let fini = false; let raf = 0;
    const motos: Moto[] = []; const eclats: Eclat[] = []; const compteur = { commandes: 0, livrees: 0 };
    (async () => {
      const m = (await import('mapbox-gl')).default;
      await import('mapbox-gl/dist/mapbox-gl.css');
      if (fini || !box.current) return;
      m.accessToken = TOKEN;
      const h0 = heureConakry();
      const a0 = ambianceDe(h0);
      const p0 = melange(PALETTES[a0.de], PALETTES[a0.vers], a0.t);
      const mp = new m.Map({ container: box.current, style: styleVivant(p0), center: [-13.66, 9.57], zoom: 11.3, pitch: 0, bearing: 0, attributionControl: false, antialias: true });
      carte.current = mp;
      mp.addControl(new m.AttributionControl({ compact: true }), 'bottom-left');
      const stopSurvol = () => setSurvol(false);
      mp.on('dragstart', stopSurvol); mp.on('touchstart', stopSurvol); mp.on('wheel', stopSurvol);

      mp.on('style.load', async () => {
        mp.setFog(brume(p0)); mp.setLights(lumieres(p0, h0));
        // Boutiques (ambre), éclats (commande / livrée), traînées et motos.
        mp.addSource('boutiques', { type: 'geojson', data: { type: 'FeatureCollection', features: BOUTIQUES.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } })) } });
        mp.addLayer({ id: 'boutiques-halo', type: 'circle', source: 'boutiques', paint: { 'circle-radius': 14, 'circle-color': '#ffb547', 'circle-blur': 1, 'circle-opacity': 0.55, 'circle-pitch-alignment': 'map', 'circle-emissive-strength': 1 } });
        mp.addLayer({ id: 'boutiques', type: 'circle', source: 'boutiques', paint: { 'circle-radius': 4.5, 'circle-color': '#ffb547', 'circle-stroke-color': '#2a1a05', 'circle-stroke-width': 1.5, 'circle-pitch-alignment': 'map', 'circle-emissive-strength': 1 } });
        mp.addSource('eclats', { type: 'geojson', data: EMPTY });
        mp.addLayer({ id: 'eclats', type: 'circle', source: 'eclats', paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 't'], 0, 4, 1, 60], 'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-color': ['match', ['get', 'sorte'], 'livre', '#c8f25a', '#ffb547'], 'circle-stroke-width': ['interpolate', ['linear'], ['get', 't'], 0, 5, 1, 1],
          'circle-stroke-opacity': ['-', 1, ['get', 't']], 'circle-pitch-alignment': 'map', 'circle-emissive-strength': 1 } });
        mp.addSource('traines', { type: 'geojson', data: EMPTY, lineMetrics: true });
        mp.addLayer({ id: 'traines-lueur', type: 'line', source: 'traines', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 14, 'line-blur': 10, 'line-emissive-strength': 1, 'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(200,242,90,0)', 1, 'rgba(200,242,90,0.55)'] } });
        mp.addLayer({ id: 'traines', type: 'line', source: 'traines', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 4, 'line-emissive-strength': 1, 'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(200,242,90,0)', 1, '#c8f25a'] } });
        mp.addSource('motos', { type: 'geojson', data: EMPTY });
        mp.addLayer({ id: 'motos-halo', type: 'circle', source: 'motos', paint: { 'circle-radius': 16, 'circle-color': '#c8f25a', 'circle-blur': 1, 'circle-opacity': 0.6, 'circle-pitch-alignment': 'map', 'circle-emissive-strength': 1 } });
        mp.addLayer({ id: 'motos', type: 'circle', source: 'motos', paint: { 'circle-radius': 6, 'circle-color': '#ffffff', 'circle-stroke-color': '#c8f25a', 'circle-stroke-width': 3, 'circle-pitch-alignment': 'map', 'circle-emissive-strength': 1 } });
        setPret(true);
        // Entrée : survol de Conakry jusqu'au centre-ville, carte inclinée.
        mp.flyTo({ center: [-13.6905, 9.5255], zoom: 15.4, pitch: 64, bearing: -28, duration: 6500, essential: true });
        // Trajets des motos (vraies routes), lancés en parallèle.
        const trajets = await Promise.all(Array.from({ length: NB_MOTOS }, () => { const a = hasard(BOUTIQUES), b = hasard(LIEUX); return itineraire(a, b); }));
        trajets.forEach((t, i) => motos.push({ trajet: t, d: (t.total * i) / NB_MOTOS / 2, pause: 0, arrivee: t.coords[t.coords.length - 1]! }));
      });

      let avant = performance.now(); let phase = 0;
      const dash = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];
      const boucle = (now: number) => {
        raf = requestAnimationFrame(boucle);
        const dt = Math.min(0.1, (now - avant) / 1000); avant = now;
        if (!mp.isStyleLoaded() || !mp.getSource('motos')) return;
        const e = etat.current;
        // 1. Lumière, couleurs et ciel (au plus 8 fois par seconde).
        if (now - e.derniereCouleur > 125) {
          e.derniereCouleur = now;
          let h: number; let p: Palette;
          if (e.mode === 'reel' || e.mode === 'cycle') {
            h = e.mode === 'reel' ? heureConakry() : (((now - e.cycle0) / 1000 / 60) * 24 + 6) % 24; // cycle : 24 h en 1 min, à partir de 6 h
            const a = ambianceDe(h); p = melange(PALETTES[a.de], PALETTES[a.vers], a.t);
          } else { p = PALETTES[e.mode]; h = { aube: 6.5, jour: 13, crepuscule: 18.7, nuit: 22 }[e.mode]; }
          for (const [id, prop, v] of peintures(p)) if (mp.getLayer(id)) mp.setPaintProperty(id, prop as never, v as never);
          mp.setFog(brume(p)); mp.setLights(lumieres(p, h));
          setHeure(h);
        }
        // 2. Circulation : les tirets avancent sur les grands axes.
        phase += dt * 9;
        if (mp.getLayer('axes-flux')) mp.setPaintProperty('axes-flux', 'line-dasharray', dash[Math.floor(phase) % dash.length]!);
        // 3. Motos : avancer, déposer, repartir.
        if (e.vie) {
          for (const mo of motos) {
            if (mo.pause > 0) { mo.pause -= dt; if (mo.pause <= 0) { const dep = mo.arrivee; void itineraire(dep, hasard(LIEUX)).then((t) => { mo.trajet = t; mo.d = 0; mo.arrivee = t.coords[t.coords.length - 1]!; }); mo.pause = -1; } continue; }
            if (mo.pause < 0) continue; // nouvel itinéraire en route
            mo.d += VITESSE * dt;
            if (mo.d >= mo.trajet.total) { mo.d = mo.trajet.total; mo.pause = 1.6; eclats.push({ at: mo.arrivee, debut: now, sorte: 'livre' }); compteur.livrees++; }
          }
          if (Math.random() < dt * 0.9) { eclats.push({ at: hasard(BOUTIQUES), debut: now, sorte: 'commande' }); compteur.commandes++; }
        }
        for (let i = eclats.length - 1; i >= 0; i--) if (now - eclats[i]!.debut > 1800) eclats.splice(i, 1);
        (mp.getSource('motos') as GeoJSONSource).setData({ type: 'FeatureCollection', features: motos.filter((x) => x.pause >= 0).map((x) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: pointA(x.trajet, x.d) } })) });
        (mp.getSource('traines') as GeoJSONSource).setData({ type: 'FeatureCollection', features: motos.filter((x) => x.pause === 0 && x.d > 30).map((x) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: morceau(x.trajet, Math.max(0, x.d - TRAINEE), x.d) } })) });
        (mp.getSource('eclats') as GeoJSONSource).setData({ type: 'FeatureCollection', features: eclats.map((x) => ({ type: 'Feature', properties: { t: (now - x.debut) / 1800, sorte: x.sorte }, geometry: { type: 'Point', coordinates: x.at } })) });
        // 4. Survol : la caméra tourne lentement autour du centre.
        if (e.survol && !mp.isMoving()) mp.setBearing(mp.getBearing() + dt * 2.2);
        if (Math.floor(now / 500) !== Math.floor((now - dt * 1000) / 500)) setStats({ route: motos.filter((x) => x.pause === 0).length, commandes: compteur.commandes, livrees: compteur.livrees });
      };
      raf = requestAnimationFrame(boucle);
    })();
    return () => { fini = true; cancelAnimationFrame(raf); carte.current?.remove(); carte.current = null; };
  }, []);

  useEffect(() => { if (mode === 'cycle') etat.current.cycle0 = performance.now(); }, [mode]);
  useEffect(() => {
    const mp = carte.current; if (!mp || !pret) return;
    mp.setRain(pluie ? { density: 0.55, intensity: 1, color: '#a8b8d8', opacity: 0.6, 'center-thinning': 0.4, direction: [0, 70], 'droplet-size': [2.6, 18], 'distortion-strength': 0.6, vignette: 0.4 } : undefined);
  }, [pluie, pret]);
  // « Survol » retouché après une interaction : la caméra se réincline (pas au chargement, pour ne pas couper l'entrée).
  const premierSurvol = useRef(true);
  useEffect(() => {
    if (premierSurvol.current) { premierSurvol.current = false; return; }
    const mp = carte.current; if (mp && pret && survol) mp.easeTo({ pitch: 64, zoom: Math.max(mp.getZoom(), 15), duration: 1200 });
  }, [survol]); // eslint-disable-line react-hooks/exhaustive-deps

  const hh = `${String(Math.floor(heure)).padStart(2, '0')} h ${String(Math.floor((heure % 1) * 60)).padStart(2, '0')}`;
  const puce = (on: boolean) => `h-9 shrink-0 rounded-full px-3.5 text-[12.5px] font-extrabold backdrop-blur ${on ? 'bg-lime text-ink' : 'bg-[#0b1020]/70 text-white border border-white/15'}`;
  return (
    <main className="fixed inset-0 bg-[#0b1020]">
      {/* Cadre séparé : la feuille de style de Mapbox impose `position: relative` au conteneur de la carte. */}
      <div className="absolute inset-0"><div ref={box} className="h-full w-full" /></div>
      {!TOKEN && <p className="absolute inset-x-0 top-1/2 text-center text-white">Carte indisponible (jeton Mapbox absent).</p>}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 px-3.5 pt-[max(14px,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b1020]/70 px-4 py-2.5 text-white backdrop-blur">
          <span className="flex flex-col"><span className="font-display text-[17px] font-semibold">Conakry <span className="text-lime">vivante</span></span><span className="text-[11.5px] font-bold text-white/60">Labo Hailand · motos et commandes simulées</span></span>
          <span className="text-right font-display text-[20px] font-semibold tabular-nums">{hh}</span>
        </div>
        <div className="pointer-events-auto flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button type="button" onClick={() => setMode('reel')} className={puce(mode === 'reel')}>Heure réelle</button>
          <button type="button" onClick={() => setMode('cycle')} className={puce(mode === 'cycle')}>24 h en 1 min</button>
          {CYCLE.map((a) => <button key={a} type="button" onClick={() => setMode(a)} className={puce(mode === a)}>{NOMS[a]}</button>)}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 px-3.5 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-[#0b1020]/70 p-2.5 text-center text-white backdrop-blur">
          <span className="flex flex-col"><span className="font-display text-[20px] font-semibold text-lime">{stats.route}</span><span className="text-[11px] font-bold text-white/60">motos en route</span></span>
          <span className="flex flex-col"><span className="font-display text-[20px] font-semibold text-amber">{stats.commandes}</span><span className="text-[11px] font-bold text-white/60">commandes</span></span>
          <span className="flex flex-col"><span className="font-display text-[20px] font-semibold text-lime">{stats.livrees}</span><span className="text-[11px] font-bold text-white/60">livrées</span></span>
        </div>
        <div className="pointer-events-auto flex justify-center gap-1.5">
          <button type="button" onClick={() => setPluie(!pluie)} className={puce(pluie)}>Pluie</button>
          <button type="button" onClick={() => setVie(!vie)} className={puce(vie)}>Vie de la ville</button>
          <button type="button" onClick={() => setSurvol(!survol)} className={puce(survol)}>Survol</button>
        </div>
      </div>
    </main>
  );
}

/** Heure décimale à Conakry (UTC+0, pas d'heure d'été). */
function heureConakry(): number { const d = new Date(); return d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600; }
