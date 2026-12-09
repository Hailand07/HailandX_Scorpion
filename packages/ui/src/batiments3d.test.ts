import { describe, expect, it } from 'vitest';
import { anneaux, centreAnneau, hauteurBatiment } from './batiments3d';
import { carteDuMoment, estLeJour, HAILAND_NUIT, HAILAND_PAPIER } from './carteNuit';

const CARRE: [number, number][] = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]];

describe('bâtiments en 3D (§107)', () => {
  it('lit les anneaux extérieurs d’un Polygon ou d’un MultiPolygon, rien sinon', () => {
    expect(anneaux({ type: 'Polygon', coordinates: [CARRE, [[0.5, 0.5], [1, 0.5], [1, 1], [0.5, 0.5]]] })).toEqual([CARRE]);
    expect(anneaux({ type: 'MultiPolygon', coordinates: [[CARRE], [CARRE]] })).toHaveLength(2);
    expect(anneaux({ type: 'Point', coordinates: [0, 0] })).toEqual([]);
    expect(anneaux(null)).toEqual([]);
    expect(anneaux({ type: 'Polygon', coordinates: [[[0, 0], [1, 1]]] })).toEqual([]); // anneau incomplet
  });
  it('hauteur : 3,2 m par étage, au moins 4 m, plafonnée à 60 étages', () => {
    expect(hauteurBatiment(undefined)).toBe(4);
    expect(hauteurBatiment(1)).toBe(4);
    expect(hauteurBatiment(4)).toBeCloseTo(12.8);
    expect(hauteurBatiment(500)).toBeCloseTo(192);
  });
  it('centre d’un anneau (sans compter le point de fermeture)', () => {
    expect(centreAnneau(CARRE)).toEqual([1, 1]);
  });
});

describe('carte du moment', () => {
  it('papier de 6 h 30 à 18 h 30 (heure de Conakry), nuit sinon', () => {
    expect(estLeJour(new Date('2026-12-08T06:29:00Z'))).toBe(false);
    expect(estLeJour(new Date('2026-12-08T06:30:00Z'))).toBe(true);
    expect(estLeJour(new Date('2026-12-08T18:29:00Z'))).toBe(true);
    expect(estLeJour(new Date('2026-12-08T18:30:00Z'))).toBe(false);
    expect(carteDuMoment(new Date('2026-12-08T12:00:00Z')).style).toBe(HAILAND_PAPIER);
    expect(carteDuMoment(new Date('2026-12-08T22:00:00Z')).style).toBe(HAILAND_NUIT);
  });
  it('la carte de nuit a les couches du projecteur et du fil de fer', () => {
    const ids = HAILAND_NUIT.layers.map((l) => l.id);
    expect(ids).toEqual(expect.arrayContaining(['reseau', 'reseau-proche', 'bati-relief', 'bati-toit']));
  });
});
