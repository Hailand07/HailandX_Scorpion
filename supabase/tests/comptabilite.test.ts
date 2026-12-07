import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lot C3 (HAILANDX.md §104.4) : rôle finance, trésorerie, dépenses, rapprochement avec le prestataire de paiement. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let buyerDecl: string; let offer: string; let variant: string;

async function server<T>(fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claims', '', false)`); }
}
const place = async (payment: string) => (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, variant_id: variant, qty: 1 }]), buyerDecl, '+224 620 00 00 00', payment]))).id;
const parcelOf = async (o: string) => one<{ id: string; delivery_fee_gnf: number; subtotal_gnf: number }>('select id, delivery_fee_gnf, subtotal_gnf from parcels where order_id = $1', [o]);
/** Commande payée, puis amenée au stade voulu (accepte = livreur parti vers la boutique, retire = colis en route). */
async function upTo(o: string, stage: 'mission_proposee' | 'accepte' | 'retire') {
  const p = await parcelOf(o);
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [p.id]));
  if (stage === 'mission_proposee') return p;
  await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [p.id]));
  if (stage === 'accepte') return p;
  const qr = (await as(db, U.vendeur, () => one<{ fn_parcel_qr: string }>('select fn_parcel_qr($1)', [p.id]))).fn_parcel_qr;
  await as(db, U.livreur, () => db.query('select fn_parcel_pickup($1)', [qr]));
  return p;
}
const ledger = async (parcel: string) => Object.fromEntries((await q<{ k: string; a: number }>(`select account || ':' || kind k, sum(amount_gnf)::int a from ledger_entries where parcel_id = $1 group by 1`, [parcel])).map((r) => [r.k, r.a]));
const wallet = async (u: string) => Number((await one<{ balance: string }>('select balance from wallets where user_id = $1', [u])).balance);
const quote = async (parcel: string) => as(db, U.acheteur, () => one<{ status: string; courier_gnf: number; provider_gnf: number; refund_gnf: number; prepaid: boolean; cash_suspended_until: string | null }>('select * from fn_parcel_cancel_quote($1)', [parcel]));
const cancel = (who: string, parcel: string, reason: string | null = null) => as(db, who, () => db.query('select fn_parcel_cancel($1, $2)', [parcel, reason]));

beforeAll(async () => {
  db = await freshDb();
  const decl = async (u: string, lng: number, lat: number) => (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [u, lng, lat])).id;
  // boutique au rond-point T8, acheteur à Samatran Plateau (2,88 km)
  const d = await decl(U.vendeur, -13.543619, 9.677143); buyerDecl = await decl(U.acheteur, -13.5643684, 9.692995);
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${d}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('t8-shop', 'T8 Shop', $1, $2) returning id`, [U.vendeur, d]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('riz', 'Riz', $1) returning id`, [U.vendeur]));
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 55000) returning id`, [shop, prod.id]))).id;
  variant = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Sac 25 kg', 50) returning id`, [offer]))).id;
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur Test', 'valide', true)`);
  // grille du fondateur : 4 500 + 1 500/km, minimum 6 000 → T8 → Samatran = 9 000
  await db.exec(`update settings set value = '4500' where key = 'delivery_base_gnf'; update settings set value = '1500' where key = 'delivery_per_km_gnf'; update settings set value = '6000' where key = 'delivery_min_gnf'; update settings set value = 'chapchappay' where key = 'payment_mode'`);
  await db.exec(`insert into settings (key, value) values ('courier_share_bps', '9000') on conflict (key) do update set value = '9000'`); // réglage de production
  await as(db, U.acheteur, () => db.query('select fn_wallet_topup($1)', [5000000]));
}, 60000);



async function payerChapChap(o: string) {
  const total = (await one<{ total_gnf: number }>('select total_gnf from orders where id = $1', [o])).total_gnf;
  await as(db, U.acheteur, () => db.query('select * from fn_pay_start($1)', [o]));
  await server(() => db.query(`select fn_pay_attach($1, $2, 'https://chapchappay.com/pay/x', true)`, [o, 'op-' + o.slice(0, 6)]));
  await server(() => db.query(`select fn_pay_provider_status($1, 'success', 'orange_money')`, [o]));
  await server(() => db.query(`select fn_payment_confirm($1, 'TXN', $2)`, [o, total]));
  return total;
}
const F = U.admin;          // rôle finance
const OP = U.acheteur2;     // opérateur : lit, n'écrit pas
const tr = async () => (await as(db, F, () => one<{ r: Record<string, number> & { comptes: { nom: string; solde_gnf: number }[]; autres: Record<string, number> } }>('select fn_console_tresorerie() r'))).r;
let caisse: string; let om: string; let ccp: string;

