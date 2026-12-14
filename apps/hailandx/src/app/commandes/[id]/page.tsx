'use client';
import { use, useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Animation, Badge, QrScanner, Chargement } from '@hailandx/ui';
import { BackHeader, browserClient, CameraDirecte, DisputeThread, Icon, mediaUrl, ProofPhoto, shrinkImage, useSession } from '@hailandx/kit';
import { groupLines } from '@/lib/orderLines';
import { buyerStep, creneauTexte, formatGnf, type DeliveryWindow, type ParcelStatus } from '@hailandx/commerce';
import { TrackingMap } from '@/components/TrackingMap';

interface Order { id: string; total_gnf: number; subtotal_gnf: number; delivery_fee_gnf: number; payment_method: string; payment_status: string; created_at: string }
interface Parcel { id: string; status: ParcelStatus; subtotal_gnf: number; delivery_fee_gnf: number; discount_gnf: number; promo_code: string | null; cancel_reason: string | null; cancelled_by: string | null; cancel_courier_gnf: number; cancel_provider_gnf: number; shops: { name: string; slug: string; whatsapp: string | null } | null; order_items: { id: string; offer_id: string | null; name_snapshot: string; variant_label: string | null; quantity: number; price_gnf_snapshot: number; offers: { photo_paths: string[] | null } | null }[] }

const CANCELLABLE: ParcelStatus[] = ['attente_vendeur', 'prepare', 'mission_proposee', 'accepte', 'retire'];

const LABEL: Record<string, string> = { confirmee: 'Confirmée', preparee: 'Prête', en_route: 'En route', remise: 'Remise' };

/**
 * Aperçu d'une commande (refait le 2026-11-30 à la demande du fondateur, §78) : juste après « Lancer la commande », l'animation
 * en plein écran, seule ; puis l'essentiel en grand — ce qui se passe maintenant (Hailand vous appelle, le vendeur prépare, le
 * livreur arrive), le code de remise, les articles, la livraison, le total et le reçu. Pas de barre d'étapes ni d'explications.
 */
