import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Appel de confirmation Hailand avant que le vendeur prépare (HAILANDX.md §70). Chaque `it` reprend l'état du précédent. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;

let offer: string; let decl: string; let order: string; let parcel: string;
const place = () => as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, qty: 1 }]), decl, '+224 620 00 00 00', 'livraison']));
const vendorNotes = async () => (await one<{ n: number }>(`select count(*)::int n from notifications where user_id = $1 and title like 'Nouvelle commande%'`, [U.vendeur])).n;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`update settings set value = '1' where key = 'confirmation_appel'`);
  await db.exec(`update auth.users set phone = '224610000001' where id = '${U.vendeur}'`);
  await db.exec(`update auth.users set raw_user_meta_data = '{"full_name": "Awa Camara"}' where id = '${U.acheteur}'`);
  const d = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point(-13.65, 9.65), 'qtr-coleah', 5) returning id`, [U.vendeur])).id;
  decl = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m, located_by, contact_phone) values ($1, point(-13.65, 9.66), 'qtr-coleah', 5, 'a_distance', '+224621000000') returning id`, [U.acheteur])).id;
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${d}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi', 'Kadi', $1, $2) returning id`, [U.vendeur, d]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]))).id;
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod]))).id;
}, 60000);

describe('appel de confirmation (§70)', () => {
  it('une nouvelle commande est « à confirmer » : l’équipe est prévenue, pas le vendeur', async () => {
    order = (await place()).id;
    parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [order])).id;
    expect((await one<{ confirmation: string }>('select confirmation from orders where id = $1', [order])).confirmation).toBe('a_confirmer');
    expect(await vendorNotes()).toBe(0);
    expect((await one<{ n: number }>(`select count(*)::int n from notifications where user_id = $1 and title = 'Commande à confirmer par téléphone'`, [U.admin])).n).toBe(1);
    // L'acheteur lit l'état de sa commande.
    expect((await as(db, U.acheteur, () => one<{ confirmation: string }>('select confirmation from orders where id = $1', [order]))).confirmation).toBe('a_confirmer');
  });

  it('le vendeur ne peut pas préparer avant la confirmation', async () => {
    expect(await as(db, U.vendeur, () => refused(db.query('select fn_parcel_ready($1)', [parcel])))).toMatch(/confirmation Hailand/);
  });

  it('seule l’équipe lit la liste à appeler : nom, numéro, adresse et personne sur place', async () => {
    expect(await as(db, U.vendeur, () => refused(db.query('select fn_console_confirmations()')))).toMatch(/équipe/);
    const list = (await as(db, U.admin, () => one<{ l: Record<string, unknown>[] }>('select fn_console_confirmations() l'))).l;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: order, buyer_name: 'Awa Camara', buyer_phone: '+224 620 00 00 00', payment_method: 'livraison', attempts: 0 });
    expect((list[0]!.address as Record<string, unknown>)).toMatchObject({ located_by: 'a_distance', contact_phone: '+224621000000' });
  });

  it('injoignable : l’essai est compté, le client est prévenu, la commande reste à confirmer', async () => {
    expect(await as(db, U.vendeur, () => refused(db.query(`select fn_console_order_confirm($1, 'confirmee')`, [order])))).toMatch(/équipe/);
    expect((await as(db, U.admin, () => one<{ r: string }>(`select fn_console_order_confirm($1, 'injoignable', 'messagerie') r`, [order]))).r).toBe('a_confirmer');
    expect(await one('select confirm_attempts, confirm_note from orders where id = $1', [order])).toMatchObject({ confirm_attempts: 1, confirm_note: 'messagerie' });
    expect((await one<{ n: number }>(`select count(*)::int n from notifications where user_id = $1 and title = 'Hailand a essayé de vous appeler'`, [U.acheteur])).n).toBe(1);
    expect(await vendorNotes()).toBe(0);
  });

  it('confirmée : le vendeur reçoit « Nouvelle commande » et peut préparer ; la commande sort de la liste', async () => {
    expect((await as(db, U.admin, () => one<{ r: string }>(`select fn_console_order_confirm($1, 'confirmee') r`, [order]))).r).toBe('confirmee');
    expect(await vendorNotes()).toBe(1);
    // SMS au vendeur mis en file à la confirmation (§72), au numéro de son compte.
    const sms = await q<{ kind: string; to_phone: string; body: string }>(`select kind, to_phone, body from sms_outbox where kind = 'vendeur'`);
    expect(sms).toHaveLength(1);
    expect(sms[0]).toMatchObject({ to_phone: '+224610000001' });
    expect(sms[0]!.body).toContain('nouvelle commande confirmee');
    expect(sms[0]!.body.length).toBeLessThanOrEqual(160);
    expect((await as(db, U.vendeur, () => one<{ r: string }>('select fn_parcel_ready($1) r', [parcel]))).r).toBe('mission_proposee');
    expect((await as(db, U.admin, () => one<{ l: unknown[] }>('select fn_console_confirmations() l'))).l).toEqual([]);
    // Deuxième confirmation : sans effet.
    expect((await as(db, U.admin, () => one<{ r: string }>(`select fn_console_order_confirm($1, 'confirmee') r`, [order]))).r).toBe('confirmee');
    expect(await vendorNotes()).toBe(1);
  });

  it('réglage coupé : la commande part directement au vendeur, comme avant', async () => {
    await db.exec(`update settings set value = '0' where key = 'confirmation_appel'`);
    const o2 = (await place()).id;
    expect((await one<{ confirmation: string }>('select confirmation from orders where id = $1', [o2])).confirmation).toBe('confirmee');
    expect(await vendorNotes()).toBe(2);
  });

  it('les commandes déjà passées avant la migration restent confirmées (valeur par défaut)', async () => {
    expect((await one<{ d: string }>(`select column_default d from information_schema.columns where table_name = 'orders' and column_name = 'confirmation'`)).d).toContain('confirmee');
  });
});
