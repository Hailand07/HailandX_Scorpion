import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lot C4 (HAILANDX.md §104.4) : tableau de bord de direction — les 5 questions et les indicateurs sur une période, et leur détail. */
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
const jour = (d: number) => new Date(Date.UTC(2026, 11, 7) + d * 86_400_000).toISOString();
const direction = async (a: string, b: string) => (await as(db, F, () => one<{ r: Record<string, number | null> & { tresorerie: Record<string, number> } }>('select fn_console_direction($1, $2) r', [a, b]))).r;

describe('les 5 questions sur une période', () => {
  beforeAll(async () => {
    await db.exec(`update agents set finance = true where id = '${F}'`);
    const o1 = await place('livraison'); const p1 = await upTo(o1, 'retire'); await remettre(p1.id);
    const o2 = await place('orange_money'); await payerChapChap(o2); const p2 = await upTo(o2, 'retire'); await remettre(p2.id);
    await as(db, F, () => db.query(`select fn_depense_ajouter(current_date, 'technologie', 'fixe', 'charge', 'Hébergement', null, 300000, null, null, null)`));
    await as(db, F, () => db.query(`select fn_depense_ajouter(current_date, 'marketing', 'variable', 'charge', 'Affiches', null, 50000, null, null, null)`));
    await as(db, F, () => db.query(`select fn_depense_ajouter(current_date - 365, 'transport', 'fixe', 'investissement', 'Scooter', null, 12000000, 36, null, null)`));
  }, 60000);
  it('généré, dépensé, résultat, marge, GMV, clients', async () => {
    const r = await direction(new Date(Date.now() - 86_400_000).toISOString(), new Date(Date.now() + 86_400_000).toISOString());
    expect(r.commission_gnf).toBe(8800);
    expect(r.marge_livraison_gnf).toBe(1800);
    expect(r.genere_gnf).toBe(10600);
    expect(r.frais_paiement_gnf).toBe(1480);
    expect(r.charges_fixes_gnf).toBe(300000);
    expect(r.charges_variables_gnf).toBe(50000);
    // usure du scooter : 12 000 000 ÷ (36 × 30,4375) ≈ 10 951 GNF par jour, sur 2 jours
    expect(r.usure_gnf).toBe(Math.round(12_000_000 / (36 * 30.4375) * 2));
    expect(r.depense_gnf).toBe(300000 + 50000 + (r.usure_gnf as number) + 1480);
    expect(r.resultat_gnf).toBe(10600 - (r.depense_gnf as number));
    expect(r.marge_contributive_gnf).toBe(10600 - 1480 - 50000);
    expect(r.colis_remis).toBe(2);
    expect(r.gmv_gnf).toBe(110000);
    expect(r.cout_livraison_gnf).toBe(8100);
    expect(r.clients_actifs).toBe(1);
    expect(r.nouveaux_clients).toBe(1);
    expect(r.cac_gnf).toBe(50000);
    expect(r.seuil_colis_mois).toBeNull(); // marge contributive négative : pas de seuil atteignable
    expect(r.tresorerie).toHaveProperty('libre_gnf');
  });
  it('détail de chaque chiffre, réservé à l’équipe', async () => {
    const a = new Date(Date.now() - 86_400_000).toISOString(), b = new Date(Date.now() + 86_400_000).toISOString();
    const rev = await as(db, F, () => q<{ libelle: string; montant_gnf: number }>('select * from fn_console_detail($1, $2, $3)', ['revenus', a, b]));
    expect(rev.map((x) => x.libelle).sort()).toEqual(['commission', 'commission', 'frais_paiement', 'marge_livraison', 'marge_livraison']);
    expect((await as(db, F, () => q('select * from fn_console_detail($1, $2, $3)', ['depenses', a, b]))).length).toBe(3);
    expect((await as(db, F, () => q('select * from fn_console_detail($1, $2, $3)', ['livraisons', a, b]))).length).toBe(2);
    expect((await as(db, F, () => q<{ ref: string }>('select * from fn_console_detail($1, $2, $3)', ['clients', a, b])))[0]!.ref).toBe('nouveau');
    expect(await as(db, U.vendeur, () => refused(db.query('select fn_console_direction($1, $2)', [a, b])))).toMatch(/réservé/);
    expect(await as(db, F, () => refused(db.query('select * from fn_console_detail($1, $2, $3)', ['autre', a, b])))).toMatch(/inconnu/);
  });
  it('une période sans activité donne des zéros, pas d’erreur', async () => {
    const r = await direction(jour(-400), jour(-390));
    expect(r.genere_gnf).toBe(0);
    expect(r.marge_par_colis_gnf).toBeNull();
  });
});
