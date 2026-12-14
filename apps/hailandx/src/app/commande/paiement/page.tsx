'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Chargement } from '@hailandx/ui';
import { formatGnf, normalizeGnPhone, normalizePromoCode } from '@hailandx/commerce';
import { aUnNom, browserClient, Icon, useSession } from '@hailandx/kit';
import { cartSubtotal, clearCart, useCart } from '@/lib/cart';
import { marquerEtapeNumero, OrderSteps } from '@/components/OrderSteps';
import { lireLivraison, type Livraison } from '@/lib/livraison';
import { currentSource } from '@/lib/source';
import { explainOrderError } from '@/lib/orderError';
import { SUPPORT_WHATSAPP } from '@/lib/links';

type Pay = 'livraison' | 'orange_money';
interface Quote { shop_id: string; shop_name: string; distance_km: number; fee_gnf: number }


/**
 * Étape 3 sur 3 : Paiement (§88). La livraison a été choisie à l'étape 2 (`/commande`) : rappelée ici en une ligne, « Modifier »
 * y ramène. Ici : comment payer, le code promo (replié), « Votre commande », puis « Lancer la commande ».
 * Pour une nouvelle adresse, le point « à guider par appel » n'est créé qu'au moment de commander (§82).
 */
function Paiement() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const lines = useCart();
  const [liv, setLiv] = useState<Livraison | null | undefined>(undefined);
  const [pay, setPay] = useState<Pay>('livraison');
  const [online, setOnline] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promo, setPromo] = useState('');
  const [promoCheck, setPromoCheck] = useState<{ code: string; discount: number; reason: string | null } | null>(null);
  const [quote, setQuote] = useState<Quote[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // §95 : droit au paiement à la livraison (coupé après des refus ou des litiges perdus ; plafond pour une première commande).
  const [especes, setEspeces] = useState<{ autorise: boolean; raison: string | null; max_gnf: number | null } | null>(null);
  useEffect(() => { if (sb && session) void sb.rpc('fn_especes_etat').then(({ data }) => setEspeces((data as typeof especes) ?? null)); }, [sb, session]);

  // La livraison vient de l'étape 2 ; sans elle (onglet rouvert, lien direct), on y retourne.
  useEffect(() => {
    const l = lireLivraison();
    if (!l) { router.replace('/commande'); return; }
    setLiv(l);
  }, [router]);
  useEffect(() => {
    if (!sb || !session) return;
    void (async () => {
      // Paiement en ligne : ouvert à tous en mode « chapchappay » ou « djomy » ; en essai, à l'équipe seulement (sans l'afficher).
      const [m, a] = await Promise.all([sb.from('settings').select('value').eq('key', 'payment_mode').maybeSingle(), sb.rpc('is_admin')]);
      const mode = (m.data as { value: string } | null)?.value ?? 'simulation';
      setOnline(mode === 'chapchappay' || mode === 'djomy' || a.data === true);
    })();
  }, [sb, session]);

  const offerKey = lines.map((l) => l.offerId).sort().join(',');
  const cle = !liv ? '' : liv.sorte === 'nouvelle' ? `${liv.lng.toFixed(5)},${liv.lat.toFixed(5)}` : liv.id;
  useEffect(() => {
    if (!sb || !liv || !offerKey) { setQuote(null); return; }
    let live = true;
    const req = liv.sorte === 'nouvelle'
      ? sb.rpc('fn_delivery_quote_at', { p_lng: liv.lng, p_lat: liv.lat, p_offers: offerKey.split(',') })
      : sb.rpc('fn_delivery_quote', { p_declaration: liv.id, p_offers: offerKey.split(',') });
    void req.then(({ data, error: e }) => { if (live) setQuote(e ? null : ((data as Quote[]) ?? [])); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb, cle, offerKey]);

  const fee = (quote ?? []).reduce((n, x) => n + x.fee_gnf, 0);
  const km = (quote ?? []).reduce((n, x) => n + Number(x.distance_km), 0);
  const discount = promoCheck?.discount ?? 0;
  const total = Math.max(0, cartSubtotal(lines) - discount) + fee;
  const especesOk = !especes || (especes.autorise && (!especes.max_gnf || total <= especes.max_gnf));
  useEffect(() => { if (!especesOk && pay === 'livraison' && online) setPay('orange_money'); }, [especesOk, pay, online]);
  // Test §99 : ni espèces (plafond ou refus) ni paiement en ligne ouvert → aucun moyen de payer ; on le dit avant le clic, sans impasse.
  const aucunMoyen = !especesOk && !online;

  async function checkPromo() {
    const code = normalizePromoCode(promo);
    if (code.length < 3) return setPromoCheck(null);
    const { data } = await sb!.rpc('fn_promo_check', { p_code: code, p_items: lines.map((l) => ({ offer_id: l.offerId, qty: l.qty })) });
    const rows = (data as { discount_gnf: number; reason: string | null }[]) ?? [];
    setPromoCheck({ code, discount: rows.reduce((n, r) => n + r.discount_gnf, 0), reason: rows.find((r) => r.reason)?.reason ?? null });
  }

  async function lancer() {
    setError(null);
    if (!liv) return router.replace('/commande');
    const n = normalizeGnPhone(liv.telephone);
    if (!n) return router.replace('/commande');
    setBusy(true);
    let decl: string;
    if (liv.sorte === 'nouvelle') {
      // Nouvelle adresse : le point « à guider par appel » n'est créé qu'ici, au moment de commander (§82).
      const r = liv.quartierId
        ? await sb!.rpc('fn_point_appel', { p_quartier: liv.quartierId })
        : await sb!.rpc('fn_point_appel', { p_lng: liv.lng, p_lat: liv.lat, p_accuracy: liv.acc });
      if (r.error || !r.data) {
        setBusy(false);
        return setError(/ADRESSE_ADMINISTRATIVE/.test(r.error?.message ?? '') ? 'Position hors des zones desservies : choisissez le quartier à l’étape Livraison.' : 'La commande n’a pas pu être envoyée. Réessayez dans un instant.');
      }
      decl = r.data as string;
    } else decl = liv.id;
    const items = lines.map((l) => ({ offer_id: l.offerId, variant_id: l.variantId, qty: l.qty }));
    const code = promoCheck && promoCheck.discount > 0 ? promoCheck.code : null;
    const { data, error: err } = await sb!.rpc('fn_place_order', { p_items: items, p_declaration: decl, p_phone: n, p_payment: pay, p_source: currentSource(), ...(code ? { p_promo: code } : {}) });
    if (err) {
      setBusy(false);
      if (/ESPECES_INDISPONIBLE/.test(err.message)) return setError('Le paiement à la livraison n’est plus proposé pour votre compte. Choisissez le paiement en ligne.');
      if (/ESPECES_PLAFOND/.test(err.message)) return setError(`Pour une première commande, le paiement à la livraison va jusqu’à ${formatGnf(especes?.max_gnf ?? 1000000)}. Choisissez le paiement en ligne.`);
      return setError(explainOrderError(err.message.replace(/^.*?:\s*/, ''), lines).slice(0, 300) || 'La commande n’a pas pu être passée.');
    }
    clearCart();
    const orderId = data as string;
    // Paiement en ligne : la page du fournisseur s'ouvre tout de suite ; en cas d'échec, la commande garde « Payer maintenant ».
    if (pay === 'orange_money') {
      try {
        const token = (await sb!.auth.getSession()).data.session?.access_token ?? '';
        const r = await fetch('/api/paiement/demarrer', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ order: orderId }) });
        const body = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
        if (body.url) { window.location.assign(body.url); return; }
        router.replace(`/commandes/${orderId}?paiement=erreur&raison=${encodeURIComponent((body.error ?? 'Le paiement n’a pas pu démarrer.').slice(0, 200))}`);
      } catch {
        router.replace(`/commandes/${orderId}?paiement=erreur&raison=${encodeURIComponent('Connexion interrompue : touchez « Payer maintenant ».')}`);
      }
      return;
    }
    // Espèces : l'animation « commande lancée » en plein écran, puis l'aperçu (§78).
    marquerEtapeNumero(false);
    router.replace(`/commandes/${orderId}?lancee=1`);
  }

  // §96 : pas encore de compte nommé → l'étape « Votre numéro », seule sur sa page.
  useEffect(() => { if (session !== undefined && !aUnNom(session) && lines.length > 0) router.replace('/commande/numero'); }, [session, lines.length, router]);
  const Head = <OrderSteps etape="paiement" back="/commande" backLabel="Retour à la livraison" />;
  if (busy && lines.length === 0) return <main className="mx-auto max-w-md">{Head}<div className="px-5"><Chargement enLigne texte={pay === 'orange_money' ? 'Ouverture du paiement sécurisé…' : 'Envoi de la commande…'} /></div></main>;
  if (session === undefined || liv === undefined || liv === null) return <main className="mx-auto max-w-md">{Head}<div className="px-5"><Chargement /></div></main>;
  if (lines.length === 0 || !aUnNom(session)) {
    return <main className="mx-auto flex max-w-md flex-col gap-4">{Head}<div className="flex flex-col gap-3 px-5"><p className="text-[16px] font-semibold text-muted">Votre panier est vide.</p><Link href="/commandes" className="text-[16px] font-extrabold text-blue-ink">Mes commandes</Link></div></main>;
  }

  const option = (on: boolean) => `flex w-full items-center gap-4 rounded-[24px] px-4 py-4 text-left ${on ? 'border-[3px] border-blue bg-card shadow-[0_6px_20px_rgba(37,99,235,0.12)]' : 'border border-line bg-card'}`;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-bg pb-40">
      {Head}
      <div className="flex flex-col gap-4 px-5">
        {/* 1. Livraison, choisie à l'étape 2 : rappel en une ligne. */}
        <section aria-label="Livraison" className="flex items-center gap-3.5 rounded-[22px] bg-card p-4">
          <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-soft text-blue"><Icon name="pin" size={22} stroke={2.2} /></span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[13px] font-bold text-muted">Livraison</span>
            <span className="truncate text-[18px] font-extrabold leading-tight">{liv.sorte === 'adresse' ? liv.nom : liv.lieu || 'Nouvelle adresse'}</span>
            <span className="truncate text-[14.5px] font-semibold text-muted">{liv.sorte === 'adresse' && liv.lieu ? `${liv.lieu} · ` : ''}{liv.telephone}</span>
          </span>
          <Link href="/commande" className="flex h-11 shrink-0 items-center px-1 text-[15px] font-extrabold text-blue-ink">Modifier</Link>
        </section>

        {/* 2. Comment payer ? */}
        <section aria-labelledby="comment" className="flex flex-col gap-2.5">
          <h2 id="comment" className="text-[17px] font-bold text-muted">Comment voulez-vous payer ?</h2>
          <div role="radiogroup" aria-labelledby="comment" className="flex flex-col gap-2.5">
            <button type="button" role="radio" aria-checked={pay === 'livraison'} disabled={!especesOk} onClick={() => setPay('livraison')} className={`${option(pay === 'livraison')} disabled:opacity-50`}>
              <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-ok-soft text-[28px]">💵</span>
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[19px] font-extrabold leading-tight">En espèces</span><span className="text-[15px] font-semibold text-muted">{especesOk ? 'Au livreur, quand vous recevez le colis' : especes?.autorise ? `Jusqu’à ${formatGnf(especes.max_gnf ?? 0)} pour une première commande` : 'Indisponible pour ce compte'}</span></span>
              <Radio on={pay === 'livraison'} />
            </button>
            <button type="button" role="radio" aria-checked={pay === 'orange_money'} disabled={!online} onClick={() => setPay('orange_money')} className={`${option(pay === 'orange_money')} disabled:opacity-50`}>
              <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-[#fff1e0] text-[28px]">📱</span>
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[19px] font-extrabold leading-tight">Mobile Money ou carte</span><span className="text-[15px] font-semibold text-muted">{online ? 'Orange Money, MTN MoMo, carte' : 'Bientôt disponible'}</span></span>
              <Radio on={pay === 'orange_money'} />
            </button>
          </div>
          {!especesOk && (
            <p className="rounded-[18px] bg-sand px-4 py-3.5 text-[15px] font-semibold leading-snug">
              {especes?.autorise
                ? `Pour une première commande, le paiement à la livraison va jusqu’à ${formatGnf(especes.max_gnf ?? 0)}. Au-delà, payez en ligne.`
                : 'Après plusieurs colis refusés ou absents à la porte, ou des litiges perdus, le paiement à la livraison n’est plus proposé. Le paiement en ligne reste possible, en toute sécurité.'}
            </p>
          )}
          {aucunMoyen && (
            <div className="flex flex-col gap-2.5 rounded-[18px] bg-amber-soft px-4 py-3.5">
              <p className="text-[15px] font-semibold leading-snug">Le paiement en ligne n’est pas encore ouvert. {especes?.autorise ? 'Retirez un article pour rester sous le plafond, ou écrivez-nous : nous trouvons une solution avec vous.' : 'Écrivez-nous : nous trouvons une solution avec vous.'}</p>
              {SUPPORT_WHATSAPP && <a href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Bonjour Hailand, je voudrais commander pour ${formatGnf(total)} sur HailandX mais je ne peux pas payer.`)}`} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center rounded-2xl bg-[#25D366] text-[15px] font-extrabold text-white">Écrire à Hailand sur WhatsApp</a>}
              <Link href="/panier" className="text-center text-[14px] font-extrabold text-blue-ink">Modifier mon panier</Link>
            </div>
          )}
        </section>

        {/* 3. Code promo, replié. */}
        {promoOpen ? (
          <section className="flex flex-col gap-2 rounded-[22px] bg-card p-4">
            <div className="flex gap-2">
              <input value={promo} onChange={(e) => { setPromo(normalizePromoCode(e.target.value)); setPromoCheck(null); }} autoFocus autoCapitalize="characters" placeholder="Ex. KADI10" aria-label="Code promo" className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-bg px-4 font-display text-[18px] font-semibold tracking-[0.06em] outline-none focus:border-blue" />
              <button type="button" onClick={() => void checkPromo()} disabled={promo.length < 3} className="h-12 shrink-0 rounded-2xl bg-ink px-5 text-[15px] font-extrabold text-white disabled:opacity-40">OK</button>
            </div>
            {promoCheck && (promoCheck.discount > 0
              ? <p role="status" className="text-[15px] font-bold text-ok">− {formatGnf(promoCheck.discount)} avec {promoCheck.code}</p>
              : <p role="status" className="text-[15px] font-bold text-[#a3321f]">Code non valable{promoCheck.reason ? ` : ${promoCheck.reason}` : ''}</p>)}
          </section>
        ) : (
          <button type="button" onClick={() => setPromoOpen(true)} className="self-start px-1 text-[15px] font-extrabold text-blue-ink">J’ai un code promo</button>
        )}

        {/* 4. Votre commande : ce qu'on paie, puis ce qui rassure, juste avant de lancer. */}
        <section aria-labelledby="recap" className="flex flex-col gap-3 rounded-[26px] bg-card p-5">
          <h2 id="recap" className="font-display text-[22px] font-semibold">Votre commande</h2>
          <ul className="flex flex-col gap-2.5">
            {lines.map((l) => (
              <li key={`${l.offerId}-${l.variantId ?? ''}`} className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {l.photoUrl ? <img src={l.photoUrl} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover" /> : <span className="h-14 w-14 shrink-0 rounded-2xl bg-sand" />}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[16px] font-bold">{l.name}</span>
                  <span className="text-[14px] font-semibold text-muted">{l.variantLabel ? `${l.variantLabel} · ` : ''}{l.qty} × {formatGnf(l.priceGnf)}</span>
                </span>
                <span className="shrink-0 text-[16px] font-extrabold">{formatGnf(l.qty * l.priceGnf)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1.5 border-t border-line-soft pt-3 text-[16px] font-semibold">
            {discount > 0 && <div className="flex justify-between text-ok"><span>Réduction</span><span>− {formatGnf(discount)}</span></div>}
            <div className="flex justify-between"><span className="text-muted">Livraison{quote && km > 0 ? ` (${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km)` : ''}</span><span>{quote ? formatGnf(fee) : '…'}</span></div>
          </div>
          <div className="flex flex-col gap-0.5 rounded-[18px] bg-ink px-5 py-4 text-white">
            <span className="text-[15px] font-bold">{pay === 'livraison' ? 'À payer au livreur' : 'Total à payer'}</span>
            <span className="font-display text-[32px] font-semibold leading-tight text-lime">{quote ? formatGnf(total) : '…'}</span>
          </div>
          <ul aria-label="Nos garanties" className="flex flex-col gap-2.5 pt-1">
            <Garantie icon="shield" titre="Paiement protégé" texte={pay === 'livraison' ? 'Vous payez seulement quand vous avez le colis.' : 'L’argent reste bloqué jusqu’à la remise.'} />
            <Garantie icon="clock" titre="Annulation" texte="Gratuite tant qu’aucun livreur n’est parti." />
            <Garantie icon="refresh" titre="Garantie" texte="Vérifiez le produit à la porte ; ensuite, selon la garantie indiquée sur sa fiche." />
          </ul>
        </section>
        {error && <p role="alert" className="rounded-[22px] bg-[#fde8e4] px-4 py-3.5 text-[15px] font-semibold text-[#8a2a1c]">{error}</p>}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md rounded-t-[28px] bg-card px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_30px_rgba(18,20,28,0.08)]">
        <button type="button" onClick={() => void lancer()} disabled={busy || !quote || aucunMoyen} className="flex h-[62px] w-full items-center justify-center rounded-[20px] bg-ok text-[19px] font-extrabold text-white disabled:opacity-50">
          {busy ? (pay === 'orange_money' ? 'Ouverture du paiement…' : 'Envoi…') : pay === 'orange_money' ? `Payer ${quote ? formatGnf(total) : ''} et commander` : 'Lancer la commande'}
        </button>
      </div>
    </main>
  );
}

function Radio({ on }: { on: boolean }) {
  return <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[3px] ${on ? 'border-blue' : 'border-line'}`}>{on && <span className="h-3.5 w-3.5 rounded-full bg-blue" />}</span>;
}

function Garantie({ icon, titre, texte }: { icon: 'shield' | 'clock' | 'refresh'; titre: string; texte: string }) {
  return (
    <li className="flex items-center gap-3">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok"><Icon name={icon} size={20} stroke={2.2} /></span>
      <span className="flex min-w-0 flex-col"><span className="text-[16px] font-extrabold leading-tight">{titre}</span><span className="text-[14px] font-semibold leading-snug text-muted">{texte}</span></span>
    </li>
  );
}

export default function PaiementPage() { return <Suspense><Paiement /></Suspense>; }
