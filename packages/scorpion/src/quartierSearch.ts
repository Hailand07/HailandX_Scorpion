import type { SupabaseClient } from '@supabase/supabase-js';
import { bbox as turfBbox } from '@turf/turf';

/**
 * Recherche d'un quartier par son nom, avec ses limites (flux client cible, `HAILANDX.md` §69) : le client qui place son adresse
 * sur la carte sans y être trouve d'abord son quartier, voit ses limites, puis cherche sa maison dedans (comme dans HailandMap).
 * Lecture seule de `quartiers` (table partagée, lisible sans compte).
 */
export interface QuartierHit {
  id: string;
  nom: string;
  commune: string | null;
  geom: GeoJSON.Geometry;
  bbox: [number, number, number, number];
}

interface Row { id: string; nom: string; geom: GeoJSON.Geometry | null; communes: { nom: string } | { nom: string }[] | null }

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Ordre des résultats : nom exact, puis commençant par la saisie, puis le reste ; à égalité, par nom. */
export function rankQuartiers<T extends { nom: string }>(rows: T[], query: string): T[] {
  const q = fold(query);
  const score = (n: string) => (fold(n) === q ? 0 : fold(n).startsWith(q) ? 1 : 2);
  return [...rows].sort((a, b) => score(a.nom) - score(b.nom) || a.nom.localeCompare(b.nom, 'fr'));
}

export async function searchQuartiers(sb: SupabaseClient, query: string, limit = 8): Promise<QuartierHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const { data, error } = await sb.from('quartiers').select('id,nom,geom,communes(nom)').ilike('nom', `%${q.replace(/[%_]/g, '')}%`).limit(20);
  if (error || !data) return [];
  const hits = (data as unknown as Row[]).flatMap((r) => {
    if (!r.geom) return [];
    const c = Array.isArray(r.communes) ? r.communes[0] : r.communes;
    const b = turfBbox({ type: 'Feature', properties: {}, geometry: r.geom }) as number[];
    return [{ id: r.id, nom: r.nom, commune: c?.nom ?? null, geom: r.geom, bbox: [b[0]!, b[1]!, b[2]!, b[3]!] as [number, number, number, number] }];
  });
  return rankQuartiers(hits, q).slice(0, limit);
}
