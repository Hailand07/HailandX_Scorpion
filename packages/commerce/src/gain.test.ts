import { describe, expect, it } from 'vitest';
import { DEFAULT_COURIER_SHARE_BPS, courierGainGnf } from './money';

describe('gain du livreur', () => {
  it('applique la part livreur au frais de livraison', () => {
    expect(courierGainGnf(10000, 9000)).toBe(9000);
    expect(courierGainGnf(7500, 9000)).toBe(6750);
  });
  it('arrondit comme la base (round)', () => {
    expect(courierGainGnf(6005, 9000)).toBe(5405); // 5404,5 → 5405
  });
  it('prend la part par défaut de la base sans réglage', () => {
    expect(courierGainGnf(10000)).toBe(10000 * DEFAULT_COURIER_SHARE_BPS / 10000);
  });
  it('borne les valeurs absurdes', () => {
    expect(courierGainGnf(-500, 9000)).toBe(0);
    expect(courierGainGnf(10000, 20000)).toBe(10000);
    expect(courierGainGnf(Number.NaN, 9000)).toBe(0);
  });
});
