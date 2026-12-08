import { describe, expect, it } from 'vitest';
import { duree, echeance, evaluer, lien, lisible, resume, trier, type Element } from './file';

const T = Date.parse('2026-12-08T12:00:00Z');
const il_y_a = (min: number) => new Date(T - min * 60_000).toISOString();
const el = (sorte: Element['sorte'], min: number, pris = false): Element =>
  ({ sorte, id: `${sorte}-${min}`, depuis: il_y_a(min), titre: sorte, detail: '', montant_gnf: null, pris_par: pris ? 'x' : null, pris_par_nom: pris ? 'Mariam' : null, pris_le: null, moi: false });

describe('file « À traiter » (§105.2)', () => {
  it('un élément en retard monte d’un cran', () => {
    expect(evaluer(el('litige', 60), T).priorite).toBe(2);
    expect(evaluer(el('litige', 25 * 60), T).priorite).toBe(1);
    expect(evaluer(el('certification', 50 * 60), T).priorite).toBe(2);
    expect(evaluer(el('colis_bloque', 50), T).enRetard).toBe(true);
  });
  it('ordre : urgence, puis retard, puis ancienneté', () => {
    const f = trier([el('certification', 10), el('litige', 30 * 60), el('confirmation', 10), el('confirmation', 90)], T);
    expect(f.map((e) => e.id)).toEqual(['litige-1800', 'confirmation-90', 'confirmation-10', 'certification-10']);
  });
  it('le bouton d’un colis ouvre sa fiche', () => {
    expect(lien({ sorte: 'colis_bloque', id: 'p1' })).toBe('/colis/p1');
    expect(lien({ sorte: 'litige', id: 'l1' })).toBe('/litiges');
  });
  it('détails lisibles', () => {
    expect(lisible('Kadi Wax · orange_money')).toBe('Kadi Wax · Orange Money');
    expect(lisible('Boutique · article_abime')).toBe('Boutique · article abime');
    expect(lisible('Kadi Wax · ')).toBe('Kadi Wax');
  });
  it('textes de délai et résumé', () => {
    expect(duree(5)).toBe('5 min');
    expect(duree(125)).toBe('2 h 05');
    expect(duree(3 * 24 * 60 + 10)).toBe('3 j');
    expect(echeance(evaluer(el('confirmation', 10), T))).toBe('reste 20 min');
    expect(echeance(evaluer(el('confirmation', 100), T))).toBe('en retard de 1 h 10');
    expect(resume([])).toBe('Rien n’attend l’équipe : tout est à jour.');
    expect(resume(trier([el('confirmation', 100), el('certification', 10, true)], T))).toBe('2 éléments à traiter · 1 urgent · 1 en retard · 1 sans personne.');
  });
});
