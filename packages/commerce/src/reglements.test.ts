import { describe, expect, it } from 'vitest';
import { reglementsParMission, type Ecriture, type MissionBase } from './reglements';

const S = 'boutique-1', L = 'livreur-1';
const e = (account: string, kind: string, amount_gnf: number, parcel_id: string | null, account_id: string | null, created_at = '2026-12-09T10:00:00Z'): Ecriture => ({ account, kind, amount_gnf, parcel_id, account_id, created_at });
/** Colis remis payé en espèces, comme en production (§104.12) : 18 000 d'articles, 16 500 de livraison. */
const especes = (p: string): Ecriture[] => [
  e('escrow', 'encaissement_especes', 34500, p, null), e('courier_cash', 'especes_encaissees', 34500, p, L),
  e('shop', 'reglement_vendeur', 16560, p, S), e('courier', 'gain_livreur', 14850, p, L),
  e('platform', 'commission', 1440, p, null), e('platform', 'marge_livraison', 1650, p, null), e('escrow', 'liberation', -34500, p, null),
  e('courier', 'gain_garde_especes', -14850, p, L), e('courier_cash', 'gain_garde_especes', -14850, p, L),
];
const M = (id: string, remis_le: string, paiement = 'livraison'): MissionBase => ({ id, remis_le, shop_id: S, courier_id: L, paiement });

describe('règlement de chaque mission (§112)', () => {
  it('espèces, rien reversé : livreur payé (gardé), vendeur et Hailand à régler, 19 650 à reverser', () => {
    const [r] = reglementsParMission([M('c1', '2026-12-09')], especes('c1'));
    expect(r!.paye_client).toBe(34500);
    expect(r!.livreur).toMatchObject({ montant: 14850, garde: 14850, etat: 'regle' });
    expect(r!.vendeur).toMatchObject({ montant: 16560, regle: 0, etat: 'a_regler' });
    expect(r!.hailand).toMatchObject({ montant: 3090, commission: 1440, marge: 1650, etat: 'a_regler' });
    expect(r!.a_reverser).toMatchObject({ montant: 19650, etat: 'a_regler' });
    expect(r!.etat).toBe('partiel');
  });
  it('espèces reversées et vendeur payé : la plus ancienne mission est réglée d’abord', () => {
    const l = [...especes('c1'), ...especes('c2'), e('courier_cash', 'especes_reversees', -25000, null, L), e('shop', 'reversement_vendeur', -16560, null, S)];
    const [a, b] = reglementsParMission([M('c2', '2026-12-10'), M('c1', '2026-12-09')], l);
    // c1 (plus ancienne) : espèces reversées en entier, Hailand encaissé, vendeur payé.
    const c1 = [a, b].find((x) => x!.id === 'c1')!, c2 = [a, b].find((x) => x!.id === 'c2')!;
    expect(c1.a_reverser).toMatchObject({ regle: 19650, etat: 'regle' });
    expect(c1.hailand.etat).toBe('regle');
    expect(c1.vendeur.etat).toBe('regle');
    expect(c1.etat).toBe('regle');
    // c2 : il reste 5 350 reversés sur 19 650 ; Hailand au prorata ; vendeur pas encore payé.
    expect(c2.a_reverser).toMatchObject({ regle: 5350, reste: 14300, etat: 'partiel' });
    expect(c2.hailand.regle).toBe(Math.round(3090 * 5350 / 19650));
    expect(c2.vendeur.etat).toBe('a_regler');
    // L'ordre d'entrée est gardé.
    expect(a!.id).toBe('c2');
  });
  it('paiement en ligne : Hailand encaissé au paiement, livreur et vendeur à verser', () => {
    const p = 'c3';
    const l = [e('escrow', 'encaissement', 34500, p, null), e('shop', 'reglement_vendeur', 16560, p, S), e('courier', 'gain_livreur', 14850, p, L), e('platform', 'commission', 1440, p, null), e('platform', 'marge_livraison', 1650, p, null), e('courier', 'reversement_livreur', -10000, null, L)];
    const [r] = reglementsParMission([M(p, '2026-12-11', 'en_ligne')], l);
    expect(r!.a_reverser).toBeNull();
    expect(r!.paye_client).toBe(34500);
    expect(r!.hailand.etat).toBe('regle');
    expect(r!.livreur).toMatchObject({ regle: 10000, reste: 4850, etat: 'partiel' });
    expect(r!.vendeur.etat).toBe('a_regler');
  });
  it('solde d’ouverture : dû plus ancien, payé avant les missions', () => {
    const l = [...especes('c1'), e('shop', 'solde_ouverture', 5000, null, S), e('shop', 'reversement_vendeur', -16560, null, S)];
    const [r] = reglementsParMission([M('c1', '2026-12-09')], l);
    expect(r!.vendeur).toMatchObject({ regle: 11560, reste: 5000, etat: 'partiel' });
  });
});
