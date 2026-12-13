import { orderIdFromRef } from './chapchappay';

/**
 * Vérification automatique des encaissements Chap Chap Pay (HAILANDX.md §113, demande du fondateur du 2026-12-13) : les opérations
 * du compte Chap Chap Pay de Hailand (`GET /account/transaction`) comparées, une à une, aux paiements enregistrés dans HailandX.
 * Seules les opérations de paiement de commande (référence = identifiant de commande HailandX + suffixe) sont rapprochées ; les
 * autres (règlements vers le compte de Hailand, opérations sans référence HailandX) sont listées à part.
 */
export interface OperationCcp {
  order_id?: string | null; amount?: number | null; commission_amount?: number | null; is_canceled?: boolean | null;
  payment_method?: string | null; payment_reference?: string | null; payment_method_reference?: string | null; transaction_date?: string | null; payment_description?: string | null;
}
export interface PaiementHx { order_id: string; amount_gnf: number; status: string; provider_fee_gnf: number | null; paid_at: string | null; created_at: string; provider_test: boolean | null }

export type Constat =
  | 'ok'                    // payé des deux côtés, même montant
  | 'recu_non_enregistre'   // Chap Chap Pay a reçu l'argent, la commande n'est pas payée chez nous (notification perdue ?)
  | 'enregistre_non_recu'   // payé chez nous, aucune opération chez Chap Chap Pay sur la période couverte
  | 'montant_different'     // montants différents
  | 'annule_chez_ccp'       // opération annulée chez Chap Chap Pay, payée chez nous
  | 'inconnu';              // opération Chap Chap Pay avec une référence HailandX qui ne correspond à aucun paiement
export interface Ligne {
  constat: Constat; commande: string | null; montant_ccp: number | null; montant_hx: number | null;
  frais_ccp: number | null; frais_hx: number | null; moyen: string | null; date: string | null; reference: string | null;
  /** Frais réels à enregistrer (différents de ceux connus) ; appliqués par la route. */
  frais_a_enregistrer: number | null;
}
export interface Rapport {
  periode: { debut: string | null; fin: string | null };
  recu_gnf: number; frais_gnf: number; net_gnf: number;
  attendu_gnf: number;
  lignes: Ligne[];
  autres: { montant: number; date: string | null; description: string | null; moyen: string | null }[];
  anomalies: number;
}

const entier = (x: unknown) => { const n = Number(x); return Number.isFinite(n) ? Math.round(n) : null; };
/** Un paiement est « payé chez nous » dès qu'il est confirmé (puis éventuellement remboursé après coup). */
const payeChezNous = (p: PaiementHx) => p.status === 'paye' || p.status === 'rembourse';

export function rapprocher(operations: OperationCcp[], paiements: PaiementHx[]): Rapport {
  const parCommande = new Map(paiements.map((p) => [p.order_id, p]));
  const vus = new Set<string>();
  const lignes: Ligne[] = [], autres: Rapport['autres'] = [];
  let recu = 0, frais = 0;
  const dates = operations.map((o) => o.transaction_date).filter((d): d is string => Boolean(d)).sort();
  for (const o of operations) {
    const montant = entier(o.amount) ?? 0, cmd = o.order_id ? orderIdFromRef(String(o.order_id)) : null;
    if (!cmd || montant <= 0) { autres.push({ montant, date: o.transaction_date ?? null, description: o.payment_description ?? null, moyen: o.payment_method ?? null }); continue; }
    const commission = entier(o.commission_amount), annulee = o.is_canceled === true;
    if (!annulee) { recu += montant; frais += commission ?? 0; }
    const p = parCommande.get(cmd);
    const base = { commande: cmd, montant_ccp: montant, frais_ccp: commission, moyen: o.payment_method ?? null, date: o.transaction_date ?? null, reference: o.payment_reference ?? o.payment_method_reference ?? null };
    if (!p) { lignes.push({ ...base, constat: 'inconnu', montant_hx: null, frais_hx: null, frais_a_enregistrer: null }); continue; }
    vus.add(cmd);
    const hx = { montant_hx: p.amount_gnf, frais_hx: p.provider_fee_gnf };
    const constat: Constat = annulee ? (payeChezNous(p) ? 'annule_chez_ccp' : 'ok')
      : !payeChezNous(p) ? 'recu_non_enregistre'
      : p.amount_gnf !== montant ? 'montant_different' : 'ok';
    // Frais réels : seulement pour un paiement bien rapproché (même montant, payé des deux côtés) et s'ils changent.
    const fraisReels = constat === 'ok' && !annulee && commission != null && commission >= 0 && commission !== p.provider_fee_gnf ? commission : null;
    lignes.push({ ...base, ...hx, constat, frais_a_enregistrer: fraisReels });
  }
  // Payés chez nous sans opération chez Chap Chap Pay, sur la période que couvrent les opérations lues (au-delà : on ne sait pas).
  const [debut, fin] = [dates[0] ?? null, dates[dates.length - 1] ?? null];
  for (const p of paiements) {
    if (vus.has(p.order_id) || !payeChezNous(p) || p.provider_test) continue;
    const quand = p.paid_at ?? p.created_at;
    if (!debut || quand < debut || (fin && quand > fin)) continue;
    lignes.push({ constat: 'enregistre_non_recu', commande: p.order_id, montant_ccp: null, montant_hx: p.amount_gnf, frais_ccp: null, frais_hx: p.provider_fee_gnf, moyen: null, date: quand, reference: null, frais_a_enregistrer: null });
  }
  const attendu = paiements.filter((p) => payeChezNous(p) && !p.provider_test && debut && (p.paid_at ?? p.created_at) >= debut && (!fin || (p.paid_at ?? p.created_at) <= fin)).reduce((s, p) => s + p.amount_gnf, 0);
  const ordre: Constat[] = ['recu_non_enregistre', 'montant_different', 'annule_chez_ccp', 'enregistre_non_recu', 'inconnu', 'ok'];
  lignes.sort((a, b) => ordre.indexOf(a.constat) - ordre.indexOf(b.constat) || String(b.date).localeCompare(String(a.date)));
  return { periode: { debut, fin }, recu_gnf: recu, frais_gnf: frais, net_gnf: recu - frais, attendu_gnf: attendu, lignes, autres, anomalies: lignes.filter((l) => l.constat !== 'ok').length };
}

/** Opérations d'une page de `GET /account/transaction` (forme documentée : `{ transactions, pager }`). */
export function lirePage(j: unknown): { operations: OperationCcp[]; suivante: number | null } {
  const o = (j && typeof j === 'object' ? j : {}) as { transactions?: unknown; pager?: { next_page?: unknown; current_page?: unknown; total_pages?: unknown } };
  const operations = Array.isArray(o.transactions) ? (o.transactions as OperationCcp[]) : [];
  const cur = Number(o.pager?.current_page), next = Number(o.pager?.next_page), total = Number(o.pager?.total_pages);
  const suivante = Number.isFinite(next) && next > (Number.isFinite(cur) ? cur : 0) && (!Number.isFinite(total) || next <= total) ? next : null;
  return { operations, suivante };
}
