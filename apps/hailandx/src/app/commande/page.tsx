import { redirect } from 'next/navigation';

/**
 * Ancienne étape « adresse » de la commande : supprimée le 2026-11-30 (§82, décision du fondateur). Le client n'indique plus chez
 * lui sur la vue satellite ; le livreur l'appelle pour les indications, la première fois seulement. Les anciens liens mènent au paiement.
 */
export default function CommandePage() {
  redirect('/commande/paiement');
}
