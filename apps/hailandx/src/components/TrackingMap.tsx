'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { browserClient, relancerSms, ligneJusquaPorte, lireCheminPorte, texteCheminPorte, type CheminPorte } from '@hailandx/kit';
import { HAILAND_NUIT, NUIT } from '@hailandx/ui';
import { arriveeTexte, distanceM } from '@hailandx/commerce';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
type LngLat = [number, number];
interface Tracking { status: string; shop_lng: number | null; shop_lat: number | null; dest_lng: number | null; dest_lat: number | null; courier_lng: number | null; courier_lat: number | null; courier_seen_at: string | null }
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Repères au design de Flotte : R (retrait, la boutique), D (dépôt, chez le client), petite flèche blanche du livreur (§98). */
function repere(kind: 'R' | 'D'): HTMLElement {
  const el = document.createElement('div');
  const d = kind === 'D';
  el.setAttribute('aria-label', d ? 'Votre adresse' : 'La boutique');
  el.style.cssText = `width:28px;height:28px;border-radius:${d ? '14px' : '8px'};background:${d ? NUIT.depot : NUIT.retrait};color:#12141c;font:800 13px Manrope,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.45);border:2px solid #12141c`;
  el.textContent = kind;
  return el;
}
function livreur(): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute('aria-label', 'Le livreur');
  el.style.cssText = 'width:30px;height:30px;display:flex;align-items:center;justify-content:center;pointer-events:none';
  el.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" style="filter:drop-shadow(0 1px 3px rgba(0,0,0,.7))"><path d="M12 2 20 21 12 16.5 4 21z" fill="#fff"/></svg>';
  return el;
}
/** Cap (degrés) d'un point vers un autre. */
function cap(a: LngLat, b: LngLat): number {
  const r = Math.PI / 180, y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r);
  const x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
