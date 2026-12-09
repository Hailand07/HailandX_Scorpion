'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { aRecalculer, browserClient, couper, flecheLivreur, relancerSms, secondesRestantes, ligneJusquaPorte, lireCheminPorte, texteCheminPorte, type CheminPorte } from '@hailandx/kit';
import { carteDuMoment, installerBatiments3d, logementsDepuisFiche, NUIT, poserBatiments3d } from '@hailandx/ui';
import { arriveeTexte, distanceM } from '@hailandx/commerce';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
type LngLat = [number, number];
interface Itineraire { coords: LngLat[]; distance_m: number; duree_s: number; le?: string }
interface Tracking { status: string; shop_lng: number | null; shop_lat: number | null; dest_lng: number | null; dest_lat: number | null; courier_lng: number | null; courier_lat: number | null; courier_seen_at: string | null; itineraire?: Itineraire | null;
  /** §107 : contours de la boutique et du bâtiment du client (avec le nombre d'étages), dessinés en 3D. */
  shop_contour?: { type: string; coordinates?: unknown; niveaux?: number } | null; dest_contour?: { type: string; coordinates?: unknown; niveaux?: number } | null;
  /** §110 : étage et porte de l'adresse, fiche du lieu approuvée — pour allumer l'appartement de l'acheteur. */
  dest_floor?: string | null; dest_door?: string | null; dest_fiche?: unknown }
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
  // §107 : flèche vert citron cerclée de noir, lisible sur la carte « Papier » comme sur la carte « Nuit ».
  el.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" style="filter:drop-shadow(0 0 6px rgba(200,242,90,.7))"><path d="M12 2 20 21 12 16.5 4 21z" fill="#c8f25a" stroke="#12141c" stroke-width="1.4" stroke-linejoin="round"/></svg>';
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
export function TrackingMap({ parcelId, onStatut }: { parcelId: string; onStatut?: (statut: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<import('mapbox-gl').Map | null>(null);
  const mb = useRef<typeof import('mapbox-gl').default | null>(null);
  const marks = useRef<Record<string, import('mapbox-gl').Marker>>({});
  const etiquettes = useRef<Map<string, { m: import('mapbox-gl').Marker; cle: string }>>(new Map());
  // §107 : « Papier » le jour, « Nuit » le soir (heure de Conakry), choisi à l'ouverture.
  const moment = useRef(carteDuMoment());
  const prec = useRef<LngLat | null>(null);
  const fitted = useRef(false);
  const [t, setT] = useState<Tracking | null>(null);
  const [route, setRoute] = useState<LngLat[] | null>(null);
  // Durée et longueur de l'itinéraire affiché (heure d'arrivée calculée sur le vrai trajet restant).
  const [routeInfo, setRouteInfo] = useState<{ duree_s: number; distance_m: number } | null>(null);
  const [direct, setDirect] = useState(false);
  const [pret, setPret] = useState(false);
  // DK3 (§104.6) : chemin certifié dans HailandMap jusqu'à la porte, en pointillé après l'itinéraire.
  const [chemin, setChemin] = useState<CheminPorte | null>(null);
  useEffect(() => { const sb = browserClient(); if (sb) void lireCheminPorte(sb, parcelId).then(setChemin); }, [parcelId]);
  const [failed, setFailed] = useState(false);

  const poll = useCallback(async () => {
    const sb = browserClient(); if (!sb) return;
    // §106.2 : lecture avec l'itinéraire exact publié par le livreur ; l'ancienne lecture reste en secours.
    const s = await sb.rpc('fn_parcel_suivi', { p_parcel: parcelId });
    if (!s.error) { if (s.data) setT(s.data as Tracking); }
    else {
      const { data } = await sb.rpc('fn_parcel_tracking', { p_parcel: parcelId });
      const r = (data as Tracking[] | null)?.[0]; if (r) setT(r);
    }
    // SMS de livraison en attente (§72) : envoyés aussi depuis le suivi, au cas où la Flotte n'aurait pas pu les demander.
    relancerSms();
  }, [parcelId]);
  // Toutes les 3 s quand la page est à l'écran (le livreur envoie sa position toutes les 3 s), 15 s sinon, et tout de suite au retour.
  useEffect(() => {
    let i: ReturnType<typeof setInterval>;
    // En direct (canal temps réel ouvert), la lecture ne sert plus que de filet de sécurité : toutes les 15 s.
    const regler = () => { clearInterval(i); i = setInterval(poll, document.visibilityState === 'visible' && !direct ? 3_000 : 15_000); if (document.visibilityState === 'visible') void poll(); };
    void poll(); regler();
    document.addEventListener('visibilitychange', regler);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', regler); };
  }, [poll, direct]);
  // §106.2 : canal temps réel privé du colis (seul l'acheteur l'écoute). La position arrive dès que le livreur bouge (moins d'une
  // seconde) ; un nouvel itinéraire ou un changement d'étape (mission rendue, remise) déclenche une relecture immédiate.
  useEffect(() => {
    const sb = browserClient(); if (!sb) return;
    const ch = sb.channel(`suivi:${parcelId}`, { config: { private: true } })
      .on('broadcast', { event: 'position' }, ({ payload }) => {
        const p = payload as { lng?: number; lat?: number };
        if (typeof p.lng !== 'number' || typeof p.lat !== 'number') return;
        setT((x) => (x && x.status === 'retire' ? { ...x, courier_lng: p.lng!, courier_lat: p.lat!, courier_seen_at: new Date().toISOString() } : x));
      })
      .on('broadcast', { event: 'itineraire' }, () => void poll())
      .on('broadcast', { event: 'statut' }, () => void poll())
      .subscribe((etat) => setDirect(etat === 'SUBSCRIBED'));
    return () => { void sb.removeChannel(ch); };
  }, [parcelId, poll]);
  // Le colis change d'étape (mission rendue, annulée, remise) : la page de la commande se met à jour tout de suite.
  const statutVu = useRef<string | null>(null);
  useEffect(() => {
    if (!t) return;
    if (statutVu.current && statutVu.current !== t.status) onStatut?.(t.status);
    statutVu.current = t.status;
  }, [t?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!TOKEN || !box.current) return;
    let cancelled = false, secours = false;
    (async () => {
      const m = (await import('mapbox-gl')).default;
      await import('mapbox-gl/dist/mapbox-gl.css');
      if (cancelled || !box.current) return;
      m.accessToken = TOKEN; mb.current = m;
      const mp = new m.Map({ container: box.current, style: moment.current.style, center: [-13.6773, 9.537], zoom: 12, attributionControl: false, pitchWithRotate: false });
      mp.addControl(new m.AttributionControl({ compact: true }));
      mp.on('style.load', () => {
        if (mp.getSource('hx-route')) return;
        installerBatiments3d(mp, undefined, 'verre', moment.current.jour ? 'papier' : 'nuit');
        mp.addSource('hx-route', { type: 'geojson', data: EMPTY });
        mp.addLayer({ id: 'hx-route-glow', type: 'line', source: 'hx-route', filter: ['==', ['get', 'reste'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NUIT.itineraire, 'line-width': 18, 'line-blur': 9, 'line-opacity': 0.4 } });
        mp.addLayer({ id: 'hx-route-bord', type: 'line', source: 'hx-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': moment.current.halo, 'line-width': 9, 'line-opacity': 0.7 } });
        mp.addLayer({ id: 'hx-route', type: 'line', source: 'hx-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['get', 'reste'], NUIT.itineraire, moment.current.parcouru], 'line-width': 5 } });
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
    const etiquettesNow = etiquettes.current;
    return () => { cancelled = true; map.current?.remove(); map.current = null; marks.current = {}; etiquettesNow.clear(); fitted.current = false; };
  }, []);

  // Itinéraire (demande du fondateur, 2026-12-08) : le même que celui du livreur — depuis SA position jusqu'au client, recalculé dès
  // qu'il s'en écarte (autre chemin, au plus toutes les 8 s). Avant le retrait (pas encore de position) : de la boutique au client.
  const enRoute = t?.status === 'retire' || t?.status === 'accepte';
  const pos: LngLat | null = t && t.status === 'retire' && t.courier_lng != null && t.courier_lat != null ? [t.courier_lng, t.courier_lat] : null;
  const dernierCalcul = useRef(0);
  const enCours = useRef(false);
  const depuisLivreur = useRef(false);
  // Itinéraire exact publié par le livreur (§106.2) : affiché tel quel, sans recalcul.
  const publie = t?.itineraire ?? null;
  useEffect(() => {
    if (publie) { setRoute(publie.coords); setRouteInfo({ duree_s: publie.duree_s, distance_m: publie.distance_m }); depuisLivreur.current = true; }
  }, [publie?.le, publie?.coords.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!TOKEN || !t || t.dest_lng == null || t.dest_lat == null) return;
    if (!enRoute) { setRoute(null); setRouteInfo(null); depuisLivreur.current = false; return; }
    if (publie) return;
    const depart: LngLat | null = pos ?? (t.shop_lng != null && t.shop_lat != null ? [t.shop_lng, t.shop_lat] : null);
    if (!depart || enCours.current) return;
    const doitCalculer = !route || (pos ? aRecalculer(route, pos) && Date.now() - dernierCalcul.current > 8000 : false) || Boolean(pos && !depuisLivreur.current);
    if (!doitCalculer) return;
    enCours.current = true; dernierCalcul.current = Date.now(); depuisLivreur.current = Boolean(pos);
    const cle = `${depart[0]},${depart[1]};${t.dest_lng},${t.dest_lat}`;
    fetch(`https://api.mapbox.com/directions/v5/mapbox/driving/${cle}?geometries=geojson&overview=full&access_token=${TOKEN}`)
      .then((r) => r.json()).then((j: { routes?: { geometry: { coordinates: LngLat[] }; duration: number; distance: number }[] }) => { const r0 = j.routes?.[0]; if (r0) { setRoute(r0.geometry.coordinates); setRouteInfo({ duree_s: r0.duration, distance_m: r0.distance }); } })
      .catch(() => undefined).finally(() => { enCours.current = false; });
  }, [t, enRoute, pos?.[0], pos?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const mp = map.current, m = mb.current; if (!t || !mp || !m || !pret) return;
    const poser = (key: string, at: LngLat | null, el: () => HTMLElement) => {
      if (!at) { marks.current[key]?.remove(); delete marks.current[key]; return; }
      if (marks.current[key]) return key === 'livreur' ? glisser(marks.current[key]!, at) : void marks.current[key]!.setLngLat(at);
      marks.current[key] = new m.Marker(key === 'livreur' ? { element: el(), rotationAlignment: 'map' } : { element: el() }).setLngLat(at).addTo(mp);
    };
    const shop: LngLat | null = t.shop_lng != null && t.shop_lat != null ? [t.shop_lng, t.shop_lat] : null;
    const dest: LngLat | null = t.dest_lng != null && t.dest_lat != null ? [t.dest_lng, t.dest_lat] : null;
    const gps: LngLat | null = t.status === 'retire' && t.courier_lng != null && t.courier_lat != null ? [t.courier_lng, t.courier_lat] : null;
    poser('R', shop, () => repere('R'));
    poser('D', dest, () => repere('D'));
    // §107 : la boutique et le bâtiment du client en volume de verre (ambre, vert citron), quand leur contour est enregistré.
    poserBatiments3d(mp, m, [
      { id: 'boutique', contour: t.shop_contour, couleur: NUIT.retrait, actif: !enRoute || t.status === 'accepte' },
      // §110 : l'appartement de l'acheteur s'allume (étage et appartement relevés, sinon son étage).
      { id: 'client', contour: t.dest_contour, couleur: NUIT.depot, logements: logementsDepuisFiche(t.dest_fiche, t.dest_floor, t.dest_door) },
    ], etiquettes.current);
    // Flèche accrochée à l'itinéraire et tournée comme la route ; détachée hors route et au bout du trajet (dernier kilomètre).
    let pos: LngLat | null = null;
    if (gps) {
      const avant = prec.current;
      const capGps = avant && Math.hypot(gps[0] - avant[0], gps[1] - avant[1]) > 0.00003 ? cap(avant, gps) : dest ? cap(gps, dest) : 0;
      prec.current = gps;
      const f = flecheLivreur(route, gps, capGps);
      pos = f.at;
      poser('livreur', pos, livreur);
      marks.current.livreur?.setRotation(f.cap);
    } else poser('livreur', null, livreur);
    // Itinéraire : en citron ce qui reste, en gris ce que le livreur a déjà parcouru ; effacé dès que la mission n'est plus en cours.
    const src = mp.getSource('hx-route') as import('mapbox-gl').GeoJSONSource | undefined;
    if (route?.length && enRoute) {
      const { fait, reste } = pos ? couper(route, pos) : { fait: [] as LngLat[], reste: route };
      src?.setData({ type: 'FeatureCollection', features: [
        ...(fait.length > 1 ? [{ type: 'Feature' as const, properties: { reste: false }, geometry: { type: 'LineString' as const, coordinates: fait } }] : []),
        ...(reste.length > 1 ? [{ type: 'Feature' as const, properties: { reste: true }, geometry: { type: 'LineString' as const, coordinates: reste } }] : []),
      ] });
    } else src?.setData(EMPTY);
    const porte = enRoute ? ligneJusquaPorte(route?.length ? route[route.length - 1]! : null, chemin) : [];
    (mp.getSource('hx-porte') as import('mapbox-gl').GeoJSONSource | undefined)?.setData(porte.length > 1 ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: porte } } : EMPTY);
    if (!fitted.current) {
      const pts = [shop, dest, pos].filter((p): p is LngLat => p !== null);
      if (pts.length) { const b = new m.LngLatBounds(pts[0], pts[0]); pts.forEach((p) => b.extend(p)); mp.fitBounds(b, { padding: 40, maxZoom: 15.5, duration: 0, pitch: 40 }); fitted.current = true; }
    }
  }, [t, route, pret, chemin, enRoute]);

  if (!TOKEN || failed) return null;
  const seen = t?.courier_seen_at ? Math.max(0, Math.round((Date.now() - new Date(t.courier_seen_at).getTime()) / 60_000)) : null;
  // Distance et arrivée du livreur (§72), quand sa position est récente.
  // §106.2 : heure d'arrivée sur le vrai trajet restant (durée de l'itinéraire × part qui reste) ; à vol d'oiseau en secours.
  const posLivreur: LngLat | null = t && t.courier_lat != null && t.courier_lng != null ? [t.courier_lng, t.courier_lat] : null;
  const secondes = posLivreur && routeInfo ? secondesRestantes(route, routeInfo.duree_s, posLivreur) : null;
  const eta = secondes !== null
    ? (secondes < 90 ? 'Le livreur arrive dans un instant' : `Le livreur arrive vers ${new Date(Date.now() + secondes * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')} · dans ${Math.round(secondes / 60)} min`)
    : t && posLivreur && t.dest_lat != null && t.dest_lng != null ? arriveeTexte(distanceM({ lat: posLivreur[1], lng: posLivreur[0] }, { lat: t.dest_lat, lng: t.dest_lng })) : null;
  const fin = t && !enRoute ? (t.status === 'prepare' || t.status === 'mission_proposee' ? 'Le livreur a rendu la mission. Hailand cherche un autre livreur : le suivi reprend dès qu’il accepte.'
    : t.status === 'annule' ? 'Ce colis est annulé.' : t.status === 'remis' ? 'Colis remis.' : null) : null;
  return (
    <div className="flex flex-col gap-1.5">
      {fin && <p role="status" className="rounded-[14px] bg-amber-soft px-3.5 py-2.5 text-[13.5px] font-bold leading-snug text-[#6b5317]">{fin}</p>}
      {enRoute && eta && <p role="status" className="flex items-center gap-2 text-[14.5px] font-extrabold text-ok"><span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-ok" />{eta}</p>}
      <div ref={box} className={`h-[220px] w-full overflow-hidden rounded-[18px] ${moment.current.jour ? 'bg-[#e9e9e6]' : 'bg-night'}`} aria-label="Carte de suivi du colis : la boutique, chez vous, et le livreur" />
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] font-bold text-muted">
        <span className="flex items-center gap-1"><span className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#ffb547] text-[9px] font-extrabold text-ink">R</span>Boutique</span>
        <span className="flex items-center gap-1"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-lime text-[9px] font-extrabold text-ink">D</span>Chez vous</span>
        {chemin && <span className="flex items-center gap-1"><span aria-hidden="true" className="h-0 w-4 border-t-2 border-dashed border-ink" />{texteCheminPorte(chemin)}</span>}
        {t?.courier_lat != null && <span className="flex items-center gap-1 text-ink">{direct && <span aria-label="en direct" className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" />}<span aria-hidden="true" className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-night"><svg width="11" height="11" viewBox="0 0 24 24"><path d="M12 2 20 21 12 16.5 4 21z" fill="#c8f25a" /></svg></span>Livreur · {seen === null || seen < 1 ? 'à l’instant' : `il y a ${seen} min`}</span>}
      </p>
    </div>
  );
}
