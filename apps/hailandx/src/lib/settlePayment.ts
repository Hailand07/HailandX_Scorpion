import type { SupabaseClient } from '@supabase/supabase-js';
import type { CcpResult } from './chapchappay';
import { notifyBuyerOfOrder, notifyShopsOfOrder } from './sms';

/**
 * Applique un résultat Chap Chap Pay ou Djomy (notification ou vérification) à la commande, au nom du serveur de paiement.
 * Seul « success » confirme (montant vérifié par la base) ; les autres statuts sont notés sans rien clore. Idempotent.
 */
export async function settle(sb: SupabaseClient, orderId: string, r: CcpResult & { feesGnf?: number | null }): Promise<{ ok: boolean; state: string; error?: string }> {
  const st = await sb.rpc('fn_pay_provider_status', { p_order: orderId, p_status: r.status, p_method: r.method });
  if (st.error) return { ok: false, state: 'erreur', error: st.error.message };
  // Frais réellement prélevés par le fournisseur (Djomy les donne) : servent au calcul d'une annulation tardive (§45).
  if (r.feesGnf != null) await sb.rpc('fn_pay_provider_fee', { p_order: orderId, p_fee: r.feesGnf });
  // Argent réel ou paiement de test : on garde ce que dit le fournisseur quand il le dit (la clé API décide, pas la Console).
  if (typeof r.isTest === 'boolean') await sb.from('payments').update({ provider_test: r.isTest }).eq('order_id', orderId);
  if (r.status !== 'success') return { ok: true, state: r.status };
  const c = await sb.rpc('fn_payment_confirm', { p_order: orderId, p_ref: r.reference ?? r.operationId, p_amount: r.amountGnf });
  if (c.error && /déjà payée/.test(c.error.message)) return { ok: true, state: 'deja_paye' };
  if (c.error) return { ok: false, state: 'refuse', error: c.error.message };
  // Premier passage seulement (une notification répétée tombe sur « déjà payée ») : SMS à chaque vendeur concerné (§51).
  // Commande à confirmer par téléphone (§70) : le vendeur ne sera prévenu qu'à la confirmation (la base met alors son SMS en file).
  // Lecture protégée : un SMS ne doit jamais faire échouer la confirmation du paiement.
  let aConfirmer = false;
  try { const conf = await sb.from('orders').select('confirmation').eq('id', orderId).maybeSingle(); aConfirmer = (conf.data as { confirmation?: string } | null)?.confirmation === 'a_confirmer'; } catch { /* sans réponse : comportement d'avant */ }
  await Promise.all([aConfirmer ? Promise.resolve(0) : notifyShopsOfOrder(sb, orderId), notifyBuyerOfOrder(sb, orderId, undefined, aConfirmer)]);
  return { ok: true, state: 'bloque' };
}

/** Commande HailandX liée à une opération (Chap Chap Pay) ou une transaction (Djomy). */
export async function orderOfOperation(sb: SupabaseClient, operationId: string): Promise<string | null> {
  const { data } = await sb.from('payments').select('order_id').eq('operation_id', operationId).maybeSingle();
  return (data as { order_id: string } | null)?.order_id ?? null;
}
