'use client';
import { CTA } from './Frame';
import { Ico } from './Icons';

/**
 * Passage en service vérifié pas à pas (refonte §2.2, lot L2 ; déplacé dans l'accueil Missions au lot L9) :
 * compte, localisation, position, passage en service, alertes. L'étape qui bloque dit exactement quoi faire.
 */
export type Etape = 'compte' | 'localisation' | 'position' | 'service' | 'alertes';
export const ETAPES: { id: Etape; texte: string }[] = [
  { id: 'compte', texte: 'Compte validé' },
  { id: 'localisation', texte: 'Localisation autorisée' },
  { id: 'position', texte: 'Position trouvée' },
  { id: 'service', texte: 'Passage en service enregistré' },
  { id: 'alertes', texte: 'Alertes des nouvelles missions' },
];
export type Activation = { etape: Etape; erreur: string | null; precision: number | null } | null;

/** Demande une position au téléphone (une fois) : la vérification du passage en service. */
export function positionUneFois(): Promise<GeolocationPosition> {
  return new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok, ko, { enableHighAccuracy: true, timeout: 20_000, maximumAge: 10_000 }));
}

export function Verification({ activation, onReessayer, onAnnuler }: { activation: NonNullable<Activation>; onReessayer: () => void; onAnnuler: () => void }) {
  const rang = ETAPES.findIndex((e) => e.id === activation.etape);
  return (
    <section aria-label="Passage en service" aria-live="polite" className="flex flex-col gap-2.5">
      <h2 className="font-display text-[18px] font-semibold">Passage en service</h2>
      <ul className="flex flex-col gap-2">
        {ETAPES.map((e, i) => {
          const fait = i < rang || (i === rang && activation.etape === 'alertes' && !activation.erreur);
          const bloque = i === rang && !!activation.erreur;
          const enCours = i === rang && !fait && !bloque;
          return (
            <li key={e.id} className={`flex items-center gap-3 text-[14.5px] font-bold ${i > rang ? 'text-night-muted' : ''}`}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${fait ? 'bg-lime text-ink' : bloque ? 'bg-[#ff8a75] text-ink' : 'border-2 border-night-line'}`}>
                {fait ? Ico.check(15) : bloque ? '!' : enCours ? <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-lime" /> : null}
              </span>
              <span className="min-w-0 flex-1">{e.texte}{e.id === 'position' && activation.precision !== null && i <= rang ? ` · ±${activation.precision} m` : ''}</span>
            </li>
          );
        })}
      </ul>
      {activation.erreur && (
        <>
          <p role="alert" className="rounded-2xl bg-[#3a1a1a] px-3.5 py-3 text-[13.5px] font-bold leading-relaxed text-[#ffb4a8]">{activation.erreur}</p>
          {activation.etape === 'localisation' && <p className="text-[13px] font-semibold leading-relaxed text-night-muted">Pour l’autoriser : touchez le cadenas à côté de l’adresse en haut du navigateur › Autorisations › Position › Autoriser. Ou dans les réglages du téléphone : Applications › votre navigateur › Autorisations › Position.</p>}
          <button type="button" onClick={onReessayer} className={CTA}>Réessayer</button>
          <button type="button" onClick={onAnnuler} className="h-10 text-[13.5px] font-bold text-night-muted">Rester hors service</button>
        </>
      )}
    </section>
  );
}
