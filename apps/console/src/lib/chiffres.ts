/**
 * Chiffres économiques de la Console (lot C2, `HAILANDX.md` §104.4) : lus dans le grand livre par `fn_console_chiffres` et
 * `fn_console_soldes`, jamais estimés. Le « gagné par Hailand » = commission + marge de livraison − frais de paiement + autres.
 */
export interface Chiffres {
  commandes: number; commande_gnf: number; colis_annules: number; paye_en_ligne_gnf: number; especes_encaissees_gnf: number;
  colis_remis: number; remis_gnf: number; livraison_facturee_gnf: number;
  commission_gnf: number; marge_livraison_gnf: number; frais_paiement_gnf: number; autres_gnf: number; net_hailand_gnf: number;
}
export interface Solde { account: string; kind: string; total_gnf: number; lignes: number }

/** Début du jour à Conakry (UTC+0, sans heure d'été) et maintenant. */
export function aujourdhui(maintenant = new Date()): { debut: string; fin: string } {
  const d = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate()));
  return { debut: d.toISOString(), fin: new Date(d.getTime() + 86_400_000).toISOString() };
}

const COMMISSION = ['commission', 'annulation_commission', 'remboursement_partiel_commission'];
const FRAIS = ['frais_paiement', 'frais_paiement_ajustement', 'frais_paiement_annulation'];

/** Totaux du grand livre : revenus de Hailand détaillés et sommes détenues pour les autres. */
export function totaux(soldes: Solde[]) {
  const somme = (f: (s: Solde) => boolean) => soldes.filter(f).reduce((n, s) => n + Number(s.total_gnf), 0);
  const plateforme = (s: Solde) => s.account === 'platform';
  return {
    commission: somme((s) => plateforme(s) && COMMISSION.includes(s.kind)),
    margeLivraison: somme((s) => plateforme(s) && s.kind === 'marge_livraison'),
    fraisPaiement: somme((s) => plateforme(s) && FRAIS.includes(s.kind)),
    autres: somme((s) => plateforme(s) && !COMMISSION.includes(s.kind) && !FRAIS.includes(s.kind) && s.kind !== 'marge_livraison'),
    net: somme(plateforme),
    sequestre: somme((s) => s.account === 'escrow'),
    especesLivreurs: somme((s) => s.account === 'courier_cash'),
  };
}
