import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** §120 : niveaux d'adresse et photo de la façade (client à partir du niveau 2, photo du livreur visible tout de suite, signalement). */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let decl: string; let autre: string; let parcel: string;
const chemin = (d: string, f = 'a.jpg', u: string = U.acheteur) => `${u}/facade/${d}/${f}`;
type Mes = { id: string; facade_photo: string | null; facade_source: string | null; facade_statut: string | null; level: number };
const mes = async () => (await as(db, U.acheteur, () => q<Mes>('select * from fn_mes_adresses()'))).find((x) => x.id === decl)!;

beforeAll(async () => {
  db = await freshDb();
  const sd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point(-13.6775, 9.5307), 'qtr-coleah', 5) returning id`, [U.vendeur])).id;
  decl = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point(-13.6775, 9.5672), 'qtr-coleah', 5) returning id`, [U.acheteur])).id;
  autre = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m, detected_level) values ($1, point(-13.68, 9.54), 'qtr-coleah', 5, 2) returning id`, [U.acheteur2])).id;
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi', 'Kadi', $1, $2) returning id`, [U.vendeur, sd]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur A', 'valide', true), ('${U.livreur2}', 'Livreur B', 'valide', true)`);
  const prod = await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]));
  const offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod.id]))).id;
  const variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Standard', 50) returning id`, [offer]))).id;
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), decl, '+224612000001', 'livraison']))).id;
  parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
  await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [parcel]));
}, 60000);

describe('photo de la façade par le client (§120)', () => {
  it('niveau 1 : pas encore ; adresse d’un autre ou chemin hors de son dossier : refusé', async () => {
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_facade_client_ajouter($1, $2)', [decl, chemin(decl)])))).toMatch(/niveau 2/);
    await db.query('update declarations set detected_level = 2 where id = $1', [decl]);
    expect((await mes()).level).toBe(2);
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_facade_client_ajouter($1, $2)', [decl, `${U.acheteur}/autre/${decl}/a.jpg`])))).toMatch(/photo invalide/);
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_facade_client_ajouter($1, $2)', [autre, chemin(autre)])))).toMatch(/adresse introuvable/);
    expect(await as(db, 'anon', () => refused(db.query('select fn_facade_client_ajouter($1, $2)', [decl, chemin(decl)])))).toMatch(/permission|connexion/);
  });

  it('stockage : le client écrit seulement dans le dossier de SES adresses', async () => {
    const w = (who: string, p: string) => as(db, who, () => one<{ ok: boolean }>('select fn_proof_writable($1) ok', [p]));
    expect((await w(U.acheteur, chemin(decl))).ok).toBe(true);
    expect((await w(U.acheteur, chemin(autre))).ok).toBe(false);
    expect((await w(U.acheteur2, chemin(decl, 'a.jpg', U.acheteur2))).ok).toBe(false);
  });

  it('ajout, remplacement, vue « Mes adresses », équipe prévenue', async () => {
    await as(db, U.acheteur, () => db.query('select fn_facade_client_ajouter($1, $2)', [decl, chemin(decl, '1.jpg')]));
    expect(await mes()).toMatchObject({ facade_photo: chemin(decl, '1.jpg'), facade_source: 'client', facade_statut: 'verification' });
    await as(db, U.acheteur, () => db.query('select fn_facade_client_ajouter($1, $2)', [decl, chemin(decl, '2.jpg')]));
    expect((await mes()).facade_photo).toBe(chemin(decl, '2.jpg'));
    expect((await q<{ statut: string }>('select statut from facades_client where declaration_id = $1 order by created_at', [decl])).map((x) => x.statut)).toEqual(['remplacee', 'a_verifier']);
    expect((await one<{ n: number }>(`select count(*)::int n from notifications where user_id = $1 and title = 'Photo de façade à vérifier'`, [U.admin])).n).toBe(2);
    expect(await as(db, U.acheteur2, () => q('select id from fn_mes_adresses()'))).not.toContainEqual({ id: decl });
  });

  it('le livreur de la mission en cours voit la photo du client ; personne d’autre', async () => {
    const p = (await as(db, U.livreur, () => one<{ p: string | null }>('select fn_facade_client_mission($1) p', [parcel]))).p;
    expect(p).toBe(chemin(decl, '2.jpg'));
    expect((await as(db, U.livreur, () => one<{ ok: boolean }>('select fn_proof_readable($1) ok', [p]))).ok).toBe(true);
    expect((await as(db, U.livreur2, () => one<{ p: string | null }>('select fn_facade_client_mission($1) p', [parcel]))).p).toBeNull();
    expect((await as(db, U.livreur2, () => one<{ ok: boolean }>('select fn_proof_readable($1) ok', [p]))).ok).toBe(false);
    expect((await as(db, U.acheteur2, () => one<{ ok: boolean }>('select fn_proof_readable($1) ok', [p]))).ok).toBe(false);
  });

  it('vérification par l’équipe ; photo du livreur visible tout de suite, puis signalée « ce n’est pas chez moi »', async () => {
    const id = (await one<{ id: string }>(`select id from facades_client where statut = 'a_verifier' and declaration_id = $1`, [decl])).id;
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_facade_client_decider($1, true)', [id])))).toMatch(/réservé/);
    await as(db, U.admin, () => db.query('select fn_facade_client_decider($1, true)', [id]));
    expect((await mes()).facade_statut).toBe('verifiee');
    // Relevé du livreur, pas encore vérifié : plus récent, il est montré au client avec son état.
    const ph = `${U.livreur}/${parcel}/lieu-portail.jpg`;
    await db.query(`insert into field_surveys (parcel_id, courier_id, client_id, declaration_id, lat, lng, facade_photo, label) values ($1, $2, $3, $4, 9.5672, -13.6775, $5, 'Domicile')`, [parcel, U.livreur, U.acheteur, decl, ph]);
    expect(await mes()).toMatchObject({ facade_photo: ph, facade_source: 'livreur', facade_statut: 'verification' });
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_facade_client_signaler($1, $2)', [decl, 'x/y/z.jpg'])))).toMatch(/introuvable/);
    await as(db, U.acheteur, () => db.query('select fn_facade_client_signaler($1, $2)', [decl, ph]));
    expect(await mes()).toMatchObject({ facade_photo: chemin(decl, '2.jpg'), facade_source: 'client' });
    expect((await one<{ n: number }>(`select count(*)::int n from notifications where user_id = $1 and title = 'Façade signalée par un client'`, [U.admin])).n).toBe(1);
  });
});
