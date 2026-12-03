import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** SMS « Nouvelle connexion » (HAILANDX.md §94, décision 3) : vendeurs, livreurs, équipe ; Journal des connexions de l'équipe. */
let db: PGlite;
const A1 = 'appareil-aaaaaaaaaaaa'; const A2 = 'appareil-bbbbbbbbbbbb'; const A3 = 'appareil-cccccccccccc';
const connexion = (who: string, appareil: string, app = 'vendeur') =>
  as(db, who, async () => (await db.query<{ n: boolean }>('select fn_connexion_appareil($1, $2) n', [appareil, app])).rows[0]!.n);
const sms = async (who: string) => (await db.query<{ body: string; audience: string; to_phone: string }>(
  "select body, audience, to_phone from sms_outbox where kind = 'connexion' and dedupe_key like $1 order by created_at", [`connexion:${who}:%`])).rows;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`update auth.users set phone = '224620000009' where id = '${U.livreur}'; update auth.users set phone = '224620000001' where id = '${U.acheteur}'; update auth.users set phone = '224622000001' where id = '${U.admin}'`);
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur Test', 'valide', true)`);
});

describe('téléphones connus et SMS « Nouvelle connexion »', () => {
  it('premier téléphone : enregistré sans SMS', async () => {
    expect(await connexion(U.livreur, A1, 'flotte')).toBe(false);
    expect(await sms(U.livreur)).toHaveLength(0);
  });
  it('même téléphone : rien de nouveau', async () => {
    expect(await connexion(U.livreur, A1, 'flotte')).toBe(false);
    expect(await sms(U.livreur)).toHaveLength(0);
  });
  it('autre téléphone : un SMS au livreur, une seule fois, en un SMS', async () => {
    expect(await connexion(U.livreur, A2, 'flotte')).toBe(true);
    expect(await connexion(U.livreur, A2, 'flotte')).toBe(false);
    const s = await sms(U.livreur);
    expect(s).toHaveLength(1);
    expect(s[0]!.audience).toBe('livreur');
    expect(s[0]!.to_phone).toBe('+224620000009');
    expect(s[0]!.body).toMatch(/^Hailand : nouvelle connexion à votre compte \(Flotte Hailand\) depuis un autre téléphone, le \d\d\/\d\d à \d\d:\d\d\. Si ce n'est pas vous, contactez Hailand tout de suite\.$/);
    expect(s[0]!.body.length).toBeLessThanOrEqual(160);
    expect(s[0]!.body).not.toMatch(/[êçî’]/);
  });
  it('un client : jamais de SMS', async () => {
    await connexion(U.acheteur, A1, 'hailandx');
    expect(await connexion(U.acheteur, A3, 'hailandx')).toBe(true);
    expect(await sms(U.acheteur)).toHaveLength(0);
  });
  it('équipe : SMS sur un nouveau téléphone, et chaque connexion au Journal', async () => {
    const avant = Number((await db.query<{ n: number }>("select count(*) n from console_journal where action = 'connexion'")).rows[0]!.n);
    await connexion(U.admin, A1, 'console');
    await connexion(U.admin, A1, 'console');
    await connexion(U.admin, A2, 'hailandmap');
    const j = (await db.query<{ n: number }>("select count(*) n from console_journal where action = 'connexion'")).rows[0]!.n;
    expect(Number(j) - avant).toBe(3);
    const s = await sms(U.admin);
    expect(s).toHaveLength(1);
    expect(s[0]!.audience).toBe('equipe');
    expect(s[0]!.body).toContain('(HailandMap)');
  });
  it('refuse un identifiant ou une application douteux, et le visiteur', async () => {
    expect(await as(db, U.livreur, () => refused(db.query("select fn_connexion_appareil('court', 'flotte')")))).toMatch(/appareil invalide/);
    expect(await as(db, U.livreur, () => refused(db.query("select fn_connexion_appareil($1, 'autre')", [A3])))).toMatch(/application inconnue/);
    expect(await as(db, 'anon', () => refused(db.query("select fn_connexion_appareil($1, 'flotte')", [A3])))).toMatch(/permission|connexion requise/);
    expect(await as(db, U.livreur, () => refused(db.query('select * from appareils_connus')))).toMatch(/permission/);
  });
});
