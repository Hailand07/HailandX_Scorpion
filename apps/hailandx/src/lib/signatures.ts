import { createHmac, timingSafeEqual } from 'node:crypto';

/** Écart toléré entre l'horloge de l'expéditeur et la nôtre (rejeu d'un vieux message refusé). */
export const MAX_SKEW_S = 5 * 60;

const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
const fresh = (ts: string | null, now: number) => !!ts && /^\d{9,11}$/.test(ts) && Math.abs(now - Number(ts)) <= MAX_SKEW_S;

/**
 * Rappel de la passerelle Android (sms-gate.app, §75) : en-têtes `X-Signature` (HMAC-SHA256 en hexadécimal) et `X-Timestamp`
 * (secondes), calculés sur le corps brut suivi de l'horodatage. Clé : « Signing Key » des réglages Webhooks de l'application.
 * Un téléphone endormi envoie ses confirmations en retard, avec leur horodatage d'origine (constaté le 2026-12-06) : fenêtre de
 * 48 h. Rejouer une confirmation est sans effet (fn_sms_delivery ne change qu'un SMS « envoyé »).
 */
export const GATE_MAX_SKEW_S = 48 * 3600;
export function gateSignatureOk(key: string, rawBody: string, timestamp: string | null, signature: string | null, now = Math.floor(Date.now() / 1000)): boolean {
  if (!key || !signature || !timestamp || !/^\d{9,11}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > GATE_MAX_SKEW_S) return false;
  const expected = createHmac('sha256', key).update(rawBody + timestamp).digest();
  const got = /^[0-9a-f]+$/i.test(signature) ? Buffer.from(signature, 'hex') : Buffer.alloc(0);
  return same(expected, got);
}

/**
 * Crochet « Send SMS » de Supabase Auth (norme Standard Webhooks) : en-têtes `webhook-id`, `webhook-timestamp`,
 * `webhook-signature` (« v1,<base64> », plusieurs possibles séparées par des espaces), HMAC-SHA256 de « id.horodatage.corps »
 * avec le secret donné par Supabase (« v1,whsec_<base64> »).
 */
export function standardWebhookOk(secret: string, rawBody: string, id: string | null, timestamp: string | null, signatures: string | null, now = Math.floor(Date.now() / 1000)): boolean {
  if (!secret || !id || !signatures || !fresh(timestamp, now)) return false;
  const key = Buffer.from(secret.replace(/^v1,/, '').replace(/^whsec_/, ''), 'base64');
  if (!key.length) return false;
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${rawBody}`).digest();
  return signatures.split(' ').some((s) => {
    const [v, sig] = s.split(',');
    return v === 'v1' && !!sig && same(expected, Buffer.from(sig, 'base64'));
  });
}
