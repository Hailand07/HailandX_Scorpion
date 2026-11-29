import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { gateSignatureOk, standardWebhookOk } from './signatures';

const NOW = 1_764_400_000;

describe('rappels de la passerelle Android (§75)', () => {
  const key = 'cle-de-signature';
  const body = '{"event":"sms:delivered","payload":{"messageId":"m1"}}';
  const sig = createHmac('sha256', key).update(body + String(NOW)).digest('hex');
  it('signature juste acceptée', () => expect(gateSignatureOk(key, body, String(NOW), sig, NOW)).toBe(true));
  it('corps modifié, mauvaise clé, horodatage de plus de 48 h ou absent : refusé', () => {
    expect(gateSignatureOk(key, body.replace('m1', 'm2'), String(NOW), sig, NOW)).toBe(false);
    expect(gateSignatureOk('autre', body, String(NOW), sig, NOW)).toBe(false);
    expect(gateSignatureOk(key, body, String(NOW), sig, NOW + 600)).toBe(true); // téléphone endormi : confirmation en retard acceptée
    expect(gateSignatureOk(key, body, String(NOW), sig, NOW + 49 * 3600)).toBe(false);
    expect(gateSignatureOk(key, body, null, sig, NOW)).toBe(false);
    expect(gateSignatureOk('', body, String(NOW), sig, NOW)).toBe(false);
    expect(gateSignatureOk(key, body, String(NOW), 'zz', NOW)).toBe(false);
  });
});

describe('code de connexion envoyé par Supabase (§75)', () => {
  const raw = Buffer.from('secret-de-test-32-octets-minimum!').toString('base64');
  const secret = `v1,whsec_${raw}`;
  const body = '{"user":{"phone":"224620000000"},"sms":{"otp":"123456"}}';
  const sign = (id: string, ts: number, b: string) => `v1,${createHmac('sha256', Buffer.from(raw, 'base64')).update(`${id}.${ts}.${b}`).digest('base64')}`;
  it('signature juste acceptée, même parmi plusieurs', () => {
    expect(standardWebhookOk(secret, body, 'msg_1', String(NOW), sign('msg_1', NOW, body), NOW)).toBe(true);
    expect(standardWebhookOk(secret, body, 'msg_1', String(NOW), `v1,AAAA ${sign('msg_1', NOW, body)}`, NOW)).toBe(true);
  });
  it('identifiant, corps ou horodatage différents : refusé', () => {
    const s = sign('msg_1', NOW, body);
    expect(standardWebhookOk(secret, body, 'msg_2', String(NOW), s, NOW)).toBe(false);
    expect(standardWebhookOk(secret, body.replace('123456', '000000'), 'msg_1', String(NOW), s, NOW)).toBe(false);
    expect(standardWebhookOk(secret, body, 'msg_1', String(NOW), s, NOW + 301)).toBe(false);
    expect(standardWebhookOk('', body, 'msg_1', String(NOW), s, NOW)).toBe(false);
  });
});
