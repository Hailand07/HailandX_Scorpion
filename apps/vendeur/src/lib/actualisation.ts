'use client';
import { useEffect, useRef } from 'react';

/** Rythme commun des écrans de Vendeur (lot V5, `HAILANDX.md` §104.5). */
export const ACTUALISATION_MS = 15_000;

/**
 * Une seule règle d'actualisation pour tout Vendeur (avant : 10 s, 15 s, 30 s ou 60 s selon l'écran, même écran caché) :
 * tout de suite à l'ouverture, **dès le retour sur l'écran** et **au retour du réseau**, puis toutes les 15 s tant que l'écran est
 * visible ; rien quand l'écran est caché (économie de données et de batterie).
 */
export function useActualisation(charger: () => unknown, intervalle = ACTUALISATION_MS) {
  const ref = useRef(charger);
  ref.current = charger;
  useEffect(() => {
    const go = () => { if (document.visibilityState !== 'hidden') void ref.current(); };
    go();
    const t = setInterval(go, intervalle);
    document.addEventListener('visibilitychange', go);
    window.addEventListener('online', go);
    window.addEventListener('focus', go);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', go); window.removeEventListener('online', go); window.removeEventListener('focus', go); };
  }, [intervalle, charger]);
}
