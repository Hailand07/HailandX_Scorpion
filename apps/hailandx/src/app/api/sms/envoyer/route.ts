import { NextResponse } from 'next/server';
import { payEnv, serviceClient } from '@/lib/payServer';
import { sendSmsDetailed, smsConfig } from '@/lib/sms';

/**
 * Vide la file des SMS de livraison (HAILANDX.md §72) : la base les met en file (colis en route avec le code, livreur à 10 min,
 * vendeur prévenu à la confirmation) ; cette route les envoie par Twilio (variables `TWILIO_*` de Vercel, comme les SMS du §51),
 * ou les marque « simulés » sans fournisseur. Appelable par n'importe qui sans risque : elle n'envoie que ce que la base a mis
 * en file, ne reçoit rien et ne renvoie que des compteurs. La Flotte, le suivi de commande et la Console l'appellent.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };

export function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }
export const GET = drain;
export const POST = drain;

async function drain() {
  const env = payEnv();
  if (!env) return NextResponse.json({ error: 'configuration serveur incomplète' }, { status: 503, headers: CORS });
  const sb = serviceClient(env);
  const cfg = smsConfig();
  const { data, error } = await sb.rpc('fn_sms_claim', { p_limit: 20 });
  if (error) return NextResponse.json({ error: 'file indisponible' }, { status: 503, headers: CORS });
  const list = (data as { id: string; to_phone: string; body: string }[] | null) ?? [];
  let sent = 0, simulated = 0, failed = 0;
  for (const m of list) {
    if (!cfg) { await sb.rpc('fn_sms_result', { p_id: m.id, p_status: 'simule', p_ref: null, p_error: null }); simulated++; continue; }
    const r = await sendSmsDetailed(cfg, m.to_phone, m.body);
    await sb.rpc('fn_sms_result', { p_id: m.id, p_status: r.ok ? 'envoye' : 'echec', p_ref: r.ok ? r.ref : null, p_error: r.ok ? null : r.error });
    if (r.ok) sent++; else failed++;
  }
  return NextResponse.json({ sent, simulated, failed, mode: cfg ? 'twilio' : 'essai' }, { headers: CORS });
}
