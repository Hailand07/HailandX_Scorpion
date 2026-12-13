import { describe, expect, it } from 'vitest';
import { lirePage, rapprocher, type OperationCcp, type PaiementHx } from './rapprochementCcp';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', C = '33333333-3333-4333-8333-333333333333', D = '44444444-4444-4444-8444-444444444444';
const op = (cmd: string, amount: number, extra: Partial<OperationCcp> = {}): OperationCcp => ({ order_id: `${cmd}-lx9`, amount, commission_amount: Math.round(amount * 0.02), is_canceled: false, payment_method: 'orange_money', transaction_date: '2026-12-10T10:00:00Z', ...extra });
const pay = (cmd: string, amount: number, status: string, extra: Partial<PaiementHx> = {}): PaiementHx => ({ order_id: cmd, amount_gnf: amount, status, provider_fee_gnf: null, paid_at: '2026-12-10T10:01:00Z', created_at: '2026-12-10T09:59:00Z', provider_test: false, ...extra });

describe('vérification automatique Chap Chap Pay (§113)', () => {
  it('rapproche, signale les écarts et donne les frais réels à enregistrer', () => {
    const r = rapprocher(
      [op(A, 50000), op(B, 30000), op(C, 20000), op('99999999-9999-4999-8999-999999999999', 10000), { amount: -100000, payment_description: 'Règlement', transaction_date: '2026-12-11T08:00:00Z' }],
      [pay(A, 50000, 'paye'), pay(B, 30000, 'initie'), pay(C, 25000, 'paye'), pay(D, 40000, 'paye', { paid_at: '2026-12-10T12:00:00Z' })],
    );
    const de = (cmd: string) => r.lignes.find((l) => l.commande === cmd)!;
    expect(de(A)).toMatchObject({ constat: 'ok', frais_a_enregistrer: 1000 });
    expect(de(B).constat).toBe('recu_non_enregistre');
    expect(de(C).constat).toBe('montant_different');
    expect(de('99999999-9999-4999-8999-999999999999').constat).toBe('inconnu');
    // D payé chez nous pendant la période, absent chez Chap Chap Pay.
    expect(de(D).constat).toBe('enregistre_non_recu');
    expect(r.autres).toHaveLength(1); // le règlement vers le compte de Hailand n'est pas un paiement de commande
    expect(r.recu_gnf).toBe(110000);
    expect(r.frais_gnf).toBe(1000 + 600 + 400 + 200);
    expect(r.anomalies).toBe(4);
    expect(r.lignes[0]!.constat).toBe('recu_non_enregistre'); // le plus grave en premier
  });
  it('frais déjà connus : rien à enregistrer ; annulée chez Chap Chap Pay mais payée chez nous : signalé', () => {
    const r = rapprocher([op(A, 50000, { commission_amount: 1000 }), op(B, 30000, { is_canceled: true })], [pay(A, 50000, 'paye', { provider_fee_gnf: 1000 }), pay(B, 30000, 'paye')]);
    expect(r.lignes.find((l) => l.commande === A)).toMatchObject({ constat: 'ok', frais_a_enregistrer: null });
    expect(r.lignes.find((l) => l.commande === B)!.constat).toBe('annule_chez_ccp');
    expect(r.recu_gnf).toBe(50000); // l'opération annulée ne compte pas
  });
  it('un paiement hors de la période lue, ou de test, n’est pas déclaré manquant', () => {
    const r = rapprocher([op(A, 50000)], [pay(A, 50000, 'paye'), pay(B, 1000, 'paye', { paid_at: '2026-11-01T00:00:00Z' }), pay(C, 1000, 'paye', { provider_test: true })]);
    expect(r.anomalies).toBe(0);
  });
  it('pages : suit la page suivante annoncée, s’arrête sinon', () => {
    expect(lirePage({ transactions: [op(A, 1)], pager: { current_page: 1, next_page: 2, total_pages: 3 } }).suivante).toBe(2);
    expect(lirePage({ transactions: [], pager: { current_page: 3, next_page: 3, total_pages: 3 } }).suivante).toBeNull();
    expect(lirePage(null)).toEqual({ operations: [], suivante: null });
  });
});
