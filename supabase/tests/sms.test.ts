import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** SMS au client pendant la livraison (HAILANDX.md §72). Chaque `it` reprend l'état du précédent. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
const SELLER = { lng: -13.6775, lat: 9.5307 };
const BUYER = { lng: -13.67612, lat: 9.56788 };
let parcel: string;
const outbox = () => q<{ kind: string; to_phone: string; body: string; status: string }>('select kind, to_phone, body, status from sms_outbox order by created_at, kind');

beforeAll(async () => {
  db = await freshDb();
  const sd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [U.vendeur, SELLER.lng, SELLER.lat])).id;
  const bd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 6) returning id`, [U.acheteur, BUYER.lng, BUYER.lat])).id;
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi-wax', 'Kadi Wax', $1, $2) returning id`, [U.vendeur, sd]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur A', 'valide', true)`);
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]))).id;
  const offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod]))).id;
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, qty: 1 }]), bd, '620 00 00 00', 'livraison']))).id;
  parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
  await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [parcel]));
  // Le SMS « commande reçue » (espèces, §76) est essayé dans sms-console.test.ts : ici, on suit seulement la livraison.
  await db.exec(`delete from sms_outbox where kind = 'commande'`);
}, 60000);

describe('SMS pendant la livraison (§72)', () => {
  it('rien tant que le colis n’est pas en route', async () => {
    await as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [BUYER.lat, BUYER.lng])); // même tout près : colis pas encore retiré
    expect(await outbox()).toEqual([]);
  });

  it('colis retiré : SMS « en route » avec le code de remise, au numéro de la commande au format international', async () => {
    await db.exec(`update parcels set status = 'retire', picked_up_at = now() where id = '${parcel}'`);
    const code = (await one<{ handover_code: string }>('select handover_code from parcels where id = $1', [parcel])).handover_code;
    const l = await outbox();
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ kind: 'en_route', to_phone: '+224620000000', status: 'a_envoyer' });
    expect(l[0]!.body).toContain(`Code de remise : ${code}`);
    expect(l[0]!.body).toContain('après avoir vérifié le produit');
    expect(l[0]!.body.length).toBeLessThanOrEqual(160);
  });

  it('livreur loin : pas de SMS « proche » ; à moins de 1,5 km : un seul, même s’il repasse', async () => {
    await as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [SELLER.lat, SELLER.lng])); // ≈ 4 km
    expect((await outbox()).map((x) => x.kind)).toEqual(['en_route']);
    await as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [BUYER.lat - 0.009, BUYER.lng])); // ≈ 1 km
    await as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [BUYER.lat - 0.001, BUYER.lng]));
    const l = await outbox();
    expect(l.map((x) => x.kind)).toEqual(['en_route', 'proche']);
    expect(l[1]!.body).toContain('10 min');
    expect(l[1]!.body.length).toBeLessThanOrEqual(160);
  });

  it('la file est fermée aux applications ; le serveur d’envoi réserve puis enregistre le résultat', async () => {
    expect(await as(db, U.acheteur, () => refused(db.query('select * from fn_sms_claim(10)')))).toMatch(/permission/);
    expect(await as(db, U.acheteur, () => q('select * from sms_outbox'))).toEqual([]);
    expect((await as(db, U.admin, () => q('select id from sms_outbox'))).length).toBe(2);
    const got = await one<{ n: number }>('select count(*)::int n from fn_sms_claim(10)');
    expect(got.n).toBe(2);
    expect((await one<{ n: number }>('select count(*)::int n from fn_sms_claim(10)')).n).toBe(0); // déjà réservés
    const ids = (await q<{ id: string }>('select id from sms_outbox order by created_at, kind')).map((x) => x.id);
    await db.query(`select fn_sms_result($1, 'envoye', 'SM123')`, [ids[0]]);
    await db.query(`select fn_sms_result($1, 'echec', null, 'réseau')`, [ids[1]]);
    expect((await outbox()).map((x) => x.status)).toEqual(['envoye', 'echec']);
    // Un échec est repris (3 essais au plus), puis abandonné.
    expect((await one<{ n: number }>('select count(*)::int n from fn_sms_claim(10)')).n).toBe(1);
    await db.query(`select fn_sms_result($1, 'echec', null, 'réseau')`, [ids[1]]);
    await one('select count(*) from fn_sms_claim(10)');
    await db.query(`select fn_sms_result($1, 'echec', null, 'réseau')`, [ids[1]]);
    expect((await outbox()).map((x) => x.status)).toEqual(['envoye', 'abandonne']);
  });

  it('passerelle Android (§75) : remise confirmée, échec signalé après coup, références inconnues ignorées', async () => {
    expect(await as(db, U.acheteur, () => refused(db.query(`select fn_sms_delivery('SM123', 'remis')`)))).toMatch(/permission/);
    expect((await one<{ r: string }>(`select fn_sms_delivery('SM123', 'remis') r`)).r).toBe('ok');
    const l = await q<{ status: string; delivered_at: string | null }>('select status, delivered_at from sms_outbox order by created_at, kind');
    expect(l[0]).toMatchObject({ status: 'remis' });
    expect(l[0]!.delivered_at).not.toBeNull();
    expect((await one<{ r: string }>(`select fn_sms_delivery('gate:inconnu', 'remis') r`)).r).toBe('inconnu');
    expect((await one<{ r: string }>(`select fn_sms_delivery('SM123', 'envoye') r`)).r).toBe('ignore');
    // Un SMS accepté par la passerelle puis refusé par le téléphone repasse en échec, avec la raison.
    const id = (await q<{ id: string }>(`select id from sms_outbox where status = 'abandonne'`))[0]!.id;
    await db.exec(`update sms_outbox set status = 'envoye', attempts = 1, provider_ref = 'gate:abc' where id = '${id}'`);
    await db.query(`select fn_sms_delivery('gate:abc', 'echec', 'RESULT_ERROR_NO_SERVICE')`);
    expect(await one('select status, error from sms_outbox where id = $1', [id])).toEqual({ status: 'echec', error: 'passerelle : RESULT_ERROR_NO_SERVICE' });
  });

  it('numéros : formats acceptés et refusés', async () => {
    const f = async (x: string | null) => (await one<{ p: string | null }>('select private.sms_phone($1) p', [x])).p;
    expect(await f('+224 620 00 00 00')).toBe('+224620000000');
    expect(await f('620000000')).toBe('+224620000000');
    expect(await f('00224620000000')).toBe('+224620000000');
    expect(await f('appelez-moi')).toBeNull();
    expect(await f(null)).toBeNull();
  });
});
