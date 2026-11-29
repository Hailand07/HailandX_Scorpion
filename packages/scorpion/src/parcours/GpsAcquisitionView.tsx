'use client';
import React, { useEffect, useMemo } from 'react';
import { Animation } from '@hailandx/ui';
import { Ico } from './ui';
import { MAX_DURATION_MS, signalGauge, tipIndex, type GpsSummary } from '../gpsAcquisition';
import type { Acquisition } from './useGpsAcquisition';
import { guidanceFor } from '../attempts';

interface Props {
  acq: Acquisition;
  /** Passe à l'identification du bâtiment avec la position retenue. */
  onContinue: (summary: GpsSummary) => void;
  /** Relancer : la cause choisit les consignes de la tentative suivante. */
  onRetry: (cause: 'faible' | 'erreur') => void;
  /** Numéro de la tentative en cours (1 = première). */
  attempt?: number;
  onClose: () => void;
}

/**
 * Animation du fondateur (`/animations/localisation.json`, 177 images à 30 i/s) : un téléphone, un cercle bleu qui se resserre,
 * puis une épingle qui tombe. Pendant la mesure, le cercle tourne en boucle ; position verrouillée : l'épingle tombe.
 */
const ANIM = '/animations/localisation.json';
const SEG_MESURE: [number, number] = [44, 110];
const SEG_VERROU: [number, number] = [110, 177];
const SEG_ATTENTE: [number, number] = [0, 59];
const SEG_ARRET: [number, number] = [59, 60];

/** Icônes des conseils (`guidanceFor`) traduites vers celles du parcours. */
const TIP_ICON: Record<string, string> = { door: 'house', still: 'hand', window: 'window', sky: 'sky', settings: 'settings' };

/** Trois barres, comme le réseau d'un téléphone : tout le monde sait les lire. */
const Gauge: React.FC<{ bars: 0 | 1 | 2 | 3; label: string }> = ({ bars, label }) => (
  <div className="flex items-center gap-2.5" role="status" aria-live="polite">
    <span className="flex h-6 items-end gap-[3px]" aria-hidden="true">
      {[1, 2, 3].map((i) => <span key={i} className={`w-[6px] rounded-sm ${i <= bars ? (bars === 1 ? 'bg-[#f5a524]' : 'bg-ok') : 'bg-line'}`} style={{ height: 8 + i * 5 }} />)}
    </span>
    <span className={`text-[15px] font-extrabold ${bars === 0 ? 'text-muted' : bars === 1 ? 'text-[#a35f00]' : 'text-ok'}`}>{label}</span>
  </div>
);

/**
 * Étape « Récupération » (flux client cible, `HAILANDX.md` §68, lot B) : l'animation dit ce qui se passe, une jauge à trois barres
 * remplace les chiffres (mesures, dispersion, coordonnées : trop pour un client), et un seul conseil à la fois reste visible,
 * quel que soit le nombre d'essais. Confiance faible → recommencer à un meilleur endroit, ou continuer quand même.
 */
