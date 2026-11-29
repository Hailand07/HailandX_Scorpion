import { describe, expect, it } from 'vitest';
import { RETOUR_HEURES, retourRegle, retourTexte } from './retours';

describe('règles de retour (§71)', () => {
  it('selon la catégorie', () => {
    expect(retourRegle('alimentation')).toBe('aucun');
    expect(retourRegle('sante')).toBe('aucun');
    expect(retourRegle('beaute')).toBe('non_ouvert');
    expect(retourRegle('mode')).toBe('standard');
    expect(retourRegle(null)).toBe('standard');
  });
  it('le délai figure dans chaque phrase', () => {
    for (const c of ['alimentation', 'beaute', 'mode']) expect(retourTexte(c)).toContain(`${RETOUR_HEURES} h`);
  });
});
