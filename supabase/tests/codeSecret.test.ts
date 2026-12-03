import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Comptes, phase 2 (HAILANDX.md §94) : fondateurs reconnus au numéro, code secret des vendeurs et livreurs, actions d'argent. */
let db: PGlite;
const etat = (who: string) => as(db, who, async () => (await db.query<{ e: Record<string, unknown> }>('select fn_code_secret_etat() e')).rows[0]!.e);
const verifier = (who: string, code: string) => as(db, who, async () => (await db.query<{ r: { ok: boolean; restants: number; bloque_jusqu: string | null } }>('select fn_code_secret_verifier($1) r', [code])).rows[0]!.r);
/** Connexion par code SMS il y a `min` minutes (jeton de session). */
const sms = (min: number) => db.exec(`select set_config('request.jwt.claims', '${JSON.stringify({ amr: [{ method: 'otp', timestamp: Math.floor(Date.now() / 1000) - min * 60 }] })}', false)`);

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`update auth.users set phone = '224622000001', raw_user_meta_data = '{"full_name": "Mohamed Haidara"}' where id = '${U.admin}'`);
  await db.exec(`update auth.users set phone = '224620000009' where id = '${U.vendeur}'`);
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur Test', 'valide', true), ('${U.livreur2}', 'Autre Livreur', 'valide', true)`);
});

describe('fondateurs : reconnus au numéro, sans code SMS', () => {
  it('le numéro d’un fondateur donne son prénom, sous toutes ses écritures', async () => {
    for (const tel of ['224622000001', '+224 622 00 00 01', '+224-622-000-001']) {
      expect((await as(db, 'anon', () => db.query<{ p: string | null }>('select fn_connexion_fondateur($1) p', [tel]))).rows[0]!.p).toBe('Mohamed');
    }
  });
  it('les autres numéros ne donnent rien (vendeur, inconnu, vide)', async () => {
    for (const tel of ['224620000009', '224699999999', '', '22']) {
      expect((await as(db, 'anon', () => db.query<{ p: string | null }>('select fn_connexion_fondateur($1) p', [tel]))).rows[0]!.p).toBeNull();
    }
  });
  it('un fondateur désactivé n’est plus reconnu', async () => {
    await db.exec(`update agents set active = false where id = '${U.admin}'`);
    expect((await db.query<{ p: string | null }>("select fn_connexion_fondateur('224622000001') p")).rows[0]!.p).toBeNull();
    await db.exec(`update agents set active = true where id = '${U.admin}'`);
  });
});

describe('code secret (4 chiffres)', () => {
  it('pas encore choisi : l’état le dit, et il faut le choisir', async () => {
    expect(await etat(U.livreur)).toMatchObject({ defini: false, valide: false, peut_changer: true });
    expect(await as(db, U.livreur, () => refused(db.query("select fn_code_secret_verifier('2580')")))).toMatch(/CODE_NON_DEFINI/);
  });
  it('refuse un code mal formé ou trop simple', async () => {
    for (const c of ['12', 'abcd', '25801']) expect(await as(db, U.livreur, () => refused(db.query('select fn_code_secret_definir($1)', [c])))).toMatch(/CODE_INVALIDE/);
    for (const c of ['0000', '7777', '1234', '6789', '4321', '0123', '8765']) expect(await as(db, U.livreur, () => refused(db.query('select fn_code_secret_definir($1)', [c])))).toMatch(/CODE_TROP_SIMPLE/);
  });
  it('choisi : enregistré chiffré, illisible pour le compte lui-même et le visiteur', async () => {
    await as(db, U.livreur, () => db.query("select fn_code_secret_definir('2580')"));
    expect(await etat(U.livreur)).toMatchObject({ defini: true, valide: true });
    const h = (await db.query<{ code_hash: string }>('select code_hash from codes_secrets where user_id = $1', [U.livreur])).rows[0]!.code_hash;
    expect(h).not.toContain('2580');
    expect(h).toMatch(/^\$2a\$/);
    expect(await as(db, U.livreur, () => refused(db.query('select * from codes_secrets')))).toMatch(/permission/);
    expect(await as(db, 'anon', () => refused(db.query('select * from codes_secrets')))).toMatch(/permission/);
  });
  it('ne se change pas sans connexion par code SMS récente', async () => {
    expect(await as(db, U.livreur, () => refused(db.query("select fn_code_secret_definir('3691')")))).toMatch(/CODE_DEJA_DEFINI/);
    await sms(30);
    expect(await as(db, U.livreur, () => refused(db.query("select fn_code_secret_definir('3691')")))).toMatch(/CODE_DEJA_DEFINI/);
    await sms(2);
    expect(await etat(U.livreur)).toMatchObject({ peut_changer: true });
    await as(db, U.livreur, () => db.query("select fn_code_secret_definir('3691')"));
    await db.exec("select set_config('request.jwt.claims', '', false)");
    expect(await verifier(U.livreur, '2580')).toMatchObject({ ok: false });
    expect(await verifier(U.livreur, '3691')).toMatchObject({ ok: true });
  });
  it('5 erreurs : bloqué 15 minutes, même avec le bon code', async () => {
    const restants = [];
    for (let i = 0; i < 4; i++) restants.push((await verifier(U.livreur, '0001')).restants);
    expect(restants).toEqual([4, 3, 2, 1]);
    const r = await verifier(U.livreur, '0001');
    expect(r.ok).toBe(false);
    expect(r.bloque_jusqu).not.toBeNull();
    expect(await verifier(U.livreur, '3691')).toMatchObject({ ok: false, restants: 0 });
    expect((await etat(U.livreur)).bloque_jusqu).not.toBeNull();
    expect((await etat(U.livreur)).valide).toBe(false);
    // 15 minutes plus tard : débloqué.
    await db.exec(`update codes_secrets set bloque_jusqu = now() - interval '1 second' where user_id = '${U.livreur}'`);
    expect(await verifier(U.livreur, '3691')).toMatchObject({ ok: true, restants: 5 });
  });
});

describe('actions d’argent : code secret validé depuis moins de 10 minutes', () => {
  it('moyen de versement refusé sans code récent, accepté après le code', async () => {
    await db.exec(`update codes_secrets set valide_le = now() - interval '11 minutes' where user_id = '${U.livreur}'`);
    expect(await as(db, U.livreur, () => refused(db.query("select fn_payout_method_set(null, 'mtn_momo', '660 00 00 01', 'Livreur Test')")))).toMatch(/CODE_SECRET_REQUIS/);
    expect(await verifier(U.livreur, '3691')).toMatchObject({ ok: true });
    await as(db, U.livreur, () => db.query("select fn_payout_method_set(null, 'mtn_momo', '660 00 00 01', 'Livreur Test')"));
  });
  it('sans code secret du tout : refusé', async () => {
    expect(await as(db, U.livreur2, () => refused(db.query("select fn_payout_method_set(null, 'mtn_momo', '660 00 00 02', 'Autre Livreur')")))).toMatch(/CODE_SECRET_REQUIS/);
  });
  it('un fondateur (code d’accès) n’en a pas besoin', async () => {
    expect(await as(db, U.admin, async () => (await db.query<{ e: Record<string, unknown> }>('select fn_code_secret_etat() e')).rows[0]!.e)).toMatchObject({ defini: false });
  });
});
