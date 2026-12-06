import { describe, expect, it } from 'vitest';
import { debutChargement, debutPeriode, phraseResume, resumer, type LigneGain } from './gains';

const l = (o: Partial<LigneGain>): LigneGain => ({ id: Math.random(), kind: 'gain_livreur', amount_gnf: 10000, created_at: '2026-12-09T10:00:00', parcels: { status: 'remis', distance_km: 5, shops: { name: 'Djigo' } }, ...o });

describe('gains par période', () => {
  const now = new Date('2026-12-09T15:00:00'); // mercredi
  it('début de jour, de semaine (lundi) et de mois', () => {
    expect(debutPeriode('jour', now).getDate()).toBe(9);
    expect(debutPeriode('semaine', now).getDate()).toBe(7);
    expect(debutPeriode('mois', now).getDate()).toBe(1);
    expect(debutPeriode('semaine', new Date('2026-12-07T08:00:00')).getDate()).toBe(7);
    expect(debutPeriode('semaine', new Date('2026-12-06T08:00:00')).getDate()).toBe(30); // dimanche → lundi 30 novembre
  });
  it('le chargement remonte à la semaine si elle commence le mois précédent', () => {
    expect(debutChargement(new Date('2026-12-02T08:00:00')).getMonth()).toBe(10);
    expect(debutChargement(now).getDate()).toBe(1);
  });
  it('compte livraisons, kilomètres, déplacements payés et retours ; ignore les montants négatifs et les dates hors période', () => {
    const r = resumer([
      l({}), l({ parcels: { status: 'remis', distance_km: 2.4, shops: null } }),
      l({ amount_gnf: 5000, parcels: { status: 'annule', distance_km: 3, shops: null } }),
      l({ kind: 'gain_retour', amount_gnf: 15000, parcels: null }),
      l({ amount_gnf: -8000 }), l({ created_at: '2026-12-01T09:00:00' }),
    ], debutPeriode('semaine', now));
    expect(r.total).toBe(40000);
    expect([r.livraisons, r.km, r.deplacements, r.retours]).toEqual([2, 7.4, 1, 1]);
    expect(phraseResume(r)).toBe('2 livraisons · 7,4 km · 1 déplacement payé · 1 retour');
  });
  it('phrase sans activité', () => {
    expect(phraseResume(resumer([], now))).toBe('0 livraison');
  });
});
