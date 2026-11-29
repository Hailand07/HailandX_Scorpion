import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Nouveaux SMS (HAILANDX.md §76) : commande en espèces, colis annulé ; relance depuis la Console. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let shop: string; let offer: string; let offer2: string; let bd: string;

const place = async (payment: string, items: string[] = [offer]) =>
  (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify(items.map((o) => ({ offer_id: o, qty: 1 }))), bd, '620 00 00 00', payment]))).id;
const sms = (order: string) => q<{ kind: string; body: string }>('select kind, body from sms_outbox where order_id = $1 order by created_at, kind', [order]);

beforeAll(async () => {
  db = await freshDb();
  const decl = async (u: string, lng: number, lat: number) => (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [u, lng, lat])).id;
  const sd = await decl(U.vendeur, -13.6775, 9.5307); const sd2 = await decl(U.vendeur2, -13.678, 9.531); bd = await decl(U.acheteur, -13.67612, 9.56788);
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true), ('b-2', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'; update declarations set certified_building_id = 'b-2' where id = '${sd2}'`);
  shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi-wax', 'Kadi Wax', $1, $2) returning id`, [U.vendeur, sd]))).id;
  const shop2 = (await as(db, U.vendeur2, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('awa', 'Chez Awa', $1, $2) returning id`, [U.vendeur2, sd2]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  await as(db, U.vendeur2, () => db.query('select fn_shop_open($1)', [shop2]));
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]))).id;
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod]))).id;
  offer2 = (await as(db, U.vendeur2, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 90000) returning id`, [shop2, prod]))).id;
  await as(db, U.acheteur, () => db.query('select fn_wallet_topup($1)', [5000000]));
}, 60000);

describe('SMS « commande reçue » (espèces, §76)', () => {
  it('commande en espèces sur deux boutiques : un seul SMS, avec le lien du suivi, en un SMS', async () => {
    const o = await place('livraison', [offer, offer2]);
    const l = await sms(o);
    expect(l.map((x) => x.kind)).toEqual(['commande']);
    expect(l[0]!.body).toContain(`/commandes/${o}`);
    expect(l[0]!.body).toContain('payable a la livraison');
    expect(l[0]!.body.length).toBeLessThanOrEqual(160);
  });
  it('commande à confirmer par téléphone : « Hailand vous appelle »', async () => {
    await db.exec(`update settings set value = '1' where key = 'confirmation_appel'`);
    const o = await place('livraison');
    expect((await sms(o))[0]!.body).toContain('Hailand vous appelle');
    await db.exec(`update settings set value = '0' where key = 'confirmation_appel'`);
  });
  it('paiement en ligne : rien ici (le SMS part après le paiement, §51)', async () => {
    expect(await sms(await place('hailandpay'))).toEqual([]);
  });
});

describe('SMS « colis annulé » (§76)', () => {
  it('annulé par la boutique : motif et « vous ne payez rien » ; annulé par le client lui-même : rien', async () => {
    const o = await place('livraison');
    const p = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
    await as(db, U.vendeur, () => db.query('select fn_parcel_cancel($1, $2)', [p, 'Rupture de stock']));
    const a = (await sms(o)).find((x) => x.kind === 'annule')!;
    expect(a.body).toContain('Kadi Wax');
    expect(a.body).toContain('(Rupture de stock)');
    expect(a.body).toContain('Vous ne payez rien.');
    const o2 = await place('livraison');
    const p2 = (await one<{ id: string }>('select id from parcels where order_id = $1', [o2])).id;
    await as(db, U.acheteur, () => db.query('select fn_parcel_cancel($1)', [p2]));
    expect((await sms(o2)).map((x) => x.kind)).toEqual(['commande']);
  });
  it('annulé par l’équipe, payé en ligne : « vous êtes remboursé »', async () => {
    const o = await place('hailandpay');
    const p = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
    await as(db, U.admin, () => db.query('select fn_parcel_cancel($1, $2)', [p, 'Adresse introuvable']));
    expect((await sms(o)).find((x) => x.kind === 'annule')!.body).toContain('Vous etes rembourse.');
  });
});

describe('relance depuis la Console (§76)', () => {
  it('équipe seulement ; échec ou abandonné de moins de 6 h ; remis à zéro', async () => {
    const id = (await one<{ id: string }>(`select id from sms_outbox where kind = 'annule' limit 1`)).id;
    await db.exec(`update sms_outbox set status = 'abandonne', attempts = 3, error = 'x' where id = '${id}'`);
    expect(await as(db, U.vendeur, () => refused(db.query('select fn_console_sms_retry($1)', [id])))).toMatch(/réservé/);
    await as(db, U.admin, () => db.query('select fn_console_sms_retry($1)', [id]));
    expect(await one('select status, attempts, error from sms_outbox where id = $1', [id])).toEqual({ status: 'a_envoyer', attempts: 0, error: null });
    expect(await as(db, U.admin, () => refused(db.query('select fn_console_sms_retry($1)', [id])))).toMatch(/seul un SMS en échec/);
    await db.exec(`update sms_outbox set status = 'echec', created_at = now() - interval '7 hours' where id = '${id}'`);
    expect(await as(db, U.admin, () => refused(db.query('select fn_console_sms_retry($1)', [id])))).toMatch(/plus de 6 h/);
  });
});
