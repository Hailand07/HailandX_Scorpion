import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** §83 (lot 2) : à la remise d'une commande « à guider par appel », le livreur relève l'emplacement de la porte. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
const SELLER = { lng: -13.6775, lat: 9.5307 };
const PHONE_GPS = { lng: -13.6775, lat: 9.5672 };              // position du client au moment de la commande
const DOOR = { lng: PHONE_GPS.lng, lat: PHONE_GPS.lat + 0.0045 }; // ≈ 500 m : la vraie porte, trouvée par l'appel
let offerId: string; let variantId: string;
const photo = (parcel: string, f = 'facade.jpg') => `${U.livreur}/${parcel}/${f}`;
const ping = (at: { lat: number; lng: number }) => as(db, U.livreur, () => db.query('select fn_courier_ping($1, $2)', [at.lat, at.lng]));
const releve = (parcel: string, label = 'Domicile', ph = photo(parcel), who: string = U.livreur) =>
  as(db, who, () => one<{ id: string }>('select fn_releve_emplacement($1, $2, $3, $4) id', [parcel, ph, label, '  Portail bleu après la mosquée  ']));

/** Commande du client, colis préparé, accepté et retiré par le livreur ; renvoie le colis et le code de remise. */
async function enRoute(decl: string) {
  const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offerId, variant_id: variantId, qty: 1 }]), decl, '+224612000001', 'livraison']))).id;
  const parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
  await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
  await as(db, U.livreur, () => db.query('select fn_courier_accept($1)', [parcel]));
  const qr = (await as(db, U.vendeur, () => one<{ fn_parcel_qr: string }>('select fn_parcel_qr($1)', [parcel]))).fn_parcel_qr;
  await ping(SELLER);
  await as(db, U.livreur, () => db.query('select fn_parcel_pickup($1, $2, $3)', [qr, SELLER.lat, SELLER.lng]));
  const code = (await as(db, U.acheteur, () => one<{ fn_my_handover_code: string }>('select fn_my_handover_code($1)', [parcel]))).fn_my_handover_code;
  return { parcel, code };
}
const remise = (parcel: string, code: string) => as(db, U.livreur, () => one<{ r: string }>('select fn_parcel_handover_proof($1, $2, $3, $4) r', [parcel, 'code', code, photo(parcel, 'preuve.jpg')]));

beforeAll(async () => {
  db = await freshDb();
  const sd = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [U.vendeur, SELLER.lng, SELLER.lat])).id;
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'`);
  const shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id) values ('kadi', 'Kadi', $1, $2) returning id`, [U.vendeur, sd]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  await db.exec(`insert into couriers (user_id, full_name, status, available) values ('${U.livreur}', 'Livreur A', 'valide', true), ('${U.livreur2}', 'Livreur B', 'valide', true)`);
  const prod = await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]));
  offerId = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod.id]))).id;
  variantId = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offer_variants (offer_id, label, stock) values ($1, 'Standard', 50) returning id`, [offerId]))).id;
}, 60000);

