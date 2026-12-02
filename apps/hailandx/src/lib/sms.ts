import type { SupabaseClient } from '@supabase/supabase-js';
import { formatGnf } from '@hailandx/commerce';
import { HAILANDX_URL, VENDEUR_URL } from '@hailandx/kit/src/links';

/**
 * Envoi des SMS, côté serveur seulement (§51, §72, §75). Deux fournisseurs, dans cet ordre :
 * 1. **Passerelle Android** (« SMS Gateway for Android », sms-gate.app, décision du fondateur le 2026-12-03) : un téléphone Android
 *    avec une puce guinéenne envoie les SMS, facturés sur son forfait. Variables Vercel `SMSGATE_USERNAME`, `SMSGATE_PASSWORD`
 *    (affichés par l'application, mode « Cloud ») et, facultatif, `SMSGATE_URL` (serveur privé ; défaut : serveur public).
 * 2. **Twilio**, en secours : `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`.
 * Sans aucune variable, rien n'est envoyé (les SMS de la file sont marqués « simulés »). Un échec d'envoi ne bloque jamais rien.
 */
export interface GateConfig { url: string; user: string; pass: string }
export interface TwilioConfig { sid: string; token: string; from: string }
export interface SmsConfig { gate?: GateConfig; twilio?: TwilioConfig }
export const GATE_URL = 'https://api.sms-gate.app/3rdparty/v1';
export function smsConfig(env: Record<string, string | undefined> = process.env): SmsConfig | null {
  const gate = env.SMSGATE_USERNAME && env.SMSGATE_PASSWORD ? { url: (env.SMSGATE_URL || GATE_URL).replace(/\/+$/, ''), user: env.SMSGATE_USERNAME, pass: env.SMSGATE_PASSWORD } : undefined;
  const twilio = env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM ? { sid: env.TWILIO_ACCOUNT_SID, token: env.TWILIO_AUTH_TOKEN, from: env.TWILIO_FROM } : undefined;
  return gate || twilio ? { gate, twilio } : null;
}
/** Nom du fournisseur utilisé d'abord (affiché par la route d'envoi et la Console). */
export const smsMode = (cfg: SmsConfig | null) => (cfg?.gate ? 'passerelle' : cfg?.twilio ? 'twilio' : 'essai');

/** Numéro guinéen au format international (+224…) ; null si inutilisable. */
export function e164(phone: string | null | undefined): string | null {
  const d = (phone ?? '').replace(/[^0-9]/g, '');
  if (/^224[0-9]{9}$/.test(d)) return `+${d}`;
  if (/^6[0-9]{8}$/.test(d)) return `+224${d}`;
  return /^[1-9][0-9]{7,14}$/.test(d) ? `+${d}` : null;
}

/** Texte court (un seul SMS) : montant des articles, et où préparer. */
export function vendorOrderText(shopName: string, subtotalGnf: number, articles: number): string {
  return `HailandX - ${shopName} : nouvelle commande payee, ${articles} article${articles > 1 ? 's' : ''}, ${formatGnf(subtotalGnf)}. Preparez-la : ${VENDEUR_URL}/commandes`;
}

export async function sendSms(cfg: SmsConfig, to: string, body: string): Promise<boolean> {
  return (await sendSmsDetailed(cfg, to, body)).ok;
}

interface ParcelRow { shop_id: string; subtotal_gnf: number; shops: { name: string; whatsapp: string | null } | null; order_items: { quantity: number }[] | null }

/** Prévient chaque boutique de la commande (une commande peut toucher plusieurs boutiques). Appelée une seule fois, à la confirmation. */
export async function notifyShopsOfOrder(sb: SupabaseClient, orderId: string, cfg: SmsConfig | null = smsConfig()): Promise<number> {
  if (!cfg) return 0;
  let sent = 0;
  try {
    const { data } = await sb.from('parcels').select('shop_id,subtotal_gnf,shops(name,whatsapp),order_items(quantity)').eq('order_id', orderId);
    for (const p of (data as unknown as ParcelRow[]) ?? []) {
      const { data: m } = await sb.from('shop_members').select('user_id').eq('shop_id', p.shop_id).eq('role', 'proprietaire').limit(1).maybeSingle();
      const uid = (m as { user_id: string } | null)?.user_id;
      const phone = uid ? (await sb.auth.admin.getUserById(uid)).data.user?.phone : null;
      const to = e164(phone) ?? e164(p.shops?.whatsapp);
      if (!to) continue;
      const articles = (p.order_items ?? []).reduce((n, i) => n + i.quantity, 0) || 1;
      if (await sendSms(cfg, to, vendorOrderText(p.shops?.name ?? 'votre boutique', p.subtotal_gnf, articles)).catch(() => false)) sent++;
    }
  } catch { /* le SMS est un plus : jamais bloquant */ }
  return sent;
}

/**
 * Texte court au client (un seul SMS) : paiement reçu, lien direct vers le suivi (le client n'a souvent que le lien du produit).
 * Commande encore à confirmer par téléphone (§70) : on l'annonce au lieu de dire « confirmée ».
 */