export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const session = useSession();
  const sb = browserClient();
  const [order, setOrder] = useState<Order | null>(null);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [incidents, setIncidents] = useState<Record<string, { absent_started_at: string | null; incident_kind: string | null }>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [scanFor, setScanFor] = useState<string | null>(null);
  // « Commande lancée » en plein écran (§78) : après une commande en espèces (?lancee=1) ou au retour du paiement en ligne.
  const [lancee, setLancee] = useState(false);
  useEffect(() => { const q = new URLSearchParams(window.location.search); if (q.get('lancee') === '1' || q.get('paiement') === 'retour') setLancee(true); }, []);
  // Jour de livraison promis à la commande (§64), lu à part : sans la colonne (base pas encore à jour), la page reste entière.
  const [slot, setSlot] = useState<string | null>(null);
  useEffect(() => {
    if (!sb || !session) return;
    void (async () => {
      const [o, w] = await Promise.all([sb.from('orders').select('delivery_date').eq('id', id).maybeSingle(), sb.rpc('fn_delivery_window')]);
      const day = (o.data as { delivery_date: string | null } | null)?.delivery_date;
      const win = w.data as DeliveryWindow | null;
      setSlot(day && win && !w.error ? creneauTexte(day, win.debut, win.fin) : null);
    })();
  }, [sb, session, id]);
  // Appel de confirmation Hailand (§70), lu à part pour la même raison ; relu avec la commande (toutes les 10 s).
  const [aConfirmer, setAConfirmer] = useState(false);
  const readConfirmation = useCallback(async () => {
    if (!sb) return;
    const c = await sb.from('orders').select('confirmation').eq('id', id).maybeSingle();
    if (!c.error) setAConfirmer((c.data as { confirmation?: string } | null)?.confirmation === 'a_confirmer');
  }, [sb, id]);

  const load = useCallback(async () => {
    if (!sb) return;
    const o = await sb.from('orders').select('id,total_gnf,subtotal_gnf,delivery_fee_gnf,payment_method,payment_status,created_at').eq('id', id).maybeSingle();
    if (!o.data) { setMissing(true); return; }
    setOrder(o.data as Order);
    // Les montants retenus d'une annulation tardive (cancel_courier_gnf, cancel_provider_gnf) ne sont pas lisibles par le client :
    // les demander ici faisait refuser TOUTE la requête (403) et la page restait vide (§56). Ils sont lus à part, sans bloquer.
    const p = await sb.from('parcels').select('id,status,subtotal_gnf,delivery_fee_gnf,discount_gnf,promo_code,cancel_reason,cancelled_by,shops(name,slug,whatsapp),order_items(id,offer_id,name_snapshot,variant_label,quantity,price_gnf_snapshot,offers(photo_paths))').eq('order_id', id).order('created_at');
    const kept = new Map<string, { cancel_courier_gnf: number; cancel_provider_gnf: number }>();
    if (((p.data as { status: string }[] | null) ?? []).some((x) => x.status === 'annule')) {
      const k = await sb.from('parcels').select('id,cancel_courier_gnf,cancel_provider_gnf').eq('order_id', id);
      for (const r of (k.data as ({ id: string; cancel_courier_gnf: number; cancel_provider_gnf: number }[] | null)) ?? []) kept.set(r.id, r);
    }
    const list = ((p.data as unknown as Parcel[]) ?? []).map((x) => ({ ...x, cancel_courier_gnf: kept.get(x.id)?.cancel_courier_gnf ?? 0, cancel_provider_gnf: kept.get(x.id)?.cancel_provider_gnf ?? 0 }));
    setParcels(list);
    // Incidents à la porte (§73) : attente « client absent », motif d'un retour. Lu à part, sans bloquer la page (§56).
    const inc = await sb.from('parcels').select('id,absent_started_at,incident_kind').eq('order_id', id);
    if (!inc.error) setIncidents(Object.fromEntries(((inc.data as { id: string; absent_started_at: string | null; incident_kind: string | null }[] | null) ?? []).map((r) => [r.id, r])));
    const c: Record<string, string> = {};
    await Promise.all(list.filter((x) => x.status !== 'annule' && x.status !== 'remis').map(async (x) => { const r = await sb.rpc('fn_my_handover_code', { p_parcel: x.id }); if (typeof r.data === 'string') c[x.id] = r.data; }));
    setCodes(c);
  }, [sb, id]);

  useEffect(() => {
    if (!session) return;
    void load(); void readConfirmation();
    const t = setInterval(() => { void load(); void readConfirmation(); }, 10_000);
    return () => clearInterval(t);
  }, [session, load, readConfirmation]);

  if (session === null) return <main className="mx-auto max-w-md px-5 pt-6"><Link href={`/connexion?next=/commandes/${id}`} className="font-bold text-blue-ink">Se connecter pour suivre la commande</Link></main>;
  // Commande introuvable (test §99) : dire quoi faire, plutôt qu'une page presque vide.
  if (missing) return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-5 pt-10">
      <h1 className="font-display text-[24px] font-semibold tracking-tight">Commande introuvable</h1>
      <p className="text-[15px] font-semibold leading-relaxed text-muted">Elle a peut-être été passée avec un autre numéro, ou le lien est incomplet. Toutes vos commandes sont dans « Mes commandes ».</p>
      <Link href="/commandes" className="flex h-[52px] items-center justify-center rounded-2xl bg-ink text-[15px] font-extrabold text-white">Mes commandes</Link>
      <Link href="/aide" className="text-center text-[14px] font-bold text-blue-ink">Besoin d’aide ?</Link>
    </main>
  );

  const vivants = parcels.filter((x) => x.status !== 'annule');
  const toutAnnule = parcels.length > 0 && vivants.length === 0;
  const avantLivreur = vivants.some((x) => ['attente_vendeur', 'prepare', 'mission_proposee', 'accepte'].includes(x.status));
  const avecCode = vivants.filter((x) => codes[x.id] && !['remis', 'litige'].includes(x.status));
  // Un seul colis, livreur parti le chercher ou en route : la carte va dans le bloc du haut (§98).
  const carteEnHaut = parcels.length === 1 && vivants.length === 1 && ['accepte', 'retire'].includes(vivants[0]!.status);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-bg px-5 pb-12 pt-4">
      {lancee && <Lancee onDone={() => { setLancee(false); window.history.replaceState(null, '', `/commandes/${id}`); }} />}
      <BackHeader href="/commandes" title="Votre commande" label="Retour à mes commandes" />
      {msg && <p role="status" className="rounded-[20px] bg-card px-4 py-3.5 text-[15px] font-semibold">{msg}</p>}
      {/* Commande entièrement annulée (ex. impayée après 72 h) : plus rien à payer */}
      {order && order.payment_method === 'orange_money' && (order.payment_status !== 'en_attente' || parcels.some((x) => x.status !== 'annule')) && <PaymentBox order={order} onDone={() => load()} />}
      {scanFor && <QrScanner title="Scannez le QR du colis" onClose={() => setScanFor(null)} onResult={async (text) => { const id2 = scanFor; setScanFor(null); const { data, error } = await sb!.rpc('fn_parcel_handover_proof', { p_parcel: id2, p_method: 'scan', p_value: text }); setMsg(error ? error.message.replace(/^.*?:\s*/, '') : data === 'remis' ? 'Remise confirmée. Merci !' : 'QR non reconnu pour ce colis.'); await load(); }} />}
      {!order ? <Chargement /> : (
        <>
          {/* Ordre de la page (§98, demande du fondateur) : ce qui se passe maintenant (et la carte), le code de remise, ce qu'on paie,
              les articles, puis les actions secondaires en petit. */}
          {/* Le livreur attend devant la porte : tout en haut. */}
          {parcels.filter((p) => p.status === 'retire' && incidents[p.id]?.absent_started_at).map((p) => (
            <p key={p.id} role="alert" className="rounded-[20px] bg-amber-soft px-4 py-3.5 text-[16px] font-extrabold leading-snug text-[#6b5317]">
              Le livreur est devant chez vous. Il attend jusqu’à {new Date(Date.parse(incidents[p.id]!.absent_started_at!) + 10 * 60_000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} : sortez avec votre code.
            </p>
          ))}

          {/* 1. Ce qui se passe maintenant ; avec un seul colis en route, la carte de suivi est dedans. */}
          <Etat parcels={parcels} aConfirmer={aConfirmer} slot={avantLivreur ? slot : null} annulee={toutAnnule}>
            {carteEnHaut && <TrackingMap parcelId={vivants[0]!.id} onStatut={() => void load()} />}
          </Etat>

          {/* 2. Le code de remise : visible dès la commande (§78), sur une ligne. */}
          {avecCode.map((p) => (
            <section key={p.id} aria-label="Code de remise" className="flex items-center justify-between gap-3 rounded-[26px] bg-lime px-5 py-4">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[16px] font-extrabold leading-tight">Votre code de remise{avecCode.length > 1 ? ` · ${p.shops?.name ?? ''}` : ''}</span>
                <span className="text-[13.5px] font-bold leading-snug opacity-75">À donner au livreur après avoir vérifié le produit.</span>
              </span>
              <span className="shrink-0 font-display text-[40px] font-bold leading-none tracking-[0.12em]" aria-label={`Code ${codes[p.id]!.split('').join(' ')}`}>{codes[p.id]}</span>
            </section>
          ))}

          {/* 3. Ce qu'on paie, sur une ligne. */}
          <section aria-label="Montant" className="flex items-center justify-between gap-3 rounded-[26px] bg-ink px-5 py-4 text-white">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="whitespace-nowrap text-[15px] font-bold">{toutAnnule ? 'Commande annulée' : order.payment_method === 'livraison' ? (parcels.every((x) => x.status === 'remis' || x.status === 'annule') ? 'Payé au livreur' : 'À payer au livreur') : 'Payé'}</span>
              <span className="text-[13px] font-semibold text-white/60">Livraison comprise{parcels.some((x) => x.discount_gnf > 0) ? ', après réduction' : ''}</span>
            </span>
            <span className={`shrink-0 whitespace-nowrap font-display text-[24px] font-semibold leading-tight text-lime ${toutAnnule ? 'line-through opacity-60' : ''}`}>{formatGnf(order.total_gnf)}</span>
          </section>

          {/* 4. Chaque colis : articles, puis ce qui ne sert qu'à certaines étapes. */}
          {parcels.map((p) => {
            const step = buyerStep(p.status);
            return (
              <section key={p.id} className="flex flex-col gap-3 rounded-[26px] bg-card p-4">
                <div className="flex items-center justify-between gap-2"><h2 className="truncate text-[14px] font-extrabold text-muted">{p.shops?.name ?? 'Boutique'}</h2>{parcels.length < 2 ? null : step === 'annulee' ? <Badge tone="sand">Annulé</Badge> : step === 'litige' ? <Badge tone="sand">Litige</Badge> : <Badge tone={step === 'remise' ? 'ok' : 'blue'}>{LABEL[step] ?? ''}</Badge>}</div>
                {!carteEnHaut && ['accepte', 'retire'].includes(p.status) && <TrackingMap parcelId={p.id} onStatut={() => void load()} />}
                {['remis', 'litige'].includes(p.status) && <ProofPhoto parcelId={p.id} />}
                {/* Chaque article une seule fois (§56) : photo, variante, quantité × prix unitaire (le total de la ligne s'il y en a plusieurs). */}
                <ul className="flex flex-col gap-3">
                  {groupLines(p.order_items.map((i) => ({ ...i, photo: mediaUrl(i.offers?.photo_paths?.[0]) }))).map((l) => (
                    <li key={l.key} className="flex items-center gap-3">
                      {l.photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={l.photo} alt="" className="h-14 w-14 shrink-0 rounded-2xl bg-sand object-cover" /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sand text-[18px] font-extrabold text-muted">{l.name.slice(0, 1).toUpperCase()}</span>}
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-[15.5px] font-extrabold">{l.name}</span>
                        <span className="text-[13.5px] font-semibold text-muted">{l.variant ? `${l.variant} · ` : ''}{l.quantity} × {formatGnf(l.unitGnf)}</span>
                      </span>
                      {l.quantity > 1 && <span className="shrink-0 text-[15px] font-extrabold">{formatGnf(l.totalGnf)}</span>}
                    </li>
                  ))}
                </ul>
                {p.discount_gnf > 0 && <div className="flex justify-between text-[14px] font-bold text-ok"><span>Code promo {p.promo_code}</span><span>− {formatGnf(p.discount_gnf)}</span></div>}
                {parcels.length > 1 && <div className="flex justify-between text-[14px] font-semibold text-muted"><span>Livraison de ce colis</span><span>{formatGnf(p.delivery_fee_gnf)}</span></div>}
                {p.status === 'annule' && p.cancel_reason && <p className="rounded-[18px] bg-sand px-4 py-3 text-[14px] font-bold">{incidents[p.id]?.incident_kind ? 'Livraison impossible' : `Annulé ${p.cancelled_by === 'vendeur' ? 'par la boutique' : p.cancelled_by === 'equipe' ? 'par l’équipe Hailand' : ''}`} : « {p.cancel_reason} »{order.payment_method === 'orange_money' ? ' — vous êtes remboursé.': ''}</p>}
                {p.status === 'retire' && <button type="button" onClick={() => setScanFor(p.id)} className="flex h-14 items-center justify-center gap-2 rounded-[18px] border-[1.5px] border-ink text-[15.5px] font-extrabold"><Icon name="qr" size={20} stroke={2.2} />Livreur arrivé : scanner le colis</button>}
                {/* Plusieurs colis encore annulables : chacun peut être annulé seul ; sinon un seul lien pour toute la commande (en bas). */}
                {CANCELLABLE.includes(p.status) && parcels.filter((x) => CANCELLABLE.includes(x.status)).length > 1 && <CancelParcel parcel={p.id} status={p.status} onDone={async (text) => { setMsg(text); await load(); }} />}
                {p.status === 'annule' && p.cancelled_by === 'acheteur' && p.cancel_courier_gnf + p.cancel_provider_gnf > 0 && order.payment_method !== 'livraison' && (
                  <p className="rounded-[18px] bg-sand px-4 py-3 text-[14px] font-bold">Annulé après le départ du livreur : {formatGnf(p.cancel_courier_gnf)} pour son déplacement{p.cancel_provider_gnf > 0 ? ` et ${formatGnf(p.cancel_provider_gnf)} de frais de paiement` : ''} ont été retenus ; le reste vous est rendu.</p>
                )}
                {p.status === 'remis' && <Review parcel={p.id} onDone={() => load()} />}
                {(p.status === 'retire' || p.status === 'remis' || p.status === 'litige' || p.status === 'annule') && <Problem parcel={p.id} status={p.status} onDone={() => load()} />}
              </section>
            );
          })}

          {/* 5. En petit, tout en bas (§57) : le reçu et l'annulation restent trouvables sans attirer l'œil. */}
          <div className="flex flex-wrap items-center justify-center gap-x-6">
            <Link href={`/commandes/${order.id}/recu`} className="flex h-11 items-center gap-1.5 text-[14px] font-bold text-muted underline underline-offset-4"><Icon name="print" size={16} stroke={2.1} />Voir le reçu</Link>
            {parcels.some((x) => CANCELLABLE.includes(x.status)) && <CancelOrder parcels={parcels.filter((x) => CANCELLABLE.includes(x.status)).map((x) => ({ id: x.id, status: x.status }))} onDone={async (text) => { setMsg(text); await load(); }} />}
          </div>
        </>
      )}
    </main>
  );
}