/** Glisse doucement un repère vers sa nouvelle position (comme dans Flotte). */
function glisser(mk: import('mapbox-gl').Marker, to: LngLat, ms = 900) {
  const from = mk.getLngLat(), t0 = performance.now();
  const pas = (t: number) => {
    const k = Math.min(1, (t - t0) / ms), e = k * (2 - k);
    mk.setLngLat([from.lng + (to[0] - from.lng) * e, from.lat + (to[1] - from.lat) * e]);
    if (k < 1) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}

/**
 * Carte de suivi du colis (même taille et même place qu'avant, §97 : design de la carte « Hailand Nuit » de Flotte, demande du
 * fondateur) : R = la boutique d'où part le livreur, D = chez le client, l'itinéraire tracé en citron entre les deux, et la flèche
 * du livreur en direct quand il a le colis (position de moins de 10 minutes) ; la partie déjà parcourue passe en gris.
 */
export function TrackingMap({ parcelId }: { parcelId: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<import('mapbox-gl').Map | null>(null);
  const mb = useRef<typeof import('mapbox-gl').default | null>(null);
  const marks = useRef<Record<string, import('mapbox-gl').Marker>>({});
  const prec = useRef<LngLat | null>(null);
  const fitted = useRef(false);
  const [t, setT] = useState<Tracking | null>(null);
  const [route, setRoute] = useState<LngLat[] | null>(null);
  const [pret, setPret] = useState(false);
  // DK3 (§104.6) : chemin certifié dans HailandMap jusqu'à la porte, en pointillé après l'itinéraire.
  const [chemin, setChemin] = useState<CheminPorte | null>(null);
  useEffect(() => { const sb = browserClient(); if (sb) void lireCheminPorte(sb, parcelId).then(setChemin); }, [parcelId]);
  const [failed, setFailed] = useState(false);

  const poll = useCallback(async () => {
    const sb = browserClient(); if (!sb) return;
    const { data } = await sb.rpc('fn_parcel_tracking', { p_parcel: parcelId });
    const r = (data as Tracking[] | null)?.[0]; if (r) setT(r);
    // SMS de livraison en attente (§72) : envoyés aussi depuis le suivi, au cas où la Flotte n'aurait pas pu les demander.
    relancerSms();
  }, [parcelId]);
  useEffect(() => { void poll(); const i = setInterval(poll, 10_000); return () => clearInterval(i); }, [poll]);

  useEffect(() => {
    if (!TOKEN || !box.current) return;
    let cancelled = false, secours = false;
    (async () => {
      const m = (await import('mapbox-gl')).default;
      await import('mapbox-gl/dist/mapbox-gl.css');
      if (cancelled || !box.current) return;
      m.accessToken = TOKEN; mb.current = m;
      const mp = new m.Map({ container: box.current, style: HAILAND_NUIT, center: [-13.6773, 9.537], zoom: 12, attributionControl: false, pitchWithRotate: false });
      mp.addControl(new m.AttributionControl({ compact: true }));
      mp.on('style.load', () => {
        if (mp.getSource('hx-route')) return;
        mp.addSource('hx-route', { type: 'geojson', data: EMPTY });
        mp.addLayer({ id: 'hx-route-glow', type: 'line', source: 'hx-route', filter: ['==', ['get', 'reste'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.itineraire, 'line-width': 18, 'line-blur': 9, 'line-opacity': 0.4 } });
        mp.addLayer({ id: 'hx-route-bord', type: 'line', source: 'hx-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.halo, 'line-width': 9, 'line-opacity': 0.7 } });
        mp.addLayer({ id: 'hx-route', type: 'line', source: 'hx-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['get', 'reste'], NUIT.itineraire, NUIT.parcouru], 'line-width': 5 } });
        mp.addSource('hx-porte', { type: 'geojson', data: EMPTY });
        mp.addLayer({ id: 'hx-porte', type: 'line', source: 'hx-porte', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 3.5, 'line-dasharray': [0.1, 2] } });
        setPret(false); setPret(true);
      });
      // Carte Hailand Nuit inaccessible : style sombre de Mapbox (une fois), comme dans Flotte.
      mp.on('error', (e) => {
        const status = (e.error as { status?: number } | undefined)?.status;
        if (!secours && (status === 401 || status === 403 || status === 404)) { secours = true; mp.setStyle('mapbox://styles/mapbox/dark-v11'); return; }
        if (secours && !mp.isStyleLoaded()) setFailed(true);
      });
      map.current = mp;
    })().catch(() => setFailed(true));
    return () => { cancelled = true; map.current?.remove(); map.current = null; marks.current = {}; fitted.current = false; };
  }, []);

  // Itinéraire de la boutique jusqu'au client (une fois les deux adresses connues).
  const cle = t && t.shop_lng != null && t.dest_lng != null ? `${t.shop_lng},${t.shop_lat};${t.dest_lng},${t.dest_lat}` : '';
  useEffect(() => {
    if (!cle || !TOKEN) return;
    const ctrl = new AbortController();
    fetch(`https://api.mapbox.com/directions/v5/mapbox/driving/${cle}?geometries=geojson&overview=full&access_token=${TOKEN}`, { signal: ctrl.signal })
      .then((r) => r.json()).then((j: { routes?: { geometry: { coordinates: LngLat[] } }[] }) => setRoute(j.routes?.[0]?.geometry.coordinates ?? null)).catch(() => undefined);
    return () => ctrl.abort();
  }, [cle]);

  useEffect(() => {
    const mp = map.current, m = mb.current; if (!t || !mp || !m || !pret) return;
    const poser = (key: string, at: LngLat | null, el: () => HTMLElement) => {
      if (!at) { marks.current[key]?.remove(); delete marks.current[key]; return; }
      if (marks.current[key]) return key === 'livreur' ? glisser(marks.current[key]!, at) : void marks.current[key]!.setLngLat(at);
      marks.current[key] = new m.Marker(key === 'livreur' ? { element: el(), rotationAlignment: 'map' } : { element: el() }).setLngLat(at).addTo(mp);
    };
    const shop: LngLat | null = t.shop_lng != null && t.shop_lat != null ? [t.shop_lng, t.shop_lat] : null;
    const dest: LngLat | null = t.dest_lng != null && t.dest_lat != null ? [t.dest_lng, t.dest_lat] : null;
    const pos: LngLat | null = t.courier_lng != null && t.courier_lat != null ? [t.courier_lng, t.courier_lat] : null;
    poser('R', shop, () => repere('R'));
    poser('D', dest, () => repere('D'));
    poser('livreur', pos, livreur);
    if (pos && marks.current.livreur) {
      const avant = prec.current;
      const versOu = avant && Math.hypot(pos[0] - avant[0], pos[1] - avant[1]) > 0.00003 ? cap(avant, pos) : dest ? cap(pos, dest) : 0;
      marks.current.livreur.setRotation(versOu);
      prec.current = pos;
    }
    // Itinéraire : en citron ce qui reste, en gris ce que le livreur a déjà parcouru.
    if (route?.length) {
      let i = 0;
      if (pos) route.forEach((c, k) => { if (Math.hypot(c[0] - pos[0], c[1] - pos[1]) < Math.hypot(route[i]![0] - pos[0], route[i]![1] - pos[1])) i = k; });
      const fait = route.slice(0, i + 1), reste = route.slice(i);
      (mp.getSource('hx-route') as import('mapbox-gl').GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: [
        ...(fait.length > 1 ? [{ type: 'Feature' as const, properties: { reste: false }, geometry: { type: 'LineString' as const, coordinates: fait } }] : []),
        ...(reste.length > 1 ? [{ type: 'Feature' as const, properties: { reste: true }, geometry: { type: 'LineString' as const, coordinates: reste } }] : []),
      ] });
    }
    const porte = ligneJusquaPorte(route?.length ? route[route.length - 1]! : null, chemin);
    (mp.getSource('hx-porte') as import('mapbox-gl').GeoJSONSource | undefined)?.setData(porte.length > 1 ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: porte } } : EMPTY);
    if (!fitted.current) {
      const pts = [shop, dest, pos].filter((p): p is LngLat => p !== null);
      if (pts.length) { const b = new m.LngLatBounds(pts[0], pts[0]); pts.forEach((p) => b.extend(p)); mp.fitBounds(b, { padding: 40, maxZoom: 15, duration: 0 }); fitted.current = true; }
    }
  }, [t, route, pret, chemin]);

  if (!TOKEN || failed) return null;
  const seen = t?.courier_seen_at ? Math.max(0, Math.round((Date.now() - new Date(t.courier_seen_at).getTime()) / 60_000)) : null;
  // Distance et arrivée du livreur (§72), quand sa position est récente.
  const eta = t && t.courier_lat != null && t.courier_lng != null && t.dest_lat != null && t.dest_lng != null
    ? arriveeTexte(distanceM({ lat: t.courier_lat, lng: t.courier_lng }, { lat: t.dest_lat, lng: t.dest_lng })) : null;
  return (
    <div className="flex flex-col gap-1.5">
      {eta && <p role="status" className="flex items-center gap-2 text-[14.5px] font-extrabold text-ok"><span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-ok" />{eta}</p>}
      <div ref={box} className="h-[220px] w-full overflow-hidden rounded-[18px] bg-night" aria-label="Carte de suivi du colis : la boutique, chez vous, et le livreur" />
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] font-bold text-muted">
        <span className="flex items-center gap-1"><span className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#ffb547] text-[9px] font-extrabold text-ink">R</span>Boutique</span>
        <span className="flex items-center gap-1"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-lime text-[9px] font-extrabold text-ink">D</span>Chez vous</span>
        {chemin && <span className="flex items-center gap-1"><span aria-hidden="true" className="h-0 w-4 border-t-2 border-dashed border-ink" />{texteCheminPorte(chemin)}</span>}
        {t?.courier_lat != null && <span className="flex items-center gap-1 text-ink"><span aria-hidden="true" className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-night"><svg width="11" height="11" viewBox="0 0 24 24"><path d="M12 2 20 21 12 16.5 4 21z" fill="#fff" /></svg></span>Livreur · {seen === null || seen < 1 ? 'à l’instant' : `il y a ${seen} min`}</span>}
      </p>
    </div>
  );
}
