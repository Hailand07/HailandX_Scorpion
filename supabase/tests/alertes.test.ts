import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, refused, U } from './harness';

/** Alertes SMS de l'équipe, SMS aux livreurs et vendeurs (HAILANDX.md §77). Chaque `it` reprend l'état du précédent. */
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;
const OP = '88888888-8888-4888-8888-888888888888';
let shop: string; let offer: string; let bd: string;
const alertes = (kind: string) => q<{ to_phone: string; body: string; audience: string }>('select to_phone, body, audience from sms_outbox where kind = $1 order by to_phone', [kind]);
const place = async (payment = 'livraison') => (await as(db, U.acheteur, () => one<{ id: string }>('select fn_place_order($1::jsonb, $2, $3, $4) id', [JSON.stringify([{ offer_id: offer, qty: 1 }]), bd, '620 00 00 00', payment]))).id;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`update agents set console_role = 'fondateur' where id = '${U.admin}'; insert into agents (id, full_name, role, console_role) values ('${OP}', 'Opérateur', 'admin', 'operateur');
    insert into auth.users (id) values ('${OP}') on conflict do nothing`);
  const decl = async (u: string, lng: number, lat: number) => (await one<{ id: string }>(`insert into declarations (user_id, gps_point, quartier_id, gps_accuracy_m) values ($1, point($2, $3), 'qtr-coleah', 5) returning id`, [u, lng, lat])).id;
  const sd = await decl(U.vendeur, -13.6775, 9.5307); bd = await decl(U.acheteur, -13.67612, 9.56788);
  await db.exec(`insert into buildings (id, status, is_validated) values ('b-1', 'actif', true); update declarations set certified_building_id = 'b-1' where id = '${sd}'`);
  shop = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into shops (slug, name, owner_id, declaration_id, whatsapp) values ('kadi-wax', 'Kadi Wax', $1, $2, '+224622112233') returning id`, [U.vendeur, sd]))).id;
  await as(db, U.vendeur, () => db.query('select fn_shop_open($1)', [shop]));
  const prod = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into catalog_products (slug, name, created_by) values ('pagne', 'Pagne', $1) returning id`, [U.vendeur]))).id;
  offer = (await as(db, U.vendeur, () => one<{ id: string }>(`insert into offers (shop_id, product_id, price_gnf) values ($1, $2, 100000) returning id`, [shop, prod]))).id;
  await db.exec(`insert into couriers (user_id, full_name, phone, status, available, cash_limit_gnf) values ('${U.livreur}', 'Mamadou Livreur', '628 44 55 66', 'valide', true, 200000)`);
}, 60000);

describe('numéros d’alerte (§77)', () => {
  it('le fondateur ajoute, coupe, retire ; ni un opérateur ni un vendeur', async () => {
    expect(await as(db, OP, () => refused(db.query(`select fn_console_alert_phone_add('620 99 88 77', 'Admin')`)))).toMatch(/réservé au fondateur/);
    expect(await as(db, U.vendeur, () => refused(db.query(`select fn_console_alert_phone_add('620 99 88 77', 'Admin')`)))).toMatch(/réservé au fondateur/);
    expect(await as(db, U.admin, () => refused(db.query(`select fn_console_alert_phone_add('appelle-moi', 'X')`)))).toMatch(/illisible/);
    expect(await as(db, U.admin, () => refused(db.query(`select fn_console_alert_phone_add('620 99 88 77', ' ')`)))).toMatch(/à qui/);
    await as(db, U.admin, () => db.query(`select fn_console_alert_phone_add('+224 611 00 00 01', 'Fondateur')`));
    await as(db, U.admin, () => db.query(`select fn_console_alert_phone_add('611 00 00 02', 'Admin Awa')`));
    const tmp = (await as(db, U.admin, () => one<{ id: string }>(`select fn_console_alert_phone_add('611 00 00 03', 'Ancien') id`))).id;
    await as(db, U.admin, () => db.query('select fn_console_alert_phone_remove($1)', [tmp]));
    expect(await as(db, OP, () => q('select phone, label, active from team_alert_phones order by phone'))).toEqual([
      { phone: '+224611000001', label: 'Fondateur', active: true }, { phone: '+224611000002', label: 'Admin Awa', active: true }]);
    expect(await as(db, U.vendeur, () => q('select * from team_alert_phones'))).toEqual([]);
    expect((await one<{ n: number }>(`select count(*)::int n from console_journal where action like 'alerte_numero_%'`)).n).toBe(4);
  });
});

