import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { controlerInactivite, inactiviteMax, recevoirPassage, type AppHailand } from './passage';
import { signalerConnexion } from './appareil';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** La base est-elle configurée ? Sinon l'application montre les données d'exemple. */
export const hasBase = Boolean(URL_ && KEY);

/** Client « visiteur » côté serveur : lecture de la vitrine publique, aucune session conservée. */
export function serverClient(): SupabaseClient | null {
  if (!URL_ || !KEY) return null;
  return createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

let browser: SupabaseClient | null = null;

/** Client navigateur : garde la session du compte connecté (téléphone + code). */
export function browserClient(): SupabaseClient | null {
  if (!URL_ || !KEY) return null;
  if (!browser) {
    browser = createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
    // §94 : téléphone nouveau → SMS « Nouvelle connexion » (vendeurs, livreurs, équipe) ; Journal pour l'équipe. Pas pour les clients.
    if (typeof window !== 'undefined' && ['vendeur', 'flotte', 'console'].includes(APP_COURANTE)) {
      const sb = browser;
      sb.auth.onAuthStateChange((ev, s) => {
        const u = s?.user;
        if (u && !u.is_anonymous && (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION')) setTimeout(() => { void signalerConnexion(sb, APP_COURANTE, u.id); }, 0);
      });
    }
  }
  return browser;
}

/** Application en cours (fixée dans next.config.ts de chaque application : NEXT_PUBLIC_HAILAND_APP). */
export const APP_COURANTE = (process.env.NEXT_PUBLIC_HAILAND_APP ?? 'hailandx') as AppHailand;

let pret: Promise<void> | null = null;
/**
 * Session prête à être lue (une fois par chargement de page) : code de passage reçu d'une autre application Hailand échangé
 * contre une session, puis contrôle de l'inactivité (30 jours ; 6 mois pour les clients de HailandX). Toute lecture de la session attend cette étape.
 */
export function sessionPrete(): Promise<void> {
  const sb = browserClient();
  if (!sb || !URL_ || !KEY || typeof window === 'undefined') return Promise.resolve();
  pret ??= (async () => {
    await recevoirPassage(sb, APP_COURANTE, `${URL_}/functions/v1/passage`, KEY);
    await controlerInactivite(sb, undefined, undefined, inactiviteMax(APP_COURANTE));
  })().catch(() => undefined);
  return pret;
}
