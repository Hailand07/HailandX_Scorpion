import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lot C10 (HAILANDX.md §104.4) : le dossier de chaque acteur (client, vendeur, livreur) et la recherche d'un acteur. */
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
const dossier = async (u: string) => (await as(db, F, () => one<{ r: Record<string, any> }>('select fn_console_dossier($1) r', [u]))).r; // eslint-disable-line @typescript-eslint/no-explicit-any

describe('dossier d’un acteur (C10)', () => {
  beforeAll(async () => {
    await db.exec(`insert into profiles (id, full_name) values ('${U.acheteur}', 'Aïssatou Diallo') on conflict (id) do update set full_name = excluded.full_name; update auth.users set phone = '224620000001' where id = '${U.acheteur}'`);
    const o1 = await place('livraison'); const p1 = await upTo(o1, 'retire'); await remettre(p1.id);
    const o2 = await place('livraison'); await upTo(o2, 'accepte'); await cancel(U.acheteur, (await parcelOf(o2)).id);
    await db.exec(`insert into trajets_points (courier_id, parcel_id, phase, at, lat, lng, precision_m) values ('${U.livreur}', '${p1.id}', 'vers_client', now(), 9.69, -13.56, 8)`);
  }, 60000);
  it('client : identité, adresse, commandes, argent ; la consultation est notée au journal', async () => {
    const d = await dossier(U.acheteur);
    expect(d.identite).toMatchObject({ nom: 'Aïssatou Diallo', telephone: '224620000001' });
    expect(d.identite.roles).toContain('client');
    expect(d.adresses).toHaveLength(1);
    expect(d.adresses[0].lat).toBeCloseTo(9.692995, 4);
    expect(d.client).toMatchObject({ commandes: 2, colis_remis: 1, colis_annules: 1 });
    expect(d.client.dernieres[0].colis[0].boutique).toBe('T8 Shop');
    expect((await one<{ n: number }>(`select count(*)::int n from console_journal where action = 'dossier_consulte' and target_id = $1`, [U.acheteur])).n).toBe(1);
    expect((await dossier(U.acheteur)).consultations).toBe(2);
  });
  it('vendeur : boutiques, ventes, solde ; livreur : missions, gains, jours de trajets', async () => {
    const v = await dossier(U.vendeur);
    expect(v.identite.roles).toContain('vendeur');
    expect(v.boutiques[0]).toMatchObject({ nom: 'T8 Shop', proprietaire: true, colis: 1 });
    expect(Number(v.boutiques[0].solde_gnf)).toBeGreaterThan(0);
    const l = await dossier(U.livreur);
    expect(l.identite.roles).toContain('livreur');
    expect(l.livreur).toMatchObject({ missions_remises: 1, chemins_collectes: 0 });
    expect(Number(l.livreur.gains_gnf)).toBeGreaterThan(0);
    expect(l.livreur.jours_trajets).toHaveLength(1);
    expect(l.argent.soldes.map((s: { compte: string }) => s.compte)).toContain('courier');
  });
  it('recherche par numéro ou par nom ; équipe seulement', async () => {
    const r = (await as(db, F, () => db.query<{ id: string; nom: string; roles: string[] }>('select * from fn_console_acteurs($1)', ['620 00 00 01']))).rows;
    expect(r.map((x) => x.id)).toContain(U.acheteur);
    expect((await as(db, F, () => db.query<{ id: string }>('select * from fn_console_acteurs($1)', ['T8 Sh']))).rows.map((x) => x.id)).toContain(U.vendeur);
    expect(await as(db, U.acheteur, () => refused(db.query('select fn_console_dossier($1)', [U.vendeur])))).toMatch(/équipe/);
    expect(await as(db, F, () => refused(db.query('select fn_console_dossier($1)', ['99999999-9999-4999-8999-999999999999'])))).toMatch(/introuvable/);
  });
});
