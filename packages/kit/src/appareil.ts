import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Téléphone connu (HAILANDX.md §94, SMS « Nouvelle connexion ») : un identifiant tiré au hasard, gardé dans ce navigateur (il ne dit
 * rien du téléphone). Après chaque connexion, la base le reçoit une fois par session : un téléphone nouveau pour un vendeur, un
 * livreur ou l'équipe déclenche le SMS « Nouvelle connexion » ; les connexions de l'équipe sont inscrites au Journal.
 */
export const APPAREIL_KEY = 'hx.appareil';
const SIGNALE_KEY = 'hx.appareil.signale';

export function idAppareil(): string | null {
  try {
    let id = localStorage.getItem(APPAREIL_KEY);
    if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) {
      const b = new Uint8Array(18);
      crypto.getRandomValues(b);
      id = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem(APPAREIL_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** À appeler quand une session existe : une seule fois par compte et par onglet. Ne bloque jamais rien. */
export async function signalerConnexion(sb: SupabaseClient, application: string, userId: string): Promise<void> {
  try {
    if (sessionStorage.getItem(SIGNALE_KEY) === userId) return;
    const id = idAppareil();
    if (!id) return;
    const { error } = await sb.rpc('fn_connexion_appareil', { p_appareil: id, p_application: application });
    if (!error) sessionStorage.setItem(SIGNALE_KEY, userId);
  } catch { /* hors ligne ou base pas prête : on réessaiera à la prochaine session */ }
}
