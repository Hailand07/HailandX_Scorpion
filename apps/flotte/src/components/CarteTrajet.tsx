'use client';
import { useEffect, useMemo, useState } from 'react';
import { directionsUrl, haversine, meters, minutes, profileOf, type LngLat, type Route } from '@/lib/nav';
import { NUIT } from '@/lib/hailandNuit';
import { FlotteMap, hasMap, type Line, type Pin, type View } from './FlotteMap';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

/**
 * Petite carte d'un trajet (refonte, lot L5) : la position du livreur, l'arrêt à atteindre (R ambre ou D citron) et l'itinéraire
 * par les routes, avec distance et durée. Pour les retours de produits ; sans carte, seulement la distance à vol d'oiseau.
 */
export function CarteTrajet({ me, cible, lettre, nom, vehicule }: { me: LngLat | null; cible: LngLat | null; lettre: 'R' | 'D'; nom?: string; vehicule?: string | null }) {
  const [route, setRoute] = useState<Route | null>(null);
  const [depart, setDepart] = useState<LngLat | null>(null);
  useEffect(() => {
    if (!me || !cible || !TOKEN) return;
    if (depart && haversine(depart, me) < 300) return;
    setDepart(me);
    const ctrl = new AbortController();
    fetch(directionsUrl([me, cible], profileOf(vehicule), TOKEN), { signal: ctrl.signal }).then((x) => x.json()).then((j: { routes?: Route[] }) => setRoute(j.routes?.[0] ?? null)).catch(() => undefined);
    return () => ctrl.abort();
  }, [me?.[0], me?.[1], cible?.[0], cible?.[1], vehicule]); // eslint-disable-line react-hooks/exhaustive-deps
  const couleur = lettre === 'R' ? NUIT.retrait : NUIT.itineraire;
  const pins: Pin[] = useMemo(() => [
    ...(cible ? [{ id: lettre, kind: lettre === 'R' ? 'pickup' as const : 'dropoff' as const, at: cible, label: nom }] : []),
    ...(me ? [{ id: 'me', kind: 'me' as const, at: me }] : []),
  ], [cible?.[0], cible?.[1], me?.[0], me?.[1], lettre, nom]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines: Line[] = useMemo(() => (route ? [{ id: 't', coords: route.geometry.coordinates, color: couleur, glow: true, width: 5 }] : me && cible ? [{ id: 't', coords: [me, cible], color: couleur, dashed: true, width: 3 }] : []), [route, me !== null, cible?.[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  const view: View | null = useMemo(() => {
    const pts = [me, cible].filter((x): x is LngLat => x !== null);
    return pts.length ? { mode: 'fit', points: pts, padding: { top: 40, bottom: 40, left: 40, right: 40 } } : null;
  }, [me !== null, cible?.[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  const dist = me && cible ? haversine(me, cible) : null;
  return (
    <div className="flex flex-col gap-1.5">
      {hasMap && <div className="relative h-[200px] overflow-hidden rounded-[20px] bg-night [&_.mapboxgl-ctrl-bottom-left]:origin-bottom-left [&_.mapboxgl-ctrl-bottom-left]:scale-[0.6] [&_.mapboxgl-ctrl-bottom-left]:opacity-70"><FlotteMap className="absolute inset-0" pins={pins} lines={lines} view={view} /></div>}
      <span className="text-[13px] font-bold text-night-muted">{route ? `${meters(route.distance)} · ≈ ${minutes(route.duration)} jusqu’à ${nom ?? 'l’arrêt'}` : dist !== null ? `À ${meters(dist)} de ${nom ?? 'l’arrêt'}` : 'Recherche de votre position…'}</span>
    </div>
  );
}
