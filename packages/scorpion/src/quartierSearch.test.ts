import { describe, expect, it } from 'vitest';
import { rankQuartiers } from './quartierSearch';

describe('recherche de quartier (§69)', () => {
  it('nom exact, puis commençant par la saisie, sans tenir compte des accents', () => {
    const r = rankQuartiers([{ nom: 'Nongolo' }, { nom: 'Kipé' }, { nom: 'Bonongo' }, { nom: 'Nongo' }], 'nongo');
    expect(r.map((x) => x.nom)).toEqual(['Nongo', 'Nongolo', 'Bonongo', 'Kipé']);
    expect(rankQuartiers([{ nom: 'Kaporo' }, { nom: 'Kipé' }], 'kipe')[0]!.nom).toBe('Kipé');
  });
});