describe('rôle finance', () => {
  beforeAll(async () => {
    await db.exec(`update agents set finance = true where id = '${F}'; insert into agents (id, full_name, role, console_role) values ('${OP}', 'Opérateur', 'admin', 'operateur')`);
  });
  it('seul le rôle finance écrit ; toute l’équipe lit ; personne n’écrit directement', async () => {
    expect(await as(db, OP, () => refused(db.query(`select fn_tresorerie_compte_ajouter('Caisse', 'caisse', null, 0, null)`)))).toMatch(/rôle finance/);
    caisse = (await as(db, F, () => one<{ v: string }>(`select fn_tresorerie_compte_ajouter('Caisse', 'caisse', null, 1000000, '2026-12-01') v`))).v;
    expect((await as(db, OP, () => q('select id from comptes_tresorerie'))).length).toBe(1);
    expect(await as(db, U.vendeur, () => q('select id from comptes_tresorerie'))).toEqual([]);
    expect(await as(db, F, () => refused(db.query(`insert into depenses (date_dep, categorie, libelle, montant_gnf) values (current_date, 'transport', 'x', 1)`)))).toMatch(/permission/);
    expect((await as(db, OP, () => one<{ r: { finance: boolean } }>('select fn_console_tresorerie() r'))).r.finance).toBe(false);
  });
});

