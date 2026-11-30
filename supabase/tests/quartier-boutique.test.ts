import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, U } from './harness';

/** Quartier de la boutique sur la fiche produit (HAILANDX.md §78) : le nom du quartier seulement, boutique ouverte. */
let db: PGlite;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0]!;

beforeAll(async () => {
  db = await freshDb();
  const sd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point(-13.6775, 9.5307), 'qtr-coleah', 5) returning id`, [U.vendeur])).id;
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi-wax', 'Kadi Wax', $1, $2) returning id`, [U.vendeur, sd]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
}, 60000);

describe('quartier de la boutique (§78)', () => {
  it('lisible sans compte : le nom du quartier seulement', async () => {
    expect(await as(db, 'anon', () => one('select fn_shop_quartier($1) q', ['kadi-wax']))).toEqual({ q: 'Coleah Domino' });
  });
  it('boutique inconnue ou fermée : rien', async () => {
    expect(await as(db, 'anon', () => one('select fn_shop_quartier($1) q', ['inconnue']))).toEqual({ q: null });
    await db.exec(`update shops set status = 'suspendue' where slug = 'kadi-wax'`);
    expect(await as(db, 'anon', () => one('select fn_shop_quartier($1) q', ['kadi-wax']))).toEqual({ q: null });
  });
});
