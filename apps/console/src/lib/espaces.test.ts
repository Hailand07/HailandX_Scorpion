import { readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chercherPages, ESPACES, PAGES, situer } from './espaces';

describe('les 7 espaces de la Console (§105)', () => {
  it('7 espaces, une seule fois chaque page', () => {
    expect(ESPACES).toHaveLength(7);
    const hrefs = PAGES.map((p) => p.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it('aucune page existante n’est oubliée', () => {
    const app = new URL('../app/', import.meta.url).pathname;
    const pages = readdirSync(app).filter((d) => statSync(app + d).isDirectory() && !['connexion', 'mot-de-passe'].includes(d)).map((d) => `/${d}`);
    for (const p of pages) expect(situer(p).espace, p).not.toBeNull();
  });
  it('situe une page et ses sous-pages', () => {
    expect(situer('/').espace?.id).toBe('jour');
    expect(situer('/dossiers/abc').onglet?.href).toBe('/dossiers');
    expect(situer('/commerce').espace?.id).toBe('pilotage');
    expect(situer('/inconnue').espace).toBeNull();
  });
  it('recherche de pages sans accents', () => {
    expect(chercherPages('tresorerie').map((p) => p.href)).toContain('/argent/comptes');
    expect(situer('/comptabilite').onglet?.href).toBe('/argent/comptes');
    expect(situer('/argent/payer').onglet?.label).toBe('À payer');
    expect(chercherPages('carte livreurs')[0]?.href).toBe('/carte');
    expect(chercherPages('')).toEqual([]);
  });
});
