'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from './Screen';
import { TONS, type Tone } from './tons';

/**
 * Code secret à 4 chiffres des vendeurs et livreurs (HAILANDX.md §94, phase 2) : 4 points et un grand pavé de chiffres, à la manière
 * de Wave. Sert à le choisir (deux fois), à rouvrir l'application après 15 minutes et à confirmer une action d'argent.
 * `onComplet` reçoit les 4 chiffres ; l'écran parent dit si c'est bon (`erreur` vide le champ et fait trembler les points).
 */
export const CODE_SECRET_LONGUEUR = 4;

export function CodeSecret({ titre, sousTitre, entete, bas, erreur, bloque, occupe = false, tone = 'clair', initiale, onComplet }: {
  titre: string;
  /** Initiale du prénom : un rond à la place du cadenas (écran d'ouverture, « Bonjour Mamadou »). */
  initiale?: string;
  sousTitre?: ReactNode;
  entete?: ReactNode;
  bas?: ReactNode;
  /** Message d'erreur ; chaque nouveau message vide la saisie. */
  erreur?: string | null;
  /** Bloqué (5 erreurs) : texte à afficher à la place du pavé. */
  bloque?: string | null;
  occupe?: boolean;
  tone?: Tone;
  onComplet: (code: string) => void;
}) {
  const t = TONS[tone];
  const nuit = tone === 'nuit';
  const [saisie, setSaisie] = useState('');
  useEffect(() => { if (erreur) setSaisie(''); }, [erreur]);
  const taper = (c: string) => {
    if (occupe || bloque) return;
    setSaisie((s) => {
      if (s.length >= CODE_SECRET_LONGUEUR) return s;
      const v = s + c;
      if (v.length === CODE_SECRET_LONGUEUR) setTimeout(() => onComplet(v), 120);
      return v;
    });
  };
  const effacer = () => { if (!occupe) setSaisie((s) => s.slice(0, -1)); };
  const touche = `flex h-[72px] items-center justify-center rounded-[22px] font-display text-[30px] font-semibold transition-colors ${nuit ? 'active:bg-night-line' : 'active:bg-line-soft'}`;

  return (
    <div className="flex flex-1 flex-col">
      {entete}
      <div className="flex flex-col items-center gap-3 pt-6 text-center">
        {/* Un seul visuel, sans logo d'application (demande du fondateur) : l'initiale de la personne, sinon un cadenas discret. */}
        {initiale
          ? <span aria-hidden="true" className={`flex h-[72px] w-[72px] items-center justify-center rounded-full font-display text-[32px] font-semibold ${nuit ? 'bg-lime text-ink' : 'bg-ink text-lime'}`}>{initiale.charAt(0).toUpperCase()}</span>
          : <span aria-hidden="true" className={`flex h-14 w-14 items-center justify-center rounded-full ${nuit ? 'bg-night-card text-lime' : 'bg-sand text-ink'}`}><Icon name="lock" size={24} stroke={2.2} /></span>}
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-[-0.02em]">{titre}</h1>
        {sousTitre && <p className={`max-w-[300px] text-[15.5px] font-semibold leading-snug ${t.muted}`}>{sousTitre}</p>}
      </div>
      <div aria-live="polite" className={`flex justify-center gap-5 pt-9 ${erreur ? 'hx-secoue' : ''}`}>
        {Array.from({ length: CODE_SECRET_LONGUEUR }, (_, i) => (
          <span key={i} className={`h-[18px] w-[18px] rounded-full transition-colors ${i < saisie.length ? (nuit ? 'bg-lime' : 'bg-ink') : `border-2 ${nuit ? 'border-night-muted' : 'border-line'}`}`} />
        ))}
      </div>
      <p role={erreur ? 'alert' : undefined} className={`min-h-[44px] pt-4 text-center text-[15px] font-bold ${nuit ? 'text-[#ffb4a8]' : 'text-[#a3321f]'}`}>{occupe ? <span className={t.muted}>Vérification…</span> : erreur}</p>
      {bloque
        ? <p className={`mx-auto mt-2 flex max-w-[320px] items-start gap-3 rounded-[18px] px-4 py-4 text-[15px] font-semibold ${t.err}`}><Icon name="clock" size={20} className="mt-0.5" />{bloque}</p>
        : (
          <div className="mt-auto grid grid-cols-3 gap-2 px-2 pt-4">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((c) => <button key={c} type="button" onClick={() => taper(c)} className={touche}>{c}</button>)}
            <span />
            <button type="button" onClick={() => taper('0')} className={touche}>0</button>
            <button type="button" onClick={effacer} aria-label="Effacer" className={`${touche} text-[22px]`}><Icon name="back" size={26} stroke={2} /></button>
          </div>
        )}
      {bas && <div className="flex justify-center pt-3">{bas}</div>}
    </div>
  );
}
