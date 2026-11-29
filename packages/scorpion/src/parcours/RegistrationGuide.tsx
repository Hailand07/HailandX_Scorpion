'use client';
import React, { useEffect, useState } from 'react';
import { Animation } from '@hailandx/ui';
import { Ico } from './ui';
import type { Guidance } from '../attempts';
import { describeGeoError } from '../geoDiagnostic';

interface Props {
  /** Consignes de la tentative (voir `guidanceFor`) ; le titre et l'intro de l'application remplacent ceux de la 1re page. */
  guidance: Guidance;
  title?: string;
  intro?: string;
  /** Petite ligne au-dessus du titre (« COMMANDE · ADRESSE », « OUVRIR MA BOUTIQUE »). */
  kicker?: string;
  /** Encadré propre à l'application (ex. « Vente ouverte au niveau 3 »). */
  aside?: React.ReactNode;
  startLabel?: string;
  onStart: () => void;
  onClose: () => void;
  /** Autres chemins proposés sous le bouton principal (« Je ne suis pas sur place », « Montrer sur la carte sans le GPS »). */
  alternatives?: { label: string; onClick: () => void }[];
  /** Tentative en cours (≥ 2 : bandeau « essai n »). */
  attempt?: number;
  /**
   * Localisation déjà refusée (vu avant de lancer) puis autorisée par le client : la page hôte recharge et reprend la recherche
   * (Safari garde le refus jusqu'au rechargement, §66). Absent : on relance simplement.
   */
  onPermissionRetry?: () => void;
}

/** Les deux pages d'explication ne sont montrées qu'une fois par téléphone (flux client cible, §68, lot B). */
const VU = 'hx-aide-localisation-vue';
const ICON: Record<string, string> = { window: 'window', door: 'house', sky: 'sky', still: 'hand', settings: 'settings' };
const seen = () => { try { return localStorage.getItem(VU) === '1'; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(VU, '1'); } catch { /* navigation privée */ } };

/** Le signal des satellites traverse mal les toits : dessin des deux cas, sans texte technique. */
const SignalDrawing: React.FC = () => (
  <svg viewBox="0 0 320 132" className="w-full" role="img" aria-label="Sous un toit, le signal dévie ; à ciel ouvert, il arrive droit">
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="4" width="150" height="124" rx="14" fill="#fdecea" stroke="none" />
      <path d="M22 20l8-6 8 6-8 6z" fill="#a3321f" /><path d="M30 26v6" stroke="#a3321f" strokeWidth="2" />
      <path d="M36 32l22 26-10 8 26 6" stroke="#a3321f" strokeWidth="2.2" strokeDasharray="4 4" />
      <path d="M44 70l35-24 35 24" stroke="#5b4636" strokeWidth="3" /><path d="M52 66v42h54V66" stroke="#5b4636" strokeWidth="2.5" />
      <rect x="74" y="84" width="11" height="18" rx="2.5" fill="#1d2939" />
      <path d="M118 30l8 8M126 30l-8 8" stroke="#a3321f" strokeWidth="2.6" />
      <rect x="166" y="4" width="150" height="124" rx="14" fill="#e3f6e9" stroke="none" />
      <path d="M184 20l8-6 8 6-8 6z" fill="#1f7a3f" /><path d="M192 26v6" stroke="#1f7a3f" strokeWidth="2" />
      <path d="M197 32l42 54" stroke="#1f7a3f" strokeWidth="2.2" strokeDasharray="4 4" />
      <path d="M268 20l8-6 8 6-8 6z" fill="#1f7a3f" /><path d="M276 26l-30 60" stroke="#1f7a3f" strokeWidth="2.2" strokeDasharray="4 4" />
      <circle cx="242" cy="96" r="6" stroke="#1d2939" strokeWidth="2.4" /><path d="M242 102v14M234 108h16" stroke="#1d2939" strokeWidth="2.4" />
      <rect x="238" y="84" width="9" height="14" rx="2" fill="#1d2939" />
      <path d="M286 34l5 5 9-10" stroke="#1f7a3f" strokeWidth="2.8" />
    </g>
    <text x="79" y="123" textAnchor="middle" fontSize="11" fontWeight="700" fill="#a3321f">Sous un toit : il dévie</text>
    <text x="241" y="123" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1f7a3f">Ciel ouvert : précis</text>
  </svg>
);

/**
 * Avant la récupération de la position (flux client cible, `HAILANDX.md` §68, lot B) :
 * - 1re fois sur ce téléphone : deux pages en gros caractères — « ce que fait la localisation » (animation de la carte),
 *   puis « comment avoir une position précise » (dessin du signal + conseils) → « J'ai compris, lancer la localisation » ;
 * - ensuite, et à chaque nouvel essai : la seule page des conseils, adaptés à l'essai (fenêtre, puis balcon, puis dehors) ;
 * - localisation déjà refusée (vu avant de lancer) : une page dédiée à l'autorisation, au lieu d'une mesure vouée à l'échec.
 */
