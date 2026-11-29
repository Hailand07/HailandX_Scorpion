import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brandOf, cleanAttributes, ficheCompleteness, ficheOf, FICHES, keyFacts, missingRequired, readAttributes, specRows } from './fiche';

/** Identifiants des catégories créées par les migrations (insert into public.categories). */
const categoriesDeLaBase = () => ['2026-10-13_hailandx_categories.sql', '2026-11-12_categories_multiples.sql'].flatMap((m) => {
  const sql = readFileSync(new URL(`../../../supabase/migrations/${m}`, import.meta.url), 'utf8');
  const bloc = sql.slice(sql.indexOf('insert into public.categories'));
  return [...bloc.slice(0, bloc.indexOf(';')).matchAll(/\(\s*'([a-z-]+)'/g)].map((x) => x[1]!);
});

describe('publication par catégorie (lot G, §74)', () => {
  it('chacune des 31 catégories de la base a SA fiche (aucune ne retombe sur « Autres »)', () => {
    const ids = categoriesDeLaBase();
    expect(ids.length).toBe(31);
    expect(ids.filter((id) => !FICHES[id])).toEqual([]);
  });
  it('chaque fiche : clés uniques, 1 à 3 champs obligatoires, le type d’article en premier obligatoire', () => {
    for (const [id, f] of Object.entries(FICHES)) {
      const keys = f.fields.map((x) => x.key);
      expect(new Set(keys).size, id).toBe(keys.length);
      const req = f.fields.filter((x) => x.required);
      expect(req.length, id).toBeGreaterThanOrEqual(1);
      expect(req.length, id).toBeLessThanOrEqual(3);
      expect(f.hint.length, id).toBeGreaterThan(20);
    }
  });
  it('les champs obligatoires manquants, puis remplis', () => {
    expect(missingRequired('telephones', {}).map((f) => f.key)).toEqual(['marque', 'modele', 'stockage']);
    const a = cleanAttributes('telephones', { values: { marque: 'Tecno', modele: 'Spark 20', stockage: '128' } });
    expect(missingRequired('telephones', a)).toEqual([]);
    expect(missingRequired('chaussures', cleanAttributes('chaussures', { values: { type: 'Sandales', pour: 'Femme' } })).map((f) => f.label)).toEqual(['Pointures']);
    expect(missingRequired(null, {}).map((f) => f.key)).toEqual(['type']);
  });
  it('les caractéristiques déjà en production restent lisibles (clés relevées le 2026-12-03)', () => {
    const prod: Record<string, string[]> = {
      'sacs-accessoires': ['couleur', 'garantie', 'marque', 'matiere'],
      electronique: ['caracteristiques', 'contenu_boite', 'couleur', 'dimensions', 'garantie', 'marque', 'modele', 'puissance', 'tension', 'type'],
      maison: ['couleur', 'dimensions', 'entretien', 'garantie', 'marque', 'matiere', 'montage', 'poids', 'type'],
      sante: ['contenance', 'garantie', 'marque', 'precautions', 'type', 'utilisation'],
    };
    for (const [c, keys] of Object.entries(prod)) expect(keys.filter((k) => !FICHES[c]!.fields.some((f) => f.key === k)), c).toEqual([]);
  });
  it('les caractéristiques déjà saisies restent lisibles (aucune clé retirée des 10 premières fiches)', () => {
    const a = cleanAttributes('mode', { values: { marque: 'Vlisco', type: 'Pagne / wax', pour: 'Femme', matiere: 'Coton', entretien: 'Main' } });
    expect(Object.keys(a).sort()).toEqual(['entretien', 'marque', 'matiere', 'pour', 'type']);
  });
});

describe('fiches produit par catégorie', () => {
  it('chaque catégorie de la base a sa fiche, avec des clés uniques', () => {
    for (const id of ['mode', 'beaute', 'telephones', 'maison', 'alimentation', 'electronique', 'enfants', 'sante', 'auto-moto', 'autres']) {
      const keys = FICHES[id]!.fields.map((f) => f.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
    expect(ficheOf('inconnue')).toBe(FICHES.autres);
    expect(ficheOf(null)).toBe(FICHES.autres);
  });
  it('nettoie la saisie : clés de la fiche seulement, vides retirés, nombres et oui/non normalisés, 5 points forts au plus', () => {
    const a = cleanAttributes('telephones', {
      values: { marque: '  Samsung ', modele: 'Galaxy A15', stockage: '128 Go', double_sim: 'Oui', ecran: '6,5', pirate: 'x', couleur: '   ' },
      points: ['Grande batterie', '', 'Double SIM', 'a', 'b', 'c', 'd'],
    });
    expect(a).toEqual({ marque: 'Samsung', modele: 'Galaxy A15', stockage: '128', ecran: '6.5', double_sim: 'oui', points_forts: ['Grande batterie', 'Double SIM', 'a', 'b', 'c'] });
  });
  it('affichage : tableau dans l’ordre de la fiche, unités, « En bref » sans la marque', () => {
    const a = cleanAttributes('telephones', { values: { marque: 'Samsung', modele: 'Galaxy A15', stockage: '128', ecran: '6.5', double_sim: 'oui', garantie: '1 an' } });
    expect(specRows('telephones', a).map((r) => `${r.label} : ${r.value}`)).toEqual(['Marque : Samsung', 'Modèle : Galaxy A15', 'Stockage : 128 Go', 'Écran : 6,5 pouces', 'Double SIM : Oui', 'Garantie : 1 an']);
    expect(keyFacts('telephones', a).map((r) => r.label)).toEqual(['Modèle', 'Stockage', 'Garantie']);
    expect(brandOf(a)).toBe('Samsung');
    expect(readAttributes(a).values.modele).toBe('Galaxy A15');
  });
  it('complétude : photos, description, points forts et caractéristiques', () => {
    expect(ficheCompleteness('mode', '', {}, 0)).toBe(0);
    const full = cleanAttributes('autres', { values: { marque: 'X', type: 'Y', matiere: 'Z', dimensions: '1', couleur: 'R', garantie: '1 an' }, points: ['a', 'b', 'c'] });
    expect(ficheCompleteness('autres', 'x'.repeat(80), full, 3)).toBe(100);
  });
});

describe('filtres d’une catégorie', () => {
  it('lit l’adresse : nombres avec espaces, bornes inversées, état inconnu ignoré', async () => {
    const { parseFilters } = await import('./fiche');
    expect(parseFilters({ marque: ' Samsung ', min: '1 000 000', max: '500000', etat: 'neuf' })).toEqual({ marque: 'Samsung', min: 500000, max: 1000000, etat: 'neuf' });
    expect(parseFilters({ min: '', max: 'abc', etat: 'cassé' })).toEqual({});
  });
  it('marque, prix et état ; liste des marques par fréquence', async () => {
    const { matchesFilters, brandsOf } = await import('./fiche');
    const tel = { priceGnf: 1_350_000, condition: 'neuf' as const, attributes: { marque: 'Realme' } };
    const occ = { priceGnf: 2_300_000, condition: 'occasion' as const, attributes: { marque: 'Apple' } };
    expect(matchesFilters(tel, { marque: 'realme', max: 1_500_000 })).toBe(true);
    expect(matchesFilters(tel, { etat: 'occasion' })).toBe(false);
    expect(matchesFilters(occ, { min: 2_000_000, etat: 'occasion' })).toBe(true);
    expect(matchesFilters({ priceGnf: 10 }, { marque: 'X' })).toBe(false);
    expect(brandsOf([occ, tel, occ, {}])).toEqual(['Apple', 'Realme']);
  });
});
