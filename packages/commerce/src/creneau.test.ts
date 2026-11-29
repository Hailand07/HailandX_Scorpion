import { describe, expect, it } from 'vitest';
import { communesTexte, creneauTexte, heureTexte, joursTexte, jourTexte, missionJourTexte, missionPlusTard, ficheLivraison } from './creneau';

describe('créneau de livraison (§64)', () => {
  const lundi = new Date('2026-11-23T10:00:00Z');
  it('heures', () => {
    expect(heureTexte('14:00')).toBe('14 h');
    expect(heureTexte('09:30')).toBe('9 h 30');
  });
  it('jour promis', () => {
    expect(jourTexte('2026-11-23', lundi)).toBe('aujourd’hui');
    expect(jourTexte('2026-11-24', lundi)).toBe('demain');
    expect(jourTexte('2026-11-26', lundi)).toBe('jeudi 26 novembre');
    expect(creneauTexte('2026-11-23', '14:00', '18:00', lundi)).toBe('aujourd’hui entre 14 h et 18 h');
  });
  it('jours et communes', () => {
    expect(joursTexte('1,2,3,4,5,6')).toBe('du lundi au samedi');
    expect(joursTexte('1,3,5')).toBe('lundi, mercredi et vendredi');
    expect(joursTexte('1,2,3,4,5,6,7')).toBe('tous les jours');
    expect(communesTexte(['Ratoma'])).toBe('Ratoma');
    expect(communesTexte(['Dixinn', 'Matam', 'Ratoma'])).toBe('Dixinn, Matam et Ratoma');
  });
});

describe('jour de livraison des missions (§68)', () => {
  const now = new Date('2026-11-29T10:00:00Z');
  it('aujourd’hui, demain, puis la date', () => {
    expect(missionJourTexte('2026-11-29', { debut: '14:00', fin: '18:00' }, now)).toBe('Aujourd’hui, 14 h – 18 h');
    expect(missionJourTexte('2026-11-30', null, now)).toBe('Demain');
    expect(missionJourTexte('2026-12-01', null, now)).toBe('Mardi 1 décembre');
    expect(missionJourTexte(null, null, now)).toBeNull();
  });
  it('plus tard qu’aujourd’hui', () => {
    expect(missionPlusTard('2026-11-30', now)).toBe(true);
    expect(missionPlusTard('2026-11-29', now)).toBe(false);
    expect(missionPlusTard('2026-11-28', now)).toBe(false);
    expect(missionPlusTard(null, now)).toBe(false);
  });
});

describe('bloc livraison de la fiche produit (§68)', () => {
  const now = new Date('2026-11-29T15:00:00Z'); // samedi après l'heure limite
  const w = { jour: '2026-12-01', aujourdhui: false, debut: '14:00', fin: '18:00', limite: '13:00', jours: '1,2,3,4,5,6', partout: false, communes: ['Ratoma'], zone_ok: null, commune: null };
  it('dit quand le colis arrive, les jours, l’heure limite et la zone', () => {
    expect(ficheLivraison(w, now)).toEqual({
      quand: 'Livré mardi 1 décembre entre 14 h et 18 h',
      detail: 'Livraisons du lundi au samedi, de 14 h à 18 h · commandé avant 13 h, livré le jour même · zone desservie : Ratoma',
    });
  });
  it('sans zone limitée, pas de mention de zone ; sans créneau, rien', () => {
    expect(ficheLivraison({ ...w, partout: true, communes: [] }, now)?.detail).not.toContain('zone');
    expect(ficheLivraison(null, now)).toBeNull();
  });
});
