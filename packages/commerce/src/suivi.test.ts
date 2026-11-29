import { describe, expect, it } from 'vitest';
import { arriveeTexte, distanceM } from './suivi';

describe('arrivée du livreur (§72)', () => {
  it('distance à vol d’oiseau', () => {
    expect(Math.round(distanceM({ lat: 9.5, lng: -13.6 }, { lat: 9.509, lng: -13.6 }))).toBeGreaterThan(990);
  });
  it('texte selon la distance', () => {
    expect(arriveeTexte(100)).toContain('presque arrivé');
    expect(arriveeTexte(820)).toBe('Le livreur est à 800 m · arrivée dans ≈ 3 min');
    expect(arriveeTexte(5000)).toBe('Le livreur est à 5 km · arrivée dans ≈ 20 min');
    expect(arriveeTexte(Number.NaN)).toBe('');
  });
});
