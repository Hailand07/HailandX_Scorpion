import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lot S1 (HAILANDX.md §104.7) : personne ne vide une table d'un coup (TRUNCATE ignore les règles d'accès). */
let db: PGlite;
beforeAll(async () => { db = await freshDb(); }, 60000);

describe('sécurité de la base (S1)', () => {
  it('aucune table publique ne peut être vidée, ni par un visiteur ni par un compte connecté', async () => {
    const r = (await db.query<{ n: number; liste: string | null }>(`select count(*)::int n, string_agg(c.relname, ',') liste from pg_class c join pg_namespace s on s.oid = c.relnamespace
      where c.relkind in ('r', 'p') and s.nspname in ('public', 'private') and (has_table_privilege('anon', c.oid, 'TRUNCATE') or has_table_privilege('authenticated', c.oid, 'TRUNCATE'))`)).rows[0]!;
    expect(r).toEqual({ n: 0, liste: null });
  });
  it('un compte connecté qui tente TRUNCATE est refusé, et les données restent', async () => {
    expect(await as(db, U.acheteur, () => refused(db.query('truncate table public.declarations')))).toMatch(/permission/);
    expect(await as(db, U.admin, () => refused(db.query('truncate table public.agents')))).toMatch(/permission/);
  });
  it('une table créée ensuite n’a pas ce droit non plus', async () => {
    await db.exec('create table public.essai_s1 (id int)');
    expect((await db.query<{ t: boolean }>(`select has_table_privilege('authenticated', 'public.essai_s1', 'TRUNCATE') t`)).rows[0]!.t).toBe(false);
  });
});
