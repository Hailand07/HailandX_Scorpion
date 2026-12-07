import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lot V3 (HAILANDX.md §104.5) : publier ou modifier un produit en une seule opération — tout ou rien. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
let buyerDecl: string; let offer: string; let variant: string; let shopId: string;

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
  shopId = shop;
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



const publier = (who: string, args: Record<string, unknown>) => as(db, who, () => one<{ r: { offer_id: string; product_id: string; slug: string } }>(
  'select fn_produit_publier($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11::text[], $12, $13, $14::jsonb) r',
  [args.shop ?? shopId, args.produit ?? null, args.nom ?? 'Robe wax Kissi', args.slug ?? 'robe-wax-kissi-ab12', 'mode', args.description ?? 'Wax 100 % coton', JSON.stringify(args.attributs ?? {}),
   null, args.prix ?? 350000, args.barre ?? null, args.photos ?? ['a.jpg'], 'neuf', null, JSON.stringify(args.variantes ?? [{ label: 'M', stock: 3 }, { label: 'L', stock: 2 }])]));
const modifier = (who: string, offre: string, args: Record<string, unknown>) => as(db, who, () => db.query(
  'select fn_produit_modifier($1, $2, $3, null, true, $4::text[], $5, null, false, null, null, $6::jsonb, $7::uuid[])',
  [offre, args.prix ?? 350000, null, ['a.jpg'], 'neuf', JSON.stringify(args.variantes ?? []), args.supprimees ?? []]));
const compte = async (table: string) => (await one<{ n: number }>(`select count(*)::int n from ${table}`)).n;

describe('publier un produit en une seule opération', () => {
  beforeAll(async () => { await db.exec(`insert into categories (id, name) values ('mode', 'Mode') on conflict do nothing`); });
  it('fiche, offre et variantes enregistrées ensemble', async () => {
    const r = (await publier(U.vendeur, {})).r;
    expect(r.slug).toBe('robe-wax-kissi-ab12');
    expect(await q('select label, stock from offer_variants where offer_id = $1 order by label', [r.offer_id])).toEqual([{ label: 'L', stock: 2 }, { label: 'M', stock: 3 }]);
  });
  it('une erreur au milieu n’enregistre rien (pas de fiche sans offre)', async () => {
    const [p, o] = [await compte('catalog_products'), await compte('offers')];
    expect(await refused(publier(U.vendeur, { nom: 'Pagne bazin', slug: 'pagne-bazin-cd34', variantes: [{ label: 'Bleu', stock: 1 }, { label: 'bleu ', stock: 2 }] }))).toMatch(/deux variantes portent le même nom/);
    expect(await refused(publier(U.vendeur, { nom: 'Pagne bazin', slug: 'pagne-bazin-cd34', variantes: [] }))).toMatch(/au moins une variante/);
    expect(await refused(publier(U.vendeur, { nom: 'Pagne bazin', slug: 'pagne-bazin-cd34', prix: 1000, barre: 500 }))).toMatch(/compare_at|check/);
    expect([await compte('catalog_products'), await compte('offers')]).toEqual([p, o]);
  });
  it('le même produit deux fois dans la boutique : message clair', async () => {
    const prod = (await one<{ id: string }>(`select id from catalog_products where slug = 'robe-wax-kissi-ab12'`)).id;
    expect(await refused(publier(U.vendeur, { produit: prod }))).toMatch(/vous proposez déjà ce produit/);
  });
  it('un autre compte ne publie pas dans cette boutique', async () => {
    expect(await refused(publier(U.acheteur, { nom: 'Faux', slug: 'faux-ef56' }))).toMatch(/row-level security|violates|permission/);
  });
});

describe('modifier un produit en une seule opération', () => {
  it('prix, variantes modifiées, ajoutées et supprimées ensemble', async () => {
    const r = (await publier(U.vendeur, { nom: 'Sac en cuir', slug: 'sac-en-cuir-gh78' })).r;
    const v = await q<{ id: string; label: string }>('select id, label from offer_variants where offer_id = $1 order by label', [r.offer_id]);
    await modifier(U.vendeur, r.offer_id, { prix: 300000, variantes: [{ id: v[1]!.id, label: 'M', stock: 9 }, { label: 'XL', stock: 1 }], supprimees: [v[0]!.id] });
    expect(await one('select price_gnf from offers where id = $1', [r.offer_id])).toEqual({ price_gnf: 300000 });
    expect(await q('select label, stock from offer_variants where offer_id = $1 order by label', [r.offer_id])).toEqual([{ label: 'M', stock: 9 }, { label: 'XL', stock: 1 }]);
  });
  it('supprimer une variante déjà commandée : refusé, et rien d’autre n’a changé', async () => {
    const o = await place('livraison');
    expect(o).toBeTruthy();
    expect(await refused(modifier(U.vendeur, offer, { prix: 1000, supprimees: [variant] }))).toMatch(/déjà commandée/);
    expect(await one('select price_gnf from offers where id = $1', [offer])).toEqual({ price_gnf: 55000 });
  });
  it('un autre vendeur ne modifie pas ce produit', async () => {
    expect(await refused(modifier(U.vendeur2, offer, { prix: 1000 }))).toMatch(/introuvable/);
  });
});
