import { NextResponse } from 'next/server';
import { CCP_API } from '@/lib/chapchappay';
import { buyerClient, hasCcp, payEnv, serviceClient } from '@/lib/payServer';
import { lirePage, rapprocher, type OperationCcp, type PaiementHx } from '@/lib/rapprochementCcp';

/**
 * Console → Argent → Rapprochements (HAILANDX.md §113) : vérification automatique des encaissements Chap Chap Pay. Lit les
 * opérations du compte (`GET /account/transaction`, toutes les pages, 30 au plus), les compare aux paiements HailandX
 * (`rapprocher`) et enregistre les **frais réels** prélevés sur chaque paiement bien rapproché (`fn_pay_provider_fee` : le grand
 * livre est ajusté par la base). Ne confirme ni n'annule aucun paiement : les écarts sont montrés à l'équipe.
 * Réservé à l'équipe (jeton vérifié, `is_admin`). Clés Chap Chap Pay lues sur le serveur, jamais renvoyées.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' };
export function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }
const repondre = (j: unknown, status = 200) => NextResponse.json(j, { status, headers: CORS });

export async function POST(req: Request) {
  const env = payEnv();
  const sb = env && buyerClient(env, req);
  if (!env || !sb) return repondre({ error: 'connexion requise' }, 401);
  const { data: admin } = await sb.rpc('is_admin');
  if (admin !== true) return repondre({ error: 'réservé à l’équipe Hailand' }, 403);
  if (!hasCcp(env)) return repondre({ error: 'Chap Chap Pay n’est pas configuré sur le serveur (CCP_API_KEY).' }, 503);

  // Toutes les pages d'opérations (sans boucle infinie si le fournisseur ignore le numéro de page).
  const operations: OperationCcp[] = [];
  let page: number | null = 1;
  for (let n = 0; page && n < 30; n++) {
    const r = await fetch(`${CCP_API}/account/transaction?page=${page}`, { headers: { 'CCP-Api-Key': env.ccpKey, Accept: 'application/json' }, cache: 'no-store' }).catch(() => null);
    if (!r || !r.ok) return repondre({ error: `Chap Chap Pay ne répond pas (${r ? r.status : 'réseau'}). Réessayez plus tard.` }, 502);
    const p = lirePage(await r.json().catch(() => null));
    operations.push(...p.operations);
    page = p.suivante && p.suivante !== page ? p.suivante : null;
  }

  const svc = serviceClient(env);
  const lu = await svc.from('payments').select('order_id,amount_gnf,status,provider_fee_gnf,paid_at,created_at,provider_test').eq('provider', 'chapchappay');
  if (lu.error) return repondre({ error: 'Lecture des paiements impossible.' }, 500);
  const rapport = rapprocher(operations, (lu.data ?? []) as PaiementHx[]);

  // Frais réels : enregistrés seulement pour les paiements bien rapprochés (même montant, payés des deux côtés).
  let fraisEnregistres = 0;
  for (const l of rapport.lignes) {
    if (l.frais_a_enregistrer == null || !l.commande) continue;
    const { error } = await svc.rpc('fn_pay_provider_fee', { p_order: l.commande, p_fee: l.frais_a_enregistrer });
    if (!error) { fraisEnregistres++; l.frais_hx = l.frais_a_enregistrer; }
  }
  return repondre({ ...rapport, operations_lues: operations.length, frais_enregistres: fraisEnregistres, verifie_le: new Date().toISOString() });
}
