/** Tableau de bord de direction (lot C4, `HAILANDX.md` §104.4) : périodes, comparaison, alertes. Heure de Conakry = UTC. */
export type Choix = 'jour' | 'semaine' | 'mois' | 'annee' | 'perso';
export interface Periode { debut: string; fin: string; avantDebut: string; avantFin: string; libelle: string; comparaison: string /* « au mois dernier », avec sa préposition */ }

const jourUtc = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const plusJours = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const iso = (d: Date) => d.toISOString();

/** Période choisie et période précédente de même longueur (pour comparer). `perso` : dates « AAAA-MM-JJ », fin incluse. */
export function periode(choix: Choix, maintenant = new Date(), du?: string, au?: string): Periode {
  const aujourdhui = jourUtc(maintenant);
  let debut: Date; let fin: Date; let libelle: string; let avantDebut: Date; let avantFin: Date; let comparaison: string;
  if (choix === 'jour') { debut = aujourdhui; fin = plusJours(debut, 1); libelle = 'Aujourd’hui'; comparaison = 'à hier'; }
  else if (choix === 'semaine') { const lundi = plusJours(aujourdhui, -((aujourdhui.getUTCDay() + 6) % 7)); debut = lundi; fin = plusJours(lundi, 7); libelle = 'Cette semaine'; comparaison = 'à la semaine dernière'; }
  else if (choix === 'mois') { debut = new Date(Date.UTC(aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth(), 1)); fin = new Date(Date.UTC(aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth() + 1, 1)); libelle = 'Ce mois'; comparaison = 'au mois dernier'; }
  else if (choix === 'annee') { debut = new Date(Date.UTC(aujourdhui.getUTCFullYear(), 0, 1)); fin = new Date(Date.UTC(aujourdhui.getUTCFullYear() + 1, 0, 1)); libelle = 'Cette année'; comparaison = 'à l’année dernière'; }
  else {
    debut = du ? new Date(`${du}T00:00:00Z`) : plusJours(aujourdhui, -29);
    fin = plusJours(au ? new Date(`${au}T00:00:00Z`) : aujourdhui, 1);
    if (fin <= debut) fin = plusJours(debut, 1);
    libelle = `Du ${debut.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })} au ${plusJours(fin, -1).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`;
    comparaison = 'à la période précédente';
  }
  if (choix === 'mois') { avantDebut = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth() - 1, 1)); avantFin = debut; }
  else if (choix === 'annee') { avantDebut = new Date(Date.UTC(debut.getUTCFullYear() - 1, 0, 1)); avantFin = debut; }
  else { const n = Math.round((fin.getTime() - debut.getTime()) / 86_400_000); avantDebut = plusJours(debut, -n); avantFin = debut; }
  return { debut: iso(debut), fin: iso(fin), avantDebut: iso(avantDebut), avantFin: iso(avantFin), libelle, comparaison };
}

/** Variation en % par rapport à la période précédente (null si rien à comparer). */
export function variation(actuel: number, avant: number): number | null {
  if (!avant) return null;
  return Math.round(((actuel - avant) / Math.abs(avant)) * 100);
}

export interface Direction {
  genere_gnf: number; commission_gnf: number; marge_livraison_gnf: number; autres_revenus_gnf: number;
  depense_gnf: number; charges_fixes_gnf: number; charges_variables_gnf: number; usure_gnf: number; frais_paiement_gnf: number; autres_couts_gnf: number;
  resultat_gnf: number; marge_contributive_gnf: number; gmv_gnf: number; colis: number; colis_annules: number; colis_remis: number; remis_gnf: number; livraison_facturee_gnf: number;
  marge_par_colis_gnf: number | null; cout_livraison_gnf: number | null; clients_actifs: number; nouveaux_clients: number; marketing_gnf: number; cac_gnf: number | null;
  charges_fixes_mois_gnf: number; seuil_colis_mois: number | null;
  tresorerie: { tresorerie_gnf: number; autres_total_gnf: number; libre_gnf: number; reserve_cible_gnf: number; a_recevoir_livreurs_gnf: number; autres: Record<string, number> };
}

/** Alertes de direction : ce qui demande une décision. */
export function alertes(d: Direction, ecartsATraiter = 0): { niveau: 'rouge' | 'orange'; texte: string }[] {
  const a: { niveau: 'rouge' | 'orange'; texte: string }[] = [];
  const t = d.tresorerie;
  if (t.libre_gnf < 0) a.push({ niveau: 'rouge', texte: 'L’argent libre est négatif : la trésorerie ne couvre pas l’argent des vendeurs, des livreurs et des clients.' });
  if (d.resultat_gnf < 0 && (d.genere_gnf > 0 || d.depense_gnf > 0)) a.push({ niveau: 'orange', texte: 'Hailand perd de l’argent sur la période.' });
  if (t.reserve_cible_gnf > 0 && t.libre_gnf < t.reserve_cible_gnf) a.push({ niveau: 'orange', texte: 'La réserve de sécurité (3 mois de charges fixes) n’est pas atteinte.' });
  if (d.genere_gnf > 0 && d.frais_paiement_gnf / d.genere_gnf > 0.25) a.push({ niveau: 'orange', texte: `Les frais de paiement prennent ${Math.round((d.frais_paiement_gnf / d.genere_gnf) * 100)} % de ce que Hailand génère.` });
  if (d.colis > 0 && d.colis_annules / (d.colis + d.colis_annules) > 0.15) a.push({ niveau: 'orange', texte: `${Math.round((d.colis_annules / (d.colis + d.colis_annules)) * 100)} % des colis de la période ont été annulés.` });
  if (ecartsATraiter > 0) a.push({ niveau: 'orange', texte: `${ecartsATraiter} rapprochement${ecartsATraiter > 1 ? 's' : ''} avec un écart à traiter.` });
  if (t.a_recevoir_livreurs_gnf > 0) a.push({ niveau: 'orange', texte: 'Des espèces encaissées sont encore chez les livreurs.' });
  return a;
}
