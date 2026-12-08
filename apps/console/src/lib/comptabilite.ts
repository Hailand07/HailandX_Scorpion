/** Comptabilité de la Console (lot C3, `HAILANDX.md` §104.4) : libellés, lecture des montants. */

export const CATEGORIES: Record<string, string> = {
  transport: 'Transport (carburant, entretien, réparations)', personnel: 'Personnel (salaires, rémunérations)', technologie: 'Technologie (hébergement, logiciels)',
  communication: 'Communication (SMS, téléphone, Internet)', marketing: 'Marketing (publicité, campagnes)', administration: 'Administration (bureau, matériel, fournitures)',
  paiements: 'Paiements (frais des prestataires)', logistique: 'Logistique (emballages, équipements, incidents)',
};
export const CATEGORIE_COURTE: Record<string, string> = {
  transport: 'Transport', personnel: 'Personnel', technologie: 'Technologie', communication: 'Communication', marketing: 'Marketing',
  administration: 'Administration', paiements: 'Paiements', logistique: 'Logistique',
};
export const TYPES_COMPTE: Record<string, string> = { caisse: 'Caisse (espèces)', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', banque: 'Banque', prestataire: 'Prestataire de paiement', autre: 'Autre' };
export const PRESTATAIRES: Record<string, string> = { chapchappay: 'Chap Chap Pay', djomy: 'Djomy' };
/** Mouvements saisis à la main (les dépenses, virements et annulations ont leur propre action). */
export const NATURES_MANUELLES: Record<string, { label: string; sens: 1 | -1 }> = {
  apport: { label: 'Apport (associés, investisseurs)', sens: 1 },
  encaissement: { label: 'Encaissement (argent reçu d’un prestataire, espèces reçues…)', sens: 1 },
  especes_livreur: { label: 'Espèces reçues d’un livreur', sens: 1 },
  versement_vendeur: { label: 'Versement envoyé à une boutique', sens: -1 },
  versement_livreur: { label: 'Versement envoyé à un livreur', sens: -1 },
  remboursement_client: { label: 'Remboursement envoyé à un client', sens: -1 },
  frais: { label: 'Frais bancaires ou de transfert', sens: -1 },
  retrait_associes: { label: 'Retrait des associés (partage des gains)', sens: -1 },
  ajustement: { label: 'Ajustement (écart constaté)', sens: 1 },
};
export const NATURE: Record<string, string> = {
  solde_ouverture: 'Solde d’ouverture', depense: 'Dépense', investissement: 'Investissement', virement: 'Virement', annulation: 'Annulation',
  ...Object.fromEntries(Object.entries(NATURES_MANUELLES).map(([k, v]) => [k, v.label.replace(/ \(.*\)$/, '')])),
};
export const STATUT_RAPPROCHEMENT: Record<string, string> = { ok: 'Concorde', ecart_explique: 'Écart expliqué', ecart_a_traiter: 'Écart à traiter' };

/** Saisie d'un montant en GNF (« 1 250 000 », « 1250000 GNF ») → nombre entier positif, ou null (jusqu'à 1 000 milliards). */
export function montant(input: string): number | null {
  const t = input.replace(/[\s .]/g, '').replace(/GNF$/i, '');
  if (!/^\d{1,12}$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

/** Dotation mensuelle d'un investissement (montant ÷ durée d'usure). */
export const usureMensuelle = (montantGnf: number, mois: number | null) => (mois && mois > 0 ? Math.round(montantGnf / mois) : 0);
