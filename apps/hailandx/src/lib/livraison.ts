'use client';

/**
 * Choix fait à l'étape « Livraison » (§88), relu par l'étape « Paiement » : une adresse du compte, ou une nouvelle adresse
 * (position du téléphone ou quartier choisi ; le livreur appelle le client pour trouver sa porte, §82). Gardé pour l'onglet seulement.
 */
export type Livraison =
  | { sorte: 'adresse'; id: string; nom: string; lieu: string; telephone: string }
  | { sorte: 'nouvelle'; lng: number; lat: number; acc: number | null; quartierId: string | null; lieu: string; telephone: string };

const KEY = 'hx-livraison';

export function garderLivraison(l: Livraison) {
  try { sessionStorage.setItem(KEY, JSON.stringify(l)); } catch { /* stockage refusé : l'étape Paiement renverra à Livraison */ }
}

export function lireLivraison(): Livraison | null {
  try {
    const l = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Livraison | null;
    if (!l || typeof l.telephone !== 'string') return null;
    if (l.sorte === 'adresse' && typeof l.id === 'string') return l;
    if (l.sorte === 'nouvelle' && Number.isFinite(l.lng) && Number.isFinite(l.lat)) return l;
    return null;
  } catch { return null; }
}
