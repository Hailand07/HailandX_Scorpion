'use client';
import { Animation } from '@hailandx/ui';

/**
 * Carte « Commande lancée » en tête du suivi, juste après la commande ou le retour du paiement (flux client cible, §68) :
 * le panier qui devient une coche verte, joué une fois, puis ce qui va se passer. Le client doit se sentir rassuré ici.
 */
export function CommandeLancee({ slot, paid, confirming = false, recu }: { slot: string | null; paid: boolean; /** Appel de confirmation Hailand à venir (§70). */ confirming?: boolean; /** Lien du reçu (§71). */ recu?: string }) {
  return (
    <section aria-label="Commande lancée" className="flex items-center gap-3.5 rounded-[22px] bg-ok-soft px-4 py-3.5">
      <Animation src="/animations/commande-lancee.json" className="h-[76px] w-[76px] shrink-0" />
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="font-display text-[18px] font-semibold leading-tight">Commande lancée</h1>
        <p className="text-[13px] font-semibold leading-snug">{paid ? 'Paiement reçu : l’argent reste bloqué jusqu’à la remise. ' : 'Vous payez en espèces au livreur, à la remise. '}{slot ? `Livraison prévue ${slot}.` : ''}</p>
        {confirming && <p className="text-[13px] font-extrabold leading-snug text-blue-ink">Hailand vous appelle pour confirmer la commande et l’adresse : gardez votre téléphone près de vous.</p>}
        <p className="text-[12px] font-semibold leading-snug text-muted">Votre code de remise s’affiche ici quand le livreur part : le colis n’est remis que contre ce code.</p>
        {recu && <a href={recu} className="mt-0.5 self-start text-[13px] font-extrabold text-blue-ink">Voir le reçu</a>}
      </div>
    </section>
  );
}

/** Livreur en route (animation en boucle, recadrée sur le dessin) au-dessus de la carte de suivi (§68). */
export function LivreurEnRoute({ retire }: { retire: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-bg px-3 py-2">
      <Animation src="/animations/livreur.json" loop viewBox="500 200 1060 740" className="h-[72px] w-[103px] shrink-0" />
      <p className="text-[13px] font-extrabold leading-snug">{retire ? 'Votre colis est en route vers vous.' : 'Un livreur de la Flotte va chercher votre colis.'}</p>
    </div>
  );
}
