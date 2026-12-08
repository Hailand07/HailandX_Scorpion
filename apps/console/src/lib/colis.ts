/**
 * Colis en direct (refonte §105.3) : 5 étapes, chacune avec son délai normal. Un colis qui dépasse le délai de son étape
 * passe en orange (75 %) puis en rouge. Les délais sont ceux de l'expérience client : on alerte avant que le client ne s'inquiète.
 */
export type EtapeId = 'vendeur' | 'sans_livreur' | 'vers_boutique' | 'en_livraison' | 'probleme';
export interface Colis {
  id: string; code: string; status: string; boutique: string; shop_id: string; livreur: string | null; courier_id: string | null;
  quartier: string | null; commune: string | null; montant_gnf: number; especes_gnf: number | null; incident: string | null;
  cree_le: string; etape_depuis: string;
}
export interface Direct { colis: Colis[]; remis_aujourdhui: number; annules_aujourdhui: number; duree_moyenne_min: number | null }

export const ETAPES: { id: EtapeId; label: string; aide: string; delaiMin: number }[] = [
  { id: 'vendeur', label: 'Chez le vendeur', aide: 'commande reçue, à préparer', delaiMin: 120 },
  { id: 'sans_livreur', label: 'Prêt, sans livreur', aide: 'attend qu’un livreur accepte', delaiMin: 20 },
  { id: 'vers_boutique', label: 'Livreur en route', aide: 'vers la boutique', delaiMin: 30 },
  { id: 'en_livraison', label: 'En livraison', aide: 'colis retiré, vers le client', delaiMin: 60 },
  { id: 'probleme', label: 'Problème', aide: 'litige ou incident à la porte', delaiMin: 24 * 60 },
];

export function etapeDe(c: Pick<Colis, 'status' | 'incident'>): EtapeId {
  if (c.status === 'litige' || c.incident) return 'probleme';
  if (c.status === 'attente_vendeur') return 'vendeur';
  if (c.status === 'prepare' || c.status === 'mission_proposee') return 'sans_livreur';
  if (c.status === 'accepte') return 'vers_boutique';
  return 'en_livraison';
}

export interface ColisEvalue extends Colis { etape: EtapeId; ecouleMin: number; delaiMin: number; part: number; ton: 'ok' | 'attention' | 'retard' }

export function evaluerColis(c: Colis, maintenant = Date.now()): ColisEvalue {
  const etape = etapeDe(c);
  const delaiMin = ETAPES.find((e) => e.id === etape)!.delaiMin;
  const ecouleMin = Math.max(0, Math.round((maintenant - new Date(c.etape_depuis).getTime()) / 60_000));
  const part = ecouleMin / delaiMin;
  return { ...c, etape, ecouleMin, delaiMin, part, ton: part > 1 ? 'retard' : part >= 0.75 ? 'attention' : 'ok' };
}

/** Les colis rangés par étape, le plus en retard en haut de chaque colonne. */
export function parEtape(liste: Colis[], maintenant = Date.now()): Record<EtapeId, ColisEvalue[]> {
  const r = Object.fromEntries(ETAPES.map((e) => [e.id, [] as ColisEvalue[]])) as Record<EtapeId, ColisEvalue[]>;
  for (const c of liste) { const e = evaluerColis(c, maintenant); r[e.etape].push(e); }
  for (const k of Object.keys(r) as EtapeId[]) r[k].sort((a, b) => b.part - a.part);
  return r;
}

/** Phrase-réponse en tête de page. */
export function resumeColis(d: Direct, maintenant = Date.now()): string {
  const evalues = d.colis.map((c) => evaluerColis(c, maintenant));
  const retard = evalues.filter((c) => c.ton === 'retard').length;
  const morceaux = [d.colis.length ? `${d.colis.length} colis en cours` : 'Aucun colis en cours'];
  morceaux.push(retard ? `${retard} en retard` : d.colis.length ? 'aucun en retard' : '');
  morceaux.push(`${d.remis_aujourdhui} remis aujourd’hui`);
  if (d.duree_moyenne_min != null) morceaux.push(`${d.duree_moyenne_min} min en moyenne de la commande à la remise`);
  return `${morceaux.filter(Boolean).join(' · ')}.`;
}

export const ETAPE_HISTORIQUE: Record<string, string> = {
  cree: 'Commande passée', prepare: 'Préparé par la boutique', propose: 'Mission proposée aux livreurs', accepte: 'Accepté par le livreur',
  desiste: 'Le livreur s’est désisté', retire: 'Retiré à la boutique', code_faux: 'Code de remise erroné', remis: 'Remis au client',
  annule: 'Annulé', litige: 'Litige ouvert',
};
export const INCIDENT: Record<string, string> = { absent: 'Client absent', refuse: 'Colis refusé', abime: 'Colis abîmé' };
export const STATUT: Record<string, string> = {
  attente_vendeur: 'Chez le vendeur', prepare: 'Prêt', mission_proposee: 'Proposé aux livreurs', accepte: 'Livreur en route vers la boutique',
  retire: 'En livraison', remis: 'Remis', annule: 'Annulé', litige: 'En litige',
};
