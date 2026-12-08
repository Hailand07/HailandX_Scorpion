import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** File unique « À traiter » et « Je m'en occupe » (HAILANDX.md §105.2). Chaque `it` reprend l'état du précédent. */
let db: PGlite;
const OP = '88888888-8888-4888-8888-888888888888';
interface Element { sorte: string; id: string; titre: string; detail: string; pris_par: string | null; pris_par_nom: string | null; moi: boolean }
const file = async (who: string = U.admin) => (await as(db, who, () => db.query<{ f: Element[] }>('select fn_console_a_traiter() f'))).rows[0]!.f;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`update agents set full_name = 'Fondateur' where id = '${U.admin}';
    insert into agents (id, full_name, role, console_role) values ('${OP}', 'Mariam', 'admin', 'operateur');
    insert into auth.users (id) values ('${OP}') on conflict do nothing;
    insert into couriers (user_id, full_name, status, vehicle) values ('${U.livreur}', 'Alpha Candidat', 'candidat', 'moto');
    insert into couriers (user_id, full_name, status, cash_balance_gnf, cash_limit_gnf) values ('${U.livreur2}', 'Sékou Espèces', 'valide', 900000, 500000)`);
}, 60000);

describe('file « À traiter »', () => {
  it('réunit les éléments de plusieurs sortes', async () => {
    const f = await file();
    expect(f.map((e) => e.sorte).sort()).toEqual(['especes', 'livreur_candidat']);
    expect(f.find((e) => e.sorte === 'livreur_candidat')?.detail).toBe('Alpha Candidat · moto');
    expect(f.every((e) => e.pris_par === null)).toBe(true);
  });
  it('« Je m’en occupe » : visible par toute l’équipe, avec le nom', async () => {
    await as(db, OP, () => db.query('select fn_console_prendre($1)', [`livreur_candidat:${U.livreur}`]));
    const e = (await file()).find((x) => x.sorte === 'livreur_candidat')!;
    expect(e.pris_par_nom).toBe('Mariam');
    expect(e.moi).toBe(false);
    expect((await file(OP)).find((x) => x.sorte === 'livreur_candidat')!.moi).toBe(true);
  });
  it('un collègue peut reprendre, puis libérer', async () => {
    await as(db, U.admin, () => db.query('select fn_console_prendre($1)', [`livreur_candidat:${U.livreur}`]));
    expect((await file()).find((x) => x.sorte === 'livreur_candidat')!.pris_par_nom).toBe('Fondateur');
    await as(db, U.admin, () => db.query('select fn_console_lacher($1)', [`livreur_candidat:${U.livreur}`]));
    expect((await file()).find((x) => x.sorte === 'livreur_candidat')!.pris_par).toBeNull();
  });
  it('réservé à l’équipe ; clé illisible refusée ; pas d’écriture directe', async () => {
    expect(await refused(file(U.acheteur))).toBeTruthy();
    expect(await refused(as(db, U.vendeur, () => db.query('select fn_console_prendre($1)', ['litige:abc'])))).toBeTruthy();
    expect(await refused(as(db, U.admin, () => db.query('select fn_console_prendre($1)', ["litige:x' or 1=1"])))).toBeTruthy();
    expect(await refused(as(db, U.admin, () => db.query(`insert into prises_en_charge (cle, agent_id) values ('litige:1', '${U.admin}')`)))).toBeTruthy();
  });
});
