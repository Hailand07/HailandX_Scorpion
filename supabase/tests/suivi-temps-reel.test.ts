import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Suivi en temps réel (HAILANDX.md §106.2) : itinéraire publié, lecture du client, droits du canal privé. Chaque `it` reprend l'état du précédent. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let shop: string; let buyerDecl: string; let offer: string; let variant: string; let parcel: string;
const suivi = async (who: string = U.acheteur) => (await as(db, who, () => one<{ r: Record<string, any> | null }>('select fn_parcel_suivi($1) r', [parcel]))).r;
const publier = (who: string, coords: unknown = [[-13.6775, 9.5307], [-13.6775, 9.5672]]) =>
  as(db, who, () => db.query('select fn_itineraire_publier($1, $2::jsonb, $3, $4)', [parcel, JSON.stringify(coords), 4100, 540]));
const peut = async (fn: string, who: string, topic: string) => (await as(db, who, () => one<{ r: boolean }>(`select ${fn}($1) r`, [topic]))).r;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`update auth.users set phone = '224620000009' where id = '${U.vendeur}'; insert into profiles (id, full_name) values ('${U.acheteur}', 'Aïssatou Diallo')`);
  const decl = async (u: string, lng: number, lat: number) => (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [u, lng, lat])).id;
  const d = await decl(U.vendeur, -13.6775, 9.5307); buyerDecl = await decl(U.acheteur, -13.6775, 9.5672);
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${d}'`);
  shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi-wax', 'Kadi Wax', $1, $2) returning id`, [U.vendeur, d]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne wax', $1) returning id`, [U.vendeur]))).id;
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 400000) returning id`, [shop, prod]))).id;
  variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Bleu', 50) returning id`, [offer]))).id;
  await db.exec(`insert into couriers (user_id, full_name, status, available, phone) values ('${U.livreur}', 'Mamadou Livreur', 'valide', true, '224620555555')`);
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 2 }]), buyerDecl, '+224 620 00 00 00', 'livraison']))).id;
  parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
}, 60000);

describe('suivi en temps réel (§106.2)', () => {
  it('avant le retrait : pas d’itinéraire ni de position pour le client', async () => {
    const s = (await suivi())!;
    expect(s.status).toBe('attente_vendeur');
    expect(s.itineraire).toBeNull();
    expect(s.courier_lat).toBeNull();
  });
  it('seul le livreur du colis publie, et le client ne le voit qu’une fois le colis retiré', async () => {
    expect(await refused(publier(U.livreur))).toBeTruthy(); // pas encore sa mission
    await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
    await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [parcel]));
    await publier(U.livreur);
    expect((await suivi())!.itineraire).toBeNull(); // vers la boutique : pas montré au client
    expect(await refused(publier(U.livreur2))).toBeTruthy();
    const qr = (await as(db, U.vendeur, () => one<{ fn_parcel_qr: string }>('select fn_parcel_qr($1)', [parcel]))).fn_parcel_qr;
    await as(db, U.livreur, () => db.query('select fn_parcel_pickup($1)', [qr]));
    expect((await suivi())!.itineraire).toBeNull(); // changement d'étape : l'ancien itinéraire est effacé
    await publier(U.livreur, [[-13.6775, 9.5307], [-13.67, 9.55], [-13.6775, 9.5672]]);
    const s = (await suivi())!;
    expect(s.itineraire).toMatchObject({ distance_m: 4100, duree_s: 540, coords: [[-13.6775, 9.5307], [-13.67, 9.55], [-13.6775, 9.5672]] });
  });
  it('un autre client ne lit rien ; tracé illisible refusé', async () => {
    expect(await suivi(U.acheteur2)).toBeNull();
    expect(await refused(publier(U.livreur, 'pas un tracé'))).toBeTruthy();
    expect(await refused(publier(U.livreur, [[1, 2]]))).toBeTruthy();
  });
  it('canal privé : l’acheteur écoute, le livreur diffuse, personne d’autre', async () => {
    const t = `suivi:${parcel}`;
    expect(await peut('fn_suivi_peut_ecouter', U.acheteur, t)).toBe(true);
    expect(await peut('fn_suivi_peut_ecouter', U.acheteur2, t)).toBe(false);
    expect(await peut('fn_suivi_peut_ecouter', U.livreur2, t)).toBe(false);
    expect(await peut('fn_suivi_peut_diffuser', U.livreur, t)).toBe(true);
    expect(await peut('fn_suivi_peut_diffuser', U.livreur2, t)).toBe(false);
    expect(await peut('fn_suivi_peut_diffuser', U.acheteur, t)).toBe(false);
  });
  it('mission rendue : itinéraire effacé, le livreur ne diffuse plus', async () => {
    await db.exec(`update parcels set status = 'prepare', courier_id = null where id = '${parcel}'`);
    expect((await suivi())!.itineraire).toBeNull();
    expect(await peut('fn_suivi_peut_diffuser', U.livreur, `suivi:${parcel}`)).toBe(false);
    expect((await one<{ n: number }>('select count(*)::int n from itineraires_live')).n).toBe(0);
  });
});
