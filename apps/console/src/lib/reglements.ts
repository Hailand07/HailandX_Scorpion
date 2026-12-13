import type { SupabaseClient } from '@supabase/supabase-js';
import { reglementsParMission, type Ecriture, type ReglementMission } from '@hailandx/commerce';

/** Une ligne de Argent → Par mission (§112) : le règlement calculé et de quoi le lire (qui, quand, comment le client a payé). */
export interface LigneReglement extends ReglementMission {
  code: string; remis_le: string | null; boutique: string; nom_livreur: string | null; moyen: string;
}
const FOURNISSEUR: Record<string, string> = { chapchappay: 'Chap Chap Pay', djomy: 'Djomy', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', hailandpay: 'HailandPay' };
const code = (id: string) => id.replace(/-/g, '').slice(0, 6).toUpperCase();

/**
 * Lit le grand livre, les colis remis et les paiements, puis calcule le règlement de chaque mission (`reglementsParMission`).
 * Lecture seule ; tout le grand livre est lu car les versements et les espèces reversées se répartissent sur toutes les missions
 * d'une même personne (la plus ancienne d'abord). Erreur → message, jamais un « tout est réglé » trompeur.
 */
export async function chargerReglements(sb: SupabaseClient): Promise<{ lignes: LigneReglement[] } | { erreur: string }> {
  const [led, col, pay, liv, bou] = await Promise.all([
    sb.from('ledger_entries').select('account,account_id,parcel_id,kind,amount_gnf,created_at').order('created_at').range(0, 49_999),
    sb.from('parcels').select('id,order_id,status,delivered_at,shop_id,courier_id,orders(payment_method)').eq('status', 'remis').order('delivered_at', { ascending: false }).range(0, 9_999),
    sb.from('payments').select('order_id,provider,status'),
    sb.from('couriers').select('user_id,full_name'),
    sb.from('shops').select('id,name'),
  ]);
  const rate = [[led, 'grand livre'], [col, 'colis'], [pay, 'paiements'], [liv, 'livreurs'], [bou, 'boutiques']].filter(([r]) => (r as { error: unknown }).error).map(([, n]) => n);
  if (rate.length) return { erreur: `Lecture impossible : ${rate.join(', ')}. Les règlements ne sont pas affichés pour ne pas induire en erreur.` };
  type Colis = { id: string; order_id: string; delivered_at: string | null; shop_id: string; courier_id: string | null; orders: { payment_method: string | null } | { payment_method: string | null }[] | null };
  const colis = (col.data ?? []) as unknown as Colis[];
  const moyenCommande = (c: Colis) => (Array.isArray(c.orders) ? c.orders[0] : c.orders)?.payment_method ?? null;
  const paiements = new Map(((pay.data ?? []) as { order_id: string; provider: string | null; status: string | null }[]).map((p) => [p.order_id, p]));
  const livreurs = new Map(((liv.data ?? []) as { user_id: string; full_name: string | null }[]).map((c) => [c.user_id, c.full_name ?? 'Livreur']));
  const boutiques = new Map(((bou.data ?? []) as { id: string; name: string }[]).map((s) => [s.id, s.name]));
  const calc = reglementsParMission(colis.map((c) => ({ id: c.id, remis_le: c.delivered_at, shop_id: c.shop_id, courier_id: c.courier_id, paiement: moyenCommande(c) })), (led.data ?? []) as Ecriture[]);
  return {
    lignes: colis.map((c, i) => {
      const m = moyenCommande(c), p = paiements.get(c.order_id);
      const moyen = m === 'livraison' ? 'Espèces' : p?.provider ? (FOURNISSEUR[p.provider] ?? p.provider) : m ? (FOURNISSEUR[m] ?? 'En ligne') : '—';
      return { ...calc[i]!, code: code(c.id), remis_le: c.delivered_at, boutique: boutiques.get(c.shop_id) ?? 'Boutique', nom_livreur: c.courier_id ? livreurs.get(c.courier_id) ?? 'Livreur' : null, moyen };
    }),
  };
}
