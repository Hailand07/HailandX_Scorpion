'use client';
import { useEffect, useState } from 'react';
import { Animation } from '@hailandx/ui';
import { useSession } from '@hailandx/kit';

const VU = 'hx-bienvenue-vu';

const ETAPES = [
  { titre: 'Commandez', texte: 'Touchez « Commander », puis donnez votre nom et votre numéro de téléphone.' },
  { titre: 'Indiquez où livrer', texte: 'Une seule fois : votre téléphone repère votre porte et vous donne votre Hailand Code, valable pour toutes vos commandes.' },
  { titre: 'Recevez à votre porte', texte: 'Un livreur de la Flotte Hailand vous remet le colis contre votre code à 4 chiffres. Payez en ligne, l’argent reste bloqué jusqu’à la remise, ou en espèces.' },
];

/**
 * Accueil du nouveau client (flux client cible, §68) : pas de pages d'explication avant le produit, seulement une ligne en haut
 * de la fiche, et « Comment ça marche » en trois étapes pour qui la touche. Masquée pour un client connecté ou après « J'ai compris ».
 */
export function BienvenueBandeau() {
  const session = useSession();
  const [vu, setVu] = useState(true);
  const [open, setOpen] = useState(false);
  useEffect(() => { try { setVu(localStorage.getItem(VU) === '1'); } catch { setVu(false); } }, []);
  const fermer = () => { setOpen(false); setVu(true); try { localStorage.setItem(VU, '1'); } catch { /* navigation privée */ } };

  if (vu || session !== null) return null;
  return (
    <>
      <div className="flex items-center gap-2 bg-ink px-[18px] py-2.5 text-white">
        <p className="min-w-0 flex-1 text-[12.5px] font-semibold leading-snug">Nouveau ? Livré à votre porte, payé en sécurité.</p>
        <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[12px] font-extrabold text-ink">Comment ça marche</button>
        <button type="button" onClick={fermer} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center text-white/70">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="ccm-titre" className="fixed inset-0 z-50 flex items-end justify-center bg-black/45" onClick={() => setOpen(false)}>
          <div className="flex max-h-[92dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-[28px] bg-card px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-5" onClick={(e) => e.stopPropagation()}>
            <Animation src="/animations/livreur.json" loop viewBox="500 200 1060 740" className="mx-auto h-[150px] w-[215px]" />
            <h2 id="ccm-titre" className="font-display text-[21px] font-semibold leading-tight">Comment ça marche</h2>
            <ol className="flex flex-col gap-3.5">
              {ETAPES.map((e, i) => (
                <li key={e.titre} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-extrabold text-white">{i + 1}</span>
                  <span className="flex flex-col gap-0.5"><span className="text-[15px] font-extrabold">{e.titre}</span><span className="text-[13.5px] font-medium leading-snug text-muted">{e.texte}</span></span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={fermer} className="h-[54px] shrink-0 rounded-2xl bg-ink text-[15px] font-extrabold text-white">J’ai compris</button>
          </div>
        </div>
      )}
    </>
  );
}
