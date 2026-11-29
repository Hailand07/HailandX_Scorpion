'use client';
import { useEffect, useRef, useState } from 'react';
import { bearing, haversine } from './nav';
import { acceptFix, smoothFix, type Raw } from './fix';

/** Position du livreur. `heading` : cap donné par le GPS, sinon calculé d'après le déplacement (null à l'arrêt). */
export interface Fix { lat: number; lng: number; accuracy: number; heading: number | null; speed: number | null; at: number }

/**
 * Position du livreur en continu (haute précision). `error` explique un refus ou une indisponibilité.
 * Lot F (§73) : les mesures aberrantes (imprécises alors qu'une bonne est récente, sauts impossibles) sont écartées, et la position
 * est lissée à l'arrêt ou au pas : moins de « sauts » sur la carte, contrôle de l'adresse plus fiable à la remise.
 */
export function useGeo(active = true): { fix: Fix | null; error: string | null } {
  const [fix, setFix] = useState<Fix | null>(null);
  const [error, setError] = useState<string | null>(null);
  const id = useRef<number | null>(null);
  const moved = useRef<{ lng: number; lat: number; heading: number | null } | null>(null);
  const kept = useRef<Raw | null>(null);
  const rejected = useRef(0);
  useEffect(() => {
    if (!active) return;
    if (!navigator.geolocation) { setError('La localisation n’est pas disponible sur cet appareil.'); return; }
    id.current = navigator.geolocation.watchPosition(
      (p) => {
        setError(null);
        const raw: Raw = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, speed: p.coords.speed ?? null, at: Date.now() };
        // Trois refus de suite : c'est la mesure gardée qui était fausse (premier point en intérieur) ; on repart de la nouvelle.
        if (!acceptFix(kept.current, raw) && rejected.current < 2) { rejected.current += 1; return; }
        const restart = rejected.current >= 2 && !acceptFix(kept.current, raw);
        rejected.current = 0;
        const s = restart ? raw : smoothFix(kept.current, raw);
        kept.current = s;
        const here = { lng: s.lng, lat: s.lat };
        let heading = typeof p.coords.heading === 'number' && !Number.isNaN(p.coords.heading) && (p.coords.speed ?? 0) > 0.5 ? p.coords.heading : null;
        // Sans cap du GPS : celui du dernier déplacement d'au moins 8 m.
        const last = moved.current;
        if (heading === null && last && haversine([last.lng, last.lat], [here.lng, here.lat]) >= 8) heading = bearing([last.lng, last.lat], [here.lng, here.lat]);
        if (!last || haversine([last.lng, last.lat], [here.lng, here.lat]) >= 8) moved.current = { ...here, heading: heading ?? last?.heading ?? null };
        setFix({ ...here, accuracy: s.accuracy, heading: heading ?? moved.current?.heading ?? null, speed: p.coords.speed ?? null, at: Date.now() });
      },
      (e) => setError(e.code === 1 ? 'Localisation refusée : autorisez-la pour recevoir des missions et être guidé.' : 'Position introuvable pour l’instant.'),
      { enableHighAccuracy: true, maximumAge: 3_000, timeout: 20_000 },
    );
    return () => { if (id.current !== null) navigator.geolocation.clearWatch(id.current); kept.current = null; };
  }, [active]);
  return { fix, error };
}
