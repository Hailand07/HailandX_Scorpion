'use client';
import { useSyncExternalStore } from 'react';

/**
 * Pastilles de la barre du bas (refonte, lot L2 — `FLOTTE_SPECIFICATIONS.md` §0.2) : nombre de missions disponibles et de retours.
 * Les pages qui lisent ces nombres les publient ici ; la barre les affiche sans refaire de requête.
 */
/** `cachee` : l'écran demande de cacher la barre (compte pas encore livreur, dossier en validation, compte suspendu). */
export interface Badges { missions: number; retours: number; cachee: boolean }

let etat: Badges = { missions: 0, retours: 0, cachee: false };
const abonnes = new Set<() => void>();

export function publierBadges(b: Partial<Badges>) {
  const suivant = { ...etat, ...b };
  if (suivant.missions === etat.missions && suivant.retours === etat.retours && suivant.cachee === etat.cachee) return;
  etat = suivant;
  abonnes.forEach((f) => f());
}

export function useBadges(): Badges {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, () => etat, () => etat);
}
