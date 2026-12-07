import { describe, expect, it } from 'vitest';
import { alertes, periode, variation, type Direction } from './direction';

const now = new Date('2026-12-09T15:00:00Z'); // mercredi
describe('tableau de bord de direction (lot C4)', () => {
  it('périodes et période précédente', () => {
    expect(periode('jour', now)).toMatchObject({ debut: '2026-12-09T00:00:00.000Z', fin: '2026-12-10T00:00:00.000Z', avantDebut: '2026-12-08T00:00:00.000Z' });
    expect(periode('semaine', now)).toMatchObject({ debut: '2026-12-07T00:00:00.000Z', fin: '2026-12-14T00:00:00.000Z', avantDebut: '2026-11-30T00:00:00.000Z' });
    expect(periode('mois', now)).toMatchObject({ debut: '2026-12-01T00:00:00.000Z', fin: '2027-01-01T00:00:00.000Z', avantDebut: '2026-11-01T00:00:00.000Z', avantFin: '2026-12-01T00:00:00.000Z' });
    expect(periode('annee', now)).toMatchObject({ debut: '2026-01-01T00:00:00.000Z', avantDebut: '2025-01-01T00:00:00.000Z' });
    expect(periode('perso', now, '2026-11-01', '2026-11-10')).toMatchObject({ debut: '2026-11-01T00:00:00.000Z', fin: '2026-11-11T00:00:00.000Z', avantDebut: '2026-10-22T00:00:00.000Z' });
  });
  it('variation', () => {
    expect(variation(150, 100)).toBe(50);
    expect(variation(-50, 100)).toBe(-150);
    expect(variation(10, 0)).toBeNull();
  });
  it('alertes', () => {
    const d = { genere_gnf: 10000, depense_gnf: 20000, resultat_gnf: -10000, frais_paiement_gnf: 3000, colis: 10, colis_annules: 0,
      tresorerie: { tresorerie_gnf: 0, autres_total_gnf: 5000, libre_gnf: -5000, reserve_cible_gnf: 900000, a_recevoir_livreurs_gnf: 0, autres: {} } } as unknown as Direction;
    const a = alertes(d, 1).map((x) => x.texte);
    expect(a[0]).toMatch(/argent libre est négatif/);
    expect(a.join(' ')).toMatch(/perd de l’argent/);
    expect(a.join(' ')).toMatch(/30 %/);
    expect(a.join(' ')).toMatch(/1 rapprochement/);
  });
});
