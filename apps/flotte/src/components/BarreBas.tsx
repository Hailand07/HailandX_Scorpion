'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useBadges } from '@/lib/badges';
import { AVEC_BARRE } from '@/lib/barre';
import { Ico } from './Icons';

/**
 * Barre du bas de Flotte (refonte, lot L2 — `FLOTTE_SPECIFICATIONS.md` §0.2–0.3) : Activité · Missions · Gains · Retours · Aide.
 * Affichée seulement sur ces cinq écrans (et « Mon compte ») : jamais pendant une livraison, un retour ou la connexion.
 */
const ONGLETS: { href: string; label: string; icon: (s?: number) => ReactNode; badge?: 'missions' | 'retours' }[] = [
  { href: '/', label: 'Activité', icon: Ico.activite },
  { href: '/missions', label: 'Missions', icon: Ico.missions, badge: 'missions' },
  { href: '/gains', label: 'Gains', icon: Ico.wallet },
  { href: '/retours', label: 'Retours', icon: Ico.retours, badge: 'retours' },
  { href: '/aide', label: 'Aide', icon: Ico.help },
];
export function avecBarre(chemin: string | null): boolean {
  return !!chemin && AVEC_BARRE.includes(chemin);
}

export function BarreBas() {
  const chemin = usePathname();
  const badges = useBadges();
  if (!avecBarre(chemin) || badges.cachee) return null;
  return (
    <nav aria-label="Navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-night-line bg-night-card/98 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex h-16 max-w-md items-stretch justify-around px-1">
        {ONGLETS.map((o) => {
          const actif = o.href === '/' ? chemin === '/' : chemin?.startsWith(o.href);
          const n = o.badge ? badges[o.badge] : 0;
          return (
            <li key={o.href} className="flex flex-1">
              <Link href={o.href} aria-current={actif ? 'page' : undefined}
                className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[11.5px] font-extrabold ${actif ? 'text-lime' : 'text-night-muted'}`}>
                <span className="relative">
                  {o.icon(22)}
                  {n > 0 && <span className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-lime px-1 text-[11px] font-extrabold text-ink">{n > 9 ? '9+' : n}</span>}
                </span>
                {o.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** En-tête des écrans à barre : titre, et l'initiale du livreur qui ouvre « Mon compte ». */
export function EnTete({ titre, sous, prenom }: { titre: string; sous?: ReactNode; prenom?: string | null }) {
  return (
    <header className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 flex-col gap-0.5">
        <h1 className="truncate font-display text-[24px] font-semibold tracking-[-0.02em]">{titre}</h1>
        {sous}
      </span>
      <Link href="/compte" aria-label="Mon compte" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime font-display text-[18px] font-semibold text-ink">
        {(prenom ?? '').trim().charAt(0).toUpperCase() || '·'}
      </Link>
    </header>
  );
}
