import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach } from 'vitest';
import { buyerOrderText, e164, gateBody, notifyBuyerOfOrder, notifyShopsOfOrder, otpText, sendSmsDetailed, smsConfig, smsMode, vendorOrderText } from './sms';

describe('SMS au vendeur (§51)', () => {
  it('numéros guinéens mis au format international', () => {
    expect(e164('621 00 00 00')).toBe('+224621000000');
    expect(e164('+224 621000000')).toBe('+224621000000');
    expect(e164('224621000000')).toBe('+224621000000');
    expect(e164('')).toBeNull();
    expect(e164(null)).toBeNull();
  });
  it('texte court : boutique, articles, montant, lien des commandes', () => {
    const t = vendorOrderText('Chez Awa', 5000, 2);
    expect(t).toContain('Chez Awa');
    expect(t).toContain('2 articles');
    expect(t).toContain('/commandes');
    expect(t.length).toBeLessThanOrEqual(160);
  });
  it('sans fournisseur configuré : rien n’est lu ni envoyé', async () => {
    const from = vi.fn();
    expect(await notifyShopsOfOrder({ from } as unknown as SupabaseClient, 'o-1', null)).toBe(0);
    expect(from).not.toHaveBeenCalled();
  });
  it('texte au client : un seul SMS, avec le lien du suivi', () => {
    const t = buyerOrderText('3d464913-0000-4000-8000-000000000000');
    expect(t).toContain('/commandes/3d464913-0000-4000-8000-000000000000');
    expect(t.length).toBeLessThanOrEqual(160);
  });
  it('client : sans fournisseur configuré, rien n’est envoyé', async () => {
    const from = vi.fn();
    expect(await notifyBuyerOfOrder({ from } as unknown as SupabaseClient, 'o-1', null)).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});

describe('SMS au client à confirmer (§70)', () => {
  it('commande à confirmer : « Hailand vous appelle », pas « confirmée »', () => {
    expect(buyerOrderText('o-1', true)).toContain('Hailand vous appelle pour confirmer');
    expect(buyerOrderText('o-1', true)).not.toContain('confirmee.');
    expect(buyerOrderText('o-1').length).toBeGreaterThan(0);
  });
});

describe('passerelle Android, puis Twilio en secours (§75)', () => {
  afterEach(() => vi.unstubAllGlobals());
  const both = smsConfig({ SMSGATE_USERNAME: 'u', SMSGATE_PASSWORD: 'p', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 't', TWILIO_FROM: '+1555' })!;

  it('configuration : passerelle d’abord, adresse par défaut ou serveur privé, rien sans variable', () => {
    expect(smsMode(both)).toBe('passerelle');
    expect(both.gate!.url).toBe('https://api.sms-gate.app/3rdparty/v1');
    expect(smsConfig({ SMSGATE_USERNAME: 'u', SMSGATE_PASSWORD: 'p', SMSGATE_URL: 'https://sms.hailand.gn/3rdparty/v1/' })!.gate!.url).toBe('https://sms.hailand.gn/3rdparty/v1');
    expect(smsMode(smsConfig({ TWILIO_ACCOUNT_SID: 'a', TWILIO_AUTH_TOKEN: 'b', TWILIO_FROM: 'c' }))).toBe('twilio');
    expect(smsConfig({})).toBeNull();
    expect(smsMode(null)).toBe('essai');
  });
  it('corps envoyé à la passerelle : texte, numéro international, validité 6 h', () => {
    expect(gateBody('+224620000000', 'Bonjour')).toEqual({ textMessage: { text: 'Bonjour' }, phoneNumbers: ['+224620000000'], ttl: 21600 });
  });
  it('passerelle acceptée : référence « gate:<id> », Twilio pas appelé', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ id: 'm1', state: 'Pending' }), { status: 202 }));
    vi.stubGlobal('fetch', f);
    expect(await sendSmsDetailed(both, '+224620000000', 'x')).toEqual({ ok: true, ref: 'gate:m1', via: 'passerelle' });
    expect(f).toHaveBeenCalledTimes(1);
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe('https://api.sms-gate.app/3rdparty/v1/messages');
  });
  it('passerelle en panne : Twilio prend le relais ; les deux en panne : les deux raisons', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('sms-gate') ? new Response('{}', { status: 503 }) : new Response(JSON.stringify({ sid: 'SM9' }), { status: 201 }))));
    expect(await sendSmsDetailed(both, '+224620000000', 'x')).toEqual({ ok: true, ref: 'SM9', via: 'twilio' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })));
    const r = await sendSmsDetailed(both, '+224620000000', 'x');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/passerelle 500.*twilio 500/);
  });
  it('code de connexion : un seul SMS, sans caractère hors alphabet GSM', () => {
    const t = otpText('123456');
    expect(t).toContain('123456');
    expect(t.length).toBeLessThanOrEqual(160);
    expect(t).not.toMatch(/[êçî’]/);
    expect(t).toBe('Hailand : votre code est 123456. Ne le donnez à personne, Hailand ne vous le demandera jamais.\n\n@hailandx-hdxk.vercel.app #123456');
    // WebOTP : la dernière ligne est « @domaine #code ».
    expect(t.split('\n').at(-1)).toMatch(/^@[a-z0-9.-]+ #123456$/);
  });
});
