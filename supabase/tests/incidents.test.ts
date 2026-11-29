import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Incidents à la porte du client (HAILANDX.md §73) : client absent, colis refusé, colis abîmé. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let buyerDecl: string; let offer: string; let variant: string;
const SHOP = { lng: -13.543619, lat: 9.677143 };
const BUYER = { lng: -13.5643684, lat: 9.692995 };

const place = async (payment: string) => (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), buyerDecl, '+224 620 00 00 00', payment]))).id;
/** Commande amenée jusqu'au colis en route. */
async function enRoute(payment: string) {
  const o = await place(payment);
  const p = await one<{ id: string }>('select id from parcels where order_id = $1', [o]);
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [p.id]));
  await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [p.id]));
  const qr = (await as(db, U.vendeur, () => one<{ fn_parcel_qr: string }>('select fn_parcel_qr($1)', [p.id]))).fn_parcel_qr;
  await as(db, U.livreur, () => db.query('select fn_parcel_pickup($1)', [qr]));
  return { order: o, parcel: p.id };
}
const ping = (lat: number, lng: number) => as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [lat, lng]));
const incident = (parcel: string, kind: string, note: string | null = null, photo: string | null = null) =>
  as(db, U.livreur, () => one<{ r: string }>('select fn_courier_incident($1, $2, $3, $4) r', [parcel, kind, note, photo]));
const ledger = async (parcel: string) => Object.fromEntries((await q<{ k: string; a: number }>(`select account || ':' || kind k, sum(amount_gnf)::int a from ledger_entries where parcel_id = $1 group by 1`, [parcel])).map((r) => [r.k, r.a]));
const wallet = async (u: string) => Number((await one<{ balance: string }>('select balance from wallets where user_id = $1', [u])).balance);
const stock = async () => (await one<{ stock: number }>('select stock from offer_variants where id = $1', [variant])).stock;
const notes = async (u: string) => (await q<{ title: string; body: string }>('select title, body from notifications where user_id = $1 order by created_at desc, title', [u]));

beforeAll(async () => {
  db = await freshDb();
  const decl = async (u: string, lng: number, lat: number) => (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [u, lng, lat])).id;
  const d = await decl(U.vendeur, SHOP.lng, SHOP.lat); buyerDecl = await decl(U.acheteur, BUYER.lng, BUYER.lat);
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${d}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('t8-shop', 'T8 Shop', $1, $2) returning id`, [U.vendeur, d]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('riz', 'Riz', $1) returning id`, [U.vendeur]));
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 55000) returning id`, [shop, prod.id]))).id;
  variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Sac 25 kg', 50) returning id`, [offer]))).id;
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur Test', 'valide', true)`);
  await db.exec(`update settings set value = '4500' where key = 'delivery_base_gnf'; update settings set value = '1500' where key = 'delivery_per_km_gnf'; update settings set value = '6000' where key = 'delivery_min_gnf'`);
  await as(db, U.acheteur, () => db.query('select fn_wallet_topup($1)', [5000000]));
}, 60000);

describe('client absent (§73)', () => {
  it('loin de l’adresse : impossible de lancer l’attente', async () => {
    const { parcel } = await enRoute('hailandpay');
    await ping(SHOP.lat, SHOP.lng);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_absent_start($1)', [parcel])))).toMatch(/pas à l'adresse/);
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_courier_absent_start($1)', [parcel])))).toMatch(/seul le livreur/);
  });

  it('à l’adresse : attente lancée une fois, client prévenu (notification + SMS), rapport refusé avant 10 min', async () => {
    const parcel = (await one<{ id: string }>(`select id from parcels where status = 'retire' order by created_at desc limit 1`)).id;
    await ping(BUYER.lat, BUYER.lng);
    const t1 = (await as(db, U.livreur, () => one<{ t: string }>('select fn_courier_absent_start($1) t', [parcel]))).t;
    const t2 = (await as(db, U.livreur, () => one<{ t: string }>('select fn_courier_absent_start($1) t', [parcel]))).t;
    expect(new Date(t2).getTime()).toBe(new Date(t1).getTime());
    expect((await notes(U.acheteur)).some((n) => n.title === 'Le livreur est devant chez vous')).toBe(true);
    const sms = await one<{ body: string }>(`select body from sms_outbox where parcel_id = $1 and kind = 'attente'`, [parcel]);
    expect(sms.body).toContain('Il attend 10 min');
    expect(sms.body.length).toBeLessThanOrEqual(160);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_incident($1, $2)', [parcel, 'absent'])))).toMatch(/attendez encore 10 min/);
  });

  it('après 10 min : colis annulé et à rapporter, déplacement payé et retenu sur le remboursement, stock remis', async () => {
    const parcel = (await one<{ id: string }>(`select id from parcels where status = 'retire' order by created_at desc limit 1`)).id;
    await db.exec(`update parcels set absent_started_at = now() - interval '11 minutes' where id = '${parcel}'`);
    const [b, s] = [await wallet(U.acheteur), await stock()];
    expect((await incident(parcel, 'absent')).r).toBe('annule');
    const p = await one('select status, cancelled_by, incident_kind, cancel_courier_gnf, return_courier_id from parcels where id = $1', [parcel]);
    expect(p).toMatchObject({ status: 'annule', cancelled_by: 'acheteur', incident_kind: 'absent', cancel_courier_gnf: 9000, return_courier_id: U.livreur });
    expect(await wallet(U.acheteur)).toBe(b + 55000);
    expect(await ledger(parcel)).toMatchObject({ 'courier:gain_livreur': 9000, 'buyer:remboursement': 55000 });
    expect(await stock()).toBe(s + 1);
    expect(await as(db, U.livreur, () => q<{ parcel_id: string }>('select parcel_id from fn_my_returns()'))).toEqual([{ parcel_id: parcel }]);
    // messages exacts, pas « annulé par le client »
    expect((await notes(U.acheteur))[0]!.title).toBe('Livraison impossible : vous étiez absent');
    expect((await notes(U.vendeur)).map((n) => n.title)).toContain('Client absent : colis rapporté');
    expect((await notes(U.vendeur)).map((n) => n.title)).not.toContain('Commande annulée par le client');
    await as(db, U.livreur, () => db.query('select fn_parcel_returned($1)', [parcel]));
  });
});

