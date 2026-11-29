import { NextResponse } from 'next/server';
import { e164, otpText, sendSmsDetailed, smsConfig } from '@/lib/sms';
import { standardWebhookOk } from '@/lib/signatures';

/**
 * Crochet « Send SMS » de Supabase Auth (HAILANDX.md §75) : le code de connexion par SMS part par la passerelle Android du
 * fondateur (puis Twilio en secours) au lieu du fournisseur de Supabase. À activer dans Supabase : Authentication → Hooks →
 * « Send SMS », type HTTPS, adresse https://<HailandX>/api/auth/sms ; le secret généré va dans Vercel (`SUPABASE_SMS_HOOK_SECRET`).
 * Signature vérifiée (norme Standard Webhooks) : personne d'autre ne peut faire envoyer de SMS par cette route.
 */
const fail = (status: number, message: string) => NextResponse.json({ error: { http_code: status, message } }, { status });

export async function POST(req: Request) {
  const secret = process.env.SUPABASE_SMS_HOOK_SECRET ?? '';
  if (!secret) return fail(503, 'crochet SMS non configuré');
  const raw = await req.text();
  if (!standardWebhookOk(secret, raw, req.headers.get('webhook-id'), req.headers.get('webhook-timestamp'), req.headers.get('webhook-signature'))) return fail(401, 'signature invalide');
  let ev: { user?: { phone?: string }; sms?: { otp?: string } };
  try { ev = JSON.parse(raw); } catch { return fail(400, 'corps illisible'); }
  const to = e164(ev.user?.phone);
  const otp = ev.sms?.otp ?? '';
  if (!to || !/^\d{4,10}$/.test(otp)) return fail(400, 'numéro ou code manquant');
  const cfg = smsConfig();
  if (!cfg) return fail(503, 'aucun fournisseur de SMS configuré');
  const r = await sendSmsDetailed(cfg, to, otpText(otp));
  return r.ok ? NextResponse.json({}) : fail(502, 'le SMS n’a pas pu partir, réessayez dans un instant');
}