describe('trésorerie et dépenses', () => {
  it('comptes, solde d’ouverture, virement', async () => {
    om = (await as(db, F, () => one<{ v: string }>(`select fn_tresorerie_compte_ajouter('Orange Money Hailand', 'orange_money', null, 0, null) v`))).v;
    ccp = (await as(db, F, () => one<{ v: string }>(`select fn_tresorerie_compte_ajouter('Chap Chap Pay', 'prestataire', 'chapchappay', 0, null) v`))).v;
    await as(db, F, () => db.query(`select fn_tresorerie_virement($1, $2, null, 200000, 'Dépôt Orange Money')`, [caisse, om]));
    const t = await tr();
    expect(t.tresorerie_gnf).toBe(1000000);
    expect(t.comptes.find((c) => c.nom === 'Caisse')?.solde_gnf).toBe(800000);
    expect(t.comptes.find((c) => c.nom === 'Orange Money Hailand')?.solde_gnf).toBe(200000);
  });
  it('une dépense payée sort du compte ; un investissement s’enregistre avec sa durée d’usure', async () => {
    await as(db, F, () => db.query(`select fn_depense_ajouter(current_date, 'technologie', 'fixe', 'charge', 'Hébergement Supabase et Vercel', 'Supabase', 300000, null, $1, null)`, [caisse]));
    expect(await as(db, F, () => refused(db.query(`select fn_depense_ajouter(current_date, 'transport', 'fixe', 'investissement', 'Scooter électrique', null, 12000000, null, null, null)`)))).toMatch(/check|violates/);
    await as(db, F, () => db.query(`select fn_depense_ajouter(current_date, 'transport', 'fixe', 'investissement', 'Scooter électrique', null, 12000000, 36, null, null)`));
    const t = await tr();
    expect(t.comptes.find((c) => c.nom === 'Caisse')?.solde_gnf).toBe(500000);
    expect(t.charges_fixes_mois_gnf).toBe(300000); // l'investissement n'est pas une charge du mois
    expect(t.reserve_cible_gnf).toBe(900000);       // 3 mois de charges fixes (ECONOMIE_HAILAND.md E11)
  });
  it('annuler une dépense : mouvement inverse, la dépense reste visible ; pas deux fois', async () => {
    const d = (await as(db, F, () => one<{ v: string }>(`select fn_depense_ajouter(current_date, 'communication', 'variable', 'charge', 'Crédit SMS', null, 50000, null, $1, null) v`, [caisse]))).v;
    expect(await as(db, F, () => refused(db.query(`select fn_depense_annuler($1, '')`, [d])))).toMatch(/motif/);
    await as(db, F, () => db.query(`select fn_depense_annuler($1, 'saisie en double')`, [d]));
    expect(await one('select statut, motif_annulation from depenses where id = $1', [d])).toEqual({ statut: 'annulee', motif_annulation: 'saisie en double' });
    expect((await one<{ s: number }>('select sum(montant_gnf)::int s from mouvements_tresorerie where depense_id = $1', [d])).s).toBe(0);
    expect(await as(db, F, () => refused(db.query(`select fn_depense_annuler($1, 'encore')`, [d])))).toMatch(/déjà annulée/);
    const m = (await one<{ id: number }>('select id from mouvements_tresorerie where depense_id = $1 and nature = \'depense\'', [d])).id;
    expect(await as(db, F, () => refused(db.query(`select fn_tresorerie_annuler($1, 'x')`, [m])))).toMatch(/la dépense elle-même/);
  });
  it('mouvement saisi à la main puis annulé ; une annulation ne s’annule pas', async () => {
    const m = (await as(db, F, () => one<{ v: number }>(`select fn_tresorerie_mouvement($1, current_date, 5000000, 'apport', 'Apport des associés', null) v`, [caisse]))).v;
    expect(await as(db, F, () => refused(db.query(`select fn_tresorerie_mouvement($1, current_date, -1, 'depense', 'x', null)`, [caisse])))).toMatch(/propre action/);
    await as(db, F, () => db.query(`select fn_tresorerie_annuler($1, 'montant faux')`, [m]));
    expect(await as(db, F, () => refused(db.query(`select fn_tresorerie_annuler($1, 'encore')`, [m])))).toMatch(/déjà annulé/);
    const a = (await one<{ id: number }>('select id from mouvements_tresorerie where annule_id = $1', [m])).id;
    expect(await as(db, F, () => refused(db.query(`select fn_tresorerie_annuler($1, 'x')`, [a])))).toMatch(/ne s'annule pas/);
    expect((await tr()).comptes.find((c) => c.nom === 'Caisse')?.solde_gnf).toBe(500000);
  });
});

describe('argent des autres et argent libre', () => {
  it('l’argent payé en séquestre appartient aux clients et aux vendeurs : il n’est pas libre', async () => {
    const o = await place('orange_money');
    const total = await payerChapChap(o);
    await as(db, F, () => db.query(`select fn_tresorerie_mouvement($1, current_date, $2, 'encaissement', 'Paiement reçu chez Chap Chap Pay', 'TXN')`, [ccp, total - 1480]));
    const t = await tr();
    expect(t.autres.sequestre_gnf).toBe(total);
    expect(t.libre_gnf).toBe(t.tresorerie_gnf - t.autres_total_gnf);
  });
});

describe('rapprochement avec le prestataire', () => {
  it('base attendue = payé − frais ; écart gardé, expliqué ou à traiter', async () => {
    const debut = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10); const fin = new Date().toISOString().slice(0, 10);
    const c = (await as(db, F, () => one<{ r: { brut_gnf: number; frais_gnf: number; net_gnf: number; paiements: number } }>('select fn_rapprochement_calcul($1, $2, $3) r', [ccp, debut, fin]))).r;
    expect(c.paiements).toBe(1);
    expect(c.frais_gnf).toBe(1480);
    expect(c.net_gnf).toBe(c.brut_gnf - 1480);
    const ok = (await as(db, F, () => one<{ v: string }>('select fn_rapprochement_enregistrer($1, $2, $3, $4, null) v', [ccp, debut, fin, c.net_gnf]))).v;
    expect(await one('select statut, ecart_gnf::int ecart from rapprochements where id = $1', [ok])).toEqual({ statut: 'ok', ecart: 0 });
    const ko = (await as(db, F, () => one<{ v: string }>('select fn_rapprochement_enregistrer($1, $2, $3, $4, null) v', [ccp, debut, fin, c.net_gnf - 500]))).v;
    expect(await one('select statut, ecart_gnf::int ecart from rapprochements where id = $1', [ko])).toEqual({ statut: 'ecart_a_traiter', ecart: -500 });
    const ex = (await as(db, F, () => one<{ v: string }>(`select fn_rapprochement_enregistrer($1, $2, $3, $4, 'frais de virement du prestataire') v`, [ccp, debut, fin, c.net_gnf - 500]))).v;
    expect((await one<{ statut: string }>('select statut from rapprochements where id = $1', [ex])).statut).toBe('ecart_explique');
    expect(await as(db, F, () => refused(db.query('select fn_rapprochement_calcul($1, $2, $3)', [caisse, debut, fin])))).toMatch(/prestataire/);
  });
});
