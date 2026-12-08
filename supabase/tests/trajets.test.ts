import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Lots T1 et DK1 (HAILANDX.md §104.6) : trajets des livreurs en service, chemin du dernier kilomètre collecté à la remise. */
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
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur Test', 'valide', true), ('${U.livreur2}', 'Livreur Deux', 'valide', true)`);
  // grille du fondateur : 4 500 + 1 500/km, minimum 6 000 → T8 → Samatran = 9 000
  await db.exec(`update settings set value = '4500' where key = 'delivery_base_gnf'; update settings set value = '1500' where key = 'delivery_per_km_gnf'; update settings set value = '6000' where key = 'delivery_min_gnf'; update settings set value = 'chapchappay' where key = 'payment_mode'`);
  await db.exec(`insert into settings (key, value) values ('courier_share_bps', '9000') on conflict (key) do update set value = '9000'`); // réglage de production
  await as(db, U.acheteur, () => db.query('select fn_wallet_topup($1)', [5000000]));
}, 60000);



const remettre = (p: string) => db.exec(`update parcels set status = 'remis', delivered_at = now() where id = '${p}'`);
/** Point à `m` mètres au nord de la fin de route (1e-5 degré de latitude ≈ 1,11 m). */
const FIN = { lat: 9.692, lng: -13.5643 };
const nord = (m: number) => FIN.lat + m / 111_195;
let t0 = Date.parse('2026-12-07T10:00:00Z');
const pt = (m: number, phase: string, colis: string | null, acc = 6) => ({ at: new Date((t0 += 5000)).toISOString(), lat: nord(m), lng: FIN.lng, acc, phase, colis });
const envoyer = (who: string, pts: unknown[]) => as(db, who, () => one<{ n: number }>('select fn_trajet_points($1::jsonb) n', [JSON.stringify(pts)]));

describe('T1 : trajets des livreurs', () => {
  beforeAll(() => { t0 = Date.now() - 3_600_000; });
  it('réservé aux livreurs validés, 500 points au plus, sans doublon', async () => {
    expect(await as(db, U.acheteur, () => refused(db.query(`select fn_trajet_points('[]'::jsonb)`)))).toMatch(/livreurs validés/);
    const pts = [pt(-300, 'libre', null), pt(-250, 'libre', null)];
    expect((await envoyer(U.livreur, pts)).n).toBe(2);
    expect((await envoyer(U.livreur, pts)).n).toBe(0); // renvoi après une coupure : rien en double
    expect(await as(db, U.livreur, () => refused(db.query('select fn_trajet_points($1::jsonb)', [JSON.stringify(Array.from({ length: 501 }, (_, i) => pt(i, 'libre', null)))])))).toMatch(/500 points/);
  });
  it('un colis qui n’est pas confié au livreur n’est pas rattaché ; dates impossibles écartées', async () => {
    const o = await place('livraison'); const p = await parcelOf(o);
    const n = await envoyer(U.livreur, [pt(-200, 'vers_retrait', p.id), { ...pt(-190, 'libre', null), at: '2020-01-01T00:00:00Z' }]);
    expect(n.n).toBe(1);
    expect(await one(`select parcel_id from trajets_points where courier_id = $1 order by at desc limit 1`, [U.livreur])).toEqual({ parcel_id: null });
  });
  it('chacun ne lit que ses trajets ; l’équipe lit tout ; personne n’écrit directement', async () => {
    expect((await as(db, U.livreur, () => q('select id from trajets_points'))).length).toBeGreaterThan(0);
    expect(await as(db, U.vendeur, () => q('select id from trajets_points'))).toEqual([]);
    expect((await as(db, U.admin, () => q('select id from trajets_points'))).length).toBeGreaterThan(0);
    expect(await as(db, U.livreur, () => refused(db.query(`insert into trajets_points (courier_id, phase, at, lat, lng) values ($1, 'libre', now(), 9, -13)`, [U.livreur])))).toMatch(/permission/);
  });
});

