/**
 * État d'un produit pour le vendeur (lot V3, `HAILANDX.md` §104.5) : disponible, stock faible, rupture, masqué.
 * Stock faible = moins de 5 pièces au total (toutes variantes) : à réapprovisionner bientôt.
 */
export const SEUIL_STOCK_FAIBLE = 5;
export type EtatProduit = 'disponible' | 'faible' | 'rupture' | 'masque';

export const stockTotal = (variantes: { stock: number }[] | null | undefined) => (variantes ?? []).reduce((n, v) => n + v.stock, 0);

export function etatProduit(actif: boolean, stock: number): EtatProduit {
  if (!actif) return 'masque';
  if (stock <= 0) return 'rupture';
  return stock < SEUIL_STOCK_FAIBLE ? 'faible' : 'disponible';
}

/** Libellé et couleur de l'état (pastille). */
export function pastilleEtat(etat: EtatProduit, stock: number): [string, string] {
  switch (etat) {
    case 'masque': return ['bg-sand text-muted', `Masqué${stock > 0 ? ` · ${stock} en stock` : ''}`];
    case 'rupture': return ['bg-warn-soft text-warn', 'Rupture'];
    case 'faible': return ['bg-amber-soft text-[#7a5500]', `Stock faible · ${stock}`];
    default: return ['bg-ok-soft text-ok', `${stock} en stock`];
  }
}

/** Bilan d'une modification groupée : combien ont été modifiés, laissés tels quels, ou ont échoué (avec leurs noms). */
export interface Bilan { modifies: number; inchanges: string[]; echecs: string[] }
export function texteBilan(b: Bilan): { tone: 'ok' | 'err'; text: string } {
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const parts = [`${pluriel(b.modifies, 'produit')} modifié${b.modifies > 1 ? 's' : ''}`];
  if (b.inchanges.length) parts.push(`${b.inchanges.length} sans changement (pas en promotion) : ${b.inchanges.join(', ')}`);
  if (b.echecs.length) parts.push(`${b.echecs.length} non modifié${b.echecs.length > 1 ? 's' : ''}, réessayez : ${b.echecs.join(', ')}`);
  return { tone: b.echecs.length ? 'err' : 'ok', text: `${parts.join(' · ')}.` };
}
