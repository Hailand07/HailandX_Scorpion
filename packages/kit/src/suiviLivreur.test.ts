import { describe, expect, it } from 'vitest';
import { aRecalculer, accrocher, couper, flecheLivreur, secondesRestantes, type Pt } from './suiviLivreur';

// Route qui monte plein nord sur ~333 m, puis part plein est sur ~220 m.
const A: Pt = [-13.66, 9.54], B: Pt = [-13.66, 9.543], C: Pt = [-13.658, 9.543];
const route: Pt[] = [A, [-13.66, 9.5415], B, C];

describe('suivi du livreur côté client (2026-12-08)', () => {
  it('la flèche est accrochée à l’itinéraire et orientée comme la route', () => {
    const gps: Pt = [A[0] + 0.00007, A[1] + 0.0015]; // ~8 m à l'est
    const f = flecheLivreur(route, gps, 135);
    expect(f.accrochee).toBe(true);
    expect(f.at[0]).toBeCloseTo(A[0], 6);
    expect(f.cap).toBeCloseTo(0, 0);
  });
  it('hors route ou au bout de l’itinéraire : vraie position', () => {
    const loin: Pt = [A[0] + 0.001, A[1] + 0.0015];
    expect(flecheLivreur(route, loin, 90)).toEqual({ at: loin, cap: 90, accrochee: false });
    const fin: Pt = [C[0] - 0.0001, C[1]];
    expect(flecheLivreur(route, fin, 80).accrochee).toBe(false);
  });
  it('autre chemin pris : itinéraire à recalculer', () => {
    expect(aRecalculer(null, A)).toBe(true);
    expect(aRecalculer(route, [A[0] + 0.00007, A[1] + 0.001])).toBe(false);
    expect(aRecalculer(route, [A[0] + 0.001, A[1] + 0.001])).toBe(true);
  });
  it('parcouru et restant', () => {
    const a = accrocher(route, B)!;
    expect(Math.round(a.parcouru)).toBe(334);
    const { fait, reste } = couper(route, [-13.66, 9.5415]);
    expect(fait.at(-1)).toEqual(reste[0]);
    expect(reste.at(-1)).toEqual(C);
  });
  it('heure d’arrivée sur le trajet restant', () => {
    // À mi-chemin du premier tronçon (~167 m sur ~553 m) : il reste ~70 % des 120 s.
    expect(secondesRestantes(route, 120, [-13.66, 9.5415])).toBe(84);
    expect(secondesRestantes(route, 120, C)).toBe(0);
    expect(secondesRestantes(route, 120, [A[0] + 0.01, A[1]])).toBeNull();
    expect(secondesRestantes(null, 120, A)).toBeNull();
  });
});
