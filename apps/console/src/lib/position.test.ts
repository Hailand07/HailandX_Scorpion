import { describe, expect, it } from 'vitest';
import { moisCouverts, parts, phrasePosition, type Tresorerie } from './position';

const t = (libre: number, charges = 850000): Tresorerie => ({
  comptes: [], tresorerie_gnf: 4650000 + libre, autres_total_gnf: 4650000, libre_gnf: libre, a_recevoir_livreurs_gnf: 0,
  autres: { vendeurs_gnf: 2950000, livreurs_gnf: 310000, clients_gnf: 0, sequestre_gnf: 1240000, portefeuilles_gnf: 150000 },
  charges_fixes_mois_gnf: charges, reserve_cible_gnf: charges * 3, depenses_mois_gnf: 0, finance: true,
});
const sans = (s: string) => s.replace(/\s/g, ' ');

describe('Argent → Position (§105.4)', () => {
  it('parts : argent des autres non nul, puis libre ou manque', () => {
    expect(parts(t(3280000)).map((p) => p.cle)).toEqual(['vendeurs', 'livreurs', 'sequestre', 'portefeuilles', 'libre']);
    expect(parts(t(-200000)).at(-1)).toMatchObject({ cle: 'manque', montant: 200000, ton: 'manque' });
  });
  it('mois de charges couverts', () => {
    expect(moisCouverts(t(1700000))).toBe(2);
    expect(moisCouverts(t(1700000, 0))).toBeNull();
    expect(moisCouverts(t(-5))).toBe(0);
  });
  it('phrase-réponse', () => {
    expect(sans(phrasePosition(t(3280000)))).toContain('soit 3,9 mois de charges fixes : réserve de 3 mois atteinte.');
    expect(sans(phrasePosition(t(1700000)))).toContain('soit 2 mois de charges fixes (réserve visée : 3 mois, il manque 850 000 GNF).');
    expect(sans(phrasePosition(t(-200000)))).toContain('Attention : il manque 200 000 GNF');
    expect(sans(phrasePosition(t(100, 0)))).toContain('Saisissez les charges fixes');
  });
});
