'use client';
import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { formatGnPhone } from '@hailandx/commerce';
import { relancerSms } from '@hailandx/kit';
import { uploadProof } from '@/lib/proof';
import { CameraPhoto } from './CameraPhoto';
import { telHref } from '@/lib/device';
import { CTA, GHOST } from './Frame';
import { Ico } from './Icons';

/** Attente avant de pouvoir rapporter le colis d'un client absent (réglage `absent_attente_min` de la base, 10 min par défaut). */
export const ATTENTE_MIN = 10;
const REFUS = ['Ne veut plus du colis', 'Ne correspond pas à la commande', 'Ne peut pas payer', 'Autre motif'];
const errText = (e: { message: string }) => e.message.replace(/^[^:]{0,60}:\s*/, '');
const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

interface Props {
  sb: SupabaseClient; parcelId: string; courierId: string; shopName: string;
  buyerPhone: string | null; contactPhone: string | null;
  /** Envoie la dernière position juste avant (la base vérifie que le livreur est à l'adresse). */
  ping: () => Promise<void>;
  /** Colis annulé : à rapporter à la boutique. */
  onDone: (text: string) => void;
}

/**
 * Incidents à la porte (lot F, `HAILANDX.md` §73) : le livreur termine seul une course qui ne se passe pas bien.
 * - Client absent : l'attente est lancée (client prévenu par notification et SMS), compte à rebours de 10 min, appels à portée,
 *   puis « Rapporter le colis à la boutique ».
 * - Colis refusé ou abîmé : motif + photo, puis retour à la boutique.
 */
