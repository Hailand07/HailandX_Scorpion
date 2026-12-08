import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Santé, anomalies, clôture de journée et notes internes de la Console (HAILANDX.md §105.6). Chaque `it` reprend l'état du précédent. */
let db: PGlite;
const one = async <T>(who: string, sql: string, params: unknown[] = []) => (await as(db, who, () => db.query<{ r: T }>(sql, params))).rows[0]!.r;
const P = '99999999-9999-4999-8999-999999999999';

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`update agents set full_name = 'Fondateur' where id = '${U.admin}';
    insert into couriers (user_id, full_name, status, last_seen_at) values ('${U.livreur}', 'Mamadou', 'valide', now() - interval '2 hours')`);
  // Un vrai colis, pour rattacher des événements de livraison.
  const q1 = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0]!;
  const decl = async (u: string, lng: number, lat: number) => (await q1<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [u, lng, lat])).id;
  const d = await decl(U.vendeur, -13.6775, 9.5307); const buyerDecl = await decl(U.acheteur, -13.6775, 9.5672);
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${d}'`);
  const shop = (await as(db, U.vendeur, () => q1<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi-wax', 'Kadi Wax', $1, $2) returning id`, [U.vendeur, d]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = (await as(db, U.vendeur, () => q1<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne wax', $1) returning id`, [U.vendeur]))).id;
  const offer = (await as(db, U.vendeur, () => q1<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 400000) returning id`, [shop, prod]))).id;
  const variant = (await as(db, U.vendeur, () => q1<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Bleu', 50) returning id`, [offer]))).id;
  const o = (await as(db, U.acheteur, () => q1<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 2 }]), buyerDecl, '+224 620 00 00 00', 'livraison']))).id;
  parcel = (await q1<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
}, 60000);
let parcel = '';

describe('Console partout (§105.6)', () => {
  it('santé : SMS, paiement, tâches absentes du banc, aucune anomalie', async () => {
    const s = await one<Record<string, any>>(U.admin, 'select fn_console_sante() r');
    // La commande passée dans le décor a mis un SMS en file (le banc n'envoie rien).
    expect(s.sms).toMatchObject({ en_attente: 1, echecs_24h: 0, passerelle_hors_ligne_depuis: null });
    expect(s.sms.plus_ancien_en_attente).not.toBeNull();
    expect(s.taches).toBeNull();
    expect(s.anomalies).toEqual([]);
  });
  it('anomalie : 2 codes de remise faux en 7 jours pour un livreur', async () => {
    await db.exec(`insert into delivery_events (parcel_id, kind, actor_id) values ('${parcel}', 'code_faux', '${U.livreur}')`);
    let s = await one<Record<string, any>>(U.admin, 'select fn_console_sante() r');
    expect(s.anomalies).toEqual([]);
    await db.exec(`insert into delivery_events (parcel_id, kind, actor_id) values ('${parcel}', 'code_faux', '${U.livreur}')`);
    s = await one<Record<string, any>>(U.admin, 'select fn_console_sante() r');
    expect(s.anomalies).toEqual([expect.objectContaining({ regle: 'codes_faux', texte: 'Mamadou : 2 codes de remise faux en 7 jours', lien: `/dossiers/${U.livreur}` })]);
  });
  it('notes internes : ajoutées par l’équipe, lues avec l’auteur, refusées aux autres', async () => {
    await as(db, U.admin, () => db.query('select fn_console_note_ajouter($1, $2)', [`personne:${P}`, 'Client prévenu par téléphone, rappeler demain.']));
    const n = await one<{ texte: string; auteur: string }[]>(U.admin, 'select fn_console_notes($1) r', [`personne:${P}`]);
    expect(n).toEqual([expect.objectContaining({ texte: 'Client prévenu par téléphone, rappeler demain.', auteur: 'Fondateur' })]);
    expect(await refused(as(db, U.vendeur, () => db.query('select fn_console_notes($1)', [`personne:${P}`])))).toBeTruthy();
    expect(await refused(as(db, U.admin, () => db.query('select fn_console_note_ajouter($1, $2)', ['personne:abc', 'x y'])))).toBeTruthy();
    expect(await refused(as(db, U.admin, () => db.query(`insert into notes_internes (cible, texte) values ('personne:${P}', 'direct')`)))).toBeTruthy();
  });
  it('clôture de journée : une fois par jour, inscrite au journal', async () => {
    await as(db, U.admin, () => db.query('select fn_console_cloturer($1::jsonb, $2)', [JSON.stringify({ colis_en_cours: 2 }), 'RAS']));
    const j = (await db.query<{ action: string; detail: { colis_en_cours: number }; motif: string }>("select action, detail, motif from console_journal where action = 'journee_cloturee'")).rows;
    expect(j).toHaveLength(1);
    expect(j[0]).toMatchObject({ detail: { colis_en_cours: 2 }, motif: 'RAS' });
    expect(await refused(as(db, U.admin, () => db.query('select fn_console_cloturer($1::jsonb, $2)', ['{}', null])))).toMatch(/déjà clôturée/);
    expect(await refused(as(db, U.livreur, () => db.query('select fn_console_cloturer($1::jsonb, $2)', ['{}', null])))).toBeTruthy();
  });
});
