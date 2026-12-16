'use client';
import { useEffect, useState } from 'react';
import { browserClient, useSession } from '@hailandx/kit';

/**
 * Adresses du compte pour « Livraison » et « Mes adresses » (§89) : `fn_mes_adresses` (§85 : quartier, commune, Hailand Code,
 * niveau, position, photo de façade du relevé approuvé, contour du bâtiment §107) + lien temporaire vers la façade (stockage privé `hx-preuves`).
 * L'« adresse de livraison actuelle » est retenue sur le téléphone (`hx.adresse-livraison`) : toujours montrée en premier.
 */
export interface AdresseVue {
  id: string; quartier: string | null; commune: string | null; hailand_code: string | null; level: number | null;
  lat: number; lng: number; facade_photo: string | null; facade: string | null;
  /** §120 : qui a pris la façade (livreur ou client), son état (en vérification ou vérifiée) et sa date. */
  facade_source?: 'livreur' | 'client' | null; facade_statut?: 'verification' | 'verifiee' | null; facade_date?: string | null;
  /** §107 : contour du bâtiment (avec son nombre d'étages), pour la vue « Bâtiment 3D » ; absent au niveau 1. */
  contour?: { type: string; coordinates?: unknown; niveaux?: number } | null;
}

const ACTUELLE = 'hx.adresse-livraison';
/** Événement qui fait relire les adresses (après l'envoi d'une photo de façade ou un signalement, §120). */
export const RELIRE_ADRESSES = 'hx:mes-adresses';
export const relireAdresses = () => { try { window.dispatchEvent(new Event(RELIRE_ADRESSES)); } catch { /* sans effet */ } };

export function lireActuelle(): string | null {
  try { return localStorage.getItem(ACTUELLE); } catch { return null; }
}
export function garderActuelle(id: string) {
  try { localStorage.setItem(ACTUELLE, id); } catch { /* stockage refusé : la plus récente reste en premier */ }
}

/** L'adresse actuelle d'abord (sinon la plus récente), puis les autres dans l'ordre. */
export function ordonner(list: AdresseVue[], actuelle: string | null): AdresseVue[] {
  const i = list.findIndex((a) => a.id === actuelle);
  return i <= 0 ? list : [list[i]!, ...list.slice(0, i), ...list.slice(i + 1)];
}

/** Liste des adresses (null pendant le chargement ; [] sans connexion ou sans adresse). */
export function useMesAdresses(): AdresseVue[] | null {
  const session = useSession();
  const [list, setList] = useState<AdresseVue[] | null>(null);
  const [tour, setTour] = useState(0);
  useEffect(() => {
    const relire = () => setTour((t) => t + 1);
    window.addEventListener(RELIRE_ADRESSES, relire);
    return () => window.removeEventListener(RELIRE_ADRESSES, relire);
  }, []);
  useEffect(() => {
    const sb = browserClient();
    if (session === null) { setList([]); return; }
    if (!sb || !session) return;
    let live = true;
    void sb.rpc('fn_mes_adresses').then(async ({ data }) => {
      const rows = ((data as Omit<AdresseVue, 'facade'>[] | null) ?? []).map((a) => ({ ...a, facade: null as string | null }));
      if (live) setList(rows);
      const signees = await Promise.all(rows.map(async (a) => {
        if (!a.facade_photo) return a;
        const r = await sb.storage.from('hx-preuves').createSignedUrl(a.facade_photo, 3600);
        return { ...a, facade: r.data?.signedUrl ?? null };
      }));
      if (live) setList(signees);
    });
    return () => { live = false; };
  }, [session, tour]);
  return list;
}
