import { describe, expect, it } from 'vitest';
import { blocage, etape, parUrgence, suivi } from './orders';

const c = (status: string, minutes: number, orders: Record<string, string | null> = { payment_method: 'livraison' }) =>
  ({ status: status as never, created_at: new Date(Date.UTC(2026, 11, 7, 10, 0) - minutes * 60_000).toISOString(), orders });

describe('commandes du vendeur (lot V2)', () => {
  it('distingue ce qui est vraiment à préparer de ce qui est bloqué', () => {
    expect(blocage(c('attente_vendeur', 5))).toBeNull();
    expect(blocage(c('attente_vendeur', 5, { payment_method: 'livraison', confirmation: 'a_confirmer' }))).toBe('a_confirmer');
    expect(blocage(c('attente_vendeur', 5, { payment_method: 'orange_money', payment_status: 'en_attente' }))).toBe('paiement');
    expect(blocage(c('attente_vendeur', 5, { payment_method: 'orange_money', payment_status: 'bloque' }))).toBeNull();
    expect(etape(c('attente_vendeur', 5, { payment_method: 'livraison', confirmation: 'a_confirmer' }))).toBe('bloquee');
    expect(etape(c('mission_proposee', 5))).toBe('attend_livreur');
    expect(etape(c('accepte', 5))).toBe('livreur_en_route');
  });
  it('trie par urgence : à préparer (le plus ancien d’abord), livreur en route, attend le livreur, bloquée', () => {
    const l = [c('mission_proposee', 10), c('attente_vendeur', 5), c('attente_vendeur', 60, { payment_method: 'livraison', confirmation: 'a_confirmer' }), c('attente_vendeur', 30), c('accepte', 1)];
    expect(parUrgence(l).map((x) => `${x.status}:${etape(x)}`)).toEqual([
      'attente_vendeur:a_preparer', 'attente_vendeur:a_preparer', 'accepte:livreur_en_route', 'mission_proposee:attend_livreur', 'attente_vendeur:bloquee',
    ]);
    expect(parUrgence(l)[0]!.created_at < parUrgence(l)[1]!.created_at).toBe(true);
  });
  it('suivi en 8 étapes', () => {
    const s = suivi({ status: 'accepte', payment_method: 'orange_money', payment_status: 'bloque', confirmation: null, events: [{ kind: 'cree', at: 'a' }, { kind: 'prepare', at: 'b' }, { kind: 'propose', at: 'b' }, { kind: 'accepte', at: 'c' }] });
    expect(s).toHaveLength(8);
    expect(s.map((x) => x.fait)).toEqual([true, true, true, true, true, true, false, false]);
    const bloque = suivi({ status: 'attente_vendeur', payment_method: 'livraison', confirmation: 'a_confirmer', events: [{ kind: 'cree', at: 'a' }] });
    expect(bloque[2]).toMatchObject({ fait: false, note: 'Hailand appelle le client pour confirmer' });
    expect(bloque[1]!.texte).toBe('Paiement : espèces à la remise');
  });
});
