/**
 * Prévisions (lot C9, `HAILANDX.md` §104.4, `ECONOMIE_HAILAND.md` E10) : que gagne ou perd Hailand à 10, 100, 500, 1 000 colis par jour ?
 * Tout se calcule ici à partir d'hypothèses modifiables (préremplies avec les réglages et les chiffres réels récents).
 * Un mois compte 30 jours. Montants en GNF.
 */
export interface Hypotheses {
  panierGnf: number;          // montant moyen des articles d'un colis
  livraisonGnf: number;       // frais de livraison moyens facturés par colis
  commissionPct: number;      // commission Hailand sur les articles (%)
  partLivreurPct: number;     // part des frais de livraison versée au livreur (%)
  enLignePct: number;         // part des colis payés en ligne (%)
  fraisPaiementPct: number;   // frais du prestataire de paiement (%) …
  fraisPaiementFixeGnf: number; // … plus un montant fixe par paiement
  variablesParColisGnf: number; // autres charges variables par colis (emballage, SMS, carburant pris en charge…)
  annulationPct: number;      // colis annulés (aucun revenu)
  chargesFixesMoisGnf: number; // loyers, salaires, abonnements…
  usureMoisGnf: number;       // usure mensuelle des investissements (motos, téléphones…)
  fixesPar100Gnf: number;     // charges fixes en plus par tranche entamée de 100 colis par jour (équipe, locaux…) au-delà des 100 premiers
}

export interface Simulation {
  colisJour: number; colisMois: number; remisMois: number; ventesGnf: number;
  commissionGnf: number; margeLivraisonGnf: number; genereGnf: number;
  fraisPaiementGnf: number; variablesGnf: number; contributionGnf: number;
  fixesGnf: number; resultatGnf: number; margeParColisGnf: number;
}

const r = (n: number) => Math.round(n);

/** Contribution d'un colis remis : ce qu'il rapporte une fois payés le livreur, le paiement et les charges variables. */
export function contributionParColis(h: Hypotheses): number {
  const commission = (h.panierGnf * h.commissionPct) / 100;
  const marge = (h.livraisonGnf * (100 - h.partLivreurPct)) / 100;
  const frais = ((h.enLignePct / 100) * ((h.panierGnf + h.livraisonGnf) * h.fraisPaiementPct)) / 100 + (h.enLignePct / 100) * h.fraisPaiementFixeGnf;
  return commission + marge - frais - h.variablesParColisGnf;
}

/** Charges fixes (et usure) d'un mois à `colisJour` colis par jour : la structure grandit par tranche de 100 colis. */
export function fixesDuMois(h: Hypotheses, colisJour: number): number {
  const tranches = Math.max(0, Math.ceil(colisJour / 100) - 1);
  return h.chargesFixesMoisGnf + h.usureMoisGnf + tranches * h.fixesPar100Gnf;
}

/** Un mois à `colisJour` colis commandés par jour. */
export function simuler(h: Hypotheses, colisJour: number): Simulation {
  const colisMois = colisJour * 30;
  const remis = colisMois * (1 - h.annulationPct / 100);
  const commission = (remis * h.panierGnf * h.commissionPct) / 100;
  const marge = (remis * h.livraisonGnf * (100 - h.partLivreurPct)) / 100;
  const frais = remis * (h.enLignePct / 100) * (((h.panierGnf + h.livraisonGnf) * h.fraisPaiementPct) / 100 + h.fraisPaiementFixeGnf);
  const variables = remis * h.variablesParColisGnf;
  const contribution = commission + marge - frais - variables;
  const fixes = fixesDuMois(h, colisJour);
  return {
    colisJour, colisMois: r(colisMois), remisMois: r(remis), ventesGnf: r(remis * h.panierGnf),
    commissionGnf: r(commission), margeLivraisonGnf: r(marge), genereGnf: r(commission + marge),
    fraisPaiementGnf: r(frais), variablesGnf: r(variables), contributionGnf: r(contribution),
    fixesGnf: r(fixes), resultatGnf: r(contribution - fixes), margeParColisGnf: r(remis ? contribution / remis : contributionParColis(h)),
  };
}

/** Seuil de rentabilité : plus petit nombre de colis commandés par jour où le mois n'est plus en perte (null si jamais, jusqu'à 100 000). */
export function seuilColisJour(h: Hypotheses): number | null {
  const parColis = contributionParColis(h) * (1 - h.annulationPct / 100);
  if (parColis <= 0) return null;
  let n = Math.max(1, Math.ceil((h.chargesFixesMoisGnf + h.usureMoisGnf) / parColis / 30));
  while (n <= 100_000) {
    if (parColis * n * 30 >= fixesDuMois(h, n)) return n;
    n += 1;
  }
  return null;
}

/** Réserve de sécurité (décision §104.9) : 3 mois de charges fixes, 6 avant une expansion. */
export const reserve = (h: Hypotheses, expansion = false) => (h.chargesFixesMoisGnf + h.usureMoisGnf) * (expansion ? 6 : 3);

export const PALIERS = [10, 100, 500, 1000] as const;
