import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, U } from './harness';

/** Lot L6 de la refonte de Flotte (HAILANDX.md §103.22) : le livreur lit ses reversements d'espèces, et seulement les siens. */
let db: PGlite;
const lignes = async (who: string) => (await as(db, who, () => db.query<{ account_id: string; kind: string }>(
  "select account_id, kind from ledger_entries where account = 'courier_cash' order by id"))).rows;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`insert into ledger_entries (account, account_id, kind, amount_gnf) values
    ('courier_cash', '${U.livreur}', 'especes_reversees', -350000),
    ('courier_cash', '${U.livreur2}', 'especes_reversees', -120000)`);
});

describe('reversements lisibles par le livreur', () => {
  it('le livreur voit ses propres lignes « courier_cash »', async () => {
    expect(await lignes(U.livreur)).toEqual([{ account_id: U.livreur, kind: 'especes_reversees' }]);
  });
  it('il ne voit pas celles d’un autre livreur, et un client n’en voit aucune', async () => {
    expect((await lignes(U.livreur2)).map((l) => l.account_id)).toEqual([U.livreur2]);
    expect(await lignes(U.acheteur)).toEqual([]);
  });
  it('l’équipe voit tout', async () => {
    expect(await lignes(U.admin)).toHaveLength(2);
  });
});
