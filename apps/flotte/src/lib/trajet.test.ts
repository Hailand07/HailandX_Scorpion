import { describe, expect, it } from 'vitest';
import { garder } from './trajet';

const base = { at: 0, lat: 9.6, lng: -13.6, phase: 'vers_client' as const, colis: 'c1' };
const fix = (dtMs: number, nordM: number, accuracy = 6) => ({ at: dtMs, lat: 9.6 + nordM / 111_195, lng: -13.6, accuracy });

describe('trajet (lot T1)', () => {
  it('garde le premier point et tout changement de phase ou de colis', () => {
    expect(garder(null, fix(0, 0), 'libre', null)).toBe(true);
    expect(garder(base, fix(1000, 0), 'vers_retrait', 'c1')).toBe(true);
    expect(garder(base, fix(1000, 0), 'vers_client', 'c2')).toBe(true);
  });
  it('en mission : 4 s au moins, puis 8 m parcourus ou 30 s', () => {
    expect(garder(base, fix(3000, 20), 'vers_client', 'c1')).toBe(false);
    expect(garder(base, fix(5000, 10), 'vers_client', 'c1')).toBe(true);
    expect(garder(base, fix(5000, 2), 'vers_client', 'c1')).toBe(false);
    expect(garder(base, fix(31_000, 2), 'vers_client', 'c1')).toBe(true);
  });
  it('hors mission : 15 s au moins, puis 25 m ou 2 min', () => {
    const libre = { ...base, phase: 'libre' as const, colis: null };
    expect(garder(libre, fix(10_000, 100), 'libre', null)).toBe(false);
    expect(garder(libre, fix(16_000, 30), 'libre', null)).toBe(true);
    expect(garder(libre, fix(60_000, 5), 'libre', null)).toBe(false);
    expect(garder(libre, fix(121_000, 5), 'libre', null)).toBe(true);
  });
  it('écarte un point trop imprécis', () => {
    expect(garder(null, fix(0, 0, 80), 'libre', null)).toBe(false);
  });
});
