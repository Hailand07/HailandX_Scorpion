/**
 * Règlement de chaque mission (HAILANDX.md §112, demande du fondateur du 2026-12-13) : pour chaque colis remis, la part du vendeur,
 * la part du livreur, la part de Hailand (commission + marge de livraison) et, pour un paiement à la livraison, les espèces que le
 * livreur doit reverser — chacune « réglée », « en partie » ou « à régler ».
 *
 * Le grand livre (`ledger_entries`) écrit les parts de chaque colis à la remise, mais les règlements (versement à une boutique ou à
 * un livreur, espèces reversées par un livreur) sont écrits sur le compte de la personne, sans colis. On les répartit donc sur ses
 * missions **dans l'ordre des remises, la plus ancienne d'abord** (premier dû, premier réglé) — comme on le fait à la main.
 * Un solde d'ouverture ou une écriture sans colis qui augmente un dû passe avant toutes les missions.
 */
export interface Ecriture { account: string; account_id: string | null; parcel_id: string | null; kind: string; amount_gnf: number; created_at: string }
export interface MissionBase {
  id: string; remis_le: string | null; shop_id: string; courier_id: string | null;
  /** `livraison` = espèces à la remise ; sinon paiement en ligne (Orange Money, Chap Chap Pay…). */
  paiement: string | null;
}
export type EtatReglement = 'regle' | 'partiel' | 'a_regler' | 'sans_objet';
export interface Part { montant: number; regle: number; reste: number; etat: EtatReglement }
export interface ReglementMission {
  id: string;
  especes: boolean;
  /** Payé par le client : espèces encaissées par le livreur, ou paiement en ligne. */
  paye_client: number;
  vendeur: Part;
  /** Part du livreur ; `garde` = ce qu'il a gardé sur les espèces (déjà réglé à la remise). */
  livreur: Part & { garde: number };
  /** Commission + marge de livraison − remboursements de commission. */
  hailand: Part & { commission: number; marge: number };
  /** Espèces que le livreur doit reverser à Hailand (part du vendeur + part de Hailand), paiement à la livraison seulement. */
  a_reverser: Part | null;
  etat: EtatReglement;
}

const etat = (montant: number, regle: number): EtatReglement => (montant <= 0 ? 'sans_objet' : regle >= montant ? 'regle' : regle > 0 ? 'partiel' : 'a_regler');
const part = (montant: number, regle: number): Part => { const m = Math.max(0, Math.round(montant)), r = Math.min(m, Math.max(0, Math.round(regle))); return { montant: m, regle: r, reste: m - r, etat: etat(m, r) }; };

/** Réserves de règlement par compte : ce qui a été payé / reversé, moins ce qui était déjà dû avant le suivi par mission. */
function reserves(ecritures: Ecriture[], compte: string): Map<string, number> {
  const r = new Map<string, number>();
  // Écritures sans colis, signe inversé : une sortie (versement −50 000, espèces reversées) nourrit la réserve (+50 000) ;
  // une entrée sans colis (solde d'ouverture +10 000) est un dû plus ancien, payé avant les missions (−10 000).
  for (const e of ecritures) if (e.account === compte && !e.parcel_id && e.account_id) r.set(e.account_id, (r.get(e.account_id) ?? 0) - e.amount_gnf);
  return r;
}

export function reglementsParMission(missions: MissionBase[], ecritures: Ecriture[]): ReglementMission[] {
  const parColis = new Map<string, Ecriture[]>();
  for (const e of ecritures) if (e.parcel_id) { const l = parColis.get(e.parcel_id) ?? []; l.push(e); parColis.set(e.parcel_id, l); }
  const resBoutique = reserves(ecritures, 'shop'), resLivreur = reserves(ecritures, 'courier'), resEspeces = reserves(ecritures, 'courier_cash');
  const prendre = (res: Map<string, number>, id: string | null, du: number) => {
    if (!id || du <= 0) return 0;
    const dispo = Math.max(0, res.get(id) ?? 0), pris = Math.min(dispo, du);
    res.set(id, (res.get(id) ?? 0) - pris);
    return pris;
  };
  const somme = (l: Ecriture[], f: (e: Ecriture) => boolean) => l.filter(f).reduce((s, e) => s + e.amount_gnf, 0);
  const ordre = [...missions].sort((a, b) => (a.remis_le ?? '9999').localeCompare(b.remis_le ?? '9999') || a.id.localeCompare(b.id));
  const out = new Map<string, ReglementMission>();
  for (const m of ordre) {
    const l = parColis.get(m.id) ?? [];
    const especes = m.paiement === 'livraison';
    const vendeur = somme(l, (e) => e.account === 'shop');
    const garde = -somme(l, (e) => e.account === 'courier' && e.kind === 'gain_garde_especes');
    const livreur = somme(l, (e) => e.account === 'courier' && e.kind !== 'gain_garde_especes');
    const commission = somme(l, (e) => e.account === 'platform' && /^commission|remboursement_partiel_commission/.test(e.kind));
    const marge = somme(l, (e) => e.account === 'platform' && e.kind === 'marge_livraison');
    const hailandTotal = somme(l, (e) => e.account === 'platform');
    const encaisse = somme(l, (e) => e.account === 'courier_cash' && e.kind === 'especes_encaissees');
    const aReverser = somme(l, (e) => e.account === 'courier_cash');
    const paye = especes ? encaisse : somme(l, (e) => e.account === 'escrow' && e.amount_gnf > 0);
    // Règlements : versements à la boutique et au livreur, espèces reversées par le livreur (la plus ancienne mission d'abord).
    const pVendeur = part(vendeur, prendre(resBoutique, m.shop_id, vendeur));
    const pLivreur = part(livreur, Math.max(0, garde) + prendre(resLivreur, m.courier_id, livreur - Math.max(0, garde)));
    const pReverser = especes ? part(aReverser, prendre(resEspeces, m.courier_id, aReverser)) : null;
    // Hailand a sa part quand l'argent lui arrive : en ligne, dès le paiement ; en espèces, au prorata des espèces reversées.
    const hailandRegle = !especes ? (paye > 0 ? hailandTotal : 0) : pReverser && pReverser.montant > 0 ? Math.round(hailandTotal * (pReverser.regle / pReverser.montant)) : 0;
    const pHailand = part(hailandTotal, hailandRegle);
    const parts = [pVendeur, pLivreur, pHailand, ...(pReverser ? [pReverser] : [])].filter((p) => p.etat !== 'sans_objet');
    const global: EtatReglement = !parts.length ? 'sans_objet' : parts.every((p) => p.etat === 'regle') ? 'regle' : parts.some((p) => p.regle > 0) ? 'partiel' : 'a_regler';
    out.set(m.id, { id: m.id, especes, paye_client: Math.max(0, paye), vendeur: pVendeur, livreur: { ...pLivreur, garde: Math.max(0, garde) }, hailand: { ...pHailand, commission, marge }, a_reverser: pReverser, etat: global });
  }
  return missions.map((m) => out.get(m.id)!);
}

export const ETATS_REGLEMENT: Record<EtatReglement, string> = { regle: 'Réglé', partiel: 'En partie', a_regler: 'À régler', sans_objet: '—' };
