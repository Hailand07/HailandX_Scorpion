import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lot C8 (HAILANDX.md §104.4) : versement préparé par l'équipe, approuvé par le rôle finance ; page Contrôle. */
let db: PGlite;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0]!;
const F = U.admin; const OP = '88888888-8888-4888-8888-888888888888';
const preparer = (who: string, montant: number) => as(db, who, () => one<{ id: string }>('select fn_versement_preparer($1, $2, $3) id', ['livreur', U.livreur, montant]));
const disponible = async () => (await as(db, F, () => one<{ payable_gnf: number }>('select payable_gnf from fn_payouts_due() where target_id = $1', [U.livreur]))).payable_gnf;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`
    insert into auth.users (id) values ('${OP}');
    update agents set full_name = 'Fondateur', finance = true where id = '${F}';
    insert into agents (id, full_name, role, console_role) values ('${OP}', 'Opérateur', 'admin', 'operateur');
    insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Mamadou Livreur', 'valide', true);
    insert into payout_methods (courier_id, method, account_number, holder_name, usable_from) values ('${U.livreur}', 'orange_money', '224620123456', 'Mamadou Livreur', now() - interval '3 days');
    insert into ledger_entries (account, account_id, kind, amount_gnf, created_at) values ('courier', '${U.livreur}', 'gain_livreur', 90000, now() - interval '3 days');`);
}, 60000);

describe('versement en deux temps (C8)', () => {
  it('le versement direct n’est plus possible ; un client ne prépare rien', async () => {
    expect(await as(db, F, () => refused(db.query(`select fn_payout_record('livreur', $1, 1000)`, [U.livreur])))).toMatch(/permission/);
    expect(await as(db, U.acheteur, () => refused(db.query(`select fn_versement_preparer('livreur', $1, 1000)`, [U.livreur])))).toMatch(/équipe/);
    expect(await as(db, F, () => refused(db.query(`insert into versements_a_approuver (kind, target_id, montant_gnf) values ('livreur', $1, 1)`, [U.livreur])))).toMatch(/permission|policy/);
  });

  it('l’opérateur prépare, ne peut pas approuver ; le rôle finance approuve et le livreur est payé', async () => {
    const v = (await preparer(OP, 50000)).id;
    expect(await as(db, OP, () => refused(db.query('select fn_versement_preparer($1, $2, 1000)', ['livreur', U.livreur])))).toMatch(/déjà en attente/);
    expect(await as(db, OP, () => refused(db.query('select fn_versement_decider($1, true)', [v])))).toMatch(/rôle finance/);
    await as(db, F, () => db.query('select fn_versement_decider($1, true, $2)', [v, 'OM-778']));
    const x = await as(db, F, () => one<{ statut: string; meme_personne: boolean; reference: string; payout_id: string | null }>('select statut, meme_personne, reference, payout_id from versements_a_approuver where id = $1', [v]));
    expect(x).toMatchObject({ statut: 'approuve', meme_personne: false, reference: 'OM-778' });
    expect(x.payout_id).not.toBeNull();
    expect(await disponible()).toBe(40000);
    expect(await as(db, F, () => refused(db.query('select fn_versement_decider($1, true)', [v])))).toMatch(/déjà traité/);
  });

  it('refus avec motif obligatoire ; retrait par celui qui a préparé', async () => {
    const v = (await preparer(OP, 10000)).id;
    expect(await as(db, F, () => refused(db.query('select fn_versement_decider($1, false)', [v])))).toMatch(/motif/);
    await as(db, F, () => db.query('select fn_versement_decider($1, false, null, $2)', [v, 'montant à vérifier']));
    const w = (await preparer(OP, 10000)).id;
    await as(db, OP, () => db.query('select fn_versement_annuler($1)', [w]));
    expect(await disponible()).toBe(40000);
  });

  it('cumul permis au début, mais marqué « même personne » dans le contrôle', async () => {
    const v = (await preparer(F, 40000)).id;
    await as(db, F, () => db.query('select fn_versement_decider($1, true)', [v]));
    const c = await as(db, OP, () => one<{ fn_console_controle: Record<string, unknown> }>('select fn_console_controle()')).then((r) => r.fn_console_controle);
    expect(c).toMatchObject({ versements_en_attente: 0, versements_meme_personne: 1, versements_hors_circuit: 0 });
    const l = (await as(db, OP, () => db.query<{ statut: string; nom: string; prepare_par_nom: string }>('select statut, nom, prepare_par_nom from fn_versements_liste()'))).rows;
    expect(l).toHaveLength(4);
    expect(l[0]).toMatchObject({ statut: 'approuve', nom: 'Mamadou Livreur', prepare_par_nom: 'Fondateur' });
    expect(await as(db, U.livreur, () => refused(db.query('select fn_console_controle()')))).toMatch(/équipe/);
  });
});
