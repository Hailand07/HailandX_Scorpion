import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lot L1 de la refonte de Flotte (HAILANDX.md §103.17) : une seule mission active par livreur (colis ou retour de produit). */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;

const SELLER = { lng: -13.6775, lat: 9.5307 };
const BUYER = { lng: -13.6775, lat: 9.5672 };
let buyerDecl: string; let offer: string; let variant: string;

async function decl(user: string, p: { lng: number; lat: number }) {
  return (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [user, p.lng, p.lat])).id;
}
const commande = async () => {
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), buyerDecl, '+224 620 00 00 00', 'livraison']))).id;
  const p = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [p]));
  return p;
};
const accepter = (who: string, p: string) => as(db, who, () => db.query('select fn_courier_accept($1)', [p]));
async function livrer(p: string) {
  const qr = (await as(db, U.vendeur, () => one<{ fn_parcel_qr: string }>('select fn_parcel_qr($1)', [p]))).fn_parcel_qr;
  await as(db, U.livreur, () => db.query('select fn_parcel_pickup($1)', [qr]));
  await as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [BUYER.lat, BUYER.lng]));
  const code = (await as(db, U.acheteur, () => one<{ fn_my_handover_code: string }>('select fn_my_handover_code($1)', [p]))).fn_my_handover_code;
  return (await as(db, U.livreur, () => one<{ r: string }>('select fn_parcel_handover_proof($1, $2, $3, $4) r', [p, 'code', code, `${U.livreur}/${p}/preuve.jpg`]))).r;
}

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
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur Test', 'valide', true)`);
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur2}', 'Livreur Deux', 'valide', true)`);
}, 60000);

describe('une seule mission active par livreur', () => {
  let p1: string; let p2: string;
  it('un livreur avec une mission acceptée ne peut pas en accepter une deuxième', async () => {
    p1 = await commande(); p2 = await commande();
    await accepter(U.livreur, p1);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_accept($1)', [p2])))).toMatch(/UNE_SEULE_MISSION/);
    // La deuxième mission reste proposée aux autres livreurs.
    expect(await one('select status, courier_id from parcels where id = $1', [p2])).toEqual({ status: 'mission_proposee', courier_id: null });
  });
  it('pas davantage quand le colis est en route (retiré)', async () => {
    const qr = (await as(db, U.vendeur, () => one<{ fn_parcel_qr: string }>('select fn_parcel_qr($1)', [p1]))).fn_parcel_qr;
    await as(db, U.livreur, () => db.query('select fn_parcel_pickup($1)', [qr]));
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_accept($1)', [p2])))).toMatch(/UNE_SEULE_MISSION/);
  });
  it('un autre livreur libre peut la prendre', async () => {
    await accepter(U.livreur2, p2);
    expect(await one('select status, courier_id from parcels where id = $1', [p2])).toEqual({ status: 'accepte', courier_id: U.livreur2 });
  });
  it('une fois la livraison remise, le livreur peut accepter la suivante', async () => {
    await as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [BUYER.lat, BUYER.lng]));
    const code = (await as(db, U.acheteur, () => one<{ fn_my_handover_code: string }>('select fn_my_handover_code($1)', [p1]))).fn_my_handover_code;
    expect((await as(db, U.livreur, () => one<{ r: string }>('select fn_parcel_handover_proof($1, $2, $3, $4) r', [p1, 'code', code, `${U.livreur}/${p1}/preuve.jpg`]))).r).toBe('remis');
    const p3 = await commande();
    await accepter(U.livreur, p3);
    expect(await one('select status from parcels where id = $1', [p3])).toEqual({ status: 'accepte' });
    expect(await livrer(p3)).toBe('remis');
  });
});

describe('un retour de produit compte comme une mission', () => {
  let r: string;
  it('livreur en mission : il ne peut pas prendre un retour', async () => {
    const pr = await commande(); await accepter(U.livreur, pr); expect(await livrer(pr)).toBe('remis');
    const d = (await as(db, U.acheteur, () => one<{ id: string }>(`select fn_open_dispute(p.id, 'ne_fonctionne_pas', 'Ne marche pas', (select id from order_items where parcel_id = p.id limit 1), array[auth.uid()::text || '/' || p.id || '/litige-1.jpg']) id from parcels p where p.id = $1`, [pr]))).id;
    r = (await as(db, U.admin, () => one<{ id: string }>('select fn_console_litige_retour($1, null, $2) id', [d, 'Défaut']))).id;
    // U.livreur2 a encore p2 (acceptée) : refusé.
    expect(await as(db, U.livreur2, () => refused(db.query('select fn_retour_accepter($1)', [r])))).toMatch(/UNE_SEULE_MISSION/);
  });
  it('livreur libre : il prend le retour, puis ne peut plus accepter de colis', async () => {
    await as(db, U.livreur, () => db.query('select fn_retour_accepter($1)', [r]));
    const p4 = await commande();
    expect(await as(db, U.livreur, () => refused(db.query('select fn_courier_accept($1)', [p4])))).toMatch(/UNE_SEULE_MISSION/);
  });
});
