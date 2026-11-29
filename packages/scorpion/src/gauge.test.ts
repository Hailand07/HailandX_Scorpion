import { describe, expect, it } from 'vitest';
import { signalGauge, tipIndex } from './gpsAcquisition';

describe('jauge du signal (§68, lot B)', () => {
  it('rien reçu, faible, moyen, bon', () => {
    expect(signalGauge(null)).toEqual({ bars: 0, label: 'Recherche du signal' });
    expect(signalGauge({ accuracy: 120 }).bars).toBe(1);
    expect(signalGauge({ accuracy: 30 }).bars).toBe(1);
    expect(signalGauge({ accuracy: 18 }).bars).toBe(2);
    expect(signalGauge({ accuracy: 10 }).bars).toBe(3);
    expect(signalGauge({ accuracy: 6 }).label).toBe('Bon signal');
  });
  it('un conseil à la fois, en boucle', () => {
    expect(tipIndex(0, 3)).toBe(0);
    expect(tipIndex(5000, 3)).toBe(1);
    expect(tipIndex(14999, 3)).toBe(2);
    expect(tipIndex(15000, 3)).toBe(0);
    expect(tipIndex(-10, 3)).toBe(0);
    expect(tipIndex(1000, 0)).toBe(0);
  });
});
