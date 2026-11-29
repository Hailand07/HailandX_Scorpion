import { NextResponse } from 'next/server';
import { buyerClient, payEnv } from '@/lib/payServer';
import { smsConfig, smsMode } from '@/lib/sms';

/**
 * Console → SMS (HAILANDX.md §76) : état du fournisseur, sans rien envoyer. Passerelle Android : téléphone(s) vu(s) pour la
 * dernière fois, confirmations de remise branchées ou non. Réservé à l'équipe ; ne renvoie aucun secret ni numéro.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' };
export function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }

export async function POST(req: Request) {
  const env = payEnv();
  const sb = env && buyerClient(env, req);
  if (!sb) return NextResponse.json({ error: 'connexion requise' }, { status: 401, headers: CORS });
  const { data: admin } = await sb.rpc('is_admin');
  if (admin !== true) return NextResponse.json({ error: 'réservé à l’équipe Hailand' }, { status: 403, headers: CORS });
  const cfg = smsConfig();
  const mode = smsMode(cfg);
  if (!cfg?.gate) return NextResponse.json({ mode, secours: Boolean(cfg?.twilio) }, { headers: CORS });
  const auth = { Authorization: `Basic ${Buffer.from(`${cfg.gate.user}:${cfg.gate.pass}`).toString('base64')}` };
  const target = `${new URL(req.url).origin}/api/sms/passerelle`;
  try {
    const [d, w] = await Promise.all([
      fetch(`${cfg.gate.url}/devices`, { headers: auth, signal: AbortSignal.timeout(8_000) }),
      fetch(`${cfg.gate.url}/webhooks`, { headers: auth, signal: AbortSignal.timeout(8_000) }),
    ]);
    if (!d.ok) return NextResponse.json({ mode, erreur: `passerelle ${d.status} : identifiants refusés ?` }, { headers: CORS });
    const devices = ((await d.json().catch(() => [])) as { name?: string; lastSeen?: string }[]).map((x) => ({ nom: x.name ?? 'Téléphone', vu: x.lastSeen ?? null }));
    const hooks = w.ok ? ((await w.json().catch(() => [])) as { url?: string; event?: string }[]).filter((x) => x.url === target).map((x) => x.event) : [];
    return NextResponse.json({ mode, secours: Boolean(cfg.twilio), telephones: devices, remise: hooks.includes('sms:delivered') && hooks.includes('sms:failed') }, { headers: CORS });
  } catch {
    return NextResponse.json({ mode, erreur: 'passerelle injoignable' }, { headers: CORS });
  }
}
