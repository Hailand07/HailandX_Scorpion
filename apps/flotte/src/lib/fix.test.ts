import { describe, expect, it } from 'vitest';
import { acceptFix, smoothFix, type Raw } from './fix';

const at = (lat: number, lng: number, accuracy: number, t: number, speed: number | null = 0): Raw => ({ lat, lng, accuracy, speed, at: t });
const A = at(9.54, -13.66, 10, 0);

describe('mesures gardées (§73)', () => {
  it('la première mesure est toujours gardée, même imprécise', () => {
    expect(acceptFix(null, at(9.54, -13.66, 900, 0))).toBe(true);
  });
  it('mesure imprécise ignorée tant qu’une bonne mesure récente existe, acceptée ensuite', () => {
    expect(acceptFix(A, at(9.5401, -13.66, 300, 5_000))).toBe(false);
    expect(acceptFix(A, at(9.5401, -13.66, 300, 31_000))).toBe(true);
  });
  it('saut impossible écarté (1 km en 2 s), déplacement normal gardé (≈ 30 m en 3 s)', () => {
    expect(acceptFix(A, at(9.549, -13.66, 10, 2_000))).toBe(false);
    expect(acceptFix(A, at(9.54027, -13.66, 10, 3_000))).toBe(true);
  });
});

describe('lissage (§73)', () => {
  it('à l’arrêt : la position tremblante est rapprochée de la précédente, la précision s’améliore', () => {
    const s = smoothFix(A, at(9.5401, -13.66, 10, 1_000));
    expect(s.lat).toBeGreaterThan(9.54); expect(s.lat).toBeLessThan(9.5401);
    expect(s.accuracy).toBeLessThan(10);
  });
  it('une mesure bien plus précise l’emporte presque entièrement', () => {
    const s = smoothFix(at(9.54, -13.66, 60, 0), at(9.5401, -13.66, 5, 1_000));
    expect(s.lat).toBeGreaterThan(9.54009);
  });
  it('en mouvement (> 11 km/h) : mesure prise telle quelle', () => {
    const n = at(9.5405, -13.66, 8, 1_000, 6);
    expect(smoothFix(A, n)).toEqual(n);
  });
});
