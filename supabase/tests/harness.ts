import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

/**
 * Banc d'essai local de la migration de commerce : un Postgres embarqué (PGlite) avec des DÉCORS qui imitent ce dont dépend la migration
 * dans Supabase (rôles, auth.uid(), cadastre, PostGIS réduit à st_x / st_y). Rien ne touche jamais la base de production.
 */
export const U = {
  vendeur: '11111111-1111-4111-8111-111111111111',
  vendeur2: '22222222-2222-4222-8222-222222222222',
  acheteur: '33333333-3333-4333-8333-333333333333',
  acheteur2: '44444444-4444-4444-8444-444444444444',
  livreur: '55555555-5555-4555-8555-555555555555',
  livreur2: '66666666-6666-4666-8666-666666666666',
  admin: '77777777-7777-4777-8777-777777777777',
} as const;

const DECORS = `
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, phone text, raw_user_meta_data jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
create role service_role nologin;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
-- Jeton de session (Supabase : auth.jwt()) ; le banc y met la méthode de connexion (« amr ») quand un test en a besoin.
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant execute on function auth.jwt() to anon, authenticated;
create domain public.geometry as point;
create function public.st_x(g public.geometry) returns double precision language sql immutable as $$ select (g::point)[0] $$;
create function public.st_y(g public.geometry) returns double precision language sql immutable as $$ select (g::point)[1] $$;
create function public.st_makepoint(x double precision, y double precision) returns public.geometry language sql immutable as $$ select point(x, y)::public.geometry $$;
create function public.st_setsrid(g public.geometry, srid integer) returns public.geometry language sql immutable as $$ select g $$;
create table public.buildings (id text primary key, status text, is_validated boolean, geom_pg text, floor_count integer);
-- Contours : texte GeoJSON dans le banc (géométrie PostGIS en production) ; st_asgeojson le renvoie tel quel.
create function public.st_asgeojson(g text) returns text language sql immutable as $$ select g $$;
-- Point intérieur d'un contour : le banc n'a pas de vraie géométrie ; on revient au point d'ancrage de la déclaration.
create function public.st_pointonsurface(g text) returns public.geometry language sql immutable as $$ select null::public.geometry $$;
create table public.quartiers (id text primary key, nom text, commune_id text, centroid public.geometry);
create table public.declarations (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, gps_point public.geometry not null, anchor_point public.geometry,
  gps_accuracy_m real, detected_level smallint not null default 1, certified_building_id text, quartier_id text, commune_id text, declared_label text check (declared_label in ('Domicile', 'Travail', 'Autre')), hailand_code text, location_floor text, location_door text, declared_landmark text, certification_status text, certification_requested_at timestamptz, osm_polygon_geom text, osm_polygon_id text, status text not null default 'active', created_at timestamptz not null default now());
create function public.trg_decl_stub() returns trigger language plpgsql as $f$ begin if new.certification_status = 'demandee' and old.certification_status is distinct from 'demandee' then new.certification_requested_at := now(); end if; return new; end $f$;
create trigger decl_stub before update on public.declarations for each row execute function public.trg_decl_stub();
create table public.agents (id uuid primary key, full_name text, role text not null, active boolean not null default true, created_at timestamptz not null default now());
create table public.communes (id text primary key, nom text);
create table public.profiles (id text primary key, full_name text, phone text);
create function public.is_admin() returns boolean language sql stable security definer as $$ select exists (select 1 from public.agents a where a.id = auth.uid() and a.role = 'admin' and a.active) $$;
revoke execute on function public.is_admin() from public, anon; grant execute on function public.is_admin() to authenticated;
create function public.is_agent() returns boolean language sql stable security definer as $$ select exists (select 1 from public.agents a where a.id = auth.uid() and a.active) $$;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
insert into auth.users (id) values ${Object.values(U).map((u) => `('${u}')`).join(', ')};
insert into public.agents (id, role) values ('${U.admin}', 'admin');
-- Adresse administrative d'un point : le banc n'a pas de limites ; tout point tombe à Coleah Domino, commune de Matam.
create function public.fn_resolve_admin_address(p_lng double precision, p_lat double precision) returns table (region_id text, region_nom text, prefecture_id text, prefecture_nom text, commune_id text, commune_nom text, quartier_id text, quartier_nom text, source text)
  language sql stable as $$ select null::text, null::text, null::text, null::text, 'cm-matam', 'Matam', 'qtr-coleah', 'Coleah Domino', 'banc' $$;
insert into public.quartiers (id, nom, centroid) values ('qtr-coleah', 'Coleah Domino', point(-13.676, 9.52));
insert into public.communes (id, nom) values ('cm-matam', 'Matam');
`;