/**
 * « Commande lancée » (§78) : l'animation SEULE, au centre, en plein écran, juste après « Lancer la commande » (ou au retour du
 * paiement en ligne). Elle se joue une fois (2,5 s), puis l'aperçu apparaît. Animations réduites : l'image finale, 1,5 s.
 */
function Lancee({ onDone }: { onDone: () => void }) {
  const [sortie, setSortie] = useState(false);
  const fin = useCallback(() => { setSortie(true); setTimeout(onDone, 450); }, [onDone]);
  useEffect(() => { const t = setTimeout(fin, 4200); return () => clearTimeout(t); }, [fin]);
  return (
    <div role="status" aria-label="Commande lancée" className={`fixed inset-0 z-[90] flex items-center justify-center bg-card transition-opacity duration-500 ${sortie ? 'opacity-0' : 'opacity-100'}`}>
      <Animation src="/animations/commande-lancee.json" className="aspect-square w-[min(82vw,380px)]" label="Commande lancée" onComplete={() => setTimeout(fin, 700)} />
    </div>
  );
}

/** Ce qui se passe maintenant (§78), en une phrase et en grand. */
function Etat({ parcels, aConfirmer, slot, annulee, children }: { parcels: Parcel[]; aConfirmer: boolean; slot: string | null; annulee: boolean; children?: ReactNode }) {
  const s = parcels.find((x) => x.status !== 'annule')?.status;
  const [icon, titre, texte, ton]: [Parameters<typeof Icon>[0]['name'], string, string, string] =
    annulee ? ['close', 'Commande annulée', 'Vous ne payez rien.', 'bg-sand']
    : aConfirmer && s === 'attente_vendeur' ? ['phone', 'Hailand va vous appeler', 'Pour confirmer votre commande. Gardez votre téléphone près de vous.', 'bg-blue-soft text-blue-ink']
    : s === 'retire' ? ['truck', 'Votre colis arrive', 'Le livreur est en route vers chez vous.', 'bg-ok-soft']
    : s === 'accepte' ? ['truck', 'Un livreur va chercher votre colis', 'Il le prend chez le vendeur, puis vient chez vous.', 'bg-ok-soft']
    : s === 'remis' ? ['check', 'Colis remis', 'Merci pour votre commande !', 'bg-ok-soft']
    : s === 'litige' ? ['alert', 'Problème signalé', 'L’équipe Hailand s’en occupe.', 'bg-amber-soft']
    : ['box', 'Le vendeur prépare votre colis', 'Un livreur l’apporte ensuite chez vous.', 'bg-ok-soft'];
  // Livreur parti chercher le colis ou en route : l'animation du livreur à la place de l'icône, sur fond blanc (la carte suit).
  const route = !annulee && (s === 'accepte' || s === 'retire');
  return (
    <section aria-live="polite" className={`flex flex-col gap-3 rounded-[26px] ${route ? 'bg-card p-4' : `px-5 py-5 ${ton}`}`}>
      {route ? (
        <div className="flex items-center gap-3">
          <span className="flex min-w-0 flex-1 flex-col gap-1"><span className="font-display text-[24px] font-semibold leading-tight">{titre}</span><span className="text-[15px] font-semibold leading-snug text-muted">{texte}</span></span>
          <Animation src="/animations/livreur.json" loop viewBox="500 200 1060 740" className="h-[70px] w-[100px] shrink-0" label="Livreur en route" />
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-card"><Icon name={icon} size={30} stroke={2.2} /></span>
          <span className="flex min-w-0 flex-col gap-1"><span className="font-display text-[24px] font-semibold leading-tight">{titre}</span><span className="text-[16px] font-semibold leading-snug">{texte}</span></span>
        </div>
      )}
      {slot && <p className="flex items-center gap-2 rounded-[16px] bg-card px-4 py-3 text-[16px] font-extrabold"><Icon name="clock" size={20} stroke={2.2} />Livraison {slot}</p>}
      {children}
    </section>
  );
}

