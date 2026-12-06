import { redirect } from 'next/navigation';

/** Ancienne adresse « Mes livraisons » : c'est maintenant l'onglet Gains (refonte, lot L2). */
export default function AnciennesLivraisons() {
  redirect('/gains');
}
