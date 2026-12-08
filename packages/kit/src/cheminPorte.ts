import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Dernier kilomètre (HAILANDX.md §104.6, lot DK3) : le chemin certifié dans HailandMap entre la fin de la route et la porte du
 * client, relu pour la livraison suivante. Flotte et le suivi du client dessinent l'itinéraire de la route, puis ce chemin en
 * pointillé jusqu'à la porte. Aucun chemin (ou porte au bord de la route) : rien à ajouter.
 */
export interface CheminPorte { points: [number, number][]; longueur_m: number; passages: number; certifie_le: string }

export async function lireCheminPorte(sb: SupabaseClient, parcel: string): Promise<CheminPorte | null> {
  const { data, error } = await sb.rpc('fn_chemin_porte', { p_parcel: parcel });
  if (error || !data) return null;
  const c = data as CheminPorte;
  return Array.isArray(c.points) && c.points.length >= 2 ? c : null;
}

const distanceM = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180;
  const h = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

/**
 * Tracé à dessiner en pointillé : depuis la fin de l'itinéraire (si elle est à moins de 150 m du début du chemin, on les raccorde),
 * puis le chemin certifié jusqu'à la porte. Itinéraire absent ou loin : le chemin seul.
 */
export function ligneJusquaPorte(finRoute: [number, number] | null | undefined, chemin: CheminPorte | null): [number, number][] {
  if (!chemin) return [];
  const debut = chemin.points[0]!;
  return finRoute && distanceM(finRoute, debut) <= 150 ? [finRoute, ...chemin.points] : chemin.points.slice();
}

/** Texte court pour le livreur ou le client : « Chemin Hailand jusqu'à la porte · 47 m · vérifié 3 fois ». */
export const texteCheminPorte = (c: CheminPorte) => `Chemin Hailand jusqu’à la porte · ${Math.round(c.longueur_m)} m${c.passages > 1 ? ` · vérifié ${c.passages} fois` : ''}`;
