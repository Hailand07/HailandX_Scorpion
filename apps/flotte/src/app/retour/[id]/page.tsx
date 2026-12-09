'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { formatGnf } from '@hailandx/commerce';
import { shrinkImage } from '@hailandx/kit';
import { browserClient } from '@/lib/supabase';
import { useGeo } from '@/lib/useGeo';
import { CarteTrajet } from '@/components/CarteTrajet';
import { CameraPhoto } from '@/components/CameraPhoto';

/**
 * Mission « Retour » (HAILANDX.md §95) : l'équipe a donné raison au client ; le livreur récupère le produit chez lui (vérification et
 * photo obligatoire), puis le rapporte à la boutique, qui confirme la réception (le client est alors remboursé, la course payée).
 * Si le client ne rend pas le produit : « Le client n'a pas rendu le produit » (pas de remboursement ; course payée par Hailand).
 */
interface Arret { phone: string | null; lat: number | null; lng: number | null; quartier: string | null; code: string | null; name?: string; landmark?: string | null }
interface Detail { id: string; statut: 'accepte' | 'en_route'; frais_gnf: number; parcel_id: string; produit: string | null; motif: string; client: Arret; boutique: Arret }

const itineraire = (a: Arret) => (a.lat !== null && a.lng !== null ? `https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}` : null);

