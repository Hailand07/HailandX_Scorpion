import { NextResponse } from 'next/server';
import { payEnv, serviceClient } from '@/lib/payServer';
import { gateSignatureOk } from '@/lib/signatures';

/**
 * Rappels de la passerelle Android (sms-gate.app, HAILANDX.md §75) : « SMS remis au téléphone du client » ou « échec ».
 * Signature vérifiée avec `SMSGATE_SIGNING_KEY` (réglages Webhooks de l'application) ; sans cette clé, tout est refusé.
 * La file des SMS (§72) passe le message en « remis » ou en « échec » (nouvel essai automatique).
 */
const EVENTS: Record<string, 'remis' | 'echec'> = { 'sms:delivered': 'remis', 'sms:failed': 'echec' };

export async function POST(req: Request) {
  const key = process.env.SMSGATE_SIGNING_KEY ?? '';
  const env = payEnv();
  if (!key || !env) return NextResponse.json({ error: 'passerelle non configurée' }, { status: 503 });
  const raw = await req.text();
  if (!gateSignatureOk(key, raw, req.headers.get('x-timestamp'), req.headers.get('x-signature'))) return NextResponse.json({ error: 'signature invalide' }, { status: 401 });
  let ev: { event?: string; payload?: { messageId?: string; reason?: string } };
  try { ev = JSON.parse(raw); } catch { return NextResponse.json({ error: 'corps illisible' }, { status: 400 }); }
  const kind = EVENTS[ev.event ?? ''];
  const id = ev.payload?.messageId;
  if (!kind || !id) return NextResponse.json({ ok: true, ignore: ev.event ?? null });
  const { data, error } = await serviceClient(env).rpc('fn_sms_delivery', { p_ref: `gate:${id}`, p_event: kind, p_reason: ev.payload?.reason ?? null });
  // 2xx même si la fonction manque encore (migration pas appliquée) : sinon la passerelle réessaie 14 fois pour rien.
  return NextResponse.json({ ok: !error, result: error ? 'base' : data });
}
