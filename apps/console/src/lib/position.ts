/**
 * Argent → Position (refonte §105.4) : ce que Hailand détient, ce qui appartient aux autres, ce qui est vraiment libre.
 * Une phrase-réponse et une barre partagée en parts. L'argent des vendeurs, des livreurs et des clients n'est jamais libre.
 */
import { formatGnf } from '@hailandx/commerce';

export interface Tresorerie {
  comptes: { id: string; nom: string; type: string; prestataire: string | null; actif: boolean; solde_gnf: number }[];
  tresorerie_gnf: number; autres_total_gnf: number; libre_gnf: number; a_recevoir_livreurs_gnf: number;
  autres: { vendeurs_gnf: number; livreurs_gnf: number; clients_gnf: number; sequestre_gnf: number; portefeuilles_gnf: number };
  charges_fixes_mois_gnf: number; reserve_cible_gnf: number; depenses_mois_gnf: number; finance: boolean;
}

export interface Part { cle: string; label: string; montant: number; ton: 'libre' | 'autres' | 'manque' }

/** Les parts de la barre, dans l'ordre : argent des autres (5 sortes), puis argent libre (ou ce qui manque). */
export function parts(t: Tresorerie): Part[] {
  const autres: Part[] = [
    { cle: 'vendeurs', label: 'Vendeurs', montant: t.autres.vendeurs_gnf, ton: 'autres' as const },
    { cle: 'livreurs', label: 'Livreurs', montant: t.autres.livreurs_gnf, ton: 'autres' as const },
    { cle: 'sequestre', label: 'Séquestre (payé, pas livré)', montant: t.autres.sequestre_gnf, ton: 'autres' as const },
    { cle: 'clients', label: 'Clients', montant: t.autres.clients_gnf, ton: 'autres' as const },
    { cle: 'portefeuilles', label: 'Portefeuilles', montant: t.autres.portefeuilles_gnf, ton: 'autres' as const },
  ].filter((p) => p.montant > 0);
  return [...autres, t.libre_gnf >= 0
    ? { cle: 'libre', label: 'Libre pour Hailand', montant: t.libre_gnf, ton: 'libre' }
    : { cle: 'manque', label: 'Manque pour couvrir les autres', montant: -t.libre_gnf, ton: 'manque' }];
}

/** Mois de charges fixes couverts par l'argent libre (null si les charges fixes ne sont pas saisies). */
export function moisCouverts(t: Tresorerie): number | null {
  if (t.charges_fixes_mois_gnf <= 0) return null;
  return Math.max(0, t.libre_gnf) / t.charges_fixes_mois_gnf;
}

export function phrasePosition(t: Tresorerie): string {
  const base = `Hailand détient ${formatGnf(t.tresorerie_gnf)} sur ses comptes, dont ${formatGnf(t.autres_total_gnf)} appartiennent aux vendeurs, livreurs et clients.`;
  if (t.libre_gnf < 0) return `${base} Attention : il manque ${formatGnf(-t.libre_gnf)} pour couvrir l’argent des autres.`;
  const m = moisCouverts(t);
  const libre = `Argent libre : ${formatGnf(t.libre_gnf)}`;
  if (m === null) return `${base} ${libre}. Saisissez les charges fixes (Dépenses) pour connaître la réserve.`;
  const mois = m.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return `${base} ${libre}, soit ${mois} mois de charges fixes${m >= 3 ? ' : réserve de 3 mois atteinte.' : ` (réserve visée : 3 mois, il manque ${formatGnf(t.reserve_cible_gnf - t.libre_gnf)}).`}`;
}