/**
 * « Annuler cette commande » (§56) : annule tous les colis encore annulables. Avant le départ du livreur, rien n'est retenu ;
 * après, on additionne d'abord ce que chaque colis coûterait (fn_parcel_cancel_quote, §45) et le client confirme en connaissance de cause.
 * La politique de remboursement détaillée viendra plus tard ; les règles de §45 s'appliquent en attendant.
 */
function CancelOrder({ parcels, onDone }: { parcels: { id: string; status: ParcelStatus }[]; onDone: (msg: string) => void }) {
  const sb = browserClient();
  const [ask, setAsk] = useState<null | { quotes: CancelQuote[] }>(null);
  const [busy, setBusy] = useState(false);
  const late = parcels.filter((p) => p.status === 'accepte' || p.status === 'retire');
  async function open() {
    if (!late.length) return setAsk({ quotes: [] });
    setBusy(true);
    const rows = await Promise.all(late.map((p) => sb!.rpc('fn_parcel_cancel_quote', { p_parcel: p.id })));
    setBusy(false);
    const err = rows.find((r) => r.error)?.error;
    if (err) return onDone(err.message.replace(/^.*?:\s*/, ''));
    setAsk({ quotes: rows.map((r) => ((r.data as CancelQuote[] | null) ?? [])[0]).filter((q): q is CancelQuote => Boolean(q)) });
  }
  async function go() {
    setBusy(true);
    const errors: string[] = [];
    for (const p of parcels) { const { error } = await sb!.rpc('fn_parcel_cancel', { p_parcel: p.id }); if (error) errors.push(error.message.replace(/^.*?:\s*/, '')); }
    setBusy(false); setAsk(null);
    const refund = ask?.quotes.filter((q) => q.prepaid).reduce((k, q) => k + q.refund_gnf, 0) ?? 0;
    onDone(errors.length ? errors[0]! : refund > 0 ? `Commande annulée. ${formatGnf(refund)} vous sont rendus.` : 'Commande annulée.');
  }
  if (!ask) return <button type="button" disabled={busy} onClick={open} className="h-11 text-[14px] font-bold text-muted underline underline-offset-4 disabled:opacity-50">Annuler la commande</button>;
  const courier = ask.quotes.reduce((k, q) => k + q.courier_gnf, 0);
  const provider = ask.quotes.reduce((k, q) => k + q.provider_gnf, 0);
  const prepaid = ask.quotes.some((q) => q.prepaid);
  const refund = ask.quotes.filter((q) => q.prepaid).reduce((k, q) => k + q.refund_gnf, 0);
  const until = ask.quotes.map((q) => q.cash_suspended_until).find(Boolean);
  return (
    <div role="alertdialog" aria-label="Annuler la commande" className="flex w-full flex-col gap-2.5 rounded-2xl border-2 border-ink p-3.5">
      <p className="text-[14px] font-extrabold">Annuler toute la commande ?</p>
      {!ask.quotes.length ? (
        <p className="text-[13px] font-semibold text-muted">Le livreur n’est pas encore parti : l’annulation est gratuite{prepaid ? ' et vous êtes remboursé en entier' : ''}.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-1 text-[13px] font-semibold">
            <li className="flex justify-between gap-3"><span>Déplacement du livreur, déjà parti</span><span>{formatGnf(courier)}</span></li>
            {provider > 0 && <li className="flex justify-between gap-3"><span>Frais du paiement en ligne (non récupérables)</span><span>{formatGnf(provider)}</span></li>}
            {prepaid && <li className="flex justify-between gap-3 text-[14px] font-extrabold"><span>Vous seriez remboursé de</span><span>{formatGnf(refund)}</span></li>}
          </ul>
          <p className="text-[12.5px] font-medium text-muted">{prepaid ? 'Seul ce que l’annulation coûte au livreur et à Hailand est retenu, rien de plus.' : `Vous n’avez rien payé, mais le déplacement du livreur est payé par Hailand : le paiement à la livraison ne vous sera plus proposé${until ? ` jusqu’au ${new Date(until).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}` : ' pendant quelque temps'}.`}</p>
        </>
      )}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={go} className="h-11 flex-1 rounded-2xl bg-ink text-[13.5px] font-extrabold text-white disabled:opacity-50">Oui, annuler</button>
        <button type="button" disabled={busy} onClick={() => setAsk(null)} className="h-11 flex-1 rounded-2xl border border-line text-[13.5px] font-bold">Garder la commande</button>
      </div>
    </div>
  );
}

