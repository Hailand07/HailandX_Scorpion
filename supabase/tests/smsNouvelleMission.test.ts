import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, U } from './harness';

/** Lot L7 de la refonte de Flotte (HAILANDX.md §103.23) : SMS « Nouvelle mission » aux livreurs en service et proches. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;

const SELLER = { lng: -13.6775, lat: 9.5307 };
const BUYER = { lng: -13.6775, lat: 9.5672 };
const LOIN = '88888888-8888-4888-8888-888888888888';
let buyerDecl: string; let offer: string; let variant: string;

async function decl(user: string, p: { lng: number; lat: number }) {
  return (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [user, p.lng, p.lat])).id;
}
/** Commande payable à la livraison, puis préparée par la boutique : le colis passe en « mission_proposee ». */
const colisPret = async () => {
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), buyerDecl, '+224 620 00 00 00', 'livraison']))).id;
  const p = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [p]));
  return p;
};
const sms = () => q<{ to_phone: string; body: string; audience: string; parcel_id: string | null }>(`select to_phone, body, audience, parcel_id from sms_outbox where kind = 'mission' order by to_phone`);
const destinataires = async () => (await sms()).map((s) => s.to_phone);

beforeAll(async () => {
  db = await freshDb();
  const d = await decl(U.vendeur, SELLER);
  buyerDecl = await decl(U.acheteur, BUYER);
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${d}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi-wax', 'Kadi Wax', $1, $2) returning id`, [U.vendeur, d]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne wax', $1) returning id`, [U.vendeur]))).id;
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 40000) returning id`, [shop, prod]))).id;
  variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Bleu', 50) returning id`, [offer]))).id;
  await db.exec(`insert into auth.users (id) values ('${LOIN}')`);
  await db.exec(`insert into couriers (user_id, full_name, phone, status, available) values
    ('${U.livreur}', 'Livreur Proche', '620111111', 'valide', true),
    ('${U.livreur2}', 'Livreur Deux', '620222222', 'valide', true),
    ('${LOIN}', 'Livreur Loin', '620333333', 'valide', true)`);
}, 60000);

beforeEach(async () => {
  // Chaque scénario part de zéro : pas de SMS récent, positions fraîches, en service, sans mission.
  await db.exec(`delete from sms_outbox where kind = 'mission';
    update parcels set status = 'annule', courier_id = null where status in ('mission_proposee', 'accepte', 'retire');
    update settings set value = '1' where key = 'sms_mission_actif';
    update couriers set available = true, last_seen_at = now(), cash_balance_gnf = 0,
      last_lat = case when user_id = '${LOIN}' then 9.80 else 9.55 end, last_lng = -13.68`);
});

describe('SMS « Nouvelle mission »', () => {
  it('prévient les livreurs en service à moins de 20 km, pas celui qui est trop loin', async () => {
    await colisPret();
    const l = await sms();
    expect(l.map((s) => s.to_phone)).toEqual(['+224620111111', '+224620222222']);
    expect(l[0]!.audience).toBe('livreur');
    expect(l[0]!.parcel_id).toBeNull();
    expect(l[0]!.body).toMatch(/^Hailand : nouvelle mission a 2,2 km, .* GNF pour vous \(Kadi Wax.*\)\. Ouvrez Flotte : https:\/\/hailandx-flotte\.vercel\.app\/missions$/);
  });
  it('au plus un SMS par livreur toutes les 10 minutes', async () => {
    await colisPret(); await colisPret();
    expect(await destinataires()).toEqual(['+224620111111', '+224620222222']);
    await db.exec(`update sms_outbox set created_at = now() - interval '11 minutes' where kind = 'mission'`);
    await colisPret();
    expect((await destinataires()).length).toBe(4);
  });
  it('rien pour un livreur hors service, sans position récente ou déjà en mission', async () => {
    await db.exec(`update couriers set available = false where user_id = '${U.livreur2}'`);
    await db.exec(`update couriers set last_seen_at = now() - interval '20 minutes' where user_id = '${LOIN}'`);
    const p = await colisPret();
    expect(await destinataires()).toEqual(['+224620111111']);
    await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [p]));
    await db.exec(`delete from sms_outbox where kind = 'mission'; update couriers set available = true where user_id = '${U.livreur2}'`);
    await colisPret();
    expect(await destinataires()).toEqual(['+224620222222']);
  });
  it('rien pour un livreur dont le plafond d’espèces serait dépassé par ce colis', async () => {
    await db.exec(`update couriers set cash_balance_gnf = cash_limit_gnf - 1000 where user_id = '${U.livreur}'`);
    await colisPret();
    expect(await destinataires()).toEqual(['+224620222222']);
  });
  it('une mission rendue par un livreur est proposée de nouveau, sans renvoyer le SMS au même livreur', async () => {
    const p = await colisPret();
    await db.exec(`update sms_outbox set created_at = now() - interval '11 minutes' where kind = 'mission'`);
    await db.exec(`update parcels set status = 'accepte', courier_id = '${U.livreur}' where id = '${p}'`);
    await db.exec(`update parcels set status = 'mission_proposee', courier_id = null where id = '${p}'`);
    expect((await destinataires()).length).toBe(2);
  });
  it('le réglage sms_mission_actif = 0 coupe tout ; la préparation du colis n’est jamais bloquée', async () => {
    await db.exec(`update settings set value = '0' where key = 'sms_mission_actif'`);
    const p = await colisPret();
    expect(await destinataires()).toEqual([]);
    expect((await one<{ status: string }>('select status from parcels where id = $1', [p])).status).toBe('mission_proposee');
  });
});