export function Incident({ sb, parcelId, courierId, shopName, buyerPhone, contactPhone, ping, onDone }: Props) {
  const [view, setView] = useState<'menu' | 'absent' | 'refus'>('menu');
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [kind, setKind] = useState<'refuse' | 'abime'>('refuse');
  const [motif, setMotif] = useState(REFUS[0]!);
  const [note, setNote] = useState('');
  const [shot, setShot] = useState<File | null>(null);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Attente déjà lancée (rechargement de la page) : on reprend le compte à rebours. Colonne lue à part (§56).
  useEffect(() => {
    void sb.from('parcels').select('absent_started_at').eq('id', parcelId).maybeSingle().then(({ data }) => { const t = (data as { absent_started_at: string | null } | null)?.absent_started_at; if (t) { setSince(new Date(t).getTime()); setView('absent'); } });
  }, [sb, parcelId]);
  useEffect(() => { if (since === null) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [since]);

  const left = since === null ? null : since + ATTENTE_MIN * 60_000 - now;
  const buyerTel = telHref(buyerPhone);
  const contactTel = telHref(contactPhone);
  const calls = (
    <div className="flex flex-col gap-2">
      {buyerTel && <a href={buyerTel} className={GHOST}>{Ico.phone(18)}Appeler le client · {formatGnPhone(buyerTel.slice(4))}</a>}
      {contactTel && <a href={contactTel} className={GHOST}>{Ico.phone(18)}Personne sur place · {formatGnPhone(contactPhone!)}</a>}
    </div>
  );

  async function startAbsent() {
    setErr(null); setBusy(true);
    await ping();
    const { data, error } = await sb.rpc('fn_courier_absent_start', { p_parcel: parcelId });
    setBusy(false);
    if (error) return setErr(/fn_courier_absent_start/.test(error.message) ? 'Fonction pas encore disponible : appelez l’équipe Hailand.' : errText(error));
    relancerSms(true); // SMS « le livreur est devant chez vous » (§73)
    setSince(new Date(data as string).getTime()); setNow(Date.now()); setView('absent');
  }
  async function send(k: 'absent' | 'refuse' | 'abime') {
    setErr(null); setBusy(true);
    await ping();
    let photo: string | null = null;
    if (k !== 'absent') {
      try { photo = await uploadProof(sb, courierId, parcelId, shot!); }
      catch (e) { setBusy(false); return setErr(e instanceof Error ? e.message : 'Photo non envoyée.'); }
    }
    const text = k === 'absent' ? 'Client absent' : k === 'refuse' ? (motif === 'Autre motif' ? note : `${motif}${note ? ` : ${note}` : ''}`) : note;
    const { error } = await sb.rpc('fn_courier_incident', { p_parcel: parcelId, p_kind: k, p_note: k === 'absent' ? null : text, p_photo: photo });
    setBusy(false);
    if (error) return setErr(errText(error));
    onDone(k === 'abime' ? `Colis abîmé signalé : rapportez-le à ${shopName}. L’équipe Hailand est prévenue.` : `Rapportez le colis à ${shopName}, puis touchez « Rendu à la boutique ».`);
  }

  const Err = err && <p role="alert" className="rounded-2xl bg-[#3a1a1a] px-4 py-3 text-[13.5px] font-semibold text-[#ffb4a8]">{err}</p>;

  if (view === 'menu') {
    return (
      <div className="flex flex-col gap-2 border-t border-night-line pt-3.5">
        <span className="text-[12.5px] font-extrabold tracking-[0.04em] text-night-muted">UN PROBLÈME À LA PORTE ?</span>
        {Err}
        <button type="button" disabled={busy} onClick={startAbsent} className={GHOST}>Le client est absent</button>
        <button type="button" disabled={busy} onClick={() => { setErr(null); setView('refus'); }} className={GHOST}>Colis refusé ou abîmé</button>
      </div>
    );
  }

  if (view === 'absent') {
    const ready = left !== null && left <= 0;
    return (
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#4a3f17] bg-[#2a2412] p-3.5">
        <span className="text-[12.5px] font-extrabold tracking-[0.04em] text-[#f3dc8a]">CLIENT ABSENT</span>
        <span className="font-display text-[34px] font-semibold leading-none tabular-nums text-[#f3dc8a]" role="timer" aria-live="off">{ready ? 'Attente terminée' : mmss(left ?? 0)}</span>
        <p className="text-[13px] font-semibold leading-snug text-[#f3dc8a]/90">{ready ? 'Vous avez attendu ' + ATTENTE_MIN + ' minutes. Si le client n’est toujours pas là, rapportez le colis : votre déplacement est payé.' : 'Le client a été prévenu par notification et par SMS. Restez à l’adresse et appelez-le.'}</p>
        {calls}
        {Err}
        <button type="button" disabled={busy || !ready} onClick={() => send('absent')} className={CTA}>{busy ? 'Envoi…' : ready ? 'Rapporter le colis à la boutique' : 'Rapporter le colis (après l’attente)'}</button>
        <p className="text-center text-[12px] font-semibold text-[#f3dc8a]/80">Le client arrive ? Saisissez simplement son code ci-dessus.</p>
      </div>
    );
  }

  const noteOk = kind === 'refuse' ? motif !== 'Autre motif' || note.trim().length >= 3 : note.trim().length >= 3;
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-night-line bg-night p-3.5">
      <div className="flex items-center justify-between"><span className="text-[12.5px] font-extrabold tracking-[0.04em] text-night-muted">COLIS REFUSÉ OU ABÎMÉ</span><button type="button" onClick={() => setView('menu')} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center text-night-muted">{Ico.close(18)}</button></div>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Ce qui se passe">
        {([['refuse', 'Le client refuse'], ['abime', 'Le colis est abîmé']] as const).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`h-12 rounded-2xl border text-[13.5px] font-extrabold ${kind === k ? 'border-lime text-lime' : 'border-night-line'}`}>{l}</button>
        ))}
      </div>
      {kind === 'refuse' && (
        <div className="flex flex-wrap gap-2">
          {REFUS.map((m) => <button key={m} type="button" onClick={() => setMotif(m)} aria-pressed={motif === m} className={`rounded-full border px-3 py-2 text-[12.5px] font-bold ${motif === m ? 'border-lime bg-lime/10 text-lime' : 'border-night-line'}`}>{m}</button>)}
        </div>
      )}
      <label className="flex flex-col gap-1.5 text-[13px] font-extrabold">
        {kind === 'abime' ? 'Ce qui est abîmé' : motif === 'Autre motif' ? 'Motif du refus' : 'Précision (facultatif)'}
        <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} rows={2} placeholder={kind === 'abime' ? 'Ex. : carton écrasé, bouteille cassée' : 'Ex. : la taille ne convient pas'}
          className="rounded-2xl border border-night-line bg-night-card px-3.5 py-2.5 text-[14px] font-semibold outline-none focus:border-lime" />
      </label>
      {/* §111 : photo prise dans Flotte (l'application d'appareil photo faisait recharger la page). */}
      <button type="button" onClick={() => setCamera(true)} className={`${GHOST} ${shot ? 'border-lime text-lime' : ''}`}>
        {Ico.camera(20)}{shot ? 'Photo prise · la reprendre' : 'Photo du colis'}
      </button>
      {camera && <CameraPhoto titre="Photo du colis" onFermer={() => setCamera(false)} onPhoto={(f) => { setCamera(false); setShot(f); }} />}
      {Err}
      <button type="button" disabled={busy || !noteOk || !shot} onClick={() => send(kind)} className={CTA}>{busy ? 'Envoi…' : !noteOk ? 'Indiquez le motif' : !shot ? 'Prenez la photo' : 'Rapporter le colis à la boutique'}</button>
      <p className="text-center text-[12px] font-semibold text-night-muted">{kind === 'abime' ? 'Le client est remboursé en entier ; l’équipe Hailand regarde la photo et décide.' : 'Votre déplacement est payé. Le client et la boutique sont prévenus.'}</p>
    </div>
  );
}
