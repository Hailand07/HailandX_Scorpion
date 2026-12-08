/**
 * Lot V4 (`HAILANDX.md` §104.5) : où en est l'ouverture d'une boutique, en trois phrases — ce qui bloque, ce que le vendeur doit
 * faire, ce qui dépend de Hailand. Le vendeur ne doit jamais croire que l'application est bloquée sans explication.
 */
export type SituationOuverture = 'adresse' | 'boutique' | 'adresse_a_rattacher' | 'a_demander' | 'refusee' | 'en_attente' | 'chez_agent' | 'prete' | 'suspendue' | 'ouverte';
export interface Situation { cle: SituationOuverture; titre: string; bloque: string; aFaire: string; hailand: string }

export function situationOuverture(p: {
  aUneAdresse: boolean; boutique: { status: string } | null; adresseRattachee: boolean; niveau: number | null;
  certification: 'a_verifier' | 'transmise' | 'refusee' | null; statutHailandMap: string | null;
}): Situation {
  const s = (cle: SituationOuverture, titre: string, bloque: string, aFaire: string, hailand: string): Situation => ({ cle, titre, bloque, aFaire, hailand });
  if (p.boutique?.status === 'suspendue') return s('suspendue', 'Boutique suspendue', 'L’équipe Hailand a suspendu votre boutique.', 'Écrivez à l’équipe depuis « Aide aux vendeurs ».', 'L’équipe décide de la réouverture.');
  if (p.boutique?.status === 'ouverte') return s('ouverte', 'Boutique ouverte', 'Rien : vous vendez.', 'Ajoutez vos produits et partagez leurs liens.', 'Hailand s’occupe des paiements et des livraisons.');
  if (!p.aUneAdresse) return s('adresse', 'Étape 1 · votre adresse', 'Hailand ne sait pas encore où se trouve votre boutique.', 'Localisez votre boutique (15 secondes de GPS, sur place).', 'Rien pour l’instant.');
  if (!p.boutique) return s('boutique', 'Étape 2 · votre boutique', 'Votre boutique n’est pas encore créée.', 'Donnez-lui un nom, ses catégories et un logo.', 'Rien pour l’instant.');
  if (!p.adresseRattachee) return s('adresse_a_rattacher', 'Adresse à rattacher', 'Votre boutique n’a pas d’adresse.', 'Choisissez l’adresse à certifier, ou repérez à nouveau le bâtiment.', 'Rien tant que l’adresse n’est pas choisie.');
  if (p.niveau === 3) return s('prete', 'Adresse certifiée', 'Rien : la vente peut s’ouvrir.', 'Touchez « Ouvrir la vente ».', 'C’est fait : votre adresse est certifiée.');
  if (p.statutHailandMap === 'demandee') return s('chez_agent', 'Visite de l’agent', 'La certification de l’adresse.', 'Restez joignable : l’agent vous appelle avant de passer.', 'Un agent Hailand vient confirmer le bâtiment.');
  if (p.certification === 'a_verifier') return s('en_attente', 'Demande en vérification', 'La certification de l’adresse.', 'Rien : attendez, vous serez prévenu ici.', 'L’équipe Hailand vérifie votre demande (généralement sous 24 h).');
  if (p.certification === 'refusee' || p.statutHailandMap === 'refusee') return s('refusee', 'Demande refusée', 'L’adresse n’a pas pu être confirmée.', 'Repérez à nouveau le bâtiment (« Changer » sur votre adresse), puis redemandez.', 'L’équipe a indiqué le motif ci-dessous.');
  return s('a_demander', 'Étape 3 · la certification', 'L’adresse n’est pas encore certifiée.', 'Touchez « Demander la certification » (gratuit).', 'L’équipe vérifie, puis un agent passe sur place.');
}
