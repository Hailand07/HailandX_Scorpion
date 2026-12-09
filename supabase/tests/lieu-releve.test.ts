import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** §108 : relevé du lieu après la remise (fiche complète), fiche de l'emplacement pour le livreur suivant. */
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


const FICHE = (portail: [number, number]) => ({ v: 1, genre: 'cour', couleur: 'bleu', portail, cour: [[portail[0] - 0.0002, portail[1]], [portail[0] + 0.0002, portail[1]], [portail[0] + 0.0002, portail[1] + 0.0003], [portail[0] - 0.0002, portail[1] + 0.0003], [portail[0] - 0.0002, portail[1]]],
  batiments: [
    { n: 1, at: [portail[0] - 0.0001, portail[1] + 0.0001], usage: 'habitation', occupation: 'famille', etages: 1, apparts: null, client: null },
    { n: 2, at: [portail[0] + 0.0001, portail[1] + 0.0002], usage: 'habitation', occupation: 'logements', etages: 2, apparts: 2, client: { niveau: 'E2', porte: 'droite' } },
  ] });
const AGENT = '88888888-8888-4888-8888-888888888888';
const lieu = (parcel: string, fiche: unknown, ph = photo(parcel, 'lieu-portail.jpg')) =>
  as(db, U.livreur, () => one<{ id: string }>('select fn_releve_lieu($1, $2, $3, $4, $5::jsonb) id', [parcel, ph, 'Domicile', 'Après la pharmacie', JSON.stringify(fiche)]));

describe('fiche du lieu (§108)', () => {
  let addr: string; let facade: string;
  it('après la remise : photo du portail permise 1 h, fiche vérifiée, portail près du livreur', async () => {
    await db.exec(`insert into auth.users (id) values ('${AGENT}') on conflict do nothing; insert into agents (id, full_name, role) values ('${AGENT}', 'Agent terrain', 'agent') on conflict do nothing`);
    const decl = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_point_appel($1, $2, $3, null) id', [PHONE_GPS.lng, PHONE_GPS.lat, 25]))).id;
    const { parcel, code } = await enRoute(decl);
    await ping(DOOR);
    await as(db, U.livreur, () => db.query('select fn_mission_fix_dropoff($1)', [parcel]));
    // Pendant la livraison : pas encore de relevé ; la photo « lieu-… » n'est permise qu'après la remise (ou comme preuve, colis retiré).
    expect(await as(db, U.livreur, () => refused(db.query('select fn_releve_lieu($1, $2, $3, $4, $5::jsonb)', [parcel, photo(parcel, 'lieu-p.jpg'), 'Domicile', null, JSON.stringify(FICHE([DOOR.lng, DOOR.lat]))])))).toMatch(/heure qui suit la remise/);
    expect((await remise(parcel, code)).r).toBe('remis');
    const ecrit = (p: string, who: string = U.livreur) => as(db, who, () => one<{ ok: boolean }>('select fn_proof_writable($1) ok', [p]));
    expect((await ecrit(photo(parcel, 'lieu-portail.jpg'))).ok).toBe(true);
    expect((await ecrit(photo(parcel, 'autre.jpg'))).ok).toBe(false);
    expect((await ecrit(`${U.livreur2}/${parcel}/lieu-x.jpg`, U.livreur2)).ok).toBe(false);
    // Fiche invalide, portail trop loin.
    expect(await lieu(parcel, { v: 1, genre: 'cour', batiments: [] }).catch((e: Error) => e.message)).toMatch(/fiche du lieu incomplète/);
    expect(await lieu(parcel, { ...FICHE([DOOR.lng, DOOR.lat]), batiments: [{ n: 1, at: [DOOR.lng, DOOR.lat], usage: 'habitation', occupation: 'logements', etages: 1, apparts: 0 }] }).catch((e: Error) => e.message)).toMatch(/incomplète/);
    expect(await lieu(parcel, FICHE([DOOR.lng, DOOR.lat + 0.002])).catch((e: Error) => e.message)).toMatch(/trop loin/);
    const P: [number, number] = [DOOR.lng + 0.0002, DOOR.lat]; // portail à ≈ 22 m de la porte corrigée
    const id = (await lieu(parcel, FICHE(P))).id;
    const r = await one<{ lat: number; lng: number; fiche: { genre: string } }>('select lat, lng, fiche from field_surveys where id = $1', [id]);
    expect(r).toMatchObject({ lat: P[1], lng: P[0], fiche: { genre: 'cour' } });
    // HailandMap lit la fiche ; l'approbation reporte l'étage et la porte du client.
    const liste = await as(db, AGENT, () => q<{ id: string; fiche: { batiments: unknown[] } }>('select id, fiche from fn_releves()'));
    expect(liste.find((x) => x.id === id)!.fiche.batiments).toHaveLength(2);
    addr = (await as(db, AGENT, () => one<{ a: string }>('select fn_releve_accepter($1) a', [id]))).a;
    expect(await one('select location_floor, location_door, declared_landmark from declarations where id = $1', [addr])).toEqual({ location_floor: '2', location_door: 'droite', declared_landmark: 'Après la pharmacie' });
    facade = photo(parcel, 'lieu-portail.jpg');
    // Adresse vérifiée : plus de relevé possible à cette adresse.
    const { parcel: p2, code: c2 } = await enRoute(addr);
    await ping({ lng: P[0], lat: P[1] });
    expect((await remise(p2, c2)).r).toBe('remis');
    expect(await lieu(p2, FICHE(P), photo(p2, 'lieu-x.jpg')).catch((e: Error) => e.message)).toMatch(/déjà vérifiée/);
  });

  it('livreur suivant : la mission porte la fiche du lieu et il voit la photo du portail, pendant la mission seulement', async () => {
    const o = (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offerId, variant_id: variantId, qty: 1 }]), addr, '+224612000001', 'livraison']))).id;
    const parcel = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
    await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [parcel]));
    const lit = (who: string) => as(db, who, () => one<{ ok: boolean }>('select fn_proof_readable($1) ok', [facade]));
    expect((await lit(U.livreur2)).ok).toBe(false); // pas encore sa mission
    await as(db, U.livreur2, () => db.query('select fn_courier_accept($1)', [parcel]));
    expect((await lit(U.livreur2)).ok).toBe(true);
    const d = (await as(db, U.livreur2, () => one<{ r: { dropoff: { lieu: { facade: string; repere: string; fiche: { couleur: string; batiments: { client: unknown }[] } } } } }>('select fn_mission_detail($1) r', [parcel]))).r;
    expect(d.dropoff.lieu).toMatchObject({ facade, repere: 'Après la pharmacie', fiche: { couleur: 'bleu' } });
    expect(d.dropoff.lieu.fiche.batiments[1]!.client).toEqual({ niveau: 'E2', porte: 'droite' });
    // §110 : l'acheteur lit dans son suivi l'étage, la porte et la fiche du lieu (sans la photo), pour voir son appartement allumé.
    const suivi = (await as(db, U.acheteur, () => one<{ r: { dest_floor: string; dest_door: string; dest_fiche: { batiments: { client: unknown }[] } } }>('select fn_parcel_suivi($1) r', [parcel]))).r;
    expect(suivi).toMatchObject({ dest_floor: '2', dest_door: 'droite' });
    expect(suivi.dest_fiche.batiments[1]!.client).toEqual({ niveau: 'E2', porte: 'droite' });
    expect(JSON.stringify(suivi)).not.toContain('lieu-portail.jpg');
    // Mission rendue : plus de lecture.
    await as(db, U.livreur2, () => db.query('select fn_courier_release($1)', [parcel])).catch(() => db.query(`update parcels set status = 'prepare', courier_id = null where id = $1`, [parcel]));
    expect((await lit(U.livreur2)).ok).toBe(false);
  });

});

