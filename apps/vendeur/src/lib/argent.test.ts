import { describe, expect, it } from 'vitest';
import { duree, qualite, releve } from './argent';
import { situationOuverture } from './ouverture';

const D = '2026-12-01T00:00:00Z';
const colis = [
  { id: 'a', status: 'remis', subtotal_gnf: 100000, created_at: '2026-12-02T10:00:00Z', ready_at: '2026-12-02T10:30:00Z', delivered_at: '2026-12-02T15:00:00Z' },
  { id: 'b', status: 'remis', subtotal_gnf: 50000, created_at: '2026-11-28T10:00:00Z', ready_at: '2026-11-28T11:30:00Z', delivered_at: '2026-12-01T09:00:00Z' },
  { id: 'c', status: 'annule', subtotal_gnf: 80000, created_at: '2026-12-03T10:00:00Z', cancelled_by: 'vendeur' },
  { id: 'd', status: 'attente_vendeur', subtotal_gnf: 20000, created_at: '2026-12-04T10:00:00Z' },
];
const lignes = [
  { kind: 'reglement_vendeur', amount_gnf: 92000, parcel_id: 'a', created_at: '2026-12-02T15:00:00Z' },
  { kind: 'reglement_vendeur', amount_gnf: 46000, parcel_id: 'b', created_at: '2026-12-01T09:00:00Z' },
  { kind: 'reversement_vendeur', amount_gnf: -100000, parcel_id: null, created_at: '2026-12-05T09:00:00Z' },
];

describe('argent et qualité du vendeur (lot V4)', () => {
  it('relevé : commandé, remis, commission, reçu, versé, retraits demandés', () => {
    expect(releve(colis, lignes, [{ amount_gnf: 30000, status: 'demande', created_at: D }], D)).toEqual({ commande: 120000, remis: 150000, commission: 12000, recu: 138000, reprises: 0, verse: 100000, retraitsDemandes: 30000 });
  });
  it('qualité du service', () => {
    expect(qualite(colis, D)).toEqual({ recues: 3, remises: 1, annulees: 1, annuleesParVous: 1, tauxAnnulation: 33, preparationMin: 30, panierMoyen: 60000 });
    expect(qualite([], D).tauxAnnulation).toBeNull();
    expect(duree(85)).toBe('1 h 25');
    expect(duree(18)).toBe('18 min');
  });
  it('situation de l’ouverture : ce qui bloque, ce qu’il faut faire, ce qui dépend de Hailand', () => {
    const base = { aUneAdresse: true, boutique: { status: 'preparation' }, adresseRattachee: true, niveau: 2, certification: null, statutHailandMap: null } as const;
    expect(situationOuverture({ ...base, aUneAdresse: false, boutique: null }).cle).toBe('adresse');
    expect(situationOuverture({ ...base, boutique: null }).cle).toBe('boutique');
    expect(situationOuverture({ ...base, adresseRattachee: false }).cle).toBe('adresse_a_rattacher');
    expect(situationOuverture(base).cle).toBe('a_demander');
    expect(situationOuverture({ ...base, certification: 'a_verifier' }).cle).toBe('en_attente');
    expect(situationOuverture({ ...base, statutHailandMap: 'demandee' }).cle).toBe('chez_agent');
    expect(situationOuverture({ ...base, certification: 'refusee' }).cle).toBe('refusee');
    expect(situationOuverture({ ...base, niveau: 3 }).cle).toBe('prete');
    expect(situationOuverture({ ...base, boutique: { status: 'suspendue' } }).cle).toBe('suspendue');
    expect(situationOuverture({ ...base, boutique: { status: 'ouverte' } }).hailand).toMatch(/paiements/);
  });
});
