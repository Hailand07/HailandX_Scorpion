import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Étape 4 anti-fraude (HAILANDX.md §95) : remboursement après retour, historique du client, paiement à la livraison. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
const sum = async (account: string, id?: string) => Number((await one<{ s: string }>(`select coalesce(sum(amount_gnf), 0) as s from ledger_entries where account = $1 and ($2::uuid is null or account_id = $2)`, [account, id ?? null])).s);

const SELLER = { lng: -13.6775, lat: 9.5307 };
const BUYER = { lng: -13.6775, lat: 9.5672 };
let shop: string; let buyerDecl: string; let offer: string; let variant: string;

async function decl(user: string, p: { lng: number; lat: number }, accuracy = 5) {
  return (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', $4) returning id`, [user, p.lng, p.lat, accuracy])).id;
}
const order = async (who: string = U.acheteur, qty = 1) => {
  const o = (await as(db, who, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty }]), buyerDecl, '+224 620 00 00 00', 'livraison']))).id;
  return (await one<{ id: string; subtotal_gnf: number; cod_amount_gnf: number; delivery_fee_gnf: number }>('select id, subtotal_gnf, cod_amount_gnf, delivery_fee_gnf from parcels where order_id = $1', [o]));
};
const stock = async () => (await one<{ stock: number }>('select stock from offer_variants where id = $1', [variant])).stock;
const notes = async (user: string) => q<{ kind: string; title: string; body: string | null; link: string | null }>('select kind, title, body, link from notifications where user_id = $1 order by id', [user]);

/** Prépare, fait accepter, retirer et remettre un colis (livreur à l'adresse). */
async function deliver(parcel: string) {
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
  await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [parcel]));
  const qr = (await as(db, U.vendeur, () => one<{ fn_parcel_qr: string }>('select fn_parcel_qr($1)', [parcel]))).fn_parcel_qr;
  await as(db, U.livreur, () => db.query('select fn_parcel_pickup($1)', [qr]));
  await as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [BUYER.lat, BUYER.lng]));
  const code = (await as(db, U.acheteur, () => one<{ fn_my_handover_code: string }>('select fn_my_handover_code($1)', [parcel]))).fn_my_handover_code;
  return (await as(db, U.livreur, () => one<{ r: string }>('select fn_parcel_handover_proof($1, $2, $3, $4) r', [parcel, 'code', code, `${U.livreur}/${parcel}/preuve.jpg`]))).r;
}

beforeAll(async () => {
  db = await freshDb();
  const d = await decl(U.vendeur, SELLER);
  buyerDecl = await decl(U.acheteur, BUYER);
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${d}'`);
  shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi-wax', 'Kadi Wax', $1, $2) returning id`, [U.vendeur, d]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne wax', $1) returning id`, [U.vendeur]))).id;
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 400000) returning id`, [shop, prod]))).id;
  variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Bleu', 50) returning id`, [offer]))).id;
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur Test', 'valide', true)`);
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur2}', 'Livreur Retour', 'valide', true)`);
  await db.exec(`update auth.users set phone = '224620000001', raw_user_meta_data = '{"full_name": "Ibrahima Sow"}' where id = '${U.acheteur}'`);
}, 60000);

const litige = async (parcel: string) => (await as(db, U.acheteur, () => one<{ id: string }>(`select fn_open_dispute(p.id, 'ne_fonctionne_pas', 'Ne charge pas', (select id from order_items where parcel_id = p.id limit 1), array[auth.uid()::text || '/' || p.id || '/litige-1.jpg']) id from parcels p where p.id = $1`, [parcel]))).id;
const histo = () => as(db, U.admin, async () => (await one<{ h: Record<string, unknown> }>('select fn_console_client($1) h', [U.acheteur])).h);
const especes = () => as(db, U.acheteur, async () => (await one<{ e: { autorise: boolean; raison: string | null; max_gnf: number | null } }>('select fn_especes_etat() e')).e);

