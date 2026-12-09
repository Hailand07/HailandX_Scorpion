'use client';
import { useEffect, useRef, useState } from 'react';
import { anneaux, centreAnneau, installerBatiments3d, poserBatiments3d } from './batiments3d';
import { HAILAND_NUIT, NUIT } from './carteNuit';

type Contour = { type: string; coordinates?: unknown; niveaux?: number };

/** L'adresse a-t-elle un bâtiment à montrer en 3D (contour enregistré, niveau 2 ou 3) ? */
export const aUnBatiment3d = (contour: Contour | null | undefined, jeton: string) => Boolean(jeton) && anneaux(contour).length > 0;

/**
 * Vue « Bâtiment 3D » (§107 : 3ᵉ vue d'une adresse dans HailandX ; §108 : fiche de l'emplacement dans Flotte, demande du fondateur du 2026-12-08), après la vue du ciel et la façade : le bâtiment en 3D, volume de
 * verre vert citron (un trait par étage enregistré) au milieu de la ville en fil de fer, sur la carte « Nuit ». La caméra tourne
 * lentement autour (sauf si le téléphone demande moins d'animations). Chargée seulement quand la vue est à l'écran.
 */
export function Batiment3DVue({ contour, jeton, couleur = NUIT.depot, className = '' }: { contour: Contour; jeton: string; couleur?: string; className?: string }) {
  const boite = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = boite.current; if (!el) return;
    const o = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setVisible(true); o.disconnect(); } }, { threshold: 0.3 });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || !jeton || !boite.current) return;
    const a = anneaux(contour)[0]; if (!a) return;
    let annule = false, tour = 0;
    let carte: import('mapbox-gl').Map | null = null;
    const etiquettes = new Map<string, { m: import('mapbox-gl').Marker; cle: string }>();
    (async () => {
      const m = (await import('mapbox-gl')).default;
      // @ts-ignore — feuille de style sans types (les applications Next la déclarent, pas ce paquet seul).
      await import('mapbox-gl/dist/mapbox-gl.css');
      if (annule || !boite.current) return;
      m.accessToken = jeton;
      const c = centreAnneau(a);
      carte = new m.Map({ container: boite.current, style: HAILAND_NUIT, center: c, zoom: 17.6, pitch: 58, bearing: -25, interactive: false, attributionControl: false });
      carte.addControl(new m.AttributionControl({ compact: true }), 'bottom-right');
      carte.on('style.load', () => {
        if (!carte) return;
        installerBatiments3d(carte);
        poserBatiments3d(carte, m, [{ id: 'adresse', contour, couleur }], etiquettes);
        // Cadre le bâtiment, puis rotation lente (≈ 1 tour en 90 s).
        const b = new m.LngLatBounds(a[0]!, a[0]!); a.forEach((p) => b.extend(p));
        carte.fitBounds(b, { padding: 70, maxZoom: 18.3, pitch: 58, bearing: -25, duration: 0 });
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        let avant = performance.now();
        const tourner = (ms: number) => { if (!carte) return; carte.setBearing(carte.getBearing() + (ms - avant) * 0.004); avant = ms; tour = requestAnimationFrame(tourner); };
        tour = requestAnimationFrame(tourner);
      });
    })().catch(() => undefined);
    return () => { annule = true; cancelAnimationFrame(tour); etiquettes.clear(); carte?.remove(); carte = null; };
  }, [visible, contour, jeton, couleur]);
  return <div ref={boite} className={`bg-[#151515] ${className}`} role="img" aria-label="Le bâtiment de l’adresse en 3D" />;
}
