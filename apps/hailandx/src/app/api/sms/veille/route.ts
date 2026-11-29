import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { payEnv, serviceClient } from '@/lib/payServer';
import { smsConfig, viaTwilio } from '@/lib/sms';

/**
 * Veille du téléphone passerelle (HAILANDX.md §77), appelée toutes les 5 minutes par la base (pg_cron + pg_net). Seul ce serveur
 * connaît les identifiants de la passerelle : il lit quand le téléphone a été vu, et la base (fn_sms_veille) décide d'alerter.
 * Une panne de la passerelle ne peut pas être annoncée par la passerelle : l'équipe est prévenue dans la Console, et par SMS
 * Twilio si `TWILIO_*` est configuré. Sans danger si appelée par n'importe qui : rien n'est renvoyé, les doublons sont écartés.
 */
const EN_LIGNE_MS = 10 * 60_000;

export async function POST() {
  const env = payEnv();
  const cfg = smsConfig();
  if (!env || !cfg?.gate) return NextResponse.json({ veille: 'sans passerelle' });
  const auth = { Authorization: `Basic ${Buffer.from(`${cfg.gate.user}:${cfg.gate.pass}`).toString('base64')}` };
  let vu: string | null = null;
  try {
    const r = await fetch(`${cfg.gate.url}/devices`, { headers: auth, signal: AbortSignal.timeout(8_000) });
    if (r.ok) vu = ((await r.json().catch(() => [])) as { lastSeen?: string }[]).map((d) => d.lastSeen ?? '').filter(Boolean).sort().pop() ?? null;
  } catch { /* passerelle injoignable : traité comme hors ligne */ }
  const enLigne = !!vu && Date.now() - Date.parse(vu) < EN_LIGNE_MS;
  const { data, error } = await serviceClient(env).rpc('fn_sms_veille', { p_en_ligne: enLigne, p_vu: vu });
  if (error) return NextResponse.json({ veille: 'base' });
  const row = (Array.isArray(data) ? data[0] : data) as { action?: string; phones?: string[] | null } | undefined;
  let prevenus = 0;
  if (row?.action === 'alerte' && cfg.twilio) {
    const depuis = vu ? new Date(vu).toISOString().slice(11, 16) : 'longtemps';
    for (const to of row.phones ?? []) {
      const r = await viaTwilio(cfg.twilio, to, `Hailand ALERTE : le telephone SMS ne repond plus depuis ${depuis} (UTC). Verifiez qu'il est allume, charge et connecte.`);
      if (r.ok) prevenus++;
    }
  }
  const majs = await syncEtats(serviceClient(env), cfg.gate.url, auth);
  return NextResponse.json({ veille: enLigne ? 'en ligne' : 'hors ligne', action: row?.action ?? 'rien', prevenus, remis: majs.remis, echecs: majs.echecs });
}
export const GET = POST;

/**
 * Remise des SMS sans dépendre des rappels de la passerelle (§77, constaté le 2026-12-06 : SMS « Delivered » chez la passerelle,
 * restés « Envoyé » chez nous) : on demande l'état des SMS « envoyés » de moins de 48 h (30 au plus par passage).
 */
async function syncEtats(sb: SupabaseClient, url: string, auth: Record<string, string>): Promise<{ remis: number; echecs: number }> {
  let remis = 0, echecs = 0;
  const { data } = await sb.from('sms_outbox').select('provider_ref').eq('status', 'envoye').like('provider_ref', 'gate:%')
    .gt('created_at', new Date(Date.now() - 48 * 3600_000).toISOString()).order('created_at').limit(30);
  for (const r of (data as { provider_ref: string }[] | null) ?? []) {
    const id = r.provider_ref.slice(5);
    if (!id) continue;
    try {
      const res = await fetch(`${url}/messages/${encodeURIComponent(id)}`, { headers: auth, signal: AbortSignal.timeout(6_000) });
      if (!res.ok) continue;
      const m = (await res.json().catch(() => ({}))) as { state?: string; recipients?: { error?: string | null }[] };
      if (m.state === 'Delivered') { await sb.rpc('fn_sms_delivery', { p_ref: r.provider_ref, p_event: 'remis', p_reason: null }); remis++; }
      else if (m.state === 'Failed') { await sb.rpc('fn_sms_delivery', { p_ref: r.provider_ref, p_event: 'echec', p_reason: m.recipients?.find((x) => x.error)?.error ?? null }); echecs++; }
    } catch { /* réseau : on réessaie au passage suivant */ }
  }
  return { remis, echecs };
}
