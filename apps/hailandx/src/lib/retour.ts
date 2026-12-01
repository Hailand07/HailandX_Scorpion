'use client';

/**
 * Où revenir depuis « Mon espace » (§87) : le dernier produit ou la dernière boutique ouverts par le client venu par un lien.
 * Gardé dans le navigateur seulement ; illisible ou absent = pas de carte « Reprendre mes achats ».
 */
export interface Retour { href: string; titre: string; sous: string; photo: string | null; sorte: 'produit' | 'boutique' }

const KEY = 'hx.retour';

export function memoriserRetour(r: Retour) {
  try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* navigation privée : sans importance */ }
}

export function lireRetour(): Retour | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Retour | null;
    return r && typeof r.href === 'string' && r.href.startsWith('/') && !r.href.startsWith('//') && typeof r.titre === 'string' ? r : null;
  } catch { return null; }
}