describe('remboursement après retour du produit', () => {
  let p: { id: string; subtotal_gnf: number }; let d: string; let r: string;
  it('l’équipe décide « rembourser après retour » : litige en retour, client et boutique prévenus', async () => {
    p = await order();
    expect(await deliver(p.id)).toBe('remis');
    d = await litige(p.id);
    expect(await as(db, U.vendeur, () => refused(db.query('select fn_console_litige_retour($1)', [d])))).toMatch(/équipe/);
    r = (await as(db, U.admin, () => one<{ id: string }>('select fn_console_litige_retour($1, null, $2) id', [d, 'Défaut probable']))).id;
    expect(await one('select status from disputes where id = $1', [d])).toEqual({ status: 'retour' });
    expect(await one('select statut, refund_gnf, frais_gnf from retours where id = $1', [r])).toEqual({ statut: 'a_recuperer', refund_gnf: p.subtotal_gnf, frais_gnf: 15000 });
    expect((await notes(U.acheteur)).some((n) => n.title === 'Hailand vous donne raison')).toBe(true);
    // L'équipe ne peut plus trancher autrement tant que le retour court.
    expect(await as(db, U.admin, () => refused(db.query("select fn_resolve_dispute($1, 'acheteur')", [d])))).toMatch(/retour est en cours/);
  });
  it('un livreur le voit, le prend ; un autre ne peut plus le prendre', async () => {
    const dispo = await as(db, U.livreur2, () => q<{ id: string; boutique: string; produit: string }>('select * from fn_retours_disponibles()'));
    expect(dispo.map((x) => x.id)).toContain(r);
    expect(await as(db, U.acheteur, () => q('select * from fn_retours_disponibles()'))).toHaveLength(0);
    await as(db, U.livreur2, () => db.query('select fn_retour_accepter($1)', [r]));
    expect(await as(db, U.livreur, () => refused(db.query('select fn_retour_accepter($1)', [r])))).toMatch(/déjà pris/);
    const det = await as(db, U.livreur2, () => one<{ d: { statut: string; boutique: { name: string } } }>('select fn_retour_detail($1) d', [r]));
    expect(det.d.statut).toBe('accepte');
    expect(det.d.boutique.name).toBe('Kadi Wax');
  });
  it('récupéré avec photo seulement ; la photo est déposable par ce livreur seulement', async () => {
    expect(await as(db, U.livreur2, () => one('select fn_proof_writable($1) w', [`${U.livreur2}/${p.id}/retour-1.jpg`]))).toEqual({ w: true });
    expect(await as(db, U.livreur, () => one('select fn_proof_writable($1) w', [`${U.livreur}/${p.id}/retour-1.jpg`]))).toEqual({ w: false });
    expect(await as(db, U.livreur2, () => refused(db.query('select fn_retour_recupere($1, $2)', [r, 'autre.jpg'])))).toMatch(/PHOTO_REQUISE/);
    expect(await as(db, U.vendeur, () => refused(db.query('select fn_retour_recu($1)', [r])))).toMatch(/pas encore été récupéré/);
    await as(db, U.livreur2, () => db.query('select fn_retour_recupere($1, $2)', [r, `${U.livreur2}/${p.id}/retour-1.jpg`]));
    expect(await one('select statut from retours where id = $1', [r])).toEqual({ statut: 'en_route' });
  });
  it('la boutique confirme : le client est remboursé, la boutique paie la course au livreur', async () => {
    const shopAvant = await sum('shop', shop);
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_retour_recu($1)', [r])))).toMatch(/introuvable/);
    expect(await as(db, U.vendeur, () => one('select fn_retour_recu($1) s', [r]))).toEqual({ s: 'annule' });
    expect(await one('select status, resolution from disputes where id = $1', [d])).toEqual({ status: 'resolu', resolution: 'acheteur' });
    expect(await one('select statut from retours where id = $1', [r])).toEqual({ statut: 'recu' });
    expect(await sum('courier', U.livreur2)).toBe(15000);
    expect(await sum('shop', shop)).toBeLessThanOrEqual(shopAvant - 15000);
    expect((await notes(U.acheteur)).some((n) => n.title === 'Vous êtes remboursé')).toBe(true);
  });
  it('la boutique peut contester le produit rendu : le litige revient à l’équipe, Hailand paie la course', async () => {
    const p2 = await order(); await deliver(p2.id);
    const d2 = await litige(p2.id);
    const r2 = (await as(db, U.admin, () => one<{ id: string }>('select fn_console_litige_retour($1) id', [d2]))).id;
    await as(db, U.livreur2, () => db.query('select fn_retour_accepter($1)', [r2]));
    await as(db, U.livreur2, () => db.query('select fn_retour_recupere($1, $2)', [r2, `${U.livreur2}/${p2.id}/retour-1.jpg`]));
    expect(await as(db, U.vendeur, () => refused(db.query("select fn_retour_non_conforme($1, '')", [r2])))).toMatch(/MOTIF_REQUIS/);
    const platAvant = await sum('platform');
    await as(db, U.vendeur, () => db.query("select fn_retour_non_conforme($1, 'Écran fissuré, pas comme à la remise')", [r2]));
    expect(await one('select status from disputes where id = $1', [d2])).toEqual({ status: 'ouvert' });
    expect(await sum('platform')).toBe(platAvant - 15000);
  });
  it('le client ne rend pas le produit : pas de remboursement, litige contre lui', async () => {
    const p3 = await order(); await deliver(p3.id);
    const d3 = await litige(p3.id);
    const r3 = (await as(db, U.admin, () => one<{ id: string }>('select fn_console_litige_retour($1) id', [d3]))).id;
    await as(db, U.livreur2, () => db.query('select fn_retour_accepter($1)', [r3]));
    await as(db, U.livreur2, () => db.query("select fn_retour_non_rendu($1, 'Le client refuse')", [r3]));
    expect(await one('select status, resolution from disputes where id = $1', [d3])).toEqual({ status: 'resolu', resolution: 'vendeur' });
    expect(await one('select status from parcels where id = $1', [p3.id])).toEqual({ status: 'remis' });
  });
});