describe('alertes de l’équipe (§77)', () => {
  it('commande à confirmer depuis 15 min : une alerte par numéro actif, une seule fois ; numéro coupé : rien', async () => {
    await db.exec(`update settings set value = '1' where key = 'confirmation_appel'`);
    const o = await place();
    await db.exec(`update settings set value = '0' where key = 'confirmation_appel'`);
    await db.query('select private.sms_alertes_periodiques()');
    expect(await alertes('alerte_confirmation')).toEqual([]); // pas encore 15 min
    await db.exec(`update orders set created_at = now() - interval '17 minutes' where id = '${o}'`);
    const id2 = (await one<{ id: string }>(`select id from team_alert_phones where label = 'Admin Awa'`)).id;
    await as(db, U.admin, () => db.query('select fn_console_alert_phone_set($1, false)', [id2]));
    await db.query('select private.sms_alertes_periodiques()');
    await db.query('select private.sms_alertes_periodiques()');
    const l = await alertes('alerte_confirmation');
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ to_phone: '+224611000001', audience: 'equipe' });
    expect(l[0]!.body).toMatch(/^Hailand ALERTE : commande de [\d\s]+ GNF \(especes\) a confirmer depuis 17 min/);
    expect(l[0]!.body).toContain('/confirmations');
    expect(l[0]!.body.length).toBeLessThanOrEqual(160);
    await as(db, U.admin, () => db.query('select fn_console_alert_phone_set($1, true)', [id2]));
    expect((await one<{ n: number }>(`select count(*)::int n from notifications where title = 'Alerte' or kind = 'alerte'`)).n).toBe(0); // pas de notification en double : la Console a déjà « à confirmer »
  });

  it('colis prêt sans livreur depuis 45 min (livraison aujourd’hui)', async () => {
    const o = await place();
    const p = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
    await as(db, U.vendeur, () => db.query('select fn_parcel_ready($1)', [p]));
    await db.exec(`update parcels set ready_at = now() - interval '50 minutes' where id = '${p}'; update orders set delivery_date = current_date where id = '${o}'`);
    await db.query('select private.sms_alertes_periodiques()');
    const l = await alertes('alerte_bloque');
    expect(l.map((x) => x.to_phone)).toEqual(['+224611000001', '+224611000002']);
    expect(l[0]!.body).toContain('aucun livreur');
  });

  it('litige, demande de retrait : alerte immédiate', async () => {
    const o = await place();
    const p = (await one<{ id: string }>('select id from parcels where order_id = $1', [o])).id;
    await db.exec(`insert into disputes (parcel_id, opened_by, reason) values ('${p}', '${U.acheteur}', 'endommage')`);
    expect((await alertes('alerte_litige')).map((x) => x.to_phone)).toEqual(['+224611000001', '+224611000002']);
    await db.exec(`insert into payout_requests (shop_id, amount_gnf, method, account_number, holder_name) values ('${shop}', 50000, 'orange_money', '224622112233', 'Kadi')`);
    const r = await alertes('alerte_retrait');
    expect(r).toHaveLength(2);
    expect(r[0]!.body).toMatch(/la boutique Kadi Wax demande un retrait de 50\s000 GNF/);
  });

  it('livreur au plafond d’espèces : SMS au livreur et alerte, au passage du seuil seulement', async () => {
    await db.exec(`update couriers set cash_balance_gnf = 150000 where user_id = '${U.livreur}'`);
    expect(await alertes('plafond')).toEqual([]);
    await db.exec(`update couriers set cash_balance_gnf = 210000 where user_id = '${U.livreur}'`);
    await db.exec(`update couriers set cash_balance_gnf = 230000 where user_id = '${U.livreur}'`); // déjà au-dessus : pas de nouveau SMS
    const l = await alertes('plafond');
    expect(l).toEqual([expect.objectContaining({ to_phone: '+224628445566', audience: 'livreur' })]);
    expect(l[0]!.body).toMatch(/210\s000 GNF/);
    expect((await alertes('alerte_especes')).length).toBe(2);
  });

  it('versement : SMS au vendeur (WhatsApp de la boutique faute de numéro de compte) et au livreur', async () => {
    await db.exec(`insert into payouts (shop_id, amount_gnf, method, account_number, holder_name) values ('${shop}', 75000, 'Orange Money', '224622112233', 'Kadi');
      insert into payouts (courier_id, amount_gnf, method, account_number, holder_name) values ('${U.livreur}', 30000, 'MTN MoMo', '224628445566', 'Mamadou')`);
    const l = await q<{ audience: string; to_phone: string; body: string }>(`select audience, to_phone, body from sms_outbox where kind = 'versement' order by audience`);
    expect(l.map((x) => [x.audience, x.to_phone])).toEqual([['livreur', '+224628445566'], ['vendeur', '+224622112233']]);
    expect(l[1]!.body).toMatch(/^HailandX : versement de 75\s000 GNF envoye sur votre compte Orange Money \*\*33\. Merci de votre confiance\.$/);
  });

  it('bilan du soir : un SMS par numéro, une seule fois par jour ; coupé par le réglage', async () => {
    await db.query('select private.sms_resume_du_jour()');
    await db.query('select private.sms_resume_du_jour()');
    const l = await alertes('resume');
    expect(l).toHaveLength(2);
    expect(l[0]!.body).toMatch(/^Hailand ALERTE : bilan du \d\d\/\d\d : \d+ commandes \(/);
    expect(l[0]!.body.length).toBeLessThanOrEqual(160);
  });

  it('la file et la veille restent fermées aux applications', async () => {
    expect(await as(db, U.admin, () => refused(db.query('select * from fn_sms_veille(false, now())')))).toMatch(/permission/);
    expect(await as(db, U.acheteur, () => q(`select id from sms_outbox where audience = 'equipe'`))).toEqual([]);
  });

  it('téléphone passerelle : alerte après 15 min hors ligne, pas plus d’une fois toutes les 2 h, puis retour', async () => {
    const v = async (on: boolean, vu: string) => one<{ action: string; phones: string[] }>('select * from fn_sms_veille($1, $2::timestamptz)', [on, vu]);
    expect((await v(true, new Date().toISOString())).action).toBe('rien');
    expect((await v(false, new Date(Date.now() - 5 * 60_000).toISOString())).action).toBe('rien');
    await db.exec(`update private.sms_veille set valeur = now() - interval '20 minutes' where cle = 'hors_ligne_depuis'`);
    const a = await v(false, new Date().toISOString());
    expect(a.action).toBe('alerte');
    expect(a.phones.sort()).toEqual(['+224611000001', '+224611000002']);
    expect((await v(false, new Date().toISOString())).action).toBe('rien');
    expect((await one<{ n: number }>(`select count(*)::int n from notifications where title = 'Téléphone SMS hors ligne'`)).n).toBeGreaterThan(0);
    expect((await v(true, new Date().toISOString())).action).toBe('retour');
    expect((await alertes('alerte_passerelle')).length).toBe(2);
  });
});
