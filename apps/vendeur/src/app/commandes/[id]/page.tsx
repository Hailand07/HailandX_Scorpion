'use client';
import { ActionBar, Btn, ErreurLecture, PasAJour } from '@/components/ui';
import { useSuiviLecture } from '@/lib/lecture';
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { CANCEL_REASONS, formatGnf, type ParcelStatus, sellerNet } from '@hailandx/commerce';
import { BackHeader, browserClient, DisputeThread, errText, etatDe, LitigePreuves, Icon, mediaUrl, Notice, ProofPhoto, Screen } from '@hailandx/kit';
import { SellerGate } from '@/components/SellerGate';
import { orderCode, payLabel, statusPill, suivi } from '@/lib/orders';
import { Chargement } from '@hailandx/ui';
import { useActualisation } from '@/lib/actualisation';

interface Detail {
  id: string; status: ParcelStatus; created_at: string; subtotal_gnf: number; discount_gnf: number; promo_code: string | null; delivery_fee_gnf: number; commission_bps: number;
  payment_method: string; payment_status: string; source: string | null; cancel_reason: string | null; cancelled_by: string | null;
  client: { label: string; quartier: string | null; level: number | null; orders_here: number };
  items: { name: string; variant: string | null; qty: number; price_gnf: number; photo: string | null }[];
  events: { kind: string; at: string }[];
}

const time = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const SOURCE: Record<string, string> = { application: 'HailandX', tiktok: 'TikTok', whatsapp: 'WhatsApp', facebook: 'Facebook', autre: 'un lien partagé' };

/** Fiche d'une commande (maquette v6 A3) : articles, argent, client sans données personnelles, suivi, actions. */
export default function SellerOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <SellerGate title="Commande">{() => <Order id={id} />}</SellerGate>;
}

