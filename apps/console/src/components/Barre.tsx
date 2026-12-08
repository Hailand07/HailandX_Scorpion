'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ESPACES, type Espace, type IconeEspace } from '@/lib/espaces';

/** Icônes des 7 espaces (trait, 1,9 px), dessinées pour la Console. */
const ICONES: Record<IconeEspace, ReactNode> = {
  jour: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  traiter: <><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z" /></>,
  operations: <><rect x="1" y="7" width="13" height="10" rx="1" /><path d="M14 10h4l3 3v4h-7" /><circle cx="6" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
  commerce: <><path d="M3 9l1.5-5h15L21 9" /><path d="M3 9h18v11H3z" /><path d="M9 20v-6h6v6" /></>,
  argent: <><rect x="2" y="6" width="20" height="13" rx="2" /><path d="M2 10h20M16 15h2" /></>,
  pilotage: <><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></>,
  admin: <><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
};
export function IconeEspaceSvg({ nom, taille = 19 }: { nom: IconeEspace; taille?: number }) {
  return <svg aria-hidden="true" width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{ICONES[nom]}</svg>;
}

export interface Pastille { n: number; ton: 'rouge' | 'orange' | 'gris' }
const CLE = 'cx.barre.epinglee';
const lireEpinglee = () => { try { return localStorage.getItem(CLE) === '1'; } catch { return false; } };

/** État de la barre : épinglée (mémorisée sur cet appareil), survolée ou parcourue au clavier. */
export function useBarre() {
  const [epinglee, setEpinglee] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [focus, setFocus] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { setEpinglee(lireEpinglee()); }, []);
  const epingler = useCallback(() => setEpinglee((e) => { try { localStorage.setItem(CLE, e ? '0' : '1'); } catch { /* stockage indisponible */ } return !e; }), []);
  // Un court délai à l'ouverture évite de déplier la barre quand la souris ne fait que la traverser ; un autre à la fermeture évite le clignotement.
  const entrer = useCallback(() => { if (minuteur.current) clearTimeout(minuteur.current); minuteur.current = setTimeout(() => setSurvol(true), 90); }, []);
  const sortir = useCallback(() => { if (minuteur.current) clearTimeout(minuteur.current); minuteur.current = setTimeout(() => setSurvol(false), 160); }, []);
  return { epinglee, ouverte: epinglee || survol || focus, epingler, entrer, sortir, setFocus };
}

const actif = (espace: Espace, courant: string | null) => espace.id === courant;

/**
 * Barre latérale de la Console (§105) : un rail de 68 px avec les icônes des 7 espaces, qui se déplie en douceur au survol
 * (ou au clavier) par-dessus la page, ou reste ouverte si on l'épingle. Les pastilles comptent ce qui attend.
 */
export function Barre({ courant, pastilles, ouverte, epinglee, onEpingler, onEntrer, onSortir, onFocus, onNaviguer, pied }: {
  courant: string | null; pastilles: Partial<Record<string, Pastille>>; ouverte: boolean; epinglee: boolean;
  onEpingler: () => void; onEntrer: () => void; onSortir: () => void; onFocus: (f: boolean) => void; onNaviguer?: () => void; pied: ReactNode;
}) {
  const ligne = (e: Espace) => {
    const on = actif(e, courant);
    const p = pastilles[e.id];
    const couleur = p?.ton === 'rouge' ? 'bg-danger text-white' : p?.ton === 'orange' ? 'bg-warn-soft text-warn-ink' : 'bg-sand text-muted';
    return (
      <Link key={e.id} href={e.href} onClick={onNaviguer} aria-current={on ? 'page' : undefined} title={ouverte ? undefined : e.label}
        className={`relative flex h-10 items-center gap-3 rounded-[10px] pl-[14px] pr-2 text-[14.5px] ${on ? 'bg-ink font-semibold text-white' : 'font-medium text-ink hover:bg-sand'}`}>
        <span className={`relative flex shrink-0 ${on ? 'text-lime' : 'text-muted'}`}>
          <IconeEspaceSvg nom={e.icone} />
          {p && p.n > 0 && <span aria-hidden="true" className={`cx-pastille-rail absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full border-2 ${on ? 'border-ink' : 'border-card'} ${p.ton === 'rouge' ? 'bg-danger' : p.ton === 'orange' ? 'bg-warn' : 'bg-faint'}`} />}
        </span>
        <span className="cx-libelle flex-1">{e.label}</span>
        {p && p.n > 0 && <span className={`cx-pastille-large rounded-full px-2 py-0.5 text-[12px] font-bold ${on ? 'bg-lime text-ink' : couleur}`}>{p.n > 99 ? '99+' : p.n}<span className="sr-only"> à traiter</span></span>}
      </Link>
    );
  };
  return (
    <nav aria-label="Console" data-ouverte={ouverte ? 'true' : 'false'} data-epinglee={epinglee ? 'true' : 'false'}
      onMouseEnter={onEntrer} onMouseLeave={onSortir} onFocus={() => onFocus(true)} onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) onFocus(false); }}
      className="cx-barre fixed inset-y-0 left-0 z-40 hidden flex-col overflow-hidden border-r border-line-soft bg-card px-[10px] py-4 lg:flex">
      <div className="flex h-10 items-center gap-3 pb-4 pl-[9px]">
        <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] bg-ink"><span className="h-[11px] w-[11px] rounded-[3px] bg-lime" /></span>
        <strong className="cx-libelle text-[15.5px]">Hailand Console</strong>
      </div>
      <div className="flex flex-col gap-1 pt-2">{ESPACES.filter((e) => !e.enBas).map(ligne)}</div>
      <div className="flex-1" />
      <div className="flex flex-col gap-1">
        {ESPACES.filter((e) => e.enBas).map(ligne)}
        <button type="button" onClick={onEpingler} aria-pressed={epinglee} title={ouverte ? undefined : epinglee ? 'Replier la barre' : 'Garder la barre ouverte'}
          className="flex h-10 items-center gap-3 rounded-[10px] pl-[14px] pr-2 text-left text-[14px] font-medium text-muted hover:bg-sand">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            {epinglee ? <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M15 10l-2 2 2 2" /></> : <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M13 10l2 2-2 2" /></>}
          </svg>
          <span className="cx-libelle">{epinglee ? 'Replier la barre' : 'Garder ouverte'}</span>
        </button>
        <div className="mt-1 border-t border-line-soft pt-2">{pied}</div>
      </div>
    </nav>
  );
}