export default function RetourPage() {
  const { id } = useParams<{ id: string }>();
  const sb = browserClient();
  const [d, setD] = useState<Detail | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [nonRendu, setNonRendu] = useState(false);
  const [note, setNote] = useState('');
  // §111 : photo prise dans Flotte (l'application d'appareil photo faisait recharger la page).
  const [camera, setCamera] = useState(false);
  // Lot L5 : carte du trajet vers l'arrêt en cours (chez le client, puis la boutique).
  const { fix } = useGeo(true);
  const load = useCallback(async () => {
    if (!sb) return;
    const { data } = await sb.rpc('fn_retour_detail', { p_retour: id });
    setD((data as Detail | null) ?? null);
  }, [sb, id]);
  useEffect(() => { void load(); }, [load]);

  async function photo(f: File | undefined) {
    if (!f || !sb || !d) return;
    setBusy(true); setMsg(null);
    try {
      const { data: s } = await sb.auth.getSession();
      const chemin = `${s.session?.user.id}/${d.parcel_id}/retour-${Date.now()}.jpg`;
      const up = await sb.storage.from('hx-preuves').upload(chemin, await shrinkImage(f), { contentType: 'image/jpeg', cacheControl: '3600' });
      if (up.error) throw new Error('La photo n’a pas pu être envoyée. Réessayez.');
      const { error } = await sb.rpc('fn_retour_recupere', { p_retour: d.id, p_photo: chemin });
      if (error) throw new Error(error.message.replace(/^.*?:\s*/, ''));
      await load();
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  async function pasRendu() {
    if (!sb || !d) return;
    setBusy(true);
    const { error } = await sb.rpc('fn_retour_non_rendu', { p_retour: d.id, p_note: note.trim() || null });
    setBusy(false);
    if (error) return setMsg(error.message.replace(/^.*?:\s*/, ''));
    setD(null); setMsg('C’est noté : l’équipe Hailand est prévenue. Votre course vous est payée.');
  }

  if (d === undefined) return <main className="min-h-dvh bg-night" />;
  if (d === null) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-night px-5 pt-6 text-night-text">
        <p className="rounded-[18px] bg-night-card px-4 py-3.5 text-[15px] font-semibold">{msg ?? 'Ce retour n’est plus à faire.'}</p>
        <Link href="/retours" className="flex h-[54px] items-center justify-center rounded-[18px] bg-lime text-[16px] font-extrabold text-ink">Voir les retours</Link>
      </main>
    );
  }
  const chezClient = d.statut === 'accepte';
  const arret = (n: number, titre: string, a: Arret, actif: boolean) => (
    <div className="flex items-start gap-3">
      <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${actif ? 'bg-lime' : 'border-2 border-night-muted'}`} />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <b className="text-[16px]">{n}. {titre}</b>
        <span className="text-[14px] text-night-muted">{[a.name, a.quartier, a.code].filter(Boolean).join(' · ')}</span>
        {a.landmark && <span className="text-[13px] text-night-muted">Repère : {a.landmark}</span>}
        {actif && (
          <span className="flex gap-2 pt-1">
            {itineraire(a) && <a href={itineraire(a)!} target="_blank" rel="noreferrer" className="flex h-10 flex-1 items-center justify-center rounded-xl border border-night-line text-[13.5px] font-extrabold">Itinéraire</a>}
            {a.phone && <a href={`tel:${a.phone.replace(/\s/g, '')}`} className="flex h-10 flex-1 items-center justify-center rounded-xl border border-night-line text-[13.5px] font-extrabold">Appeler</a>}
          </span>
        )}
      </span>
    </div>
  );
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-night px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 text-night-text">
      <div className="flex items-center justify-between">
        <Link href="/retours" className="text-[15px] font-bold text-night-muted">‹ Retours</Link>
        <span className="rounded-full bg-[#3a2a12] px-3 py-1 text-[12.5px] font-extrabold text-amber">Retour</span>
      </div>
      {(() => { const a = chezClient ? d.client : d.boutique; return <CarteTrajet me={fix ? [fix.lng, fix.lat] : null} cible={a.lat !== null && a.lng !== null ? [a.lng, a.lat] : null} lettre={chezClient ? 'D' : 'R'} nom={chezClient ? 'chez le client' : d.boutique.name ?? 'la boutique'} />; })()}
      <section className="flex flex-col gap-4 rounded-[24px] bg-night-card p-5">
        {arret(1, 'Chez le client', d.client, chezClient)}
        {arret(2, 'À la boutique', { ...d.boutique }, !chezClient)}
        <div className="flex flex-col rounded-[18px] bg-night px-3.5 py-3"><b className="text-[15px]">{d.produit ?? 'Produit'}</b><span className="text-[13px] text-night-muted">Avec sa boîte et ses accessoires</span></div>
        <div className="flex items-center justify-between text-[14px]"><span className="text-night-muted">Gain de la course</span><b className="font-display text-[20px] text-lime">{formatGnf(d.frais_gnf)}</b></div>
      </section>
      <p className="rounded-[18px] bg-night-card px-4 py-3.5 text-[14px] font-semibold text-night-muted">
        {chezClient ? 'Chez le client : vérifiez que c’est bien ce produit, prenez-le en photo, puis rapportez-le à la boutique.' : 'Remettez le produit à la boutique : elle confirme la réception dans son application, puis le client est remboursé et votre course payée.'}
      </p>
      {msg && <p role="alert" className="rounded-[18px] bg-[#3a1a1a] px-4 py-3 text-[14px] font-semibold text-[#ffd9d2]">{msg}</p>}
      {chezClient && (
        <div className="mt-auto flex flex-col gap-2">
          {camera && <CameraPhoto titre="Photo du produit récupéré" onFermer={() => setCamera(false)} onPhoto={(f) => { setCamera(false); void photo(f); }} />}
          <button type="button" disabled={busy} onClick={() => setCamera(true)} className="flex h-[58px] items-center justify-center gap-2 rounded-[20px] bg-lime text-[17px] font-extrabold text-ink disabled:opacity-50">{busy ? 'Envoi…' : 'Produit récupéré (photo)'}</button>
          {nonRendu ? (
            <div className="flex flex-col gap-2 rounded-[18px] bg-night-card p-3">
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Ce qui s’est passé (facultatif)" className="h-11 rounded-xl border border-night-line bg-night px-3 text-[15px] outline-none" />
              <button type="button" disabled={busy} onClick={() => void pasRendu()} className="h-11 rounded-xl bg-[#ffd9d2] text-[14px] font-extrabold text-[#3a1a1a]">Confirmer : le client n’a pas rendu le produit</button>
            </div>
          ) : <button type="button" onClick={() => setNonRendu(true)} className="h-11 text-[14.5px] font-bold text-night-muted">Le client n’a pas rendu le produit</button>}
        </div>
      )}
    </main>
  );
}
