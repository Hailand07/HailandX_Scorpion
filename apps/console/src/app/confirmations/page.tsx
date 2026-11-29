'use client';
import { useCallback, useEffect, useState } from 'react';
import { ago, formatGnf, formatGnPhone, jourTexte } from '@hailandx/commerce';
import { relancerSms } from '@hailandx/kit';
import { btn, Flash, PageHead, Panel, useAction, useConsole } from '@/components/ConsoleShell';

interface Address { code: string | null; quartier: string | null; commune: string | null; located_by: string | null; level: number | null; contact_phone: string | null; landmark: string | null; temporary: boolean }
interface ToConfirm {
  id: string; created_at: string; total_gnf: number; delivery_fee_gnf: number; payment_method: string; payment_status: string; delivery_date: string | null;
  attempts: number; last_attempt_at: string | null; note: string | null; buyer_name: string; buyer_phone: string | null; address: Address;
  parcels: { id: string; status: string; shop: string; subtotal_gnf: number; items: string | null }[] | null;
}

/** Plus de 24 h sans joindre le client : la règle décidée est d'annuler et de rembourser (§68). */
const TROP_TARD_MS = 24 * 3600_000;
const tel = (p: string | null) => (p ? `tel:${p.replace(/[^\d+]/g, '')}` : null);
const lisible = (p: string) => { const d = p.replace(/\D/g, ''); return d.length >= 9 ? formatGnPhone(`+${d.startsWith('224') ? d : `224${d.slice(-9)}`}`) : p; };
const LOCATED: Record<string, string> = { gps: 'mesurée sur place (GPS)', hors_cercle: 'montrée sur place, sans GPS fiable', a_distance: 'placée sur la carte à distance' };

/**
 * Appel de confirmation (HAILANDX.md §70) : chaque nouvelle commande attend ici qu'un membre de l'équipe appelle le client
 * (numéro, adresse, personne sur place). « Confirmée » prévient le vendeur, qui prépare ; « Injoignable » compte l'essai et prévient
 * le client ; après 24 h sans réponse, on annule (le client payé en ligne est remboursé, comme pour toute annulation par l'équipe).
 */
