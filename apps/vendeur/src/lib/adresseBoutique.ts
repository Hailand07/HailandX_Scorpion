'use client';
import { useCallback, useEffect, useState } from 'react';
import { browserClient, mediaUrl, type AdresseDetail } from '@hailandx/kit';

/** Adresse de la boutique en détail (§122) : la même carte que les adresses des clients, avec le droit d'ajouter la façade. */
export interface AdresseBoutiqueVue extends AdresseDetail { proprietaire: boolean; facade_stockage: 'preuves' | 'media' | null }

/** `null` pendant le chargement ou sans adresse ; `relire` après une photo ou un signalement. */
export function useAdresseBoutique(shopId: string, declarationId: string | null) {
  const [a, setA] = useState<AdresseBoutiqueVue | null>(null);
  const [tour, setTour] = useState(0);
  const relire = useCallback(() => setTour((t) => t + 1), []);
  useEffect(() => {
    const sb = browserClient();
    if (!sb || !declarationId) { setA(null); return; }
    let live = true;
    void sb.rpc('fn_adresse_boutique', { p_shop: shopId }).then(async ({ data, error }) => {
      if (!live || error || !data) return;
      const r = { ...(data as Omit<AdresseBoutiqueVue, 'facade'>), facade: null as string | null };
      setA(r);
      if (!r.facade_photo) return;
      const facade = r.facade_stockage === 'media' ? mediaUrl(r.facade_photo)
        : (await sb.storage.from('hx-preuves').createSignedUrl(r.facade_photo, 3600)).data?.signedUrl ?? null;
      if (live) setA({ ...r, facade });
    });
    return () => { live = false; };
  }, [shopId, declarationId, tour]);
  return { adresse: a, relire };
}
