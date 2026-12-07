'use client';
import { useCallback, useEffect, useState } from 'react';
import { depuis, etatDe, type ErreurSb, type EtatChargement } from '@hailandx/kit';

/**
 * Suivi d'une lecture (lot V1, `HAILANDX.md` §104.5) : état du dernier chargement et heure de la dernière réussite.
 * `noter(erreur)` après chaque chargement ; `majLe` (« il y a 2 min ») se rafraîchit toute seule.
 */
export function useSuiviLecture() {
  const [etat, setEtat] = useState<EtatChargement>('chargement');
  const [reussi, setReussi] = useState<number | null>(null);
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => tic((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  const noter = useCallback((e: ErreurSb | null | undefined) => {
    const s = etatDe(e);
    setEtat(s);
    if (s === 'ok') setReussi(Date.now());
    return s === 'ok';
  }, []);
  return { etat, noter, majLe: depuis(reussi) };
}
