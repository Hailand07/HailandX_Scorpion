import { describe, expect, it } from 'vitest';
import { depuis, estReseau, etatDe, premiereErreur } from './lecture';

describe('lecture des données (lots L0 et V1)', () => {
  it('distingue réseau, erreur et réussite', () => {
    expect(etatDe(null, true)).toBe('ok');
    expect(etatDe({ message: 'TypeError: Failed to fetch' }, true)).toBe('hors_ligne');
    expect(etatDe({ message: 'quelconque' }, false)).toBe('hors_ligne');
    expect(etatDe({ message: 'permission denied for table parcels', code: '42501' }, true)).toBe('erreur');
    expect(estReseau({ message: 'Load failed' }, true)).toBe(true);
  });
  it('trouve la première erreur d’une série de réponses', () => {
    expect(premiereErreur({ error: null }, null, { error: undefined })).toBeNull();
    expect(premiereErreur({ error: null }, { error: { message: 'a' } }, { error: { message: 'b' } })).toEqual({ message: 'a' });
  });
  it('dit depuis quand', () => {
    expect(depuis(null)).toBe('');
    expect(depuis(0, 3 * 3_600_000)).toBe('il y a 3 h');
  });
});
