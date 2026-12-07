import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lot C2 (HAILANDX.md §104.4) : commission et marge de livraison séparées, frais de paiement enregistrés, chiffres de la Console lus dans le grand livre. */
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


const platform = async (o: string) => Object.fromEntries((await q<{ k: string; a: number }>(`select kind k, sum(amount_gnf)::int a from ledger_entries where order_id = $1 and account = 'platform' group by 1`, [o])).map((r) => [r.k, r.a]));
const remettre = (p: string) => db.exec(`update parcels set status = 'remis', delivered_at = now() where id = '${p}'`);
async function payerChapChap(o: string, methode = 'orange_money') {
  const total = (await one<{ total_gnf: number }>('select total_gnf from orders where id = $1', [o])).total_gnf;
  await as(db, U.acheteur, () => db.query('select * from fn_pay_start($1)', [o]));
  await server(() => db.query(`select fn_pay_attach($1, $2, 'https://chapchappay.com/pay/x', true)`, [o, 'op-' + o.slice(0, 6)]));
  await server(() => db.query(`select fn_pay_provider_status($1, 'success', $2)`, [o, methode]));
  await server(() => db.query(`select fn_payment_confirm($1, 'TXN', $2)`, [o, total]));
}

describe('grand livre : commission et marge de livraison séparées', () => {
  it('colis remis payé en espèces : commission 8 % des articles, marge de livraison 10 % des frais, aucun frais de paiement', async () => {
    const o = await place('livraison');
    const p = await upTo(o, 'retire');
    await remettre(p.id);
    // 55 000 × 8 % = 4 400 ; livraison 9 000, livreur 90 % = 8 100 → Hailand garde 900
    expect(await platform(o)).toEqual({ commission: 4400, marge_livraison: 900 });
    expect(await ledger(p.id)).toMatchObject({ 'shop:reglement_vendeur': 50600, 'courier:gain_livreur': 8100, 'escrow:liberation': -64000 });
  });
});

describe('frais de paiement', () => {
  it('payé par Chap Chap Pay (Orange Money) : 2 % + 200 GNF à la charge de Hailand dès le paiement', async () => {
    const o = await place('orange_money');
    await payerChapChap(o);
    expect(await platform(o)).toEqual({ frais_paiement: -1480 });
    const p = await upTo(o, 'retire');
    await remettre(p.id);
    expect(await platform(o)).toEqual({ frais_paiement: -1480, commission: 4400, marge_livraison: 900 });
  });
  it('frais réels transmis ensuite par le prestataire : une ligne d’ajustement, jamais de modification', async () => {
    const o = await place('orange_money');
    await payerChapChap(o);
    await server(() => db.query('select fn_pay_provider_fee($1, 1300)', [o]));
    expect(await platform(o)).toEqual({ frais_paiement: -1480, frais_paiement_ajustement: 180 });
    await server(() => db.query('select fn_pay_provider_fee($1, 1300)', [o])); // même montant : rien de plus
    expect((await one<{ n: number }>(`select count(*)::int n from ledger_entries where order_id = $1 and account = 'platform'`, [o])).n).toBe(2);
  });
  it('carte bancaire : 2,5 % + 200 GNF', async () => {
    const o = await place('orange_money');
    await payerChapChap(o, 'card');
    expect(await platform(o)).toEqual({ frais_paiement: -1800 });
  });
  it('l’acheteur annule un colis en route : les frais retenus compensent la charge, Hailand ne gagne ni ne perd sur le paiement', async () => {
    const o = await place('orange_money');
    await payerChapChap(o);
    const p = await upTo(o, 'retire');
    await cancel(U.acheteur, p.id);
    const f = await platform(o);
    expect(f.frais_paiement + f.frais_paiement_annulation).toBe(0);
  });
  it('HailandPay et paiement à la livraison : aucun frais de prestataire', async () => {
    const o = await place('hailandpay');
    expect(await platform(o)).toEqual({});
  });
});

describe('chiffres de la Console', () => {
  it('lus dans le grand livre et les colis, réservés à l’équipe', async () => {
    const c = await as(db, U.admin, () => one<{ r: Record<string, number> }>(`select fn_console_chiffres(now() - interval '1 day', now() + interval '1 minute') r`));
    expect(c.r.commission_gnf).toBe(4400 * 2);
    expect(c.r.marge_livraison_gnf).toBe(900 * 2);
    expect(c.r.colis_remis).toBe(2);
    expect(c.r.remis_gnf).toBe(110000);
    expect(c.r.net_hailand_gnf).toBe(c.r.commission_gnf + c.r.marge_livraison_gnf + c.r.frais_paiement_gnf + c.r.autres_gnf);
    expect(c.r.commandes).toBeGreaterThanOrEqual(6);
    expect(await as(db, U.acheteur, () => refused(db.query(`select fn_console_chiffres(now() - interval '1 day', now())`)))).toMatch(/réservé/);
  });
  it('soldes par compte et par sorte, sans limite de lignes', async () => {
    const s = await as(db, U.admin, () => q<{ account: string; kind: string; total_gnf: string }>('select * from fn_console_soldes()'));
    expect(s.find((x) => x.account === 'platform' && x.kind === 'marge_livraison')?.total_gnf).toBe(1800);
    expect(await as(db, U.vendeur, () => refused(db.query('select * from fn_console_soldes()')))).toMatch(/réservé/);
  });
});