describe('relevé de l’emplacement par le livreur (§83)', () => {
  it('à la porte (500 m du point du téléphone) : position corrigée, remise, relevé « à vérifier »', async () => {
    const decl = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_point_appel($1, $2, $3, null) id', [PHONE_GPS.lng, PHONE_GPS.lat, 25]))).id;
    const { parcel, code } = await enRoute(decl);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_releve_emplacement($1, $2, $3)', [parcel, photo(parcel), 'Domicile'])))).toMatch(/juste après la remise/);
    await ping(DOOR);
    await as(db, U.livreur, () => db.query('select fn_mission_fix_dropoff($1)', [parcel]));
    expect((await remise(parcel, code)).r).toBe('remis');
    // Contrôles : autre livreur, nom inconnu, photo d'un autre colis.
    expect(await as(db, U.livreur2, () => refused(db.query('select fn_releve_emplacement($1, $2, $3)', [parcel, photo(parcel), 'Domicile'])))).toMatch(/introuvable/);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_releve_emplacement($1, $2, $3)', [parcel, photo(parcel), 'Chez tonton'])))).toMatch(/Domicile, Travail ou Autre/);
    expect(await as(db, U.livreur, () => refused(db.query('select fn_releve_emplacement($1, $2, $3)', [parcel, `${U.livreur}/autre-colis/facade.jpg`, 'Domicile'])))).toMatch(/façade/);
    const id = (await releve(parcel)).id;
    const r = await one<Record<string, unknown>>('select courier_id, client_id, declaration_id, lat, lng, label, repere, status from field_surveys where id = $1', [id]);
    expect(r).toMatchObject({ courier_id: U.livreur, client_id: U.acheteur, declaration_id: decl, lat: DOOR.lat, lng: DOOR.lng, label: 'Domicile', repere: 'Portail bleu après la mosquée', status: 'a_verifier' });
    expect(await as(db, U.livreur, () => refused(db.query('select fn_releve_emplacement($1, $2, $3)', [parcel, photo(parcel), 'Domicile'])))).toMatch(/déjà relevé/);
    // Lecture : le livreur et l'équipe ; ni le client, ni un autre livreur, ni un visiteur ; pas d'écriture directe.
    expect((await as(db, U.livreur, () => q('select id from field_surveys'))).length).toBe(1);
    expect((await as(db, U.admin, () => q('select id from field_surveys'))).length).toBe(1);
    expect(await as(db, U.livreur2, () => q('select id from field_surveys'))).toEqual([]);
    expect(await as(db, U.acheteur, () => q('select id from field_surveys'))).toEqual([]);
    expect(await as(db, 'anon', () => refused(db.query('select id from field_surveys')))).toMatch(/permission/);
    expect(await as(db, U.livreur, () => refused(db.query(`update field_surveys set status = 'accepte'`)))).toMatch(/permission/);
  });

  it('une adresse mesurée sur place (GPS) n’est pas à relever', async () => {
    const decl = (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [U.acheteur, PHONE_GPS.lng, PHONE_GPS.lat])).id;
    const { parcel, code } = await enRoute(decl);
    await ping(PHONE_GPS);
    expect((await remise(parcel, code)).r).toBe('remis');
    expect(await as(db, U.livreur, () => refused(db.query('select fn_releve_emplacement($1, $2, $3)', [parcel, photo(parcel), 'Domicile'])))).toMatch(/pas à relever/);
  });

  it('HailandMap : liste, refus motivé, approbation = adresse du client à la porte (§84)', async () => {
    const AGENT = '88888888-8888-4888-8888-888888888888';
    await db.exec(`insert into auth.users (id) values ('${AGENT}') on conflict do nothing; insert into agents (id, full_name, role) values ('${AGENT}', 'Agent terrain', 'agent')`);
    // Deux nouveaux relevés : l'un sera refusé, l'autre approuvé.
    const ids: string[] = [];
    for (const lat of [DOOR.lat + 0.01, DOOR.lat + 0.02]) {
      const decl = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_point_appel($1, $2, $3, null) id', [PHONE_GPS.lng, lat - 0.004, 25]))).id;
      const { parcel, code } = await enRoute(decl);
      await ping({ lng: DOOR.lng, lat });
      await as(db, U.livreur, () => db.query('select fn_mission_fix_dropoff($1)', [parcel]));
      expect((await remise(parcel, code)).r).toBe('remis');
      ids.push((await releve(parcel, 'Travail')).id);
    }
    // Lecture réservée aux agents et à l'équipe.
    expect(await as(db, U.livreur, () => refused(db.query('select * from fn_releves()')))).toMatch(/RESERVE_AUX_AGENTS/);
    const liste = await as(db, AGENT, () => q<{ id: string; quartier: string; courier_name: string; label: string }>('select * from fn_releves()'));
    expect(liste.map((r) => r.id)).toEqual(expect.arrayContaining(ids));
    expect(liste.find((r) => r.id === ids[0])).toMatchObject({ quartier: 'Coleah Domino', courier_name: 'Livreur A', label: 'Travail' });
    // Photo de façade lisible par l'agent, pas la preuve de remise.
    const ph = (await one<{ facade_photo: string }>('select facade_photo from field_surveys where id = $1', [ids[0]])).facade_photo;
    expect((await as(db, AGENT, () => one<{ ok: boolean }>('select fn_proof_readable($1) ok', [ph]))).ok).toBe(true);
    expect((await as(db, AGENT, () => one<{ ok: boolean }>('select fn_proof_readable($1) ok', [ph.replace('facade.jpg', 'preuve.jpg')]))).ok).toBe(false);
    // Refus : motif obligatoire.
    expect(await as(db, AGENT, () => refused(db.query('select fn_releve_refuser($1, $2)', [ids[0], 'flou'])))).toMatch(/MOTIF_DE_REFUS/);
    await as(db, AGENT, () => db.query('select fn_releve_refuser($1, $2)', [ids[0], 'Photo de façade floue, porte non identifiable']));
    expect(await as(db, AGENT, () => refused(db.query('select fn_releve_accepter($1)', [ids[0]])))).toMatch(/déjà traité/);
    // Approbation : adresse « Travail » du client, à la porte, visible comme adresse (pas « appel »), notification envoyée.
    expect(await as(db, U.livreur, () => refused(db.query('select fn_releve_accepter($1)', [ids[1]])))).toMatch(/RESERVE_AUX_AGENTS/);
    const addr = (await as(db, AGENT, () => one<{ a: string }>('select fn_releve_accepter($1) a', [ids[1]]))).a;
    const d = await one<{ user_id: string; located_by: string; declared_label: string; declared_landmark: string; y: number }>('select user_id, located_by, declared_label, declared_landmark, st_y(gps_point) y from declarations where id = $1', [addr]);
    expect(d).toMatchObject({ user_id: U.acheteur, located_by: 'gps', declared_label: 'Travail', declared_landmark: 'Portail bleu après la mosquée', y: DOOR.lat + 0.02 });
    expect(await one('select status, address_id from field_surveys where id = $1', [ids[1]])).toEqual({ status: 'accepte', address_id: addr });
    expect((await one<{ n: number }>(`select count(*)::int n from notifications where user_id = $1 and title like 'Votre adresse%est enregistrée'`, [U.acheteur])).n).toBe(1);
    // SMS « adresse enregistrée » au client (§86), avec le lien de « Mes adresses » ; aucun pour le relevé refusé.
    const sms = await q<{ body: string; audience: string; to_phone: string }>(`select s.body, s.audience, s.to_phone from sms_outbox s join field_surveys f on f.parcel_id = s.parcel_id where s.kind = 'adresse' and f.id = any($1)`, [ids]);
    expect(sms).toHaveLength(1);
    expect(sms[0].audience).toBe('client');
    expect(sms[0].to_phone).toMatch(/^\+224/);
    expect(sms[0].body).toMatch(/^HailandX : votre adresse à Coleah Domino est enregistrée\..*\/compte\/adresses$/);
    expect(sms[0].body).not.toMatch(/Travail/);
    expect((await as(db, AGENT, () => q('select id from fn_releves($1)', ['a_verifier']))).length).toBe(1); // celui du premier essai
    // « Mes adresses » du client (§85) : l'adresse relevée, avec sa façade ; jamais les points « appel » ; rien pour un autre compte.
    const mes = await as(db, U.acheteur, () => q<{ id: string; label: string; relevee: boolean; facade_photo: string | null; quartier: string; lat: number }>('select * from fn_mes_adresses()'));
    const m = mes.find((x) => x.id === addr);
    expect(m).toMatchObject({ label: 'Travail', relevee: true, lat: DOOR.lat + 0.02 }); // quartier : attribué par le déclencheur de production (absent du banc)
    expect(m!.facade_photo).toMatch(/facade\.jpg$/);
    expect((await as(db, U.acheteur, () => one<{ ok: boolean }>('select fn_proof_readable($1) ok', [m!.facade_photo]))).ok).toBe(true);
    const appels = (await q<{ id: string }>(`select id from declarations where user_id = $1 and located_by = 'appel'`, [U.acheteur])).map((x) => x.id);
    expect(appels.length).toBeGreaterThan(0);
    expect(mes.some((x) => appels.includes(x.id))).toBe(false);
    expect((await as(db, U.acheteur2, () => q('select id from fn_mes_adresses()'))).map((x) => (x as { id: string }).id)).not.toContain(addr);
    expect(await as(db, 'anon', () => refused(db.query('select * from fn_mes_adresses()')))).toMatch(/permission|connexion/);
  });
});
