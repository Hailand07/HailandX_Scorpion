import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** §123 : Revue → Façades de HailandMap (file de l'agent, décisions, signalements). */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
const AGENT = '88888888-8888-4888-8888-888888888888';
let decl: string; let sd: string; let shop: string; let parcel: string;
type Ligne = { id: string; genre: string; statut: string; photo: string; source: string; boutique: string | null; note: string | null; signalee: { par: string } | null; adresse: { id: string; level: number } };
const revue = async (f: string) => (await as(db, AGENT, () => one<{ r: Ligne[] }>('select fn_facades_revue($1) r', [f]))).r;
const mes = async () => (await as(db, U.acheteur, () => q<{ id: string; facade_photo: string | null; facade_source: string | null }>('select * from fn_mes_adresses()'))).find((x) => x.id === decl)!;
const notif = async (u: string, titre: string) => (await one<{ n: number }>('select count(*)::int n from notifications where user_id = $1 and title = $2', [u, titre])).n;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`insert into auth.users (id) values ('${AGENT}') on conflict do nothing; insert into agents (id, full_name, role) values ('${AGENT}', 'Agent', 'agent') on conflict do nothing`);
  sd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point(-13.6775, 9.5307), 'qtr-coleah', 5) returning id`, [U.vendeur])).id;
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'`);
  decl = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m, detected_level) values ($1, point(-13.6775, 9.5672), 'qtr-coleah', 5, 2) returning id`, [U.acheteur])).id;
  shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi', 'Kadi', $1, $2) returning id`, [U.vendeur, sd]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur A', 'valide', true)`);
  const prod = await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]));
  const offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod.id]))).id;
  const variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Standard', 50) returning id`, [offer]))).id;
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), decl, '+224612000001', 'livraison']))).id;
  parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
  await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [parcel]));
}, 60000);

describe('Revue → Façades (§123)', () => {
  it('la file des photos à vérifier, réservée aux agents ; rejet avec motif, auteur prévenu', async () => {
    await as(db, U.acheteur, () => db.query('select fn_facade_client_ajouter($1, $2)', [decl, `${U.acheteur}/facade/${decl}/1.jpg`]));
    await as(db, U.livreur, () => db.query('select fn_facade_boutique_livreur($1, $2)', [parcel, `${U.livreur}/${parcel}/boutique-1.jpg`]));
    expect(await as(db, U.acheteur, () => refused(db.query("select fn_facades_revue('a_verifier')")))).toMatch(/réservé/);
    const l = await revue('a_verifier');
    expect(l.map((x) => x.source).sort()).toEqual(['client', 'livreur']);
    expect(l.find((x) => x.source === 'livreur')).toMatchObject({ boutique: 'Kadi' });
    const client = l.find((x) => x.source === 'client')!;
    expect(client.adresse).toMatchObject({ id: decl, level: 2 });
    expect(await as(db, AGENT, () => refused(db.query('select fn_facade_client_decider($1, false)', [client.id])))).toMatch(/motif/);
    await as(db, AGENT, () => db.query('select fn_facade_client_decider($1, false, $2)', [client.id, 'Photo floue']));
    expect((await mes()).facade_photo).toBeNull();
    expect(await notif(U.acheteur, 'Photo de façade non retenue')).toBe(1);
    expect((await revue('rejetees')).find((x) => x.id === client.id)).toMatchObject({ note: 'Photo floue' });
  });

  it('signalement d’un relevé : « la photo est juste » la remet, « le client a raison » la retire et prévient le livreur', async () => {
    const ph = `${U.livreur}/${parcel}/lieu-portail.jpg`;
    await db.query(`insert into field_surveys (parcel_id, courier_id, client_id, declaration_id, lat, lng, facade_photo, label) values ($1, $2, $3, $4, 9.5672, -13.6775, $5, 'Domicile')`, [parcel, U.livreur, U.acheteur, decl, ph]);
    await as(db, U.acheteur, () => db.query('select fn_facade_client_signaler($1, $2)', [decl, ph]));
    expect((await mes()).facade_photo).toBeNull();
    let s = (await revue('signalees'))[0]!;
    expect(s).toMatchObject({ genre: 'signalement', photo: ph, signalee: { par: 'Livreur A' } });
    await as(db, AGENT, () => db.query('select fn_facade_signalement_decider($1, false)', [s.id]));
    expect(await mes()).toMatchObject({ facade_photo: ph, facade_source: 'livreur' });
    await as(db, U.acheteur, () => db.query('select fn_facade_client_signaler($1, $2)', [decl, ph]));
    s = (await revue('signalees'))[0]!;
    await as(db, AGENT, () => db.query('select fn_facade_signalement_decider($1, true, $2)', [s.id, 'Maison voisine']));
    expect((await mes()).facade_photo).toBeNull();
    expect(await notif(U.livreur, 'Photo de façade retirée')).toBe(1);
    expect(await as(db, AGENT, () => refused(db.query('select fn_facade_signalement_decider($1, true)', [s.id])))).toMatch(/déjà traité/);
  });

  it('signalement d’une façade de boutique prise par un livreur : retirée, elle est rejetée', async () => {
    const ph = `${U.livreur}/${parcel}/boutique-1.jpg`;
    await as(db, U.vendeur, () => db.query('select fn_facade_client_signaler($1, $2)', [sd, ph]));
    const s = (await revue('signalees')).find((x) => x.photo === ph)!;
    expect(s.source).toBe('vendeur');
    await as(db, AGENT, () => db.query('select fn_facade_signalement_decider($1, true)', [s.id]));
    expect((await one<{ statut: string }>(`select statut from facades_client where photo = $1 and genre = 'photo'`, [ph])).statut).toBe('rejetee');
    expect((await as(db, U.vendeur, () => one<{ a: { facade_photo: string | null } }>('select fn_adresse_boutique($1) a', [shop]))).a.facade_photo).toBeNull();
  });
});