interface CancelQuote { status: string; courier_gnf: number; provider_gnf: number; refund_gnf: number; prepaid: boolean; cash_suspended_until: string | null }

/** Annuler un colis. Avant le départ du livreur : gratuit. Après : on montre ce qui sera retenu avant de confirmer (§45). */
function CancelParcel({ parcel, status, onDone }: { parcel: string; status: ParcelStatus; onDone: (msg: string) => void }) {
  const sb = browserClient();
  const [quote, setQuote] = useState<CancelQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const late = status === 'accepte' || status === 'retire';
  async function ask() {
    if (!late) return go();
    const { data, error } = await sb!.rpc('fn_parcel_cancel_quote', { p_parcel: parcel });
    if (error) return onDone(error.message.replace(/^.*?:\s*/, ''));
    setQuote(((data as CancelQuote[] | null) ?? [])[0] ?? null);
  }
  async function go() {
    setBusy(true);
    const { error } = await sb!.rpc('fn_parcel_cancel', { p_parcel: parcel });
    setBusy(false); setQuote(null);
    onDone(error ? error.message.replace(/^.*?:\s*/, '') : late && quote?.prepaid ? `Colis annulé. ${formatGnf(quote.refund_gnf)} vous sont rendus.` : 'Colis annulé.');
  }
  if (!quote) return <button type="button" onClick={ask} className="h-11 rounded-2xl border border-line text-[13.5px] font-bold">Annuler ce colis</button>;
  const kept = quote.courier_gnf + quote.provider_gnf;
  const until = quote.cash_suspended_until ? new Date(quote.cash_suspended_until).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) : null;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-ink p-3.5">
      <p className="text-[13.5px] font-extrabold">{quote.status === 'retire' ? 'Le livreur a déjà votre colis.' : 'Un livreur est déjà parti chercher votre colis.'}</p>
      <ul className="flex flex-col gap-1 text-[13px] font-semibold">
        <li className="flex justify-between gap-3"><span>Déplacement du livreur{quote.status === 'retire' ? ' (course et retour à la boutique)' : ''}</span><span>{formatGnf(quote.courier_gnf)}</span></li>
        {quote.provider_gnf > 0 && <li className="flex justify-between gap-3"><span>Frais du paiement en ligne (non récupérables)</span><span>{formatGnf(quote.provider_gnf)}</span></li>}
        {quote.prepaid && <li className="flex justify-between gap-3 text-[14px] font-extrabold"><span>Vous seriez remboursé de</span><span>{formatGnf(quote.refund_gnf)}</span></li>}
      </ul>
      <p className="text-[12.5px] font-medium text-muted">{quote.prepaid ? `${formatGnf(kept)} seraient retenus : c’est ce que l’annulation coûte au livreur et à Hailand, rien de plus.` : `Vous n’avez rien payé, mais le déplacement du livreur est payé par Hailand : le paiement à la livraison ne vous sera plus proposé jusqu’au ${until}.`}</p>
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={go} className="h-11 flex-1 rounded-2xl bg-ink text-[13.5px] font-extrabold text-white">Confirmer l’annulation</button>
        <button type="button" onClick={() => setQuote(null)} className="h-11 flex-1 rounded-2xl border border-line text-[13.5px] font-bold">Garder le colis</button>
      </div>
    </div>
  );
}

function Review({ parcel, onDone }: { parcel: string; onDone: () => void }) {
  const sb = browserClient();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [done, setDone] = useState<boolean | null>(null);
  useEffect(() => { sb?.from('reviews').select('id').eq('parcel_id', parcel).maybeSingle().then(({ data }) => setDone(Boolean(data))); }, [sb, parcel]);
  if (done === null) return null;
  if (done || state === 'done') return <p className="rounded-2xl bg-ok-soft px-4 py-3 text-[13px] font-bold text-ok">Merci pour votre avis vérifié ✓</p>;
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line-soft p-3">
      <span className="text-[13px] font-extrabold">Votre avis (vérifié par la Flotte)</span>
      <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n} étoile${n > 1 ? 's' : ''}`} aria-pressed={rating === n} onClick={() => setRating(n)} className={`h-11 w-11 rounded-full text-xl ${n <= rating ? 'bg-amber' : 'bg-sand text-muted'}`}>★</button>)}</div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={2} placeholder="Un commentaire (facultatif)" className="rounded-2xl border border-line bg-card px-3 py-2 text-[15px] outline-none" />
      {state === 'error' && <p role="alert" className="text-[12.5px] font-semibold text-[#8a2a1c]">L’avis n’a pas pu être envoyé.</p>}
      <button type="button" disabled={!rating || state === 'sending'} onClick={async () => { setState('sending'); const { error } = await sb!.rpc('fn_submit_review', { p_parcel: parcel, p_rating: rating, p_comment: comment }); setState(error ? 'error' : 'done'); if (!error) onDone(); }} className="h-11 rounded-2xl bg-ink text-[14px] font-extrabold text-white disabled:opacity-40">Envoyer mon avis</button>
    </div>
  );
}

/** Motifs (§93) : en route, seulement « non reçu » ; après la remise, ce que la vérification à la porte ne pouvait pas montrer. */
const MOTIFS_REMIS: [string, string][] = [['ne_fonctionne_pas', 'Il ne fonctionne pas'], ['non_conforme', 'Ce n’est pas ce que j’ai commandé'], ['piece_manquante', 'Il manque une pièce']];
const ERREURS: [RegExp, string][] = [
  [/GARANTIE_TERMINEE/, 'La garantie de ce produit est terminée.'],
  [/GARANTIE_AUCUNE/, 'Ce produit n’a pas de garantie après la vérification à la porte.'],
  [/PHOTOS_REQUISES/, 'Ajoutez 1 à 3 photos du produit.'],
  [/ARTICLE_REQUIS/, 'Choisissez l’article concerné.'],
  [/MOTIF_/, 'Choisissez un motif.'],
];
/** « 4 déc. à 14 h » (ou « 4 déc. à 14 h 30 »). */
const quand = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} à ${d.getHours()} h${d.getMinutes() ? ` ${String(d.getMinutes()).padStart(2, '0')}` : ''}`;
};
interface Garantie { item_id: string; name: string; heures: number; non_ouvert: boolean; fin: string | null }