describe('numéro d’appartement (§110)', () => {
  const valide = async (client: unknown, b: Record<string, unknown> = {}) => (await one<{ ok: boolean }>('select private.fiche_lieu_valide($1::jsonb) ok', [JSON.stringify({ v: 1, genre: 'immeuble',
    batiments: [{ n: 1, at: [-13.6, 9.5], usage: 'habitation', occupation: 'logements', etages: 3, apparts: 6, parNiveau: { E1: 4 }, client, ...b }] })])).ok;
  it('facultatif ; de 1 au nombre d’appartements à l’étage du client ; entier', async () => {
    expect(await valide({ niveau: 'E2', porte: 'milieu' })).toBe(true);
    expect(await valide({ niveau: 'E2', porte: 'milieu', appt: null })).toBe(true);
    expect(await valide({ niveau: 'E2', porte: 'milieu', appt: 6 })).toBe(true);
    expect(await valide({ niveau: 'E2', porte: 'droite', appt: 7 })).toBe(false);
    expect(await valide({ niveau: 'E1', porte: 'droite', appt: 5 })).toBe(false); // 4 appartements au 1er étage
    expect(await valide({ niveau: 'E2', porte: 'milieu', appt: 2.5 })).toBe(false);
    expect(await valide({ niveau: 'E2', porte: 'milieu', appt: '3' })).toBe(false);
    expect(await valide({ niveau: 'RDC', porte: 'gauche', appt: 1 }, { occupation: 'famille', apparts: null, parNiveau: null })).toBe(true);
    expect(await valide({ niveau: 'RDC', porte: 'gauche', appt: 2 }, { occupation: 'famille', apparts: null, parNiveau: null })).toBe(false);
  });
});

