import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Colis en direct et fiche colis de la Console (HAILANDX.md §105.3). Chaque `it` reprend l'état du précédent. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let shop: string; let buyerDecl: string; let offer: string; let variant: string; let parcel: string;
interface Colis { id: string; code: string; status: string; boutique: string; livreur: string | null; etape_depuis: string }
const direct = async (who: string = U.admin) => (await as(db, who, () => one<{ r: { colis: Colis[]; remis_aujourdhui: number } }>('select fn_console_colis_direct() r'))).r;
const fiche = async (id: string) => (await as(db, U.admin, () => one<{ r: Record<string, any> }>('select fn_console_colis_fiche($1) r', [id]))).r;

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

describe('colis en direct (§105.3)', () => {
  it('un colis chez le vendeur apparaît, avec son étape', async () => {
    const r = await direct();
    expect(r.colis).toHaveLength(1);
    expect(r.colis[0]).toMatchObject({ id: parcel, status: 'attente_vendeur', boutique: 'Kadi Wax', livreur: null });
    expect(r.colis[0]!.code).toMatch(/^[0-9A-F]{6}$/);
  });
  it('l’étape avance : accepté par le livreur, depuis l’heure d’acceptation', async () => {
    await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
    await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [parcel]));
    const c = (await direct()).colis[0]!;
    expect(c.status).toBe('accepte');
    expect(c.livreur).toBe('Mamadou Livreur');
  });
  it('fiche : articles, livreur, étapes dans l’ordre', async () => {
    const f = await fiche(parcel);
    expect(f.boutique.nom).toBe('Kadi Wax');
    expect(f.livreur).toMatchObject({ nom: 'Mamadou Livreur', telephone: '224620555555' });
    expect(f.articles).toEqual([{ nom: expect.any(String), variante: 'Bleu', quantite: 2, prix_gnf: 400000 }]);
    const sortes = (f.etapes as { sorte: string }[]).map((e) => e.sorte);
    expect(sortes[0]).toBe('cree');
    expect(sortes).toContain('accepte');
    expect((f.etapes as { sorte: string; par: string }[]).find((e) => e.sorte === 'accepte')?.par).toBe('livreur');
  });
  it('réservé à l’équipe', async () => {
    expect(await refused(direct(U.vendeur))).toBeTruthy();
    expect(await refused(as(db, U.acheteur, () => db.query('select fn_console_colis_fiche($1)', [parcel])))).toBeTruthy();
  });
});