/** Décision du litige : remboursement total (colis annulé) ou partiel (le colis reste livré), ou livraison confirmée. */
const resolutionText = (d: { resolution: string | null; refund_gnf: number | null }, status: string) =>
  d.resolution === 'acheteur'
    ? status === 'annule'
      ? 'Décision de l’équipe Hailand : en votre faveur. Le colis est annulé ; l’équipe vous contacte pour le remboursement.'
      : `Décision de l’équipe Hailand : en votre faveur. Remboursement partiel de ${formatGnf(d.refund_gnf ?? 0)} ; l’équipe vous contacte pour vous le remettre.`
    : 'Décision de l’équipe Hailand : la livraison est confirmée.';

/** Étapes d'un retour (§95), en points comme « Mes commandes ». */
function EtapesRetour({ n, sombre = false }: { n: number; sombre?: boolean }) {
  const etapes = ['Décision', 'Récupéré', 'Reçu', 'Remboursé'];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center">
        {etapes.map((e, i) => (
          <span key={e} className="flex flex-1 items-center last:flex-none">
            <span className={`h-3 w-3 shrink-0 rounded-full ${i <= n ? (sombre ? 'bg-lime' : 'bg-ink') : sombre ? 'bg-white/25' : 'bg-line'}`} />
            {i < etapes.length - 1 && <span className={`h-[2px] flex-1 ${i < n ? (sombre ? 'bg-lime' : 'bg-ink') : sombre ? 'bg-white/20' : 'bg-line'}`} />}
          </span>
        ))}
      </div>
      <div className="flex justify-between text-[11.5px] font-bold">{etapes.map((e, i) => <span key={e} className={i <= n ? '' : sombre ? 'text-white/50' : 'text-muted'}>{e}</span>)}</div>
    </div>
  );
}

/** Retour décidé par l'équipe (§95) : un livreur récupère le produit ; remboursement quand la boutique l'a reçu. */
function RetourCarte({ dispute }: { dispute: string }) {
  const sb = browserClient();
  const [r, setR] = useState<{ statut: string; refund_gnf: number } | null>(null);
  useEffect(() => { sb?.from('retours').select('statut,refund_gnf').eq('dispute_id', dispute).maybeSingle().then(({ data }) => setR((data as { statut: string; refund_gnf: number } | null) ?? null)); }, [sb, dispute]);
  if (!r) return null;
  const recupere = r.statut === 'en_route';
  return (
    <section className="flex flex-col gap-4 rounded-[26px] bg-ink p-5 text-white">
      <span className="w-fit rounded-full bg-lime px-3 py-1 text-[12.5px] font-extrabold text-ink">Hailand vous donne raison</span>
      <h3 className="font-display text-[22px] font-semibold leading-tight">{recupere ? 'Produit récupéré, en route vers la boutique' : 'Un livreur vient récupérer le produit'}</h3>
      <p className="text-[14.5px] font-semibold leading-snug text-white/75">
        {recupere ? <>Vous serez remboursé de <b className="text-white">{formatGnf(r.refund_gnf)}</b> dès que la boutique l’aura reçu.</>
          : <>Préparez le produit avec sa boîte et ses accessoires. Vous serez remboursé de <b className="text-white">{formatGnf(r.refund_gnf)}</b> dès que la boutique l’aura reçu. Le livreur vous appellera avant de venir.</>}
      </p>
      <EtapesRetour n={recupere ? 1 : 0} sombre />
    </section>
  );
}

/**
 * Signaler un problème (§93). En route : « Je n’ai pas reçu le colis ». Après la remise, pendant la garantie de l'article
 * (réglée par catégorie et par produit, figée à la commande) : l'article, le motif, 1 à 3 photos prises dans l'application
 * et une courte explication. Garantie terminée ou absente : on le dit, sans bouton. Puis le suivi de la décision de l'équipe.
 */
