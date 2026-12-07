import { describe, expect, it } from 'vitest';
import { montant, NATURE, usureMensuelle } from './comptabilite';

describe('comptabilité (lot C3)', () => {
  it('lit les montants saisis', () => {
    expect(montant('1 250 000')).toBe(1250000);
    expect(montant('12000000 GNF')).toBe(12000000);
    expect(montant('0')).toBeNull();
    expect(montant('-5')).toBeNull();
    expect(montant('abc')).toBeNull();
  });
  it('usure mensuelle d’un investissement', () => {
    expect(usureMensuelle(12_000_000, 36)).toBe(333333);
    expect(usureMensuelle(12_000_000, null)).toBe(0);
  });
  it('libellés courts des mouvements', () => {
    expect(NATURE.apport).toBe('Apport');
    expect(NATURE.virement).toBe('Virement');
  });
});
