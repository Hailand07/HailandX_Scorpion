'use client';
import { useEffect, useState } from 'react';
import { browserClient } from './supabase';

const MOTIF: Record<string, string> = {
  non_recu: 'Colis non reçu', ne_fonctionne_pas: 'Il ne fonctionne pas', non_conforme: 'Ce n’est pas ce qui a été commandé', piece_manquante: 'Il manque une pièce',
  endommage: 'Produit abîmé', different: 'Produit différent', autre: 'Autre problème',
};
export const motifLitige = (r: string) => MOTIF[r] ?? r;

/**
 * Preuves d'un litige côte à côte (§93) : la photo prise par le livreur à la remise, et les photos du client, avec l'article
 * concerné. Pour l'équipe (Console) et la boutique (HailandX Vendeur) ; photos privées, liens temporaires.
 */
export function LitigePreuves({ parcelId, disputeId }: { parcelId: string; disputeId: string }) {
  const [livreur, setLivreur] = useState<{ url: string; at: string } | null>(null);
  const [client, setClient] = useState<string[]>([]);
  const [article, setArticle] = useState<string | null>(null);
  useEffect(() => {
    const sb = browserClient(); if (!sb) return;
    void (async () => {
      const [ev, d] = await Promise.all([
        sb.from('delivery_events').select('photo_path,created_at').eq('parcel_id', parcelId).eq('kind', 'remis').not('photo_path', 'is', null).order('id', { ascending: false }).limit(1).maybeSingle(),
        sb.from('disputes').select('photos,order_items(name_snapshot)').eq('id', disputeId).maybeSingle(),
      ]);
      const e = ev.data as { photo_path: string; created_at: string } | null;
      if (e) { const s = await sb.storage.from('hx-preuves').createSignedUrl(e.photo_path, 900); if (s.data?.signedUrl) setLivreur({ url: s.data.signedUrl, at: e.created_at }); }
      const row = d.data as { photos: string[] | null; order_items: { name_snapshot: string } | null } | null;
      setArticle(row?.order_items?.name_snapshot ?? null);
      const urls = await Promise.all((row?.photos ?? []).map(async (p) => (await sb.storage.from('hx-preuves').createSignedUrl(p, 900)).data?.signedUrl ?? null));
      setClient(urls.filter((u): u is string => !!u));
    })();
  }, [parcelId, disputeId]);
  if (!livreur && client.length === 0 && !article) return null;
  const heure = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="flex flex-col gap-2">
      {article && <span className="text-[13px] font-extrabold">Article concerné : {article}</span>}
      <div className="grid grid-cols-2 gap-2">
        <figure className="flex flex-col gap-1.5">
          <figcaption className="text-[12px] font-extrabold text-muted">Livreur, à la remise{livreur ? ` · ${heure(livreur.at)}` : ''}</figcaption>
          {livreur
            ? <a href={livreur.url} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={livreur.url} alt="Photo du produit prise par le livreur à la remise" className="aspect-square w-full rounded-2xl border border-line-soft object-cover" /></a>
            : <span className="flex aspect-square items-center justify-center rounded-2xl border border-dashed border-line text-[12px] font-bold text-muted">Pas de photo</span>}
        </figure>
        <figure className="flex flex-col gap-1.5">
          <figcaption className="text-[12px] font-extrabold text-muted">Client · {client.length} photo{client.length > 1 ? 's' : ''}</figcaption>
          {client.length
            ? <div className={`grid gap-1.5 ${client.length > 1 ? 'grid-cols-2' : ''}`}>{client.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={u} alt={`Photo ${i + 1} du client`} className="aspect-square w-full rounded-2xl border border-line-soft object-cover" /></a>)}</div>
            : <span className="flex aspect-square items-center justify-center rounded-2xl border border-dashed border-line text-[12px] font-bold text-muted">Pas de photo</span>}
        </figure>
      </div>
    </div>
  );
}
