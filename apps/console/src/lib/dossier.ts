/** Dossier d'un acteur (lot C10, `HAILANDX.md` §104.4) : forme renvoyée par `fn_console_dossier`. */
export interface Dossier {
  identite: { id: string; nom: string; telephone: string | null; inscrit_le: string | null; roles: string[] };
  adresses: { id: string; code: string | null; libelle: string | null; repere: string | null; quartier: string | null; lat: number | null; lng: number | null; statut: string | null; certification: string | null; le: string }[];
  client: { commandes: number; montant_gnf: number; colis_remis: number; colis_annules: number;
    dernieres: { id: string; le: string; total_gnf: number; paiement: string; source: string | null; colis: { id: string; boutique: string; statut: string; montant_gnf: number }[] | null }[] };
  boutiques: { id: string; nom: string; statut: string; proprietaire: boolean; colis: number; ventes_remises_gnf: number; annules_par_boutique: number; solde_gnf: number; note: number | null; avis: number }[];
  livreur: null | { statut: string; vehicule: string | null; disponible: boolean; especes_en_main_gnf: number; plafond_especes_gnf: number; vu_le: string | null; lat: number | null; lng: number | null;
    missions_remises: number; missions_en_cours: number; distance_km: number; gains_gnf: number; jours_trajets: { jour: string; points: number }[]; chemins_collectes: number;
    missions: { id: string; le: string; boutique: string; statut: string; delivery_fee_gnf: number; distance_km: number | null; incident: string | null }[] };
  argent: { soldes: { compte: string; solde_gnf: number; ecritures: number }[]; ecritures: { le: string; compte: string; sorte: string; montant_gnf: number; colis: string | null }[];
    versements: { le: string; montant_gnf: number; moyen: string; reference: string | null }[] };
  litiges: { id: string; le: string; motif: string; statut: string; decision: string | null; rembourse_gnf: number | null; boutique: string; role: string }[];
  avis_donnes: { le: string; boutique: string; note: number; commentaire: string | null; masque: boolean }[];
  incidents: { le: string; sorte: string; note: string | null; boutique: string; colis: string; role: string }[];
  journal: { le: string; action: string; qui: string; motif: string | null }[];
  consultations: number;
}

/** Libellés des sortes d'écritures du grand livre les plus courantes (les autres s'affichent telles quelles). */
export const SORTE: Record<string, string> = {
  reglement_vendeur: 'Vente remise (net)', gain_livreur: 'Gain de livraison', reversement_vendeur: 'Versement à la boutique', reversement_livreur: 'Versement au livreur',
  especes_encaissees: 'Espèces encaissées', especes_reversees: 'Espèces reversées', remboursement: 'Remboursement', remboursement_partiel_vendeur: 'Remboursement partiel (litige)',
  annulation_vendeur: 'Annulation', solde_ouverture: 'Solde d’ouverture',
};