describe('historique du client et paiement à la livraison', () => {
  it('l’équipe voit l’historique ; un client ne peut pas', async () => {
    const h = await histo();
    expect(h).toMatchObject({ nom: 'Ibrahima Sow', litiges: 3, pour: 1, contre: 1, a_surveiller: true });
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_console_client($1)', [U.acheteur])))).toMatch(/équipe/);
    expect(await as(db, U.admin, () => one<{ h: { id: string } }>("select fn_console_client(null, '+224 620 00 00 01') h"))).toMatchObject({ h: { id: U.acheteur } });
  });
  it('nouveau client : espèces permises quel que soit le montant (§121, plus de plafond)', async () => {
    const neuf = U.acheteur2;
    const d2 = await decl(neuf, BUYER);
    const e = await as(db, neuf, async () => (await one<{ e: Record<string, unknown> }>('select fn_especes_etat() e')).e);
    expect(e).toEqual({ autorise: true, raison: 'nouveau', max_gnf: null });
    await as(db, neuf, () => db.query('select fn_place_order($1::jsonb, $2, $3, $4)', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 3 }]), d2, '+224 620 00 00 02', 'livraison']));
    await as(db, neuf, () => db.query('select fn_place_order($1::jsonb, $2, $3, $4)', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 2 }]), d2, '+224 620 00 00 02', 'livraison']));
  });
  it('2 litiges tranchés contre lui en 90 jours : signalé « à surveiller », espèces toujours permises (§121)', async () => {
    const p4 = await order(); await deliver(p4.id);
    const d4 = await litige(p4.id);
    await as(db, U.admin, () => db.query("select fn_resolve_dispute($1, 'vendeur')", [d4]));
    expect(await especes()).toEqual({ autorise: true, raison: 'litiges', max_gnf: null });
    expect((await histo()).a_surveiller).toBe(true);
    await as(db, U.acheteur, () => db.query('select fn_place_order($1::jsonb, $2, $3, $4)', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), buyerDecl, '+224 620 00 00 00', 'livraison']));
  });
  it('l’équipe coupe ou rétablit à la main (journal) ; la coupure manuelle reste la seule possible', async () => {
    expect(await as(db, U.vendeur, () => refused(db.query("select fn_console_especes($1, 'autorise')", [U.acheteur])))).toMatch(/équipe/);
    await as(db, U.admin, () => db.query("select fn_console_especes($1, 'autorise', 'Client connu de l’équipe')", [U.acheteur]));
    expect(await especes()).toEqual({ autorise: true, raison: 'equipe', max_gnf: null });
    await order();
    expect(await one("select count(*)::int n from console_journal where action = 'paiement_livraison'")).toEqual({ n: 1 });
    await as(db, U.admin, () => db.query("select fn_console_especes($1, 'auto')", [U.acheteur]));
    expect((await especes()).autorise).toBe(true);
    await as(db, U.admin, () => db.query("select fn_console_especes($1, 'coupe', 'Refus répétés à la porte')", [U.acheteur]));
    expect(await especes()).toEqual({ autorise: false, raison: 'equipe', max_gnf: null });
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_place_order($1::jsonb, $2, $3, $4)', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), buyerDecl, '+224 620 00 00 00', 'livraison'])))).toMatch(/ESPECES_INDISPONIBLE/);
    await as(db, U.admin, () => db.query("select fn_console_especes($1, 'auto')", [U.acheteur]));
  });
  it('2 colis refusés ou absents en 90 jours : signalés, sans couper les espèces (§121)', async () => {
    await db.exec(`update clients_especes set regle = 'autorise' where false`);
    const h = await histo();
    expect(h.incidents).toBe(0);
    await db.exec(`update parcels set incident_kind = 'absent', incident_at = now() where id in (select p.id from parcels p join orders o on o.id = p.order_id where o.buyer_id = '${U.acheteur2}' limit 1)`);
    await db.exec(`insert into parcels (order_id, shop_id, subtotal_gnf, delivery_fee_gnf, status, incident_kind, incident_at) select order_id, shop_id, 1, 1, 'annule', 'refuse', now() from parcels p where p.order_id in (select id from orders where buyer_id = '${U.acheteur2}') limit 1`);
    const e = await as(db, U.acheteur2, async () => (await one<{ e: Record<string, unknown> }>('select fn_especes_etat() e')).e);
    expect(e).toEqual({ autorise: true, raison: 'incidents', max_gnf: null });
  });
});