describe('DK1 : chemin du dernier kilomètre', () => {
  it('à la remise : du dernier passage à la fin de route jusqu’à la porte', async () => {
    const o = await place('livraison');
    const p = await upTo(o, 'retire');
    // sur la route (−200 m, −100 m), fin de route (0 m), puis la ruelle : 12 m, 25 m, 38 m, la porte à 47 m
    await envoyer(U.livreur, [pt(-200, 'vers_client', p.id), pt(-100, 'vers_client', p.id), pt(0, 'vers_client', p.id), pt(12, 'vers_client', p.id), pt(25, 'vers_client', p.id), pt(38, 'vers_client', p.id), pt(47, 'vers_client', p.id, 4)]);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_dernier_km($1, $2, $3)', [p.id, FIN.lat, FIN.lng])))).toMatch(/pas encore remis/);
    await remettre(p.id);
    expect((await as(db, U.livreur2, () => refused(db.query('select fn_dernier_km($1, $2, $3)', [p.id, FIN.lat, FIN.lng]))))).toMatch(/introuvable/);
    expect((await as(db, U.livreur, () => one<{ r: string }>('select fn_dernier_km($1, $2, $3) r', [p.id, FIN.lat, FIN.lng]))).r).toBe('a_verifier');
    const c = await one<{ nb_points: number; longueur_m: number; declaration_id: string; porte_lat: number; points: number[][] }>('select nb_points, longueur_m, declaration_id, porte_lat, points from chemins_dernier_km where parcel_id = $1', [p.id]);
    expect(c.nb_points).toBe(5);
    expect(c.longueur_m).toBe(47);
    expect(c.declaration_id).toBe(buyerDecl);
    expect(c.porte_lat).toBeCloseTo(nord(47), 6);
    expect(c.points[0]!.slice(0, 2)).toEqual([FIN.lng, Number(nord(0).toFixed(7))]);
    expect((await as(db, U.livreur, () => one<{ r: string }>('select fn_dernier_km($1, $2, $3) r', [p.id, FIN.lat, FIN.lng]))).r).toBe('deja');
  });
  it('porte au bord de la route : enregistré comme tel', async () => {
    const o = await place('livraison');
    const p = await upTo(o, 'retire');
    await envoyer(U.livreur, [pt(-80, 'vers_client', p.id), pt(-2, 'vers_client', p.id), pt(6, 'vers_client', p.id)]);
    await remettre(p.id);
    expect((await as(db, U.livreur, () => one<{ r: string }>('select fn_dernier_km($1, $2, $3) r', [p.id, FIN.lat, FIN.lng]))).r).toBe('bord_de_route');
  });
  it('sans point près de la fin de route : rien n’est inventé', async () => {
    const o = await place('livraison');
    const p = await upTo(o, 'retire');
    await envoyer(U.livreur, [pt(-500, 'vers_client', p.id)]);
    await remettre(p.id);
    expect((await as(db, U.livreur, () => one<{ r: string }>('select fn_dernier_km($1, $2, $3) r', [p.id, FIN.lat, FIN.lng]))).r).toBe('sans_trajet');
  });
  it('lu par l’équipe et les agents HailandMap, pas par le livreur', async () => {
    expect((await as(db, U.admin, () => q('select id from chemins_dernier_km'))).length).toBe(2);
    expect(await as(db, U.livreur, () => q('select id from chemins_dernier_km'))).toEqual([]);
  });
});

describe('DK2 : vérification dans HailandMap ; DK3 : chemin jusqu’à la porte', () => {
  const chemin = async (statut: string) => (await as(db, U.admin, () => q<{ id: string; passages: number; autres: unknown[]; points: number[][]; adresse: string | null }>('select * from fn_chemins($1)', [statut])));
  it('liste pour les agents seulement, avec les autres passages vers la même adresse', async () => {
    const l = await chemin('a_verifier');
    expect(l).toHaveLength(1);
    expect(l[0]!.passages).toBe(2);
    expect(l[0]!.autres).toHaveLength(1);
    expect(await as(db, U.livreur, () => refused(db.query("select * from fn_chemins('a_verifier')")))).toMatch(/RESERVE_AUX_AGENTS/);
  });
  it('rejet avec motif ; certification d’un tracé affiné qui finit à la porte ; garde-fous', async () => {
    const [c] = await chemin('a_verifier');
    expect(await as(db, U.admin, () => refused(db.query("select fn_chemin_decider($1, 'rejete', null, 'flou')", [c!.id])))).toMatch(/MOTIF_DE_REFUS/);
    const loin = [[FIN.lng, nord(0)], [FIN.lng, nord(300)]];
    expect(await as(db, U.admin, () => refused(db.query("select fn_chemin_decider($1, 'certifie', $2::jsonb)", [c!.id, JSON.stringify(loin)])))).toMatch(/bien plus long/);
    const ailleurs = [[FIN.lng, nord(0)], [FIN.lng + 0.0004, nord(20)]];
    expect(await as(db, U.admin, () => refused(db.query("select fn_chemin_decider($1, 'certifie', $2::jsonb)", [c!.id, JSON.stringify(ailleurs)])))).toMatch(/finir à la porte/);
    const affine = [[FIN.lng, nord(0)], [FIN.lng, nord(25)], [FIN.lng, nord(47)]];
    expect(await as(db, U.livreur, () => refused(db.query("select fn_chemin_decider($1, 'certifie', $2::jsonb)", [c!.id, JSON.stringify(affine)])))).toMatch(/RESERVE_AUX_AGENTS/);
    await as(db, U.admin, () => db.query("select fn_chemin_decider($1, 'certifie', $2::jsonb)", [c!.id, JSON.stringify(affine)]));
    const k = await one<{ statut: string; longueur_certifiee_m: number; nb_points: number }>('select statut, longueur_certifiee_m, nb_points from chemins_dernier_km where id = $1', [c!.id]);
    expect(k).toEqual({ statut: 'certifie', longueur_certifiee_m: 47, nb_points: 5 });
    expect(await as(db, U.admin, () => refused(db.query("select fn_chemin_decider($1, 'rejete', null, 'trop tard pour refuser')", [c!.id])))).toMatch(/déjà traité/);
  });
  it('livraison suivante à la même adresse : le livreur et le client lisent le chemin certifié, pas un autre livreur', async () => {
    const o = await place('livraison');
    const p = await upTo(o, 'accepte');
    const r = (await as(db, U.livreur, () => one<{ r: { points: number[][]; longueur_m: number; passages: number } | null }>('select fn_chemin_porte($1) r', [p.id]))).r;
    expect(r).toMatchObject({ longueur_m: 47, passages: 1 });
    expect(r!.points).toHaveLength(3);
    expect((await as(db, U.acheteur, () => one<{ r: unknown }>('select fn_chemin_porte($1) r', [p.id]))).r).not.toBeNull();
    expect((await as(db, U.livreur2, () => one<{ r: unknown }>('select fn_chemin_porte($1) r', [p.id]))).r).toBeNull();
  });
});
