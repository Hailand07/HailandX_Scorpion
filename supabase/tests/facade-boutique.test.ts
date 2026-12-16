import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** §122 : adresse de la boutique en détail pour le vendeur, photo de façade par le vendeur et par le livreur au retrait. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let sd: string; let shop: string; let parcel: string;
type Adr = { id: string; level: number; facade_photo: string | null; facade_source: string | null; facade_statut: string | null; facade_stockage: string | null; proprietaire: boolean };
const adresse = async (who: string = U.vendeur) => (await as(db, who, () => one<{ a: Adr }>('select fn_adresse_boutique($1) a', [shop]))).a;

beforeAll(async () => {
  db = await freshDb();
  sd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point(-13.6775, 9.5307), 'qtr-coleah', 5) returning id`, [U.vendeur])).id;
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'`);
  const bd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point(-13.6775, 9.5672), 'qtr-coleah', 5) returning id`, [U.acheteur])).id;
  shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi', 'Kadi', $1, $2) returning id`, [U.vendeur, sd]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur A', 'valide', true), ('${U.livreur2}', 'Livreur B', 'valide', true)`);
  const prod = await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]));
  const offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod.id]))).id;
  const variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Standard', 50) returning id`, [offer]))).id;
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), bd, '+224612000001', 'livraison']))).id;
  parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
  await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [parcel]));
}, 60000);

describe('adresse de la boutique (§122)', () => {
  it('le vendeur voit son adresse en détail ; personne d’autre', async () => {
    expect(await adresse()).toMatchObject({ id: sd, level: 3, facade_photo: null, proprietaire: true });
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_adresse_boutique($1)', [shop])))).toMatch(/introuvable/);
    // Photo de l'entrée prise au repérage : montrée à défaut d'une photo de façade.
    await db.query(`update declarations set gate_photo_path = 'media/entree.jpg' where id = $1`, [sd]);
    expect(await adresse()).toMatchObject({ facade_photo: 'media/entree.jpg', facade_source: 'reperage', facade_stockage: 'media' });
  });

  it('le vendeur ajoute la photo de sa façade', async () => {
    const ph = `${U.vendeur}/facade/${sd}/1.jpg`;
    await as(db, U.vendeur, () => db.query('select fn_facade_client_ajouter($1, $2)', [sd, ph]));
    expect(await adresse()).toMatchObject({ facade_photo: ph, facade_source: 'vendeur', facade_statut: 'verification', facade_stockage: 'preuves' });
  });

  it('le livreur photographie la façade au retrait ; le vendeur et le livreur en mission la lisent ; un autre livreur non', async () => {
    const ph = `${U.livreur}/${parcel}/boutique-1.jpg`;
    const w = (who: string, p: string) => as(db, who, () => one<{ ok: boolean }>('select fn_proof_writable($1) ok', [p]));
    expect((await w(U.livreur, ph)).ok).toBe(true);
    expect((await w(U.livreur2, `${U.livreur2}/${parcel}/boutique-1.jpg`)).ok).toBe(false);
    expect(await as(db, U.livreur2, () => refused(db.query('select fn_facade_boutique_livreur($1, $2)', [parcel, `${U.livreur2}/${parcel}/boutique-1.jpg`])))).toMatch(/colis introuvable/);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_facade_boutique_livreur($1, $2)', [parcel, `${U.livreur}/${parcel}/autre.jpg`])))).toMatch(/photo invalide/);
    await as(db, U.livreur, () => db.query('select fn_facade_boutique_livreur($1, $2)', [parcel, ph]));
    expect(await adresse()).toMatchObject({ facade_photo: ph, facade_source: 'livreur', facade_statut: 'verification' });
    expect((await as(db, U.livreur, () => one<{ p: string }>('select fn_facade_boutique_mission($1) p', [parcel]))).p).toBe(ph);
    expect((await as(db, U.livreur2, () => one<{ p: string | null }>('select fn_facade_boutique_mission($1) p', [parcel]))).p).toBeNull();
    const r = (who: string, p: string) => as(db, who, () => one<{ ok: boolean }>('select fn_proof_readable($1) ok', [p]));
    expect((await r(U.vendeur, ph)).ok).toBe(true);
    const duVendeur = `${U.vendeur}/facade/${sd}/1.jpg`;
    expect((await r(U.livreur, duVendeur)).ok).toBe(true);
    expect((await r(U.livreur2, duVendeur)).ok).toBe(false);
    expect((await r(U.acheteur, duVendeur)).ok).toBe(false);
  });

  it('le vendeur signale une photo du livreur prise ailleurs : on revient à la sienne', async () => {
    const ph = `${U.livreur}/${parcel}/boutique-1.jpg`;
    await as(db, U.vendeur, () => db.query('select fn_facade_client_signaler($1, $2)', [sd, ph]));
    expect(await adresse()).toMatchObject({ facade_photo: `${U.vendeur}/facade/${sd}/1.jpg`, facade_source: 'vendeur' });
    expect(await as(db, U.vendeur, () => refused(db.query('select fn_facade_client_signaler($1, $2)', [sd, `${U.vendeur}/facade/${sd}/1.jpg`])))).toMatch(/introuvable/);
  });
});
