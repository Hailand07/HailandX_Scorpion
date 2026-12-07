import { describe, expect, it } from 'vitest';
import { contributionParColis, reserve, seuilColisJour, simuler, type Hypotheses } from './prevision';

const h: Hypotheses = {
  panierGnf: 200_000, livraisonGnf: 20_000, commissionPct: 8, partLivreurPct: 90, enLignePct: 0, fraisPaiementPct: 2, fraisPaiementFixeGnf: 200,
  variablesParColisGnf: 0, annulationPct: 0, chargesFixesMoisGnf: 9_000_000, usureMoisGnf: 0, fixesPar100Gnf: 0,
};

describe('prévisions (C9)', () => {
  it('contribution d’un colis : commission + marge de livraison', () => {
    expect(contributionParColis(h)).toBe(16_000 + 2_000);
  });
  it('les frais de paiement ne portent que sur la part payée en ligne', () => {
    expect(contributionParColis({ ...h, enLignePct: 50 })).toBe(18_000 - 0.5 * (220_000 * 0.02 + 200));
  });
  it('simulation à 10 colis par jour', () => {
    const s = simuler(h, 10);
    expect(s.colisMois).toBe(300);
    expect(s.genereGnf).toBe(300 * 18_000);
    expect(s.resultatGnf).toBe(300 * 18_000 - 9_000_000);
  });
  it('les annulations ne rapportent rien', () => {
    expect(simuler({ ...h, annulationPct: 10 }, 100).remisMois).toBe(2700);
  });
  it('seuil de rentabilité : arrondi au colis supérieur, null si chaque colis fait perdre', () => {
    expect(seuilColisJour(h)).toBe(17); // 9 000 000 / 18 000 = 500 colis par mois → 16,7 par jour
    expect(seuilColisJour({ ...h, commissionPct: 0, partLivreurPct: 100, variablesParColisGnf: 1 })).toBeNull();
  });
  it('la structure grandit par tranche de 100 colis par jour', () => {
    const g = { ...h, fixesPar100Gnf: 5_000_000 };
    expect(simuler(g, 100).fixesGnf).toBe(9_000_000);
    expect(simuler(g, 101).fixesGnf).toBe(14_000_000);
    expect(simuler(g, 1000).fixesGnf).toBe(54_000_000);
    expect(seuilColisJour({ ...g, chargesFixesMoisGnf: 60_000_000 })).toBe(121); // 112 → tranche 2 : 65 M / 540 000 = 120,4
  });
  it('réserve : 3 mois, 6 avant une expansion', () => {
    expect(reserve(h)).toBe(27_000_000);
    expect(reserve({ ...h, usureMoisGnf: 1_000_000 }, true)).toBe(60_000_000);
  });
});