export const GpsAcquisitionView: React.FC<Props> = ({ acq, onContinue, onRetry, onClose, attempt = 1 }) => {
  const s = acq.summary;
  const done = acq.status === 'done' && s;
  const weak = done && s.confidence === 'faible';
  const failed = acq.status === 'error';
  const refused = failed && acq.help?.problem === 'refuse';

  // Résultat suffisant : on enchaîne seul sur l'identification, le temps de voir l'épingle tomber.
  useEffect(() => {
    if (!done || weak) return;
    const t = setTimeout(() => onContinue(s), 2200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, weak]);

  // Le décompte ne commence qu'avec les mesures (le temps passé sur la fenêtre d'autorisation ne compte pas, §66).
  const progress = s ? Math.min(acq.sampling / MAX_DURATION_MS, 1) : 0;
  const seconds = Math.max(0, Math.ceil((MAX_DURATION_MS - acq.sampling) / 1000));
  const tips = useMemo(() => guidanceFor(attempt, null).tips, [attempt]);
  const tip = tips[tipIndex(acq.elapsed, tips.length)];
  const gauge = signalGauge(s);
  const locked = !!done && !weak;

  const title = failed ? (refused ? 'Localisation non autorisée' : 'Position introuvable')
    : done ? (weak ? 'Position encore imprécise' : 'Position trouvée')
    : acq.waitingPermission ? 'Autorisez la localisation'
    : 'Recherche de votre position…';
  const segment = failed || weak ? SEG_ARRET : locked ? SEG_VERROU : acq.waitingPermission && !s ? SEG_ATTENTE : SEG_MESURE;

  return (
    <div className="fixed inset-0 z-[60] mx-auto flex max-w-md flex-col bg-bg font-sans text-ink">
      <div className="flex items-center gap-3 px-5 pt-5">
        <button type="button" onClick={onClose} aria-label="Fermer" className="flex h-11 w-11 items-center justify-center rounded-full bg-card shadow-[0_2px_8px_rgba(0,0,0,0.08)]"><Ico name="x" /></button>
        <span className="text-[12.5px] font-bold text-muted">Adresse · 2 sur 5{attempt > 1 ? ` · essai ${attempt}` : ''}</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 pt-3">
        <Animation src={ANIM} loop={!locked && !failed && !weak} segment={segment} className="h-[34dvh] max-h-[300px] min-h-[180px] w-full" label="Recherche de votre position" />
        <h1 className="mt-3 text-center font-display text-[24px] font-semibold leading-tight tracking-[-0.02em]" role="status">{title}</h1>

        {failed ? (
          <p className="mt-2 text-center text-[14px] font-medium leading-snug text-muted">{acq.error}</p>
        ) : acq.waitingPermission && !s ? (
          <p className="mt-2 text-center text-[14px] font-medium leading-snug text-muted">Touchez « Autoriser » dans la fenêtre du téléphone. La recherche commence dès que la localisation est autorisée.</p>
        ) : (
          <div className="mt-3 flex flex-col items-center gap-3">
            <Gauge {...gauge} />
            {weak && !acq.help && <p className="text-center text-[14px] font-semibold leading-snug text-[#7a4a00]">{attempt <= 1 ? 'Recommencez depuis un balcon ou le pas de la porte : le livreur vous trouvera plus vite.' : 'Recommencez dehors, à ciel ouvert.'}</p>}
          </div>
        )}

        {/* Un seul conseil à la fois, toujours visible pendant la mesure. */}
        {!done && !failed && tip && (
          <div className="mt-4 flex w-full items-start gap-3 rounded-2xl bg-card px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-soft text-blue-ink"><Ico name={TIP_ICON[tip.icon] ?? 'pin'} size={17} /></span>
            <span className="flex flex-col gap-0.5"><span className="text-[14px] font-extrabold">{tip.title}</span><span className="text-[13px] font-medium leading-snug text-muted">{tip.text}</span></span>
          </div>
        )}

        {acq.help && (failed || weak) && (
          <div className="mt-4 w-full rounded-2xl bg-card px-4 py-3" role="note" aria-label="Comment activer la localisation">
            <div className="text-[14px] font-extrabold">{acq.help.title}</div>
            <ol className="mt-2 flex list-none flex-col gap-2 p-0">
              {acq.help.steps.map((st, i) => (
                <li key={st} className="flex gap-2.5 text-[13.5px] font-medium leading-snug">
                  <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">{i + 1}</span>
                  <span>{st}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      <div className="px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3">
        {failed || weak ? (
          <>
            <button type="button" onClick={() => onRetry(failed ? 'erreur' : 'faible')} className="flex h-[56px] w-full items-center justify-center rounded-[18px] bg-blue text-[16px] font-bold text-white active:opacity-80">
              {refused ? 'J’ai autorisé, réessayer' : attempt <= 1 ? 'Réessayer à un meilleur endroit' : 'Réessayer dehors'}
            </button>
            <button type="button" onClick={() => (weak && s ? onContinue(s) : onClose())} className="mt-1 flex h-12 w-full items-center justify-center text-[15px] font-bold text-muted">
              {weak ? 'Continuer quand même' : 'Fermer'}
            </button>
          </>
        ) : (
          <div>
            <div className="h-[5px] overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-blue transition-[width] duration-200" style={{ width: `${(done ? 1 : progress) * 100}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-[13px] font-semibold text-muted">
              <span>{done ? 'Passage à la vue satellite…' : 'Ne bougez plus, le téléphone mesure.'}</span>
              {!done && s && <span className="tabular-nums">{seconds} s</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
