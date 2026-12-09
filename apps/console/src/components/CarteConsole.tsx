'use client';
import { useEffect, useRef, useState } from 'react';
import { carteDuMoment, installerBatiments3d, poserBatiments3d, type Batiment3D } from '@hailandx/ui';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
export const carteDisponible = Boolean(TOKEN);

/** Un point de la carte : `id` est rendu à `onChoix` quand on le touche. */
export interface Point { id: string; lng: number; lat: number; couleur: string; rayon?: number; titre?: string; contour?: string }
/** Un tracé : `pointille` pour un trajet indicatif (retrait → dépôt), plein pour un trajet réellement parcouru. */
export interface Trace { id: string; coords: [number, number][]; couleur: string; largeur?: number; pointille?: boolean }

const vide: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const enPoints = (p: Point[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: p.filter((x) => Number.isFinite(x.lng) && Number.isFinite(x.lat)).map((x) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lng, x.lat] }, properties: { id: x.id, couleur: x.couleur, rayon: x.rayon ?? 6, titre: x.titre ?? '', contour: x.contour ?? '#ffffff' } })) });
const enTraces = (t: Trace[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: t.filter((x) => x.coords.length > 1).map((x) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: x.coords }, properties: { id: x.id, couleur: x.couleur, largeur: x.largeur ?? 3, pointille: Boolean(x.pointille) } })) });

/**
 * Carte de la Console (lots C11 et C12, `HAILANDX.md` §104.4) : cartes Hailand (§107) — « Papier » le jour, « Nuit » le soir —,
 * points (livreurs, boutiques, domiciles, retraits, dépôts) dessinés en couches GeoJSON — des milliers de points restent fluides —,
 * tracés pleins ou pointillés, et `batiments` : bâtiments enregistrés en 3D (verre lumineux, un trait par étage).
 * `cadrer` : clé qui, quand elle change, recadre la carte sur tous les points et tracés.
 */
export function CarteConsole({ points, traces = [], batiments = [], onChoix, cadrer, className = '' }: { points: Point[]; traces?: Trace[]; batiments?: Batiment3D[]; onChoix?: (id: string) => void; cadrer?: string; className?: string }) {
  const boite = useRef<HTMLDivElement>(null);
  const carte = useRef<import('mapbox-gl').Map | null>(null);
  const mb = useRef<typeof import('mapbox-gl').default | null>(null);
  const choix = useRef(onChoix); choix.current = onChoix;
  const [prete, setPrete] = useState(false);
  const [echec, setEchec] = useState(false);
  const moment = useRef(carteDuMoment());
  const etiquettes = useRef<Map<string, { m: import('mapbox-gl').Marker; cle: string }>>(new Map());

  useEffect(() => {
    if (!TOKEN || !boite.current) return;
    let annule = false;
    (async () => {
      const m = (await import('mapbox-gl')).default;
      await import('mapbox-gl/dist/mapbox-gl.css');
      if (annule || !boite.current) return;
      m.accessToken = TOKEN; mb.current = m;
      const c = new m.Map({ container: boite.current, style: moment.current.style, center: [-13.6773, 9.537], zoom: 11.5, attributionControl: false });
      c.addControl(new m.AttributionControl({ compact: true }), 'bottom-left');
      c.addControl(new m.NavigationControl({ showCompass: false }), 'top-right');
      c.on('load', () => {
        installerBatiments3d(c);
        c.addSource('traces', { type: 'geojson', data: vide });
        c.addLayer({ id: 'traces-pleins', type: 'line', source: 'traces', filter: ['!=', ['get', 'pointille'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'couleur'], 'line-width': ['get', 'largeur'], 'line-opacity': 0.9 } });
        c.addLayer({ id: 'traces-pointilles', type: 'line', source: 'traces', filter: ['==', ['get', 'pointille'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'couleur'], 'line-width': ['get', 'largeur'], 'line-dasharray': [0.5, 2] } });
        c.addSource('points', { type: 'geojson', data: vide });
        c.addLayer({ id: 'points', type: 'circle', source: 'points', paint: { 'circle-color': ['get', 'couleur'], 'circle-radius': ['get', 'rayon'], 'circle-stroke-color': ['get', 'contour'], 'circle-stroke-width': 2 } });
        c.addLayer({ id: 'points-titres', type: 'symbol', source: 'points', minzoom: 13, layout: { 'text-field': ['get', 'titre'], 'text-size': 12, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': moment.current.jour ? '#1b2033' : '#f2f2f2', 'text-halo-color': moment.current.jour ? '#ffffff' : '#121212', 'text-halo-width': 1.5 } });
        c.on('click', 'points', (e) => { const id = e.features?.[0]?.properties?.id; if (id) choix.current?.(String(id)); });
        c.on('mouseenter', 'points', () => { c.getCanvas().style.cursor = 'pointer'; });
        c.on('mouseleave', 'points', () => { c.getCanvas().style.cursor = ''; });
        setPrete(true);
      });
      c.on('error', (e) => { const s = (e.error as { status?: number } | undefined)?.status; if (s === 401 || s === 403) setEchec(true); });
      carte.current = c;
    })().catch(() => setEchec(true));
    const etiquettesNow = etiquettes.current;
    return () => { annule = true; carte.current?.remove(); carte.current = null; etiquettesNow.clear(); };
  }, []);

  useEffect(() => {
    const c = carte.current; if (!c || !prete) return;
    (c.getSource('points') as import('mapbox-gl').GeoJSONSource | undefined)?.setData(enPoints(points));
    (c.getSource('traces') as import('mapbox-gl').GeoJSONSource | undefined)?.setData(enTraces(traces));
    if (mb.current) poserBatiments3d(c, mb.current, batiments, etiquettes.current);
  }, [points, traces, batiments, prete]);

  useEffect(() => {
    const c = carte.current, m = mb.current; if (!c || !m || !prete || !cadrer) return;
    const tous: [number, number][] = [...points.map((p) => [p.lng, p.lat] as [number, number]), ...traces.flatMap((t) => t.coords)].filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    if (tous.length === 0) return;
    const b = new m.LngLatBounds(tous[0], tous[0]); for (const p of tous) b.extend(p);
    c.fitBounds(b, { padding: 60, maxZoom: 16, duration: 600 });
  }, [cadrer, prete]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!TOKEN || echec) return <div className={`flex items-center justify-center rounded-[16px] border border-line-soft bg-card p-6 text-center text-[13.5px] font-bold text-muted ${className}`}>Carte indisponible : la clé Mapbox de la Console ({TOKEN ? 'refusée' : 'NEXT_PUBLIC_MAPBOX_TOKEN absente'}). Les listes ci-dessous restent à jour.</div>;
  return <div ref={boite} className={`overflow-hidden rounded-[16px] border border-line-soft ${moment.current.jour ? 'bg-[#e9e9e6]' : 'bg-[#151515]'} ${className}`} />;
}
