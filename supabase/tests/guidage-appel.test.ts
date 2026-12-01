import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Commande sans étape « adresse » : point du client, guidage par appel du livreur (HAILANDX.md §82). */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let offer: string;
const point = (lng: number | null, lat: number | null, acc: number | null, qtr: string | null = null, who: string = U.acheteur) =>
  as(db, who, () => one<{ id: string }>('select fn_point_appel($1, $2, $3, $4) id', [lng, lat, acc, qtr])).then((r) => r.id);

beforeAll(async () => {
  db = await freshDb();
  const sd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point(-13.6775, 9.5307), 'qtr-coleah', 5) returning id`, [U.vendeur])).id;
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id, whatsapp) values ('kadi', 'Kadi', $1, $2, '+224622112233') returning id`, [U.vendeur, sd]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]))).id;
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod]))).id;
}, 60000);

describe('point du client, guidage par appel (§82)', () => {
  it('réservé à un compte connecté ; position illisible refusée', async () => {
    expect(await as(db, 'anon', () => refused(db.query('select fn_point_appel(-13.67, 9.56, 12::real, null)')))).toMatch(/permission|connexion/);
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_point_appel(null, null, null, null)')))).toMatch(/position illisible/);
    expect(await as(db, U.acheteur, () => refused(db.query(`select fn_point_appel(null, null, null, 'qtr-inconnu')`)))).toMatch(/quartier inconnu/);
  });

  it('crée une adresse « appel » ; la réutilise à moins de 100 m ; une nouvelle plus loin', async () => {
    const a = await point(-13.67612, 9.56788, 14);
    const r = await one<{ located_by: string; detected_level: number; user_id: string; certified_building_id: string | null }>('select located_by, detected_level, user_id, certified_building_id from declarations where id = $1', [a]);
    expect(r).toMatchObject({ located_by: 'appel', detected_level: 1, user_id: U.acheteur, certified_building_id: null });
    expect(await point(-13.67620, 9.56800, 20)).toBe(a); // ≈ 16 m
    expect(await point(-13.6700, 9.5700, 10)).not.toBe(a); // ≈ 700 m
    expect(await point(-13.67612, 9.56788, 14, null, U.acheteur2)).not.toBe(a); // un autre compte : sa propre adresse
  });

  it('quartier choisi : le centre du quartier, réutilisé ensuite', async () => {
    const a = await point(null, null, null, 'qtr-coleah');
    const r = await one<{ x: number; y: number; acc: number | null }>('select st_x(gps_point) x, st_y(gps_point) y, gps_accuracy_m acc from declarations where id = $1', [a]);
    expect(r).toEqual({ x: -13.676, y: 9.52, acc: null });
    expect(await point(null, null, null, 'qtr-coleah')).toBe(a);
  });

  it('frais depuis un point, puis commande passée avec cette adresse', async () => {
    const f = await as(db, U.acheteur, () => one<{ distance_km: string; fee_gnf: number }>('select * from fn_delivery_quote_at(-13.67612, 9.56788, $1)', [[offer]]));
    expect(Number(f.distance_km)).toBeGreaterThan(3);
    expect(f.fee_gnf).toBeGreaterThan(0);
    expect(await as(db, 'anon', () => refused(db.query('select * from fn_delivery_quote_at(-13.67, 9.56, $1)', [[offer]])))).toMatch(/permission|connexion/);
    const decl = await point(-13.67612, 9.56788, 14);
    const order = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, qty: 1 }]), decl, '620 00 00 00', 'livraison']))).id;
    const o = await one<{ delivery_declaration_id: string; delivery_fee_gnf: number }>('select delivery_declaration_id, delivery_fee_gnf from orders where id = $1', [order]);
    expect(o).toEqual({ delivery_declaration_id: decl, delivery_fee_gnf: f.fee_gnf });
    // L'adresse d'un autre compte reste refusée.
    expect(await as(db, U.acheteur2, () => refused(db.query('select fn_place_order($1::jsonb, $2, $3, $4)', [JSON.stringify([{ offer_id: offer, qty: 1 }]), decl, '620 00 00 01', 'livraison'])))).toBeTruthy();
  });
});
