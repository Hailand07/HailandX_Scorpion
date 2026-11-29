import { NextResponse } from 'next/server';
import { buyerClient, payEnv } from '@/lib/payServer';
import { smsConfig } from '@/lib/sms';

/**
 * Console → SMS de livraison → « Brancher les confirmations de remise » (HAILANDX.md §75) : inscrit auprès de la passerelle
 * Android les rappels « remis » et « échec » vers /api/sms/passerelle. Réservé à l'équipe (jeton vérifié, `is_admin`).
 * Ne crée pas de doublon : les rappels déjà inscrits vers cette adresse sont gardés.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' };
export function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }

export async function POST(req: Request) {
  const env = payEnv();
  const sb = env && buyerClient(env, req);
  if (!sb) return NextResponse.json({ error: 'connexion requise' }, { status: 401, headers: CORS });
  const { data: admin } = await sb.rpc('is_admin');
  if (admin !== true) return NextResponse.json({ error: 'réservé à l’équipe Hailand' }, { status: 403, headers: CORS });
  const gate = smsConfig()?.gate;
  if (!gate) return NextResponse.json({ error: 'passerelle non configurée : ajoutez SMSGATE_USERNAME et SMSGATE_PASSWORD dans Vercel' }, { status: 503, headers: CORS });
  if (!process.env.SMSGATE_SIGNING_KEY) return NextResponse.json({ error: 'ajoutez d’abord SMSGATE_SIGNING_KEY dans Vercel (clé de signature des Webhooks de l’application)' }, { status: 503, headers: CORS });
  const target = `${new URL(req.url).origin}/api/sms/passerelle`;
  const auth = { Authorization: `Basic ${Buffer.from(`${gate.user}:${gate.pass}`).toString('base64')}`, 'Content-Type': 'application/json' };
  try {
    const list = await fetch(`${gate.url}/webhooks`, { headers: auth, signal: AbortSignal.timeout(10_000) });
    if (!list.ok) return NextResponse.json({ error: `passerelle ${list.status} : identifiants refusés ?` }, { status: 502, headers: CORS });
    const have = ((await list.json().catch(() => [])) as { url?: string; event?: string }[]).filter((w) => w.url === target).map((w) => w.event);
    const added: string[] = [];
    for (const event of ['sms:delivered', 'sms:failed']) {
      if (have.includes(event)) continue;
      const r = await fetch(`${gate.url}/webhooks`, { method: 'POST', headers: auth, body: JSON.stringify({ url: target, event }), signal: AbortSignal.timeout(10_000) });
      if (!r.ok) return NextResponse.json({ error: `inscription de ${event} refusée (${r.status})`, added }, { status: 502, headers: CORS });
      added.push(event);
    }
    return NextResponse.json({ ok: true, target, added, deja: have }, { headers: CORS });
  } catch {
    return NextResponse.json({ error: 'passerelle injoignable' }, { status: 502, headers: CORS });
  }
}