export async function freshDb(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(DECORS);
  await db.exec(readFileSync(new URL('../migrations/2026-10-12_hailandx_commerce.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-13_hailandx_orders_hide_phone.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-13_hailandx_vitrine_visiteurs.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-13_hailandx_phase4.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-13_hailandx_liens_suivis.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-13_hailandx_score_init.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-14_hailandx_litiges.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-15_hailandx_paiement.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-15_hailandx_paiement_remboursements.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-16_hailandx_boutique.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-16_hailandx_variantes.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-16_hailandx_suivi_ventes.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-17_hailandx_complements.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-18_hailandx_preuves.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-19_hailandx_compte.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-19_hailandx_compte_suppression.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-20_hailand_console.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-21_flotte_navigation.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-23_compte_hailand.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-24_flotte_recrutement_certification.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-25_flotte_batiments_exacts.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-26_hailandx_fiche_produit.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-27_hailandx_questions_achats.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-28_hailandx_vendeur_commandes_marketing.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-29_hailandx_vendeur_boutique_clients_equipe.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-30_hailandx_corrections_simulation.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-10-31_hailandpay.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-01_hailandpay_corrections_essai.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-02_chapchappay.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-03_annulation_impayes.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-04_tarifs_livraison.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-05_annulation_tardive.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-06_djomy.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-07_versements.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-08_reclamation_48h.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-09_adresse_designee.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-10_lien_adresse_correction.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-11_adresse_temporaire.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-12_categories_multiples.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-17_montants_annulation_lisibles.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-18_retraits.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-22_creneau_zone_livraison.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-29_missions_jour_livraison.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-11-30_contact_sur_place.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-01_appel_confirmation.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-02_sms_suivi.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-03_incidents_livraison.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-04_sms_remise.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-05_sms_console.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-06_alertes_equipe.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-07_quartier_boutique.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-08_guidage_appel.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-09_releve_livreur.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-10_releve_decision.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-11_mes_adresses.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-12_sms_adresse.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-13_sms_adresse_quartier.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-14_sms_verifier.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-15_garanties.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-16_code_secret.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-17_nouvelle_connexion.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-18_anti_fraude.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-19_une_seule_mission.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-20_reversements_livreur.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-21_sms_nouvelle_mission.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-22_chiffres_justes.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-23_trajets_dernier_km.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-24_comptabilite.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-25_produit_en_une_operation.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-26_vendeur_prevenu.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-27_direction.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-28_poles.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-29_controle.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-30_versement_direct_ferme.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2026-12-31_dossier.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-01_carte_trajets.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-02_chemins_decision.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-03_securite_truncate.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-04_retrait_approbation.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-05_file_a_traiter.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-06_colis_direct.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-07_console_partout.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-08_suivi_temps_reel.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-09_batiments_3d.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-10_lieu_releve.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-11_appartement.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-12_facade_client.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-13_especes_jamais_bloquant.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-14_facade_boutique.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../migrations/2027-01-15_revue_facades.sql', import.meta.url), 'utf8'));
  // Banc : zone de livraison ouverte partout (les décors n'ont pas de commune) ; creneau.test.ts la referme pour l'essayer.
  await db.exec("update public.settings set value = '' where key = 'livraison_communes'");
  // Banc : appel de confirmation coupé (les scénarios préparent les colis aussitôt) ; confirmation.test.ts l'active pour l'essayer.
  await db.exec("update public.settings set value = '0' where key = 'confirmation_appel'");
  return db;
}

/** Exécute `fn` en se faisant passer pour un utilisateur connecté (rôle `authenticated`) ou un visiteur (`anon`). */
export async function as<T>(db: PGlite, who: string | 'anon', fn: () => Promise<T>): Promise<T> {
  if (who === 'anon') {
    await db.exec("set role anon; select set_config('request.jwt.claim.sub', '', false)");
  } else {
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${who}', false)`);
  }
  try {
    return await fn();
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)");
  }
}

/** Le résultat attendu est une erreur : renvoie son message (ou échoue si rien n'a été refusé). */
export async function refused(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return String((e as Error).message);
  }
  throw new Error("l'opération aurait dû être refusée");
}
