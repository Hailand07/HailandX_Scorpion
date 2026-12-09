import { describe, expect, it } from 'vitest';
import { appartsAuNiveau, clientTexte, numeroPorte, porteDeAppt, courProposee, erreursFiche, lignesLieu, logements, nettoyerFiche, niveaux, niveauTexte, nouveauBatiment, resumeBatiment, type BatimentLieu, type FicheLieu } from './lieu';

const A: [number, number] = [-13.6355, 9.5991];
const carre = (cx: number, cy: number, d = 0.00005): [number, number][] => [[cx - d, cy - d], [cx + d, cy - d], [cx + d, cy + d], [cx - d, cy + d], [cx - d, cy - d]];
const b2: BatimentLieu = { n: 2, at: A, usage: 'habitation', occupation: 'logements', etages: 2, apparts: 2, client: { niveau: 'E2', porte: 'droite' } };

describe('fiche du lieu (§108)', () => {
  it('niveaux et textes', () => {
    expect(niveaux(2)).toEqual(['RDC', 'E1', 'E2']);
    expect(niveauTexte('E1')).toBe('1ᵉʳ étage');
    expect(niveauTexte('E2')).toBe('2ᵉ étage');
    expect(clientTexte({ niveau: 'E2', porte: 'droite' })).toBe('2ᵉ étage · porte de droite');
  });
  it('logements : une famille = 1 ; logements séparés = appartements × niveaux, avec exceptions', () => {
    expect(logements({ occupation: 'famille', etages: 3 })).toBe(1);
    expect(logements(b2)).toBe(6);
    expect(logements({ ...b2, parNiveau: { RDC: 1 } })).toBe(5);
    expect(resumeBatiment(b2)).toBe('Habitation · RDC + 2 · 6 logements');
    expect(resumeBatiment({ ...b2, usage: 'commerce', occupation: 'famille', etages: 0 })).toBe('Commerce · RDC · un commerce');
  });
  it('erreurs : bâtiment manquant, appartements manquants, étage du client inexistant, deux clients', () => {
    const f: FicheLieu = { v: 1, genre: 'cour', batiments: [] };
    expect(erreursFiche(f)[0]).toMatch(/au moins un bâtiment/);
    expect(erreursFiche({ ...f, batiments: [{ ...b2, apparts: null }] }).join()).toMatch(/appartements/);
    expect(erreursFiche({ ...f, batiments: [{ ...b2, client: { niveau: 'E5', porte: 'gauche' } }] }).join()).toMatch(/n’existe pas/);
    expect(erreursFiche({ ...f, batiments: [b2, { ...b2, n: 3 }] }).join()).toMatch(/un bâtiment/);
    expect(erreursFiche({ ...f, genre: 'batiment', batiments: [b2, { ...b2, n: 3, client: null }] }).join()).toMatch(/Un seul bâtiment/);
    expect(erreursFiche({ ...f, batiments: [b2] })).toEqual([]);
  });
  it('nouveau bâtiment : reprend le précédent sans le client', () => {
    const n = nouveauBatiment([0, 0], null, b2, 3);
    expect(n).toMatchObject({ n: 3, usage: 'habitation', occupation: 'logements', apparts: 2, client: null });
    expect(nouveauBatiment([0, 0], null)).toMatchObject({ n: 1, occupation: 'famille', etages: 0 });
  });
  it('nettoyage : numéros dans l’ordre, pas d’appartements pour une famille, cour seulement pour une cour', () => {
    const f = nettoyerFiche({ v: 1, genre: 'batiment', cour: carre(0, 0), batiments: [{ ...b2, n: 7, occupation: 'famille' }] });
    expect(f.batiments[0]).toMatchObject({ n: 1, apparts: null });
    expect(f.cour).toBeNull();
  });
  it('cour proposée : enveloppe élargie qui contient tous les bâtiments ; un seul point donne un carré', () => {
    const c = courProposee([{ at: A, contour: carre(A[0], A[1]) }, { at: [A[0] + 0.0003, A[1]], contour: carre(A[0] + 0.0003, A[1]) }])!;
    expect(c[0]).toEqual(c[c.length - 1]);
    const xs = c.map((p) => p[0]);
    expect(Math.min(...xs)).toBeLessThan(A[0] - 0.00005);
    expect(Math.max(...xs)).toBeGreaterThan(A[0] + 0.00035);
    expect(courProposee([{ at: A }])).toHaveLength(5);
    expect(courProposee([])).toBeNull();
  });
  it('lignes pour le livreur suivant : portail, lieu, bâtiment du client, étage et porte', () => {
    const l = lignesLieu({ v: 1, genre: 'cour', couleur: 'bleu', batiments: [{ ...b2, n: 1, client: null }, b2] });
    expect(l.map((x) => x.libelle)).toEqual(['Portail', 'Le lieu', 'Bâtiment n° 2', 'Le client']);
    expect(l[0]).toMatchObject({ valeur: 'Bleu', couleur: '#1f5fa8' });
    expect(l[3]!.valeur).toBe('2ᵉ étage · porte de droite');
    expect(lignesLieu(null)).toEqual([]);
  });
  it('§110 : numéro d’appartement au-delà de 3 par étage', () => {
    const b6: BatimentLieu = { ...b2, apparts: 6, parNiveau: { E1: 4 }, client: { niveau: 'E2', porte: 'milieu', appt: 4 } };
    expect(appartsAuNiveau(b6, 'E2')).toBe(6);
    expect(appartsAuNiveau(b6, 'E1')).toBe(4);
    expect(appartsAuNiveau({ ...b6, occupation: 'famille' }, 'E2')).toBe(1);
    expect(clientTexte(b6.client!)).toBe('2ᵉ étage · porte 204');
    expect([numeroPorte('RDC', 2), numeroPorte('E1', 3), numeroPorte('E12', 1)]).toEqual(['002', '103', '1201']);
    const f: FicheLieu = { v: 1, genre: 'immeuble', batiments: [b6] };
    expect(erreursFiche(f)).toEqual([]);
    expect(erreursFiche({ ...f, batiments: [{ ...b6, client: { niveau: 'E1', porte: 'droite', appt: 5 } }] }).join()).toMatch(/appartement du client/);
    expect(nettoyerFiche(f).batiments[0]!.client).toEqual({ niveau: 'E2', porte: 'milieu', appt: 4 });
    expect(nettoyerFiche({ ...f, batiments: [b2] }).batiments[0]!.client).toEqual({ niveau: 'E2', porte: 'droite' });
    expect([porteDeAppt(1, 6), porteDeAppt(3, 6), porteDeAppt(6, 6)]).toEqual(['droite', 'milieu', 'gauche']); // Règle d'Or
  });
});
