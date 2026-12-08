import { describe, expect, it } from 'vitest';
import { etapeDe, evaluerColis, parEtape, resumeColis, type Colis } from './colis';

const T = Date.parse('2026-12-08T12:00:00Z');
const c = (id: string, status: string, min: number, incident: string | null = null): Colis => ({
  id, code: id.toUpperCase(), status, boutique: 'Kadi Wax', shop_id: 's', livreur: null, courier_id: null, quartier: null, commune: null,
  montant_gnf: 100000, especes_gnf: null, incident, cree_le: new Date(T - min * 60_000).toISOString(), etape_depuis: new Date(T - min * 60_000).toISOString(),
});

describe('colis en direct (§105.3)', () => {
  it('chaque statut a son étape ; un incident passe en « Problème »', () => {
    expect(etapeDe({ status: 'mission_proposee', incident: null })).toBe('sans_livreur');
    expect(etapeDe({ status: 'retire', incident: null })).toBe('en_livraison');
    expect(etapeDe({ status: 'retire', incident: 'absent' })).toBe('probleme');
    expect(etapeDe({ status: 'litige', incident: null })).toBe('probleme');
  });
  it('vert, orange à 75 % du délai, rouge au-delà', () => {
    expect(evaluerColis(c('a', 'prepare', 10), T).ton).toBe('ok');
    expect(evaluerColis(c('a', 'prepare', 16), T).ton).toBe('attention');
    expect(evaluerColis(c('a', 'prepare', 25), T).ton).toBe('retard');
  });
  it('rangés par étape, le plus en retard en haut', () => {
    const r = parEtape([c('a', 'retire', 10), c('b', 'retire', 70), c('d', 'attente_vendeur', 5)], T);
    expect(r.en_livraison.map((x) => x.id)).toEqual(['b', 'a']);
    expect(r.vendeur).toHaveLength(1);
    expect(r.probleme).toHaveLength(0);
  });
  it('résumé', () => {
    expect(resumeColis({ colis: [c('a', 'retire', 70), c('b', 'accepte', 5)], remis_aujourdhui: 9, annules_aujourdhui: 0, duree_moyenne_min: 74 }, T))
      .toBe('2 colis en cours · 1 en retard · 9 remis aujourd’hui · 74 min en moyenne de la commande à la remise.');
    expect(resumeColis({ colis: [], remis_aujourdhui: 0, annules_aujourdhui: 0, duree_moyenne_min: null }, T)).toBe('Aucun colis en cours · 0 remis aujourd’hui.');
  });
});