export default function ConfirmationsPage() {
  const { sb } = useConsole();
  const { busy, msg, run } = useAction();
  const [list, setList] = useState<ToConfirm[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [cancelFor, setCancelFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await sb.rpc('fn_console_confirmations');
    setList((data as ToConfirm[] | null) ?? []);
  }, [sb]);
  useEffect(() => { void load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, [load]);
  const note = (id: string) => notes[id]?.trim() || null;

  const decide = (o: ToConfirm, result: 'confirmee' | 'injoignable') => run(
    sb.rpc('fn_console_order_confirm', { p_order: o.id, p_result: result, p_note: note(o.id) }),
    result === 'confirmee' ? 'Commande confirmée : le vendeur est prévenu (notification et SMS) et prépare le colis.' : 'Essai noté : le client est prévenu que Hailand a appelé.',
    async () => { if (result === 'confirmee') relancerSms(true); await load(); });

  const cancel = (o: ToConfirm) => run(
    (async () => {
      for (const p of (o.parcels ?? []).filter((x) => x.status !== 'annule')) {
        const r = await sb.rpc('fn_parcel_cancel', { p_parcel: p.id, p_reason: note(o.id) ?? 'Client injoignable pour confirmer la commande', p_restock: true });
        if (r.error) return r;
      }
      return { error: null };
    })(),
    o.payment_method === 'livraison' ? 'Commande annulée.' : 'Commande annulée : le remboursement du client est à effectuer (page Argent).', async () => { setCancelFor(null); await load(); });

  return (
    <>
      <PageHead title="Commandes à confirmer" />
      <p className="text-[13.5px] font-semibold text-muted">Appelez le client : vérifiez que c’est bien lui, l’adresse (et la personne sur place si l’adresse a été placée à distance), le jour de livraison. Le vendeur ne prépare qu’après « Confirmée ». Une commande payée en ligne se confirme après le paiement.</p>
      <Flash msg={msg} />
      {list?.length === 0 && <p className="rounded-[22px] border border-line-soft bg-card px-5 py-5 text-[14px] font-semibold text-muted">Aucune commande à confirmer.</p>}
      {list?.map((o) => {
        const late = Date.now() - Date.parse(o.created_at) > TROP_TARD_MS;
        const unpaid = o.payment_method !== 'livraison' && o.payment_status === 'en_attente';
        const a = o.address;
        return (
          <Panel key={o.id} label={`Commande de ${o.buyer_name}`} className="flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-display text-[19px] font-semibold">{o.buyer_name}</span>
              <span className="text-[12.5px] font-bold text-muted">Commandé {ago(o.created_at)}{o.attempts > 0 ? ` · ${o.attempts} essai${o.attempts > 1 ? 's' : ''} d’appel` : ''}</span>
            </div>
            {late && <p className="rounded-[14px] bg-[#fde8e4] px-3.5 py-2.5 text-[13px] font-extrabold text-[#a3321f]">Plus de 24 h sans confirmation : si le client reste injoignable, annulez la commande.</p>}
            {unpaid && <p className="rounded-[14px] bg-amber-soft px-3.5 py-2.5 text-[13px] font-extrabold text-[#7a5500]">Paiement en ligne pas encore reçu : appelez après le paiement.</p>}
            <div className="flex flex-wrap gap-2">
              {o.buyer_phone && <a href={tel(o.buyer_phone)!} className={btn.dark}>Appeler le client · {lisible(o.buyer_phone)}</a>}
              {a.contact_phone && <a href={tel(a.contact_phone)!} className={btn.line}>Personne sur place · {lisible(a.contact_phone)}</a>}
            </div>
            <dl className="grid gap-x-4 gap-y-1.5 text-[13.5px] sm:grid-cols-[150px_1fr]">
              <dt className="font-bold text-muted">Adresse</dt>
              <dd className="m-0 font-semibold">{[a.quartier, a.commune].filter(Boolean).join(' · ') || 'Quartier inconnu'}{a.code ? ` · ${a.code}` : ''}{a.temporary ? ' · temporaire' : ''}</dd>
              <dt className="font-bold text-muted">Comment</dt>
              <dd className={`m-0 font-semibold ${a.located_by && a.located_by !== 'gps' ? 'text-[#a35f00]' : ''}`}>{LOCATED[a.located_by ?? 'gps'] ?? a.located_by}{a.level ? ` · niveau ${a.level}` : ''}{a.landmark ? ` · repère : ${a.landmark}` : ''}</dd>
              <dt className="font-bold text-muted">Articles</dt>
              <dd className="m-0 font-semibold">{(o.parcels ?? []).map((p) => `${p.shop} : ${p.items ?? 'articles'}`).join(' — ')}</dd>
              <dt className="font-bold text-muted">Montant</dt>
              <dd className="m-0 font-semibold">{formatGnf(o.total_gnf)} dont livraison {formatGnf(o.delivery_fee_gnf)} · {o.payment_method === 'livraison' ? 'espèces à la livraison' : o.payment_status === 'bloque' ? 'payé en ligne' : 'paiement en ligne en attente'}</dd>
              {o.delivery_date && <><dt className="font-bold text-muted">Livraison promise</dt><dd className="m-0 font-semibold">{jourTexte(o.delivery_date)}</dd></>}
              {o.note && <><dt className="font-bold text-muted">Note</dt><dd className="m-0 font-semibold">{o.note}</dd></>}
            </dl>
            <input value={notes[o.id] ?? ''} onChange={(e) => setNotes((x) => ({ ...x, [o.id]: e.target.value }))} placeholder="Note de l’appel (facultative : messagerie, rappeler à 15 h…)" aria-label="Note de l’appel" maxLength={300} className="h-11 rounded-[14px] border border-line px-3 text-[14px] font-semibold outline-none focus:border-blue" />
            {cancelFor === o.id ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => cancel(o)} className={btn.danger}>Confirmer l’annulation{o.payment_method !== 'livraison' ? ' (remboursement)' : ''}</button>
                <button type="button" onClick={() => setCancelFor(null)} className={btn.line}>Retour</button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || unpaid} onClick={() => decide(o, 'confirmee')} className={btn.dark}>Confirmée</button>
                <button type="button" disabled={busy} onClick={() => decide(o, 'injoignable')} className={btn.line}>Injoignable</button>
                <button type="button" onClick={() => setCancelFor(o.id)} className={btn.danger}>Annuler la commande</button>
              </div>
            )}
          </Panel>
        );
      })}
    </>
  );
}
