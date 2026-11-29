/**
 * Règles de retour et d'annulation montrées au client (flux client cible, `HAILANDX.md` §71, lot D), décidées avec le fondateur :
 * - annulation gratuite tant qu'aucun livreur n'est parti chercher le colis ; ensuite, tout ou partie des frais de livraison
 *   reste dû au livreur (réglages `cancel_fee_*`, §55) ;
 * - retour : 48 h après la remise, avec une photo et le motif (un litige que l'équipe Hailand tranche, §35) ; certains produits
 *   ne se reprennent pas (hygiène, alimentation, santé). Le délai pourra varier selon la valeur du produit (à étudier).
 */
export const RETOUR_HEURES = 48;

export type RetourRegle = 'standard' | 'non_ouvert' | 'aucun';

/** Règle selon la catégorie de la fiche (`fiche.ts`). */
/** Produits qui ne se reprennent pas : périssables, santé, animaux vivants (lot G, §74 : étendu aux 31 catégories). */
const SANS_RETOUR = new Set(['alimentation', 'sante', 'boissons', 'restauration', 'animaux']);
/** Hygiène : repris seulement fermés, jamais essayés. */
const NON_OUVERT = new Set(['beaute', 'parfums', 'meches-perruques']);

export function retourRegle(categoryId: string | null | undefined): RetourRegle {
  if (SANS_RETOUR.has(categoryId ?? '')) return 'aucun';
  if (NON_OUVERT.has(categoryId ?? '')) return 'non_ouvert';
  return 'standard';
}

/** Phrase courte pour la fiche produit et le reçu. */
export function retourTexte(categoryId: string | null | undefined): string {
  const r = retourRegle(categoryId);
  if (r === 'aucun') return `Ce produit ne se retourne pas (produit alimentaire, de santé ou animal vivant). Abîmé ou différent de la commande : signalez-le dans les ${RETOUR_HEURES} h avec une photo, l’équipe Hailand tranche.`;
  if (r === 'non_ouvert') return `Retour possible seulement s’il n’a pas été ouvert ni essayé, dans les ${RETOUR_HEURES} h après la remise, avec une photo et le motif.`;
  return `Retour possible dans les ${RETOUR_HEURES} h après la remise, avec une photo et le motif : l’équipe Hailand tranche. Les sous-vêtements ne se retournent pas.`;
}

/** Annulation, en une phrase (fiche, récapitulatif, reçu). */
export const ANNULATION_TEXTE = 'Annulation gratuite tant qu’aucun livreur n’est parti chercher le colis ; ensuite, tout ou partie des frais de livraison reste dû au livreur.';
