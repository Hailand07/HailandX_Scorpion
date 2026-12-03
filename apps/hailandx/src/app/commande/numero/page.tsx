'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { aUnNom, ConnexionCode, useSession } from '@hailandx/kit';
import { Chargement } from '@hailandx/ui';
import { marquerEtapeNumero, OrderSteps } from '@/components/OrderSteps';

/**
 * Étape « Votre numéro » (§96, demande du fondateur) : seulement pour un nouveau client, entre le panier et la livraison, seule sur sa
 * page (on ne mélange jamais deux grandes étapes). Numéro, code SMS, puis prénom et nom. Un client déjà connu ne la voit jamais.
 */
export default function EtapeNumero() {
  const router = useRouter();
  const session = useSession();
  useEffect(() => { marquerEtapeNumero(true); }, []);
  // Déjà connecté et nommé : rien à faire ici.
  useEffect(() => { if (session && aUnNom(session)) router.replace('/commande'); }, [session, router]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-bg pb-[max(24px,env(safe-area-inset-bottom))]">
      <OrderSteps etape="numero" back="/panier" backLabel="Retour au panier" />
      <div className="flex flex-1 flex-col px-5">
        {session === undefined ? <Chargement /> : <ConnexionCode cadre="etape" onConnecte={() => router.replace('/commande')} />}
      </div>
    </main>
  );
}