function Problem({ parcel, status, onDone }: { parcel: string; status: ParcelStatus; onDone: () => void }) {
  const sb = browserClient();
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [camera, setCamera] = useState(false);
  const [repli, setRepli] = useState(false);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dispute, setDispute] = useState<{ id: string; status: string; resolution: string | null; refund_gnf: number | null } | null | undefined>(undefined);
  const [garanties, setGaranties] = useState<Garantie[] | null>(null);
  useEffect(() => { sb?.from('disputes').select('id,status,resolution,refund_gnf').eq('parcel_id', parcel).maybeSingle().then(({ data }) => setDispute((data as { id: string; status: string; resolution: string | null; refund_gnf: number | null } | null) ?? null)); }, [sb, parcel, status]);
  useEffect(() => { if (sb && status === 'remis') void sb.rpc('fn_garantie_articles', { p_parcel: parcel }).then(({ data }) => setGaranties((data as Garantie[] | null) ?? [])); }, [sb, parcel, status]);

  if (dispute === undefined) return null;
  if (dispute?.status === 'retour') return <div className="flex flex-col gap-2"><RetourCarte dispute={dispute.id} /><DisputeThread disputeId={dispute.id} open mine="acheteur" /></div>;
  if (dispute) {
    return <div className="flex flex-col gap-2"><p className="rounded-2xl bg-amber-soft px-4 py-3 text-[13px] font-semibold">{dispute.status === 'ouvert' ? 'Problème signalé : l’équipe Hailand examine votre demande et vous recontacte.' : resolutionText(dispute, status)}</p><DisputeThread disputeId={dispute.id} open={dispute.status === 'ouvert'} mine="acheteur" /></div>;
  }
  if (status !== 'retire' && status !== 'remis') return null;
  const enRoute = status === 'retire';
  if (!enRoute && garanties === null) return null;
  const now = Date.now();
  const ouverts = (garanties ?? []).filter((g) => g.heures > 0 && g.fin && Date.parse(g.fin) > now);
  if (!enRoute && ouverts.length === 0) {
    const fin = (garanties ?? []).filter((g) => g.heures > 0 && g.fin).map((g) => g.fin!).sort().at(-1);
    return <p className="rounded-2xl bg-bg px-4 py-3 text-[13.5px] font-semibold text-muted">{fin ? `Garantie terminée le ${quand(fin)}.` : 'Pas de retour après la vérification à la porte.'}</p>;
  }
  const limite = ouverts.map((g) => g.fin!).sort().at(-1);
  const choisi = item ?? (ouverts.length === 1 ? ouverts[0]!.item_id : null);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={enRoute ? 'mx-auto h-10 px-3 text-[14px] font-bold text-muted underline underline-offset-4' : 'h-11 rounded-2xl border border-line text-[13.5px] font-bold'}>Signaler un problème{limite ? ` · jusqu’au ${quand(limite)}` : ''}</button>;

  const ajouter = (f: File) => setPhotos((l) => (l.length >= 3 ? l : [...l, { file: f, url: URL.createObjectURL(f) }]));
  const pret = enRoute || (!!choisi && !!reason && photos.length >= 1);
  async function envoyer() {
    if (!sb || !session || !pret) return;
    setBusy(true); setErr(null);
    try {
      const chemins: string[] = [];
      for (const [i, ph] of photos.entries()) {
        const blob = await shrinkImage(ph.file);
        const chemin = `${session.user.id}/${parcel}/litige-${Date.now()}-${i + 1}.jpg`;
        const up = await sb.storage.from('hx-preuves').upload(chemin, blob, { contentType: 'image/jpeg', cacheControl: '3600' });
        if (up.error) throw new Error('Une photo n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.');
        chemins.push(chemin);
      }
      const { error } = await sb.rpc('fn_open_dispute', enRoute
        ? { p_parcel: parcel, p_reason: 'non_recu', p_details: details }
        : { p_parcel: parcel, p_reason: reason, p_details: details, p_item: choisi, p_photos: chemins });
      if (error) throw new Error(ERREURS.find(([r]) => r.test(error.message))?.[1] ?? error.message.replace(/^.*?:\s*/, ''));
      onDone();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Envoi impossible.'); }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-line-soft bg-card p-4">
      <span className="text-[16px] font-extrabold">Signaler un problème</span>
      {enRoute ? (
        <p className="text-[14px] font-semibold text-muted">Le colis est en route : vous pouvez signaler que vous ne l’avez pas reçu.</p>
      ) : (
        <>
          {ouverts.length > 1 && (
            <div role="radiogroup" aria-label="Article concerné" className="flex flex-col gap-1.5">
              <span className="text-[13px] font-extrabold text-muted">Article concerné</span>
              {ouverts.map((g) => (
                <button key={g.item_id} type="button" role="radio" aria-checked={choisi === g.item_id} onClick={() => setItem(g.item_id)}
                  className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left ${choisi === g.item_id ? 'outline outline-2 -outline-offset-2 outline-blue' : 'outline outline-1 -outline-offset-1 outline-line'}`}>
                  <span className="min-w-0 truncate text-[15px] font-bold">{g.name}</span>
                  <span className="shrink-0 text-[12.5px] font-semibold text-muted">jusqu’au {quand(g.fin!)}</span>
                </button>
              ))}
            </div>
          )}
          {ouverts.find((g) => g.item_id === choisi)?.non_ouvert && <p className="rounded-2xl bg-amber-soft px-3.5 py-2.5 text-[13px] font-semibold">Repris seulement s’il n’a pas été ouvert ni essayé.</p>}
          <div role="radiogroup" aria-label="Motif" className="flex flex-col gap-1.5">
            <span className="text-[13px] font-extrabold text-muted">Motif</span>
            {MOTIFS_REMIS.map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={reason === v} onClick={() => setReason(v)}
                className={`flex h-12 items-center rounded-2xl px-3.5 text-left text-[15px] font-bold ${reason === v ? 'outline outline-2 -outline-offset-2 outline-blue' : 'outline outline-1 -outline-offset-1 outline-line'}`}>{l}</button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-extrabold text-muted">Photos du produit · {photos.length}/3</span>
            <div className="flex flex-wrap gap-2">
              {photos.map((ph, i) => (
                <span key={ph.url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.url} alt={`Photo ${i + 1}`} className="h-20 w-20 rounded-2xl object-cover" />
                  <button type="button" aria-label={`Retirer la photo ${i + 1}`} onClick={() => setPhotos((l) => l.filter((x) => x !== ph))} className="absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white"><Icon name="close" size={14} stroke={2.6} /></button>
                </span>
              ))}
              {photos.length < 3 && (repli ? (
                <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line text-[12px] font-bold text-muted">
                  <Icon name="camera" size={22} stroke={2} />Photo
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) ajouter(f); e.target.value = ''; }} />
                </label>
              ) : (
                <button type="button" onClick={() => setCamera(true)} className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line text-[12px] font-bold text-muted"><Icon name="camera" size={22} stroke={2} />Photo</button>
              ))}
            </div>
          </div>
        </>
      )}
      <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} rows={2} placeholder="Expliquez en quelques mots" className="rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-[15px] outline-none focus:border-blue" />
      {err && <p role="alert" className="text-[13px] font-semibold text-[#8a2a1c]">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => void envoyer()} disabled={!pret || busy} className="h-12 flex-1 rounded-2xl bg-ink text-[15px] font-extrabold text-white disabled:opacity-40">{busy ? 'Envoi…' : 'Envoyer'}</button>
        <button type="button" onClick={() => setOpen(false)} className="h-12 rounded-2xl border border-line px-4 text-[14px] font-bold">Annuler</button>
      </div>
      {camera && <CameraDirecte restantes={3 - photos.length} onPhoto={ajouter} onClose={() => setCamera(false)} onRepli={() => { setCamera(false); setRepli(true); }} />}
    </div>
  );
}

const PAY_LABEL: Record<string, string> = { bloque: 'Payée : l’argent est bloqué jusqu’à la remise.', libere: 'Payée et versée au vendeur.', rembourse: 'Remboursée.' };

/** Paiement en ligne (Chap Chap Pay : Orange Money, MTN MoMo, PayCard, carte…) : à payer, en cours, bloqué (séquestre), versé ou remboursé. */
function PaymentBox({ order, onDone }: { order: Order; onDone: () => void }) {
  const sb = browserClient();
  const [state, setState] = useState<{ mode: string; admin: boolean; status: string | null; method: string | null } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [autoPay, setAutoPay] = useState(false);
  const token = async () => (await sb!.auth.getSession()).data.session?.access_token ?? '';
  const call = async (path: string) => {
    const r = await fetch(`/api/paiement/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify({ order: order.id }) });
    return { status: r.status, body: (await r.json().catch(() => ({}))) as { url?: string; state?: string; error?: string } };
  };
  const load = useCallback(async () => {
    const [a, m, p] = await Promise.all([sb!.rpc('is_admin'), sb!.from('settings').select('value').eq('key', 'payment_mode').maybeSingle(), sb!.from('payments').select('provider_status,provider_method').eq('order_id', order.id).maybeSingle()]);
    const pay = p.data as { provider_status: string | null; provider_method: string | null } | null;
    setState({ mode: (m.data as { value: string } | null)?.value ?? 'simulation', admin: a.data === true, status: pay?.provider_status ?? null, method: pay?.provider_method ?? null });
  }, [sb, order.id]);
  useEffect(() => { if (order.payment_status === 'en_attente') void load(); }, [load, order.payment_status]);
  // Retour de la page de paiement : on demande tout de suite le statut (la notification peut tarder quelques minutes).
  useEffect(() => {
    if (order.payment_status !== 'en_attente' || typeof window === 'undefined') return;
    const back = new URLSearchParams(window.location.search).get('paiement');
    if (!back) return;
    const raison = new URLSearchParams(window.location.search).get('raison');
    window.history.replaceState(null, '', window.location.pathname);
    if (back === 'payer') { setAutoPay(true); return; } // ancien relais après la commande : on ouvre le paiement
    if (back === 'erreur') { setMsg(`Le paiement n’a pas pu s’ouvrir : ${raison ?? 'réessayez'}.`); return; } // la commande l'a déjà tenté
    (async () => { setMsg('Vérification du paiement…'); const r = await call('verifier'); if (r.body.state === 'bloque' || r.body.state === 'deja_paye') onDone(); else { setMsg(back === 'annule' ? 'Paiement annulé : vous pouvez réessayer.' : null); await load(); } })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.payment_status]);

  // Fournisseur choisi dans la Console : Chap Chap Pay ou Djomy ; « …_test » = essai réservé à l'équipe.
  const testMode = state?.mode === 'chapchappay_test' || state?.mode === 'djomy_test';
  const online = state && (state.mode === 'chapchappay' || state.mode === 'djomy' || (testMode && state.admin));
  const gateway = state?.mode.startsWith('djomy') ? 'Djomy' : 'Chap Chap Pay';
  const pending = state?.status === 'pending' || state?.status === 'new';
  async function pay() {
    setBusy(true); setMsg(null);
    const r = await call('demarrer');
    if (r.body.url) { window.location.assign(r.body.url); return; }
    setBusy(false); setMsg(r.body.error ?? 'Le paiement n’a pas pu démarrer.');
  }
  useEffect(() => { if (autoPay && online && !pending) { setAutoPay(false); void pay(); } }, [autoPay, online]); // eslint-disable-line react-hooks/exhaustive-deps
  if (order.payment_status !== 'en_attente') return <p className="rounded-2xl bg-ok-soft px-4 py-3 text-[13px] font-bold text-ok">{PAY_LABEL[order.payment_status] ?? ''}</p>;
  async function check() { setBusy(true); const r = await call('verifier'); setBusy(false); if (r.body.state === 'bloque' || r.body.state === 'deja_paye') onDone(); else { await load(); setMsg('Pas encore confirmé par l’opérateur : réessayez dans une minute.'); } }
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-amber-soft px-4 py-3">
      <span className="text-[13.5px] font-extrabold">Paiement en attente : {formatGnf(order.total_gnf)}</span>
      <span className="text-[12.5px] font-medium">Le vendeur prépare votre colis dès que vous avez payé. L’argent est bloqué par Hailand jusqu’à la remise, et vous est rendu si la commande est annulée.</span>
      {state?.status === 'failed' || state?.status === 'error' ? <span className="text-[12.5px] font-bold text-[#a3321f]">Le dernier essai de paiement n’a pas abouti : vous pouvez réessayer.</span> : null}
      {online ? (
        <>
          <button type="button" disabled={busy} onClick={pay} className="h-12 rounded-2xl bg-ink text-[14px] font-extrabold text-white disabled:opacity-50">
            {busy ? 'Ouverture du paiement…' : pending ? 'Reprendre le paiement' : 'Payer maintenant'}
          </button>
          <span className="text-[12px] font-semibold text-muted">Orange Money, MTN MoMo, PayCard, Soutra Money ou carte bancaire, sur la page sécurisée de {gateway}{state?.mode === 'djomy_test' ? ' — serveur de test Djomy : aucun argent réel' : state?.mode === 'chapchappay_test' ? ' — réservé à l’équipe : ARGENT RÉEL si les clés de production sont posées' : ''}.</span>
          {pending && <span className="text-[12.5px] font-bold">Un paiement est en cours de confirmation par l’opérateur (parfois quelques minutes) : ne payez pas une seconde fois. <button type="button" disabled={busy} onClick={check} className="underline">Vérifier maintenant</button></span>}
        </>
      ) : state?.admin && state.mode === 'simulation' ? (
        <button type="button" onClick={async () => { setMsg(null); const r = await sb!.rpc('fn_payment_confirm', { p_order: order.id, p_ref: 'SIMULATION', p_amount: order.total_gnf }); if (r.error) setMsg(r.error.message.replace(/^.*?:\s*/, '')); else onDone(); }} className="h-12 rounded-2xl bg-lime text-[14px] font-extrabold">Simuler le paiement (essai équipe)</button>
      ) : state ? (
        <span className="text-[12.5px] font-bold text-muted">Le paiement en ligne n’est pas encore ouvert. Vous pouvez annuler ce colis et payer en espèces à la livraison.</span>
      ) : null}
      {msg && <span role="status" className="text-[12.5px] font-semibold">{msg}</span>}
    </div>
  );
}
