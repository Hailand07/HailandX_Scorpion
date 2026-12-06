import { describe, expect, it } from 'vitest';
import { depuis, estReseau, etatDe, messageErreur, TEXTES } from './erreurs';

describe('erreurs de Flotte (lot L0)', () => {
  it('distingue réseau, erreur et réussite', () => {
    expect(etatDe(null, true)).toBe('ok');
    expect(etatDe({ message: 'TypeError: Failed to fetch' }, true)).toBe('hors_ligne');
    expect(etatDe({ message: 'quelconque' }, false)).toBe('hors_ligne');
    expect(etatDe({ message: 'permission denied for function fn_missions_carte', code: '42501' }, true)).toBe('erreur');
    expect(estReseau({ message: 'Load failed' }, true)).toBe(true);
    expect(estReseau({ message: 'connexion requise' }, true)).toBe(false);
  });
  it('traduit les messages de la base', () => {
    expect(messageErreur({ message: 'P0001: mission déjà prise ou indisponible' })).toBe(TEXTES.mission_prise);
    expect(messageErreur({ message: 'P0001: vous êtes indisponible' })).toBe('Vous êtes indisponible');
    expect(messageErreur({ message: '' })).toBe('Une erreur est survenue. Réessayez.');
    expect(messageErreur({ message: 'UNE_SEULE_MISSION : terminez votre livraison en cours avant d\'en accepter une autre' })).toBe('Terminez votre livraison en cours avant d\'en accepter une autre');
  });
  it('dit depuis quand', () => {
    expect(depuis(null)).toBe('');
    expect(depuis(1_000, 20_000)).toBe('à l’instant');
    expect(depuis(0, 5 * 60_000)).toBe('il y a 5 min');
  });
  it('le texte « aucune mission » suit l’état des alertes', () => {
    expect(TEXTES.aucune_mission(20, true)).toContain('prévenu');
    expect(TEXTES.aucune_mission(20, false)).toContain('toute seule');
  });
});
