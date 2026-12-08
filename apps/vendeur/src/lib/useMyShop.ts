'use client';
import { useCallback, useEffect, useState } from 'react';
import { browserClient, etatDe, useSession } from '@hailandx/kit';

export interface MyShop {
  id: string; slug: string; name: string; tagline: string | null; status: string; declaration_id: string | null; category_id: string | null;
  /** Toutes les catégories de la boutique (§54), la principale en premier. Vide avant la migration 2026-11-12. */
  category_ids?: string[]; logo_path: string | null; cover_path: string | null; whatsapp: string | null;
  /** Boutique en ligne (HAILANDX.md §37) : horaires par jour, congés, politique d'échange. */
  hours: Record<string, [string, string] | null> | null; vacation_until: string | null; vacation_note: string | null; policy: string | null;
  /** Rôle du compte connecté : le propriétaire voit tout ; un employé ne voit ni l'argent, ni les réglages, ni l'équipe. */
  role: 'proprietaire' | 'employe';
}
export interface MyDecl { id: string; declared_label: string | null; hailand_code: string | null; detected_level: number; certification_status: string | null; level: number; quartier_nom?: string | null; commune_nom?: string | null }

/** Demande de certification de la boutique, vue de la console : à vérifier par l'équipe, transmise à HailandMap ou refusée (avec motif). */
export interface MyCert { declaration_id: string; status: 'a_verifier' | 'transmise' | 'refusee'; console_note: string | null }

/** Le code Hailand d'abord : le libellé enregistré (« Travail ») ne dit rien au vendeur. */
/** Nom affiché d'une adresse (§63) : « Kipé · Ratoma — GN-CKY-… » ; le quartier d'abord, le code Hailand ensuite. */
export const declLabel = (d: Pick<MyDecl, 'declared_label' | 'hailand_code'> & Partial<Pick<MyDecl, 'quartier_nom' | 'commune_nom'>>) => {
  const lieu = [d.quartier_nom, d.commune_nom].filter(Boolean).join(' · ');
  return [lieu, d.hailand_code].filter(Boolean).join(' — ') || d.declared_label || 'Mon adresse';
};

/**
 * Boutique du compte connecté et ses adresses (avec leur niveau réel, 3 = certifié par Hailand).
 * `state` : 'chargement', 'visiteur' (pas connecté), 'pret', ou 'hors_ligne' / 'erreur' (lot V1 : la boutique n'a pas pu être lue ;
 * on ne montre jamais « Ouvrez votre boutique » à un vendeur dont la lecture a échoué).
 */
const SHOP_COLS = 'id,slug,name,tagline,status,declaration_id,category_id,logo_path,cover_path,whatsapp,hours,vacation_until,vacation_note,policy';
/** Boutique dont le compte est membre (propriétaire d'abord). Avec `category_ids` quand la colonne existe (migration 2026-11-12). */
async function shopOf(sb: NonNullable<ReturnType<typeof browserClient>>, uid: string) {
  const q = (cols: string) => sb.from('shop_members').select(`role,shops(${cols})`).eq('user_id', uid).order('role', { ascending: false }).limit(1).maybeSingle();
  const r = await q(`${SHOP_COLS},category_ids`);
  return r.error && /category_ids/.test(r.error.message) ? q(SHOP_COLS) : r;
}

export function useMyShop() {
  const session = useSession();
  const uid = session?.user.id;
  const [shop, setShop] = useState<MyShop | null>(null);
  const [decls, setDecls] = useState<MyDecl[]>([]);
  const [certs, setCerts] = useState<MyCert[]>([]);
  const [ready, setReady] = useState(false);
  const [echec, setEchec] = useState<'hors_ligne' | 'erreur' | null>(null);

  const reload = useCallback(async () => {
    const sb = browserClient();
    if (!sb || !uid) return;
    const [s, d] = await Promise.all([
      // Boutique dont le compte est membre (propriétaire d'abord, sinon employé).
      shopOf(sb, uid),
      sb.from('declarations').select('id,declared_label,hailand_code,detected_level,certification_status,quartiers(nom),communes(nom)').eq('user_id', uid).order('created_at', { ascending: false }),
    ]);
    // Lot V1 : une lecture ratée garde la dernière boutique reçue et le dit, au lieu de faire croire qu'il n'y a pas de boutique.
    const e = s.error ?? d.error;
    if (e) { setEchec(etatDe(e) === 'hors_ligne' ? 'hors_ligne' : 'erreur'); return; }
    setEchec(null);
    const list = ((d.data as unknown as (Omit<MyDecl, 'level' | 'quartier_nom' | 'commune_nom'> & { quartiers?: { nom: string } | null; communes?: { nom: string } | null })[]) ?? [])
      .map(({ quartiers, communes, ...x }) => ({ ...x, quartier_nom: quartiers?.nom ?? null, commune_nom: communes?.nom ?? null }));
    const withLevel = await Promise.all(list.map(async (x) => {
      const r = await sb.rpc('fn_declaration_level', { p_declaration: x.id });
      return { ...x, level: typeof r.data === 'number' ? r.data : x.detected_level };
    }));
    const m = s.data as unknown as { role: MyShop['role']; shops: Omit<MyShop, 'role'> | null } | null;
    const myShop: MyShop | null = m?.shops ? { ...m.shops, role: m.role } : null;
    const c = myShop ? await sb.from('certification_priorities').select('declaration_id,status,console_note').eq('shop_id', myShop.id) : null;
    setCerts((c?.data as MyCert[] | null) ?? []);
    setShop(myShop);
    setDecls(withLevel);
    setReady(true);
  }, [uid]);

  useEffect(() => { if (uid) void reload(); }, [uid, reload]);

  const state: 'chargement' | 'visiteur' | 'pret' | 'hors_ligne' | 'erreur' = session === null || (session !== undefined && !browserClient()) ? 'visiteur' : ready ? 'pret' : echec ?? 'chargement';
  const decl = decls.find((x) => x.id === shop?.declaration_id) ?? null;
  const cert = certs.find((x) => x.declaration_id === decl?.id) ?? null;
  return { state, session, uid, shop, decls, decl, cert, reload, echec };
}