export const RegistrationGuide: React.FC<Props> = ({ guidance, title, intro, kicker, aside, startLabel, onStart, onClose, alternatives = [], attempt = 1, onPermissionRetry }) => {
  const [firstTime] = useState(() => attempt <= 1 && !seen());
  const [page, setPage] = useState<1 | 2 | 'autorisation'>(firstTime ? 1 : 2);
  const [denied, setDenied] = useState(false);
  // État de l'autorisation, quand le navigateur sait le dire (Chrome, Safari récent) ; sinon on lance et l'erreur éventuelle guidera.
  useEffect(() => {
    let alive = true;
    void navigator.permissions?.query({ name: 'geolocation' as PermissionName }).then((p) => { if (alive) setDenied(p.state === 'denied'); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const lancer = () => { markSeen(); if (denied) setPage('autorisation'); else onStart(); };
  const help = describeGeoError(1);
  const tag = kicker ?? 'ADRESSE';

  const shell = (body: React.ReactNode, footer: React.ReactNode) => (
    <div className="fixed inset-0 z-[60] mx-auto flex max-w-md flex-col bg-bg font-sans text-ink">
      <div className="flex items-center justify-between px-5 pt-5">
        <button type="button" onClick={onClose} aria-label="Fermer" className="flex h-11 w-11 items-center justify-center rounded-full bg-card shadow-[0_2px_8px_rgba(0,0,0,0.08)]"><Ico name="x" /></button>
        <span className="text-[12.5px] font-bold tracking-[0.06em] text-muted">{attempt > 1 ? `ESSAI ${attempt}` : firstTime && page !== 'autorisation' ? `${tag} · ${page}/2` : tag}</span>
        <span className="w-11" />
      </div>
      <div className="flex-1 overflow-y-auto px-6 pb-4 pt-4">{body}</div>
      <div className="flex flex-col gap-1 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-2">{footer}</div>
    </div>
  );
  const big = 'flex h-[58px] w-full items-center justify-center gap-2.5 rounded-[18px] bg-blue text-[16.5px] font-bold text-white active:opacity-80';
  const alts = alternatives.map((a) => <button key={a.label} type="button" onClick={a.onClick} className="flex h-11 w-full items-center justify-center text-[14px] font-bold text-blue-ink">{a.label}</button>);

  if (page === 'autorisation') {
    return shell(
      <>
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-soft text-[#7a5500]"><Ico name="pin" size={28} /></span>
        <h1 className="mt-4 font-display text-[27px] font-semibold leading-tight tracking-[-0.02em]">Autorisez d’abord la localisation</h1>
        <p className="mt-2 text-[16px] font-medium leading-snug text-muted">Le téléphone refuse pour l’instant de donner votre position à cette page. Quelques gestes suffisent :</p>
        <ol className="mt-5 flex flex-col gap-3">
          {help.steps.map((st, i) => (
            <li key={st} className="flex gap-3 rounded-2xl bg-card p-3.5 text-[15px] font-semibold leading-snug shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-bold text-white">{i + 1}</span><span>{st}</span>
            </li>
          ))}
        </ol>
      </>,
      <>
        <button type="button" onClick={() => (onPermissionRetry ? onPermissionRetry() : onStart())} className={big}>J’ai autorisé, lancer la localisation</button>
        {alts}
      </>,
    );
  }

  if (page === 1) {
    return shell(
      <>
        <Animation src="/animations/localisation.json" loop className="mx-auto h-[30dvh] max-h-[260px] min-h-[170px] w-full" label="Un téléphone retrouve une position sur la carte" />
        <h1 className="mt-4 font-display text-[28px] font-semibold leading-tight tracking-[-0.02em]">{title ?? 'Votre téléphone trouve votre porte'}</h1>
        <p className="mt-3 text-[17px] font-medium leading-snug text-muted">{intro ?? 'En quelques secondes, il mesure votre position plusieurs fois et retrouve votre bâtiment sur la vue satellite.'}</p>
        <p className="mt-3 text-[17px] font-medium leading-snug text-muted">Vous n’avez rien à écrire : le livreur sera guidé jusqu’à la bonne porte.</p>
        {aside && <div className="mt-5">{aside}</div>}
      </>,
      <>
        <button type="button" onClick={() => setPage(2)} className={big}>Suivant<Ico name="chevron" size={20} stroke={2.6} /></button>
        {alts}
      </>,
    );
  }

  return shell(
    <>
      <h1 className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em]">{attempt > 1 ? guidance.title : 'Pour une position précise'}</h1>
      {attempt > 1 ? <p className="mt-2 rounded-2xl bg-amber-soft px-4 py-3 text-[15px] font-medium leading-snug text-[#6b5317]">{guidance.intro}</p>
        : <p className="mt-2 text-[16px] font-medium leading-snug text-muted">Le signal des satellites traverse mal les toits et les murs. Près d’une fenêtre ou dehors, il arrive droit.</p>}
      {attempt <= 1 && <div className="mt-4"><SignalDrawing /></div>}
      <ol className="mt-4 flex flex-col gap-2.5">
        {guidance.tips.map((t) => (
          <li key={t.title} className="flex gap-3.5 rounded-[18px] bg-card p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.05)]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-soft text-blue-ink"><Ico name={ICON[t.icon] ?? 'house'} size={21} /></span>
            <span><span className="block text-[15.5px] font-bold">{t.title}</span><span className="mt-0.5 block text-[13.5px] font-medium leading-snug text-muted">{t.text}</span></span>
          </li>
        ))}
      </ol>
      {!firstTime && aside && attempt <= 1 && <div className="mt-4">{aside}</div>}
    </>,
    <>
      <button type="button" onClick={lancer} className={big}>{attempt > 1 ? guidance.cta : startLabel ?? 'J’ai compris, lancer la localisation'}<Ico name="chevron" size={20} stroke={2.6} /></button>
      {alts}
    </>,
  );
};
