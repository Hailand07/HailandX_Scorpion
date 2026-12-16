'use client';
import { useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { uploadProof } from '@/lib/proof';

/**
 * Photo de la façade de la boutique, prise par le livreur au retrait (§122, demande du fondateur : « là il agit en tant qu'agent
 * Hailand »). Elle est rangée avec l'adresse de la boutique : le vendeur la voit dans ses réglages, le livreur suivant au retrait.
 */
export function FacadeBoutique({ sb, courierId, parcelId, photoEntree, onFini }: { sb: SupabaseClient; courierId: string; parcelId: string; photoEntree: boolean; onFini: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [facade, setFacade] = useState(false);
  useEffect(() => { void sb.rpc('fn_facade_boutique_mission', { p_parcel: parcelId }).then(({ data }) => setFacade(typeof data === 'string' && !!data)); }, [sb, parcelId]);
  const aUneFacade = facade || photoEntree;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  async function envoyer(f: File) {
    setBusy(true); setMsg(null);
    try {
      const chemin = await uploadProof(sb, courierId, parcelId, f, 'boutique-');
      const { error } = await sb.rpc('fn_facade_boutique_livreur', { p_parcel: parcelId, p_photo: chemin });
      if (error) throw new Error('La photo n’a pas pu être enregistrée. Réessayez.');
      setMsg({ ok: true, texte: 'Merci : la façade de la boutique est enregistrée. Les prochains livreurs la verront.' });
      setFacade(true);
      onFini();
    } catch (e) {
      setMsg({ ok: false, texte: e instanceof Error ? e.message : 'La photo n’a pas pu être envoyée.' });
    } finally { setBusy(false); }
  }
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={busy} onClick={() => input.current?.click()}
        className={`flex h-[50px] items-center justify-center gap-2 rounded-2xl text-[14.5px] font-extrabold disabled:opacity-50 ${aUneFacade ? 'border border-night-line text-night-text' : 'border border-lime/50 bg-lime/10 text-lime'}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
        {busy ? 'Envoi…' : aUneFacade ? 'Mettre à jour la photo de la façade' : 'Photographier la façade de la boutique'}
      </button>
      {!aUneFacade && !msg && <p className="text-center text-[12.5px] font-semibold text-night-muted">Pas encore de photo de cette boutique : depuis la rue, avec l’enseigne et l’entrée.</p>}
      {msg && <p role="status" className={`rounded-2xl px-3.5 py-2.5 text-[13px] font-bold ${msg.ok ? 'bg-lime/10 text-lime' : 'bg-[#3a2f12] text-amber'}`}>{msg.texte}</p>}
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void envoyer(f); }} />
    </div>
  );
}
