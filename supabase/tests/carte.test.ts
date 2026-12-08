import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lots C11 et C12 (HAILANDX.md §104.4) : carte en direct de la Console et historique des trajets d'un livreur. */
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


const remettre = (p: string) => db.exec(`update parcels set status = 'remis', delivered_at = now() where id = '${p}'`);
async function payerChapChap(o: string) {
  const total = (await one<{ total_gnf: number }>('select total_gnf from orders where id = $1', [o])).total_gnf;
  await as(db, U.acheteur, () => db.query('select * from fn_pay_start($1)', [o]));
  await server(() => db.query(`select fn_pay_attach($1, $2, 'https://chapchappay.com/pay/x', true)`, [o, 'op-' + o.slice(0, 6)]));
  await server(() => db.query(`select fn_pay_provider_status($1, 'success', 'orange_money')`, [o]));
  await server(() => db.query(`select fn_payment_confirm($1, 'TXN', $2)`, [o, total]));
}




const F = U.admin;
const journal = async (action: string) => (await one<{ n: number }>('select count(*)::int n from console_journal where action = $1', [action])).n;
let p1: string;

describe('carte en direct et trajets (C11, C12)', () => {
  beforeAll(async () => {
    await db.exec(`update couriers set last_lat = 9.68, last_lng = -13.55, last_seen_at = now() where user_id = '${U.livreur}'`);
    const o1 = await place('livraison'); p1 = (await upTo(o1, 'retire')).id;
    await place('livraison');
    // trajet du jour : 3 points en mission (≈ 1,1 km), puis un saut de 5 km (perte de signal) ignoré dans la distance
    await db.exec(`insert into trajets_points (courier_id, parcel_id, phase, at, lat, lng, precision_m) values
      ('${U.livreur}', '${p1}', 'vers_client', date_trunc('day', now()) + interval '9 hours', 9.6800, -13.5500, 6),
      ('${U.livreur}', '${p1}', 'vers_client', date_trunc('day', now()) + interval '9 hours 2 minutes', 9.6850, -13.5500, 6),
      ('${U.livreur}', '${p1}', 'vers_client', date_trunc('day', now()) + interval '9 hours 4 minutes', 9.6900, -13.5500, 6),
      ('${U.livreur}', null, 'libre', date_trunc('day', now()) + interval '9 hours 6 minutes', 9.7350, -13.5500, 30),
      ('${U.livreur}', null, 'libre', date_trunc('day', now()) - interval '1 day', 9.6, -13.6, 10)`);
  }, 60000);
  it('carte : livreurs avec mission, missions avec retrait et dépôt, boutiques ; sans journal', async () => {
    const c = (await as(db, F, () => one<{ r: Record<string, any> }>('select fn_console_carte() r'))).r; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(c.livreurs).toHaveLength(1);
    expect(c.livreurs[0].mission).toMatchObject({ id: p1, statut: 'retire' });
    expect(c.missions).toHaveLength(2);
    const m = c.missions.find((x: { id: string }) => x.id === p1);
    expect(m.retrait.lat).toBeCloseTo(9.677143, 4);
    expect(m.depot.lat).toBeCloseTo(9.692995, 4);
    expect(c.boutiques[0]).toMatchObject({ nom: 'T8 Shop', vendeur: U.vendeur });
    expect(await journal('domiciles_consultes')).toBe(0);
  });
  it('domiciles : sur demande seulement, notés au journal', async () => {
    const d = (await as(db, F, () => one<{ r: { client: string; commandes: number; lat: number }[] }>('select fn_console_carte_domiciles() r'))).r;
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ client: U.acheteur, commandes: 2 });
    expect(await journal('domiciles_consultes')).toBe(1);
  });
  it('trajet d’un jour : points, distance sans les sauts, temps en mission, missions, jours disponibles', async () => {
    const t = (await as(db, F, () => one<{ r: Record<string, any> }>('select fn_console_trajet($1, current_date) r', [U.livreur]))).r; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(t.points).toHaveLength(4);
    expect(t.points[0].slice(0, 2)).toEqual([-13.55, 9.68]);
    expect(t.resume.distance_km).toBeCloseTo(1.1, 1);
    expect(t.resume.en_mission_min).toBe(4);
    expect(t.missions.map((x: { id: string }) => x.id)).toContain(p1);
    expect(t.jours).toHaveLength(2);
    expect(await journal('trajet_consulte')).toBe(1);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_console_trajet($1, current_date)', [U.livreur])))).toMatch(/équipe/);
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_console_carte()')))).toMatch(/équipe/);
  });
});
