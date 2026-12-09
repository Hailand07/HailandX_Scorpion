import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Bâtiments en 3D (HAILANDX.md §107) : le contour porte le nombre d'étages ; adresses, suivi du client et carte Console le lisent. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
const CARRE = { type: 'Polygon', coordinates: [[[-13.6776, 9.5306], [-13.6774, 9.5306], [-13.6774, 9.5308], [-13.6776, 9.5308], [-13.6776, 9.5306]]] };
const OSM = { type: 'Polygon', coordinates: [[[-13.6776, 9.5671], [-13.6774, 9.5671], [-13.6774, 9.5673], [-13.6776, 9.5671]]] };
let shopDecl: string; let buyerDecl: string; let sansContour: string; let parcel: string;

beforeAll(async () => {
  db = await freshDb();
  const decl = async (u: string, lng: number, lat: number) => (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [u, lng, lat])).id;
  shopDecl = await decl(U.vendeur, -13.6775, 9.5307); buyerDecl = await decl(U.acheteur, -13.6775, 9.5672); sansContour = await decl(U.acheteur, -13.68, 9.54);
  await db.query(`insert into buildings (id, status, is_validated, geom_pg, floor_count) values ('b-1', 'actif', true, $1, 4)`, [JSON.stringify(CARRE)]);
  await db.query(`update declarations set certified_building_id = 'b-1' where id = $1`, [shopDecl]);
  await db.query(`update declarations set osm_polygon_geom = $1 where id = $2`, [JSON.stringify(OSM), buyerDecl]);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi-wax', 'Kadi Wax', $1, $2) returning id`, [U.vendeur, shopDecl]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne wax', $1) returning id`, [U.vendeur]))).id;
  const offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 400000) returning id`, [shop, prod]))).id;
  const variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Bleu', 50) returning id`, [offer]))).id;
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), buyerDecl, '+224 620 00 00 00', 'livraison']))).id;
  parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
}, 60000);

describe('bâtiments en 3D (§107)', () => {
  it('le contour d’un bâtiment certifié porte son nombre d’étages ; 1 étage pour un contour repéré ; rien sans contour', async () => {
    const c = async (id: string) => (await one<{ r: Record<string, unknown> | null }>('select fn_declaration_outline($1) r', [id])).r;
    expect(await c(shopDecl)).toMatchObject({ type: 'Polygon', niveaux: 4 });
    expect(await c(buyerDecl)).toMatchObject({ type: 'Polygon', niveaux: 1 });
    expect(await c(sansContour)).toBeNull();
  });
  it('Mes adresses : chaque adresse renvoie son contour (ou rien), seulement pour son propriétaire', async () => {
    const mes = await as(db, U.acheteur, () => q<{ id: string; contour: Record<string, unknown> | null }>('select id, contour from fn_mes_adresses()'));
    expect(mes.find((x) => x.id === buyerDecl)?.contour).toMatchObject({ type: 'Polygon', niveaux: 1 });
    expect(mes.find((x) => x.id === sansContour)?.contour).toBeNull();
    expect(await as(db, 'anon', () => refused(db.query('select * from fn_mes_adresses()')))).toMatch(/permission|connexion/);
  });
  it('suivi du client : contours de la boutique et du dépôt ; personne d’autre ne lit le colis', async () => {
    const s = (await as(db, U.acheteur, () => one<{ r: Record<string, any> }>('select fn_parcel_suivi($1) r', [parcel]))).r;
    expect(s.shop_contour).toMatchObject({ niveaux: 4 });
    expect(s.dest_contour).toMatchObject({ type: 'Polygon' });
    expect((await as(db, U.acheteur2, () => one<{ r: unknown }>('select fn_parcel_suivi($1) r', [parcel]))).r).toBeNull();
  });
  it('carte de la Console : contours du retrait, du dépôt et des boutiques, réservée à l’équipe', async () => {
    const c = (await as(db, U.admin, () => one<{ r: Record<string, any> }>('select fn_console_carte() r'))).r;
    const m = c.missions.find((x: { id: string }) => x.id === parcel);
    expect(m.retrait.contour).toMatchObject({ niveaux: 4 });
    expect(m.depot.contour).toMatchObject({ type: 'Polygon' });
    expect(c.boutiques[0].contour).toMatchObject({ niveaux: 4 });
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_console_carte()')))).toMatch(/réservé/);
  });
});
