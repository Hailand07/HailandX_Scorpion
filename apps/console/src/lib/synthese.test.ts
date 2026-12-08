import { describe, expect, it } from 'vitest';
import { periode, type Direction } from './direction';
import { objectif, verdict } from './synthese';

const base: Direction = {
  genere_gnf: 612400, commission_gnf: 540000, marge_livraison_gnf: 72400, autres_revenus_gnf: 0,
  depense_gnf: 1705000, charges_fixes_gnf: 850000, charges_variables_gnf: 145000, usure_gnf: 340000, frais_paiement_gnf: 25000, autres_couts_gnf: 0,
  resultat_gnf: -1092600, marge_contributive_gnf: 0, gmv_gnf: 0, colis: 40, colis_annules: 2, colis_remis: 36, remis_gnf: 0, livraison_facturee_gnf: 0,
  marge_par_colis_gnf: 2100, cout_livraison_gnf: null, clients_actifs: 20, nouveaux_clients: 5, marketing_gnf: 0, cac_gnf: null,
  charges_fixes_mois_gnf: 850000, seuil_colis_mois: 405,
  tresorerie: { tresorerie_gnf: 0, autres_total_gnf: 0, libre_gnf: 0, reserve_cible_gnf: 0, a_recevoir_livreurs_gnf: 0, autres: {} },
};
const sans = (s: string) => s.replace(/\s/g, ' ');
const p = periode('mois', new Date('2026-12-08T12:00:00Z'));

describe('Synthèse (§105.5)', () => {
  it('verdict : perd, comparé, seuil', () => {
    expect(sans(verdict(base, { ...base, genere_gnf: 411000, depense_gnf: 1705000 }, p)))
      .toBe('Ce mois, Hailand perd 1 092 600 GNF : elle a généré 612 400 GNF (+49 % par rapport au mois dernier) et dépensé 1 705 000 GNF (stable par rapport au mois dernier). Elle est rentable à partir de 405 colis remis par mois (14 par jour).');
  });
  it('verdict : gagne, sans comparaison ; marge négative ; aucune activité', () => {
    expect(sans(verdict({ ...base, resultat_gnf: 100, seuil_colis_mois: null, marge_par_colis_gnf: 500 }, null, p))).toBe('Ce mois, Hailand gagne 100 GNF : elle a généré 612 400 GNF et dépensé 1 705 000 GNF.');
    expect(verdict({ ...base, seuil_colis_mois: null, marge_par_colis_gnf: -300 }, null, p)).toContain('coûte encore plus qu’elle ne rapporte');
    expect(verdict({ ...base, genere_gnf: 0, depense_gnf: 0 }, null, p)).toBe('Ce mois : aucune activité enregistrée pour l’instant.');
  });
  it('objectif : colis par jour sur les jours écoulés', () => {
    const o = objectif(base, p, Date.parse('2026-12-08T12:00:00Z'))!;
    expect(o).toEqual({ parJour: 4.5, cible: 14, part: 4.5 / 14 });
    expect(objectif({ ...base, seuil_colis_mois: null }, p)).toBeNull();
  });
});
