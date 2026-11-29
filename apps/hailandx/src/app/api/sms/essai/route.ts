import { NextResponse } from 'next/server';
import { buyerClient, payEnv } from '@/lib/payServer';
import { e164, sendSmsDetailed, smsConfig, smsMode } from '@/lib/sms';

/**
 * Console → SMS de livraison → « Envoyer un SMS d'essai » (HAILANDX.md §75) : vérifie la passerelle Android (ou Twilio) sans
 * passer de commande. Réservé à l'équipe (jeton vérifié, `is_admin`) ; un seul numéro, texte fixe, rien n'est écrit en base.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' };
export function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }

export async function POST(req: Request) {
  const env = payEnv();
  const sb = env && buyerClient(env, req);
  if (!sb) return NextResponse.json({ error: 'connexion requise' }, { status: 401, headers: CORS });
  const { data: admin } = await sb.rpc('is_admin');
  if (admin !== true) return NextResponse.json({ error: 'réservé à l’équipe Hailand' }, { status: 403, headers: CORS });
  const { to } = (await req.json().catch(() => ({}))) as { to?: string };
  const phone = e164(to);
  if (!phone) return NextResponse.json({ error: 'numéro illisible (ex. 620 00 00 00)' }, { status: 400, headers: CORS });
  const cfg = smsConfig();
  if (!cfg) return NextResponse.json({ error: 'aucun fournisseur : ajoutez SMSGATE_USERNAME et SMSGATE_PASSWORD dans Vercel, puis redéployez', mode: 'essai' }, { status: 503, headers: CORS });
  const r = await sendSmsDetailed(cfg, phone, 'HailandX : SMS d\'essai envoye depuis la Console. Si vous le lisez, la passerelle fonctionne.');
  return NextResponse.json(r.ok ? { ok: true, via: r.via, ref: r.ref, mode: smsMode(cfg) } : { ok: false, error: r.error, mode: smsMode(cfg) }, { status: r.ok ? 200 : 502, headers: CORS });
}
