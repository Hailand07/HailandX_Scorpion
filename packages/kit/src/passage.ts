import type { SupabaseClient } from '@supabase/supabase-js';
import { ACCOUNT_KEYS } from './account';

/**
 * Compte Hailand unique — passage de session entre applications : **SUPPRIMÉ le 2026-12-14 (§118, faille de sécurité)**. (Solution provisoire tant qu'il n'y a pas de nom de domaine
 * commun, HAILANDX.md §31 phase 3). L'application de départ crée un code à usage unique (2 min, lié à l'application d'arrivée)
 * et l'ajoute à l'adresse (`?passage=…`) ; l'application d'arrivée l'échange, via la fonction serveur `passage`, contre une
 * session neuve du même compte. Sans session au départ, le lien s'ouvre normalement (connexion classique à l'arrivée).
 */
export type AppHailand = 'navigationx' | 'hailandx' | 'vendeur' | 'console' | 'flotte';
export const APP_NOMS: Record<AppHailand, string> = {
  navigationx: 'NavigationX',
  hailandx: 'HailandX',
  vendeur: 'HailandX Vendeur',
  console: 'Hailand Console',
  flotte: 'Hailand Flotte',
};

const PARAM = 'passage';
/** Marque laissée quand un passage a échoué : la page de connexion explique alors pourquoi il faut ressaisir le numéro. */
export const PASSAGE_ECHEC_KEY = 'hx.passage.echec';
/** Dernière activité sur cet appareil (préférence de l'appareil, pas une donnée du compte). */
export const ACTIVITE_KEY = 'hx.activite';
export const INACTIVITE_MAX_MS = 30 * 24 * 3600 * 1000;
/** Clients (HailandX) : connectés des mois, le code n'est redemandé que sur un nouveau téléphone ou après 6 mois sans venir (§94). */
export const INACTIVITE_CLIENT_MS = 180 * 24 * 3600 * 1000;
export const inactiviteMax = (app: AppHailand): number => (app === 'hailandx' ? INACTIVITE_CLIENT_MS : INACTIVITE_MAX_MS);

/** Code de passage présent dans l'adresse, et l'adresse nettoyée (le code ne doit jamais rester dans l'historique). */
export function lirePassage(href: string): { code: string; propre: string } | null {
  const u = new URL(href);
  const code = u.searchParams.get(PARAM);
  if (!code) return null;
  u.searchParams.delete(PARAM);
  return { code, propre: u.pathname + (u.search === '?' ? '' : u.search) + u.hash };
}

/** Ajoute le code de passage à une adresse d'une autre application Hailand. */
export function avecPassage(url: string, code: string): string {
  const u = new URL(url);
  u.searchParams.set(PARAM, code);
  return u.toString();
}

/** Trop longtemps sans ouvrir l'application (30 jours ; 6 mois pour les clients) : il faut se reconnecter. */
export function inactiviteDepassee(derniere: number | null, maintenant: number, max = INACTIVITE_MAX_MS): boolean {
  return derniere !== null && Number.isFinite(derniere) && maintenant - derniere > max;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const store = (): Store | null => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

/**
 * Contrôle d'inactivité au démarrage : au-delà de 30 jours sans activité, la session de cet appareil est fermée (révoquée côté
 * serveur si possible). Sinon la date d'activité est rafraîchie. Renvoie true si la session a été fermée.
 */
export async function controlerInactivite(sb: SupabaseClient, s: Store | null = store(), maintenant = Date.now(), max = INACTIVITE_MAX_MS): Promise<boolean> {
  if (!s) return false;
  let fermee = false;
  try {
    const derniere = Number(s.getItem(ACTIVITE_KEY) ?? NaN);
    if (inactiviteDepassee(Number.isNaN(derniere) ? null : derniere, maintenant, max)) {
      const { data } = await sb.auth.getSession();
      if (data.session) {
        await sb.auth.signOut({ scope: 'local' }).catch(() => undefined);
        ACCOUNT_KEYS.forEach((k) => s.removeItem(k));
        fermee = true;
      }
    }
    s.setItem(ACTIVITE_KEY, String(maintenant));
  } catch { /* stockage indisponible : pas de contrôle */ }
  return fermee;
}

/**
 * À l'arrivée : un ancien code de passage dans l'adresse est **retiré et ignoré** (§118, sécurité, demande du fondateur).
 * Le passage automatique de session est supprimé : une adresse partagée (lien de suivi, boutique…) contenait parfois encore le
 * code, et la personne qui l'ouvrait sur SON téléphone entrait dans le compte de l'expéditeur ; et une session déjà ouverte était
 * remplacée sans prévenir par un autre compte. Désormais : jamais de connexion par une adresse, jamais de session remplacée.
 * Chaque application se connecte par le numéro et le code SMS.
 */
export async function recevoirPassage(_sb: SupabaseClient, _cible: AppHailand, _fonctionUrl: string, _cleAnon: string): Promise<'aucun'> {
  if (typeof window === 'undefined') return 'aucun';
  const p = lirePassage(window.location.href);
  if (p) window.history.replaceState(window.history.state, '', p.propre);
  return 'aucun';
}

/** Le dernier passage reçu a-t-il échoué ? (lu une fois par la page de connexion) */
export function passageEchoue(): boolean {
  try {
    const v = sessionStorage.getItem(PASSAGE_ECHEC_KEY) === '1';
    sessionStorage.removeItem(PASSAGE_ECHEC_KEY);
    return v;
  } catch { return false; }
}

/** Adresse d'une autre application Hailand : toujours l'adresse simple, sans code de connexion (§118). */
export async function adresseAvecSession(_sb: SupabaseClient | null, _cible: AppHailand, url: string): Promise<string> {
  return url;
}