describe('colis refusé ou abîmé (§73)', () => {
  it('motif et photo obligatoires, photo rangée au nom du livreur et du colis', async () => {
    const { parcel } = await enRoute('livraison');
    await ping(BUYER.lat, BUYER.lng);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_incident($1, $2, $3, $4)', [parcel, 'refuse', '', null])))).toMatch(/motif/);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_incident($1, $2, $3, $4)', [parcel, 'refuse', 'Ne veut plus', null])))).toMatch(/photo/);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_incident($1, $2, $3, $4)', [parcel, 'refuse', 'Ne veut plus', `${U.livreur2}/${parcel}/a.jpg`])))).toMatch(/photo/);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_incident($1, $2)', [parcel, 'perdu'])))).toMatch(/incident inconnu/);
  });

  it('refusé (espèces) : Hailand paie le déplacement, paiement à la livraison suspendu 30 jours', async () => {
    const parcel = (await one<{ id: string }>(`select id from parcels where status = 'retire' order by created_at desc limit 1`)).id;
    expect((await incident(parcel, 'refuse', 'Le client ne veut plus du riz', `${U.livreur}/${parcel}/refus.jpg`)).r).toBe('annule');
    expect(await one('select incident_kind, incident_note, cancel_courier_gnf from parcels where id = $1', [parcel])).toEqual({ incident_kind: 'refuse', incident_note: 'Le client ne veut plus du riz', cancel_courier_gnf: 9000 });
    expect(await as(db, U.acheteur, () => refused(place('livraison')))).toMatch(/paiement à la livraison indisponible/);
    await as(db, U.livreur, () => db.query('select fn_parcel_returned($1)', [parcel]));
  });

  it('abîmé : client remboursé en entier, pas d’indemnité automatique, stock non remis, équipe prévenue', async () => {
    const { parcel } = await enRoute('hailandpay');
    await ping(BUYER.lat, BUYER.lng);
    const [b, s] = [await wallet(U.acheteur), await stock()];
    expect((await incident(parcel, 'abime', 'Sac déchiré, riz renversé', `${U.livreur}/${parcel}/abime.jpg`)).r).toBe('annule');
    expect(await one('select cancelled_by, cancel_courier_gnf, incident_photo from parcels where id = $1', [parcel])).toEqual({ cancelled_by: 'equipe', cancel_courier_gnf: 0, incident_photo: `${U.livreur}/${parcel}/abime.jpg` });
    expect(await wallet(U.acheteur)).toBe(b + 64000);
    expect(await stock()).toBe(s);
    expect((await notes(U.admin)).map((n) => n.title)).toContain('Colis abîmé signalé par un livreur');
    expect((await notes(U.acheteur))[0]!.title).toBe('Colis abîmé : vous êtes remboursé');
  });

  it('un colis déjà annulé ou remis ne peut plus être signalé', async () => {
    const parcel = (await one<{ id: string }>(`select id from parcels where incident_kind = 'abime'`)).id;
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_incident($1, $2)', [parcel, 'absent'])))).toMatch(/seul le livreur|pas en cours/);
  });
});
