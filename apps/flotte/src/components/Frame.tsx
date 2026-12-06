'use client';
import { useEffect, useState } from 'react';
import { AppMark } from '@hailandx/ui';

/**
 * Cadre commun des écrans de Flotte (maquettes v5 F1–F8 et P).
 * Téléphone : carte plein écran, barre flottante en haut, panneau qui monte du bas.
 * Ordinateur (≥ 1024 px, jamais utilisé pour une mission mais doit rester propre) : panneau fixe à gauche, carte à droite.
 */
export const PANEL_W = 420;
export const MAP_AREA = 'absolute inset-0 lg:left-[420px]';
export const TOP_BAR = 'absolute inset-x-0 top-0 z-20 mx-auto flex max-w-md flex-col gap-2 px-3.5 pt-[max(14px,env(safe-area-inset-top))] lg:left-[420px] lg:max-w-lg';
export const SHEET = 'absolute inset-x-0 bottom-0 z-20 mx-auto flex max-h-[64dvh] max-w-md flex-col gap-3.5 overflow-y-auto rounded-t-[28px] border-t border-night-line bg-night-card px-[18px] pb-[max(22px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-14px_34px_rgba(0,0,0,.5)] lg:inset-y-0 lg:right-auto lg:mx-0 lg:w-[420px] lg:max-w-none lg:max-h-none lg:rounded-none lg:border-r lg:border-t-0 lg:px-6 lg:pt-6 lg:shadow-none';
export const CTA = 'flex h-14 w-full shrink-0 items-center justify-center gap-2.5 rounded-[18px] bg-lime text-[16px] font-extrabold text-ink disabled:opacity-40';
export const GHOST = 'flex h-14 w-full shrink-0 items-center justify-center gap-2.5 rounded-[18px] border border-night-line bg-night text-[15px] font-extrabold disabled:opacity-40';
export const FLOAT_BTN = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-night-line bg-night-card/95 shadow-[0_6px_18px_rgba(0,0,0,.35)]';
export const CARD = 'rounded-[18px] border border-night-line bg-night';
export const WARN = 'flex items-center gap-2.5 rounded-2xl border border-[#4a3f17] bg-[#2a2412] px-3.5 py-3 text-[13px] font-bold text-[#f3dc8a]';

/** Vrai sur grand écran : le panneau est à gauche, il ne masque plus le bas de la carte. */
export function useWide(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia('(min-width: 1024px)');
    const on = () => setWide(q.matches);
    on(); q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return wide;
}

/** Poignée du panneau (téléphone) et en-tête du panneau (ordinateur). */
export function SheetHead() {
  return (
    <>
      <span aria-hidden="true" className="mx-auto mb-0.5 h-1 w-10 shrink-0 rounded-full bg-[#39415e] lg:hidden" />
      <span className="hidden items-center gap-3 pb-2 lg:flex"><AppMark app="flotte" size={40} /><span className="font-display text-[18px] font-semibold">Hailand <span className="text-lime">Flotte</span></span></span>
    </>
  );
}

export function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <span className={`flex min-w-0 flex-1 flex-col gap-1 rounded-2xl border border-night-line bg-night px-3 py-3`}>
      <span className="text-[11.5px] font-bold text-night-muted">{label}</span>
      <span className={`truncate font-display text-[16.5px] font-semibold ${accent ? 'text-lime' : ''}`}>{value}</span>
    </span>
  );
}

/** Lettre d'arrêt : R (retrait, carré ambre) ou D (dépôt, rond vert), aux couleurs des bâtiments surlignés sur la carte. */
export function StopBadge({ letter, size = 26 }: { letter: 'R' | 'D'; size?: number }) {
  return <span style={{ width: size, height: size }} className={`flex shrink-0 items-center justify-center text-[13px] font-extrabold text-ink ${letter === 'D' ? 'rounded-full bg-lime' : 'rounded-[8px] bg-[#ffb547]'}`}>{letter}</span>;
}
