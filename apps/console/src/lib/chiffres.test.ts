import { describe, expect, it } from 'vitest';
import { aujourdhui, totaux } from './chiffres';

describe('chiffres de la Console (lot C2)', () => {
  it('sépare commission, marge de livraison et frais de paiement', () => {
    const t = totaux([
      { account: 'platform', kind: 'commission', total_gnf: 8800, lignes: 2 },
      { account: 'platform', kind: 'annulation_commission', total_gnf: -4400, lignes: 1 },
      { account: 'platform', kind: 'marge_livraison', total_gnf: 1800, lignes: 2 },
      { account: 'platform', kind: 'frais_paiement', total_gnf: -1480, lignes: 1 },
      { account: 'platform', kind: 'frais_paiement_annulation', total_gnf: 1480, lignes: 1 },
      { account: 'platform', kind: 'indemnite_livreur', total_gnf: -4500, lignes: 1 },
      { account: 'escrow', kind: 'paiement', total_gnf: 64000, lignes: 1 },
      { account: 'courier_cash', kind: 'especes_encaissees', total_gnf: 64000, lignes: 1 },
    ]);
    expect(t).toEqual({ commission: 4400, margeLivraison: 1800, fraisPaiement: 0, autres: -4500, net: 1700, sequestre: 64000, especesLivreurs: 64000 });
  });
  it('journée de Conakry (UTC)', () => {
    expect(aujourdhui(new Date('2026-12-07T23:30:00Z'))).toEqual({ debut: '2026-12-07T00:00:00.000Z', fin: '2026-12-08T00:00:00.000Z' });
  });
});
