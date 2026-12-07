import { describe, expect, it } from 'vitest';
import { etatProduit, pastilleEtat, stockTotal, texteBilan } from './stock';

describe('état des produits (lot V3)', () => {
  it('disponible, stock faible, rupture, masqué', () => {
    expect(etatProduit(true, 12)).toBe('disponible');
    expect(etatProduit(true, 4)).toBe('faible');
    expect(etatProduit(true, 0)).toBe('rupture');
    expect(etatProduit(false, 12)).toBe('masque');
    expect(stockTotal([{ stock: 2 }, { stock: 1 }])).toBe(3);
    expect(pastilleEtat('faible', 3)[1]).toBe('Stock faible · 3');
  });
  it('bilan d’une modification groupée', () => {
    expect(texteBilan({ modifies: 3, inchanges: [], echecs: [] })).toEqual({ tone: 'ok', text: '3 produits modifiés.' });
    expect(texteBilan({ modifies: 1, inchanges: ['Sac'], echecs: ['Robe'] })).toEqual({ tone: 'err', text: '1 produit modifié · 1 sans changement (pas en promotion) : Sac · 1 non modifié, réessayez : Robe.' });
  });
});