export function buyerOrderText(orderId: string, aConfirmer = false): string {
  return aConfirmer
    ? `HailandX : paiement recu. Hailand vous appelle pour confirmer votre commande. Suivi : ${HAILANDX_URL}/commandes/${orderId}`
    : `HailandX : paiement recu, votre commande est confirmee. Suivez-la ici : ${HAILANDX_URL}/commandes/${orderId}`;
}

/** Prévient le client à la confirmation du paiement, avec le lien du suivi. Jamais bloquant. */
export async function notifyBuyerOfOrder(sb: SupabaseClient, orderId: string, cfg: SmsConfig | null = smsConfig(), aConfirmer = false): Promise<boolean> {
  if (!cfg) return false;
  try {
    const { data } = await sb.from('orders').select('buyer_phone').eq('id', orderId).maybeSingle();
    const to = e164((data as { buyer_phone: string | null } | null)?.buyer_phone);
    return to ? await sendSms(cfg, to, buyerOrderText(orderId, aConfirmer)).catch(() => false) : false;
  } catch { return false; }
}

/** Code de connexion (crochet « Send SMS » de Supabase, §75) : un SMS, alphabet GSM. */
/** Code de connexion (phase 0 des comptes, 2026-12-02) : un seul SMS, alphabet GSM (« à » passe, « ê » non : il couperait le SMS en deux). */
/** Domaine de HailandX, pour la dernière ligne du SMS de connexion (remplissage automatique du code sur Android, §94). */
const DOMAINE_OTP = (() => { try { return new URL(HAILANDX_URL).hostname; } catch { return 'hailandx-hdxk.vercel.app'; } })();
/**
 * SMS du code de connexion (§94) : un seul SMS (alphabet GSM). La dernière ligne « @domaine #code » (norme WebOTP) laisse
 * Chrome sur Android remplir le code tout seul dans HailandX ; ailleurs elle est simplement ignorée.
 */
export const otpText = (otp: string) => `Hailand : votre code est ${otp}. Ne le donnez à personne, Hailand ne vous le demandera jamais.\n\n@${DOMAINE_OTP} #${otp}`;

export type SmsResult = { ok: true; ref: string; via: 'passerelle' | 'twilio' } | { ok: false; error: string };

/** Corps de la requête d'envoi à la passerelle (API « 3rdparty v1 » de sms-gate.app). Valable 6 h : un SMS plus vieux est inutile. */
export const gateBody = (to: string, body: string) => ({ textMessage: { text: body }, phoneNumbers: [to], ttl: 6 * 3600 });

async function viaGate(g: GateConfig, to: string, body: string): Promise<SmsResult> {
  try {
    const res = await fetch(`${g.url}/messages`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${g.user}:${g.pass}`).toString('base64')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(gateBody(to, body)),
      signal: AbortSignal.timeout(10_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; state?: string; message?: string; error?: string };
    // La passerelle accepte le message (202) puis le transmet au téléphone ; la remise réelle arrive par le rappel (webhook).
    // La réponse d'envoi n'est pas décrite dans la documentation : un 2xx suffit, l'identifiant sert au suivi de la remise.
    return res.ok ? { ok: true, ref: j.id ? `gate:${j.id}` : 'gate', via: 'passerelle' } : { ok: false, error: `passerelle ${res.status} ${j.error ?? ''} ${j.message ?? ''}`.trim().slice(0, 300) };
  } catch (e) {
    return { ok: false, error: `passerelle : ${e instanceof Error ? e.message.slice(0, 280) : 'réseau'}` };
  }
}

/** Twilio seul : pour l'alerte « téléphone passerelle hors ligne », qui ne peut pas passer par la passerelle (§77). */
export async function viaTwilio(t: TwilioConfig, to: string, body: string): Promise<SmsResult> {
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(t.sid)}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${t.sid}:${t.token}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: to, From: t.from, Body: body }),
      signal: AbortSignal.timeout(10_000),
    });
    const j = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
    return res.ok && j.sid ? { ok: true, ref: j.sid, via: 'twilio' } : { ok: false, error: `twilio ${res.status} ${j.code ?? ''} ${j.message ?? ''}`.trim().slice(0, 300) };
  } catch (e) {
    return { ok: false, error: `twilio : ${e instanceof Error ? e.message.slice(0, 280) : 'réseau'}` };
  }
}

/**
 * Envoi d'un SMS avec la référence du fournisseur ou la raison de l'échec (pour la Console) : passerelle d'abord, Twilio si la
 * passerelle refuse ou ne répond pas (téléphone éteint, réseau).
 */
export async function sendSmsDetailed(cfg: SmsConfig, to: string, body: string): Promise<SmsResult> {
  let first: SmsResult | null = null;
  if (cfg.gate) { first = await viaGate(cfg.gate, to, body); if (first.ok) return first; }
  if (cfg.twilio) {
    const r = await viaTwilio(cfg.twilio, to, body);
    return r.ok || !first ? r : { ok: false, error: `${first.error} ; ${r.error}`.slice(0, 300) };
  }
  return first ?? { ok: false, error: 'aucun fournisseur' };
}