function Order({ id }: { id: string }) {
  const sb = browserClient();
  const [d, setD] = useState<Detail | null | undefined>(undefined);
  const { etat, noter, majLe } = useSuiviLecture();
  const [aConfirmer, setAConfirmer] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!sb) return;
    const [r, c] = await Promise.all([sb.rpc('fn_seller_parcel', { p_parcel: id }), sb.from('parcels').select('orders(confirmation)').eq('id', id).maybeSingle()]);
    // Lot V1 : « introuvable » seulement quand la base le dit ; une coupure ou une panne garde la fiche affichée et le signale.
    if (r.error) {
      if (/introuvable/i.test(r.error.message ?? '') && etatDe(r.error) === 'erreur') setD(null);
      noter(/introuvable/i.test(r.error.message ?? '') ? null : r.error);
      return;
    }
    noter(null);
    setD(r.data as Detail);
    // Appel de confirmation Hailand (§70) : lu à part, la fiche reste entière si la base n'a pas encore la colonne.
    setAConfirmer(((c.data as { orders: { confirmation?: string } | null } | null)?.orders?.confirmation) === 'a_confirmer');
  }, [sb, id]);
  useActualisation(load); // lot V5 : même règle partout (retour sur l'écran, réseau, 15 s)

  async function showQr() {
    const r = await sb!.rpc('fn_parcel_qr', { p_parcel: id });
    if (r.error || typeof r.data !== 'string') return setMsg({ tone: 'err', text: 'Le QR n’est pas disponible.' });
    setQr(await QRCode.toDataURL(r.data, { margin: 1, width: 360, errorCorrectionLevel: 'M' }));
  }
  async function ready() {
    setBusy(true); setMsg(null);
    const { error } = await sb!.rpc('fn_parcel_ready', { p_parcel: id });
    setBusy(false);
    if (error) return setMsg({ tone: 'err', text: errText(error) });
    setMsg({ tone: 'ok', text: 'Colis prêt : la mission est proposée aux livreurs proches. Montrez ce QR au livreur.' });
    await load(); await showQr();
  }

  if (d === undefined) return <Screen><BackHeader href="/commandes" title="Commande" />{etat === 'hors_ligne' || etat === 'erreur' ? <ErreurLecture etat={etat} quoi="cette commande" onReessayer={() => void load()} /> : <Chargement />}</Screen>;
  if (d === null) return <Screen><BackHeader href="/commandes" title="Commande" /><p className="text-[14px] font-semibold text-muted">Commande introuvable.</p></Screen>;

  const [pillClass, pillText] = statusPill(d.status, d.created_at);
  const pay = payLabel(d.payment_method, d.payment_status);
  const gross = d.items.reduce((s, i) => s + i.price_gnf * i.qty, 0);
  const { commission, net } = sellerNet(d.subtotal_gnf, d.commission_bps);
  const waitingPay = d.status === 'attente_vendeur' && ((d.payment_method === 'orange_money' && d.payment_status === 'en_attente') || aConfirmer);
  const canCancel = ['attente_vendeur', 'prepare', 'mission_proposee', 'accepte'].includes(d.status);
  const readyish = ['prepare', 'mission_proposee', 'accepte'].includes(d.status);
  const done = new Map(d.events.map((e) => [e.kind, e.at]));
  const initials = d.client.label.replace(/^Client\s+/, '').slice(0, 2);
  const bar = d.status === 'attente_vendeur' && !waitingPay ? 'pret' : readyish ? 'qr' : null;

  return (
    <Screen>
      <BackHeader href="/commandes" title={`Commande ${orderCode(d.id)}`} right={<span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-extrabold ${pillClass}`}>{pillText}</span>} />
      {(etat === 'hors_ligne' || etat === 'erreur') && <PasAJour etat={etat} majLe={majLe} onReessayer={() => void load()} />}
      <Notice msg={msg} />

      {waitingPay && <p className="rounded-2xl bg-amber-soft px-4 py-3 text-[13px] font-bold">{d.payment_method === 'orange_money' && d.payment_status === 'en_attente' ? 'Le client paie en ligne : attendez que l’argent soit bloqué par Hailand avant de préparer. Vous serez prévenu.' : 'Hailand appelle le client pour confirmer la commande. Ne préparez pas encore : vous serez prévenu dès qu’elle est confirmée.'}</p>}
      {d.status === 'annule' && (
        <p className="rounded-2xl bg-sand px-4 py-3 text-[13px] font-bold">
          Annulée {d.cancelled_by === 'vendeur' ? 'par vous' : d.cancelled_by === 'acheteur' ? 'par le client' : 'par l’équipe Hailand'}{d.cancel_reason ? ` : « ${d.cancel_reason} »` : '.'}
        </p>
      )}
      {qr && (
        <section className="flex flex-col items-center gap-1.5 rounded-[20px] border border-line-soft bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR du colis, à faire scanner par le livreur" className="h-[230px] w-[230px]" />
          <span className="text-[13px] font-bold text-muted">À faire scanner par le livreur au retrait</span>
        </section>
      )}

      <section aria-label="Articles" className="flex flex-col gap-3 rounded-[20px] border border-line-soft bg-card p-4">
        <h2 className="text-[14px] font-extrabold">Articles</h2>
        {d.items.map((i, k) => (
          <div key={k} className="flex items-center gap-3">
            {i.photo && mediaUrl(i.photo)
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={mediaUrl(i.photo)!} alt="" className="h-14 w-14 shrink-0 rounded-[14px] bg-sand object-cover" />
              : <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-sand text-muted"><Icon name="image" size={20} /></span>}
            <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-[14px] font-extrabold">{i.name}</span><span className="text-[13px] font-semibold text-muted">{i.variant ? `${i.variant} · ` : ''}×{i.qty}</span></span>
            <span className="shrink-0 text-[14px] font-extrabold">{formatGnf(i.price_gnf * i.qty)}</span>
          </div>
        ))}
        <div className="flex flex-col gap-1 border-t border-line-soft pt-2.5 text-[13px] font-semibold">
          <span className="flex justify-between"><span>Articles</span><span>{formatGnf(gross)}</span></span>
          {d.discount_gnf > 0 && <span className="flex justify-between text-blue-ink"><span>Code promo {d.promo_code}</span><span>− {formatGnf(d.discount_gnf)}</span></span>}
          <span className="flex justify-between text-muted"><span>Commission Hailand ({(d.commission_bps / 100).toLocaleString('fr-FR')} %)</span><span>− {formatGnf(commission)}</span></span>
          <span className="flex justify-between text-[14px] font-extrabold"><span>Vous recevez</span><span>{formatGnf(net)}</span></span>
          <span className="text-[12px] font-bold text-muted">{pay.text}{d.source && d.source !== 'application' ? ` · venue de ${SOURCE[d.source] ?? d.source}` : ''}</span>
        </div>
      </section>

      <section aria-label="Client" className="flex flex-col gap-2.5 rounded-[20px] border border-line-soft bg-card p-4">
        <h2 className="text-[14px] font-extrabold">Client</h2>
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-soft text-[13px] font-extrabold text-blue">{initials}</span>
          <span className="flex flex-col">
            <span className="text-[15px] font-extrabold">{d.client.label}</span>
            <span className="text-[13px] font-semibold text-muted">{d.client.orders_here > 1 ? `${d.client.orders_here}ᵉ commande chez vous · client fidèle` : 'Première commande chez vous'}</span>
          </span>
        </div>
        <p className="flex items-start gap-2.5 border-t border-line-soft pt-2.5 text-[13px] font-bold">
          <span className="text-muted"><Icon name="pin" size={18} /></span>
          <span>{d.client.quartier ?? 'Quartier non précisé'} · adresse niveau {d.client.level ?? '?'}{d.client.level === 3 ? ' (certifiée)' : ''} · le livreur Hailand a l’emplacement exact.</span>
        </p>
        <p className="text-[12px] font-semibold leading-snug text-muted">Le numéro et l’adresse exacte du client restent protégés : seul le livreur les reçoit pendant la livraison.</p>
      </section>

      <section aria-label="Suivi" className="flex flex-col gap-2.5 rounded-[20px] border border-line-soft bg-card p-4">
        <h2 className="text-[14px] font-extrabold">Suivi</h2>
        <ol className="flex flex-col gap-2.5">
          {/* Lot V2 (§104.5) : le suivi en 8 étapes, de la commande reçue à la remise ; l'étape en cours est mise en avant. */}
          {(() => {
            const etapes = d.status === 'annule' ? [] : suivi({ status: d.status, payment_method: d.payment_method, payment_status: d.payment_status, confirmation: aConfirmer ? 'a_confirmer' : null, events: d.events });
            const courante = etapes.findIndex((e) => !e.fait);
            return etapes.map((e, i) => (
              <li key={e.cle} className={`flex items-start gap-2.5 text-[13px] ${e.fait ? 'font-extrabold' : i === courante ? 'font-extrabold text-blue-ink' : 'font-semibold text-muted'}`}>
                <span aria-hidden="true" className={`mt-[3px] h-3 w-3 shrink-0 rounded-full border-2 ${e.fait ? 'border-ok bg-ok' : i === courante ? 'border-blue bg-card' : 'border-line bg-card'}`} />
                <span className="flex flex-1 flex-col">{e.texte}{e.note && <span className="text-[12px] font-semibold text-muted">{e.note}</span>}</span>{e.at && <span className="text-[12px] font-bold text-muted">{time(e.at)}</span>}
              </li>
            ));
          })()}
          {done.get('annule') && <li className="flex items-center gap-2.5 text-[13px] font-extrabold text-danger"><span aria-hidden="true" className="h-3 w-3 rounded-full bg-danger" /><span className="flex-1">Annulée</span><span className="text-[12px] font-bold">{time(done.get('annule')!)}</span></li>}
        </ol>
      </section>

      {d.status === 'litige' && <SellerDispute parcel={d.id} />}
      {(d.status === 'remis' || d.status === 'litige') && <ProofPhoto parcelId={d.id} />}

      <div className="flex flex-col items-center gap-1">
        {(d.status === 'attente_vendeur' || readyish) && <Link href={`/commandes/etiquette?colis=${d.id}`} className="flex h-11 items-center gap-2 text-[14px] font-extrabold"><Icon name="print" size={18} />Imprimer l’étiquette du colis</Link>}
        {canCancel && <button type="button" onClick={() => setCancelling(true)} className="h-11 text-[13px] font-extrabold text-danger">Annuler la commande</button>}
      </div>

      {bar && (
        <ActionBar>
          {bar === 'pret'
            ? <Btn disabled={busy} onClick={ready}>{busy ? 'Envoi…' : 'Colis prêt — appeler un livreur'}</Btn>
            : <Btn variant="lime" onClick={showQr}>{qr ? 'QR affiché ci-dessus' : 'Afficher le QR du colis'}</Btn>}
        </ActionBar>
      )}
      {cancelling && <CancelSheet parcel={d.id} courierFee={d.status === 'accepte' ? d.delivery_fee_gnf : 0} onClose={() => setCancelling(false)} onDone={async (text) => { setCancelling(false); setMsg({ tone: 'ok', text }); setQr(null); await load(); }} />}
    </Screen>
  );
}

/** Annuler : motif obligatoire (le client le lit), choisi dans la liste ou écrit. */
function CancelSheet({ parcel, courierFee, onClose, onDone }: { parcel: string; courierFee: number; onClose: () => void; onDone: (text: string) => void }) {
  const [choice, setChoice] = useState<string>('');
  const [other, setOther] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Remettre les articles en rayon ? Non par défaut quand c'est une rupture (il n'y a plus rien à vendre).
  const [restock, setRestock] = useState(true);
  const reason = choice === 'autre' ? other.trim() : choice;
  const pick = (r: string) => { setChoice(r); setRestock(r !== 'Rupture de stock'); };

  async function confirm() {
    if (reason.length < 3) return setErr('Choisissez ou écrivez le motif : le client le verra.');
    setBusy(true); setErr(null);
    const { error } = await browserClient()!.rpc('fn_parcel_cancel', { p_parcel: parcel, p_reason: reason, p_restock: restock });
    setBusy(false);
    if (error) return setErr(errText(error));
    onDone(`Commande annulée. Le client est prévenu avec votre motif ; s’il avait payé, il est remboursé.${restock ? ' Les articles sont remis en stock.' : ' Le stock n’a pas été modifié.'}`);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Annuler la commande" className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" onClick={onClose}>
      <div className="flex w-full max-w-md flex-col gap-3 rounded-t-[26px] bg-card px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 className="font-display text-[18px] font-semibold">Pourquoi annuler ?</h2><button type="button" onClick={onClose} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full bg-bg"><Icon name="close" size={18} /></button></div>
        <p className="text-[13px] font-semibold text-muted">Le client reçoit ce motif. Les annulations du vendeur font baisser l’indice de confiance de la boutique.</p>
        <div role="radiogroup" aria-label="Motif" className="flex flex-col gap-1.5">
          {[...CANCEL_REASONS, 'autre'].map((r) => (
            <label key={r} className={`flex min-h-[48px] items-center gap-3 rounded-2xl px-4 text-[14px] font-bold ${choice === r ? 'border-2 border-ink' : 'border border-line'}`}>
              <input type="radio" name="motif" checked={choice === r} onChange={() => pick(r)} />{r === 'autre' ? 'Autre motif' : r}
            </label>
          ))}
          {choice === 'autre' && <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={300} placeholder="Expliquez en quelques mots" aria-label="Autre motif" className="h-12 rounded-2xl border border-line px-4 text-[15px] font-semibold outline-none focus:border-blue" />}
        </div>
        {choice && (
          <label className="flex min-h-[48px] items-center justify-between gap-3 rounded-2xl bg-bg px-4 text-[14px] font-bold">
            <span className="flex flex-col"><span>Remettre les articles en stock</span><span className="text-[12px] font-semibold text-muted">{restock ? 'Ils redeviennent disponibles à la vente.' : 'Le stock affiché ne change pas.'}</span></span>
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="h-5 w-5" />
          </label>
        )}
        {courierFee > 0 && <p className="rounded-2xl bg-amber-soft px-4 py-3 text-[13px] font-bold text-[#7a5500]">Un livreur est déjà en route vers vous : son déplacement (la moitié des frais de livraison, environ {formatGnf(Math.round(courierFee / 2))}) sera repris sur le solde de la boutique.</p>}
        {err && <p role="alert" className="text-[13px] font-bold text-danger">{err}</p>}
        <button type="button" disabled={busy} onClick={confirm} className="h-[54px] rounded-2xl bg-danger text-[15px] font-extrabold text-white disabled:opacity-50">{busy ? 'Annulation…' : 'Annuler la commande'}</button>
      </div>
    </div>
  );
}

/** Litige ouvert par l'acheteur sur ce colis : le vendeur répond dans le fil ; l'équipe tranche. */
/**
 * Retour décidé par l'équipe (§95) : le livreur rapporte le produit ; la boutique confirme la réception (le client est alors remboursé,
 * retiré du solde de la boutique, et la course du livreur payée par la boutique) ou signale un mauvais produit / un produit abîmé.
 */
function RetourVendeur({ dispute, onDone }: { dispute: string; onDone: () => void }) {
  const sb = browserClient();
  const [r, setR] = useState<{ id: string; statut: string; refund_gnf: number; frais_gnf: number; photo_path: string | null } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [conteste, setConteste] = useState(false);
  const [motif, setMotif] = useState('');
  const load = useCallback(async () => {
    const { data } = await sb!.from('retours').select('id,statut,refund_gnf,frais_gnf,photo_path').eq('dispute_id', dispute).maybeSingle();
    const x = (data as typeof r) ?? null; setR(x);
    if (x?.photo_path) { const u = await sb!.storage.from('hx-preuves').createSignedUrl(x.photo_path, 3600); setPhoto(u.data?.signedUrl ?? null); }
  }, [sb, dispute]);
  useEffect(() => { if (sb) void load(); }, [sb, load]);
  if (!r) return null;
  const arrive = r.statut === 'en_route';
  const agir = async (fn: string, args: Record<string, unknown>) => {
    setBusy(true); setErr(null);
    const { error } = await sb!.rpc(fn, args);
    setBusy(false);
    if (error) return setErr(errText(error));
    onDone();
  };
  return (
    <section className="flex flex-col gap-3 rounded-[22px] bg-card p-4">
      <span className="w-fit rounded-full bg-amber-soft px-3 py-1 text-[12.5px] font-extrabold text-[#6b5317]">{arrive ? 'Retour en route vers vous' : 'Retour décidé : un livreur va chercher le produit'}</span>
      <p className="text-[14px] font-semibold text-muted">Hailand a décidé un remboursement après retour du produit. À la réception, vérifiez que c’est bien votre produit : le client sera remboursé de {formatGnf(r.refund_gnf)}, retiré de votre solde (commission Hailand rendue), et la course du livreur ({formatGnf(r.frais_gnf)}) est à votre charge.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt="Produit photographié par le livreur à la récupération" className="h-40 w-full rounded-[16px] bg-line-soft object-cover" />}
      {err && <p role="alert" className="rounded-2xl bg-[#fde8e4] px-4 py-3 text-[13.5px] font-semibold text-[#8a2a1c]">{err}</p>}
      {arrive && (conteste ? (
        <div className="flex flex-col gap-2">
          <textarea value={motif} onChange={(e) => setMotif(e.target.value)} rows={2} maxLength={500} placeholder="Ce qui ne va pas (mauvais produit, abîmé…)" className="rounded-[14px] border border-line px-3 py-2.5 text-[15px] font-semibold outline-none focus:border-blue" />
          <Btn disabled={busy || motif.trim().length < 3} onClick={() => void agir('fn_retour_non_conforme', { p_retour: r.id, p_note: motif.trim() })}>Envoyer à l’équipe Hailand</Btn>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Btn disabled={busy} onClick={() => void agir('fn_retour_recu', { p_retour: r.id })}>J’ai reçu le produit</Btn>
          <button type="button" onClick={() => setConteste(true)} className="h-11 text-[14.5px] font-bold text-[#a3321f]">Ce n’est pas le bon produit, ou il est abîmé</button>
        </div>
      ))}
    </section>
  );
}

function SellerDispute({ parcel }: { parcel: string }) {
  const [d, setD] = useState<{ id: string; status: string } | null>(null);
  const charger = useCallback(() => { browserClient()?.from('disputes').select('id,status').eq('parcel_id', parcel).maybeSingle().then(({ data }) => setD((data as { id: string; status: string } | null) ?? null)); }, [parcel]);
  useEffect(() => { charger(); }, [charger]);
  if (!d) return null;
  return (
    <section className="flex flex-col gap-2">
      {d.status === 'retour' && <RetourVendeur dispute={d.id} onDone={charger} />}
      {d.status !== 'retour' && <p className="rounded-2xl bg-amber-soft px-4 py-3 text-[13px] font-bold">Le client a signalé un problème. Expliquez votre version : l’équipe Hailand tranche.</p>}
      <LitigePreuves parcelId={parcel} disputeId={d.id} />
      <DisputeThread disputeId={d.id} open={d.status === 'ouvert'} mine="vendeur" />
    </section>
  );
}
