'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Chargement } from '@hailandx/ui';
import { formatGnf, formatGnPhone, normalizeGnPhone, normalizePromoCode, RETOUR_HEURES, type DeliveryWindow } from '@hailandx/commerce';
import { aUnNom, browserClient, Icon, useSession } from '@hailandx/kit';
import { cartSubtotal, clearCart, useCart } from '@/lib/cart';
import { OrderSteps } from '@/components/OrderSteps';
import { searchQuartiers, type QuartierHit } from '@hailandx/scorpion';
import { addrName, addrPlace, myAddresses, type Addr } from '@/lib/addresses';
import { currentSource } from '@/lib/source';
import { explainOrderError } from '@/lib/orderError';

type Pay = 'livraison' | 'orange_money';
interface Quote { shop_id: string; shop_name: string; distance_km: number; fee_gnf: number }

const CHOIX = 'hx-adresse-choisie';
const APPEL = 'appel';
type Lieu = { quartier: string | null; commune: string | null };

/**
 * Étape 2 sur 2 : livraison et paiement (§82, décision du fondateur du 2026-11-30 : plus d'étape « adresse »).
 * Le client n'indique plus chez lui sur la vue satellite : le LIVREUR l'appelle pour les indications, la première fois seulement,
 * puis relève l'emplacement sur place. Ici : où livrer (sa position GPS, prise en silence, montrée par le nom du quartier ; ou une
 * adresse déjà relevée), le numéro où le livreur appelle, comment payer, le code promo (replié), puis « Votre commande ».
 */
function Paiement() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const lines = useCart();
  // Où livrer : une adresse relevée du compte, ou APPEL (position du moment, le livreur appelle pour les indications).
  const [addrs, setAddrs] = useState<Addr[] | null>(null);
  const [choix, setChoix] = useState<string | null>(null);
  const [changer, setChanger] = useState(false);
  const [gps, setGps] = useState<{ lng: number; lat: number; acc: number } | null>(null);
  const [gpsEtat, setGpsEtat] = useState<'attente' | 'cherche' | 'ok' | 'refus'>('attente');
  const [lieu, setLieu] = useState<Lieu | null>(null);
  const [autreQ, setAutreQ] = useState<QuartierHit | null>(null);
  const [qOuvert, setQOuvert] = useState(false);
  const [win, setWin] = useState<DeliveryWindow | null>(null);
  const [phone, setPhone] = useState('');
  const [editPhone, setEditPhone] = useState(false);
  const [pay, setPay] = useState<Pay>('livraison');
  const [online, setOnline] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promo, setPromo] = useState('');
  const [promoCheck, setPromoCheck] = useState<{ code: string; discount: number; reason: string | null } | null>(null);
  const [quote, setQuote] = useState<Quote[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Adresses déjà relevées du compte ; le numéro du compte est proposé (modifiable pour cette commande, §58).
  useEffect(() => {
    if (!sb || !session) return;
    if (session.user.phone) setPhone(formatGnPhone(session.user.phone.startsWith('+') ? session.user.phone : `+${session.user.phone}`));
    void (async () => {
      const list = await myAddresses(sb, session.user.id);
      setAddrs(list);
      let saved: string | null = null;
      try { saved = sessionStorage.getItem(CHOIX); } catch { /* stockage refusé */ }
      setChoix(saved && (saved === APPEL || list.some((a) => a.id === saved)) ? saved : list[0]?.id ?? APPEL);
      void sb.rpc('fn_delivery_window').then(({ data }) => setWin((data as DeliveryWindow | null) ?? null));
      // Paiement en ligne : ouvert à tous en mode « chapchappay » ou « djomy » ; en essai, à l'équipe seulement (sans l'afficher).
      const [m, a] = await Promise.all([sb.from('settings').select('value').eq('key', 'payment_mode').maybeSingle(), sb.rpc('is_admin')]);
      const mode = (m.data as { value: string } | null)?.value ?? 'simulation';
      setOnline(mode === 'chapchappay' || mode === 'djomy' || a.data === true);
    })();
  }, [sb, session]);
  const choisir = (id: string) => { setChoix(id); setChanger(false); try { sessionStorage.setItem(CHOIX, id); } catch { /* stockage refusé */ } };

  // Livraison « par appel » : la position est prise en silence, une seule fois ; on montre seulement le nom du quartier.
  useEffect(() => {
    if (choix !== APPEL || gpsEtat !== 'attente') return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setGpsEtat('refus'); return; }
    setGpsEtat('cherche');
    navigator.geolocation.getCurrentPosition(
      (p) => { setGps({ lng: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy }); setGpsEtat('ok'); },
      () => { setGpsEtat('refus'); setQOuvert(true); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [choix, gpsEtat]);
  useEffect(() => {
    if (!sb || !gps) return;
    void sb.rpc('fn_resolve_admin_address', { p_lng: gps.lng, p_lat: gps.lat }).then(({ data }) => {
      const r = (data as { quartier_nom: string | null; commune_nom: string | null }[] | null)?.[0];
      setLieu({ quartier: r?.quartier_nom ?? null, commune: r?.commune_nom ?? null });
    });
  }, [sb, gps]);
  // Point qui sert aux frais et au livreur : le quartier choisi (son centre), sinon la position du téléphone.
  const point = choix !== APPEL ? null : autreQ ? { lng: (autreQ.bbox[0] + autreQ.bbox[2]) / 2, lat: (autreQ.bbox[1] + autreQ.bbox[3]) / 2 } : gps;
  const commune = choix !== APPEL ? null : autreQ ? autreQ.commune : lieu?.commune ?? null;
  const horsZone = !!win && !win.partout && !!commune && !win.communes.includes(commune);

  const offerKey = lines.map((l) => l.offerId).sort().join(',');
  const cle = choix === APPEL ? (point ? `${point.lng.toFixed(5)},${point.lat.toFixed(5)}` : '') : choix ?? '';
  useEffect(() => {
    if (!sb || !cle || !offerKey) { setQuote(null); return; }
    let live = true;
    const req = choix === APPEL && point
      ? sb.rpc('fn_delivery_quote_at', { p_lng: point.lng, p_lat: point.lat, p_offers: offerKey.split(',') })
      : sb.rpc('fn_delivery_quote', { p_declaration: choix, p_offers: offerKey.split(',') });
    void req.then(({ data, error: e }) => { if (live) setQuote(e ? null : ((data as Quote[]) ?? [])); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb, cle, offerKey]);

  const fee = (quote ?? []).reduce((n, x) => n + x.fee_gnf, 0);
  const km = (quote ?? []).reduce((n, x) => n + Number(x.distance_km), 0);
  const discount = promoCheck?.discount ?? 0;
  const total = Math.max(0, cartSubtotal(lines) - discount) + fee;

  async function checkPromo() {
    const code = normalizePromoCode(promo);
    if (code.length < 3) return setPromoCheck(null);
    const { data } = await sb!.rpc('fn_promo_check', { p_code: code, p_items: lines.map((l) => ({ offer_id: l.offerId, qty: l.qty })) });
    const rows = (data as { discount_gnf: number; reason: string | null }[]) ?? [];
    setPromoCheck({ code, discount: rows.reduce((n, r) => n + r.discount_gnf, 0), reason: rows.find((r) => r.reason)?.reason ?? null });
  }

  async function lancer() {
    setError(null);
    const n = normalizeGnPhone(phone);
    if (!n) { setEditPhone(true); return setError('Écrivez un numéro guinéen pour que le livreur puisse vous appeler.'); }
    if (!choix || (choix === APPEL && !point)) { setQOuvert(true); return setError('Indiquez votre quartier pour que le livreur sache où aller.'); }
    setBusy(true);
    let decl = choix;
    if (choix === APPEL) {
      // L'adresse « à guider par appel » n'est créée qu'ici, au moment de commander (§82).
      const r = autreQ
        ? await sb!.rpc('fn_point_appel', { p_quartier: autreQ.id })
        : await sb!.rpc('fn_point_appel', { p_lng: gps!.lng, p_lat: gps!.lat, p_accuracy: gps!.acc });
      if (r.error || !r.data) {
        setBusy(false);
        return setError(/ADRESSE_ADMINISTRATIVE/.test(r.error?.message ?? '') ? 'Votre position est hors des zones connues : choisissez votre quartier.' : 'La position n’a pas pu être enregistrée. Réessayez dans un instant.');
      }
      decl = r.data as string;
    }
    const items = lines.map((l) => ({ offer_id: l.offerId, variant_id: l.variantId, qty: l.qty }));
    const code = promoCheck && promoCheck.discount > 0 ? promoCheck.code : null;
    const { data, error: err } = await sb!.rpc('fn_place_order', { p_items: items, p_declaration: decl, p_phone: n, p_payment: pay, p_source: currentSource(), ...(code ? { p_promo: code } : {}) });
    if (err) { setBusy(false); return setError(explainOrderError(err.message.replace(/^.*?:\s*/, ''), lines).slice(0, 300) || 'La commande n’a pas pu être passée.'); }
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
    router.replace(`/commandes/${orderId}?lancee=1`);
  }

  const Head = <OrderSteps current={2} back="/panier" backLabel="Retour au panier" />;
  if (busy && lines.length === 0) return <main className="mx-auto max-w-md">{Head}<div className="px-5"><Chargement enLigne texte={pay === 'orange_money' ? 'Ouverture du paiement sécurisé…' : 'Envoi de la commande…'} /></div></main>;
  if (session === undefined || (session && addrs === null)) return <main className="mx-auto max-w-md">{Head}<div className="px-5"><Chargement /></div></main>;
  if (lines.length === 0 || !aUnNom(session)) {
    return <main className="mx-auto flex max-w-md flex-col gap-4">{Head}<div className="flex flex-col gap-3 px-5"><p className="text-[16px] font-semibold text-muted">Votre panier est vide.</p><Link href="/commandes" className="text-[16px] font-extrabold text-blue-ink">Mes commandes</Link></div></main>;
  }

  const option = (on: boolean) => `flex w-full items-center gap-4 rounded-[24px] px-4 py-4 text-left ${on ? 'border-[3px] border-blue bg-card shadow-[0_6px_20px_rgba(37,99,235,0.12)]' : 'border border-line bg-card'}`;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-bg pb-40">
      {Head}
      <div className="flex flex-col gap-4 px-5">
        {/* 1. Où livrer : la position du moment (le livreur appelle pour les indications), ou une adresse déjà relevée. */}
        <Livraison
          addrs={addrs ?? []} choix={choix} changer={changer} onChanger={() => setChanger((v) => !v)} onChoisir={choisir}
          gpsEtat={gpsEtat} lieu={lieu} autreQ={autreQ} qOuvert={qOuvert} onQOuvert={setQOuvert}
          onQuartier={(h) => { setAutreQ(h); setQOuvert(false); }} onMaPosition={() => { setAutreQ(null); if (gpsEtat === 'refus') setGpsEtat('attente'); }}
          horsZone={horsZone} commune={commune} sb={sb}
          telephone={<Telephone phone={phone} edit={editPhone} onEdit={() => setEditPhone(true)} onChange={setPhone} appel={choix === APPEL} />}
        />

        {/* 2. Comment payer ? */}
        <section aria-labelledby="comment" className="flex flex-col gap-2.5">
          <h2 id="comment" className="text-[17px] font-bold text-muted">Comment voulez-vous payer ?</h2>
          <div role="radiogroup" aria-labelledby="comment" className="flex flex-col gap-2.5">
            <button type="button" role="radio" aria-checked={pay === 'livraison'} onClick={() => setPay('livraison')} className={option(pay === 'livraison')}>
              <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-ok-soft text-[28px]">💵</span>
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[19px] font-extrabold leading-tight">En espèces</span><span className="text-[15px] font-semibold text-muted">Au livreur, quand vous recevez le colis</span></span>
              <Radio on={pay === 'livraison'} />
            </button>
            <button type="button" role="radio" aria-checked={pay === 'orange_money'} disabled={!online} onClick={() => setPay('orange_money')} className={`${option(pay === 'orange_money')} disabled:opacity-50`}>
              <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-[#fff1e0] text-[28px]">📱</span>
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[19px] font-extrabold leading-tight">Mobile Money ou carte</span><span className="text-[15px] font-semibold text-muted">{online ? 'Orange Money, MTN MoMo, carte' : 'Bientôt disponible'}</span></span>
              <Radio on={pay === 'orange_money'} />
            </button>
          </div>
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
            <Garantie icon="refresh" titre="Retour" texte={`Possible ${RETOUR_HEURES} h après la remise, avec une photo.`} />
          </ul>
        </section>
        {error && <p role="alert" className="rounded-[22px] bg-[#fde8e4] px-4 py-3.5 text-[15px] font-semibold text-[#8a2a1c]">{error}</p>}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md rounded-t-[28px] bg-card px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_30px_rgba(18,20,28,0.08)]">
        <button type="button" onClick={() => void lancer()} disabled={busy || !quote || horsZone} className="flex h-[62px] w-full items-center justify-center rounded-[20px] bg-ok text-[19px] font-extrabold text-white disabled:opacity-50">
          {busy ? (pay === 'orange_money' ? 'Ouverture du paiement…' : 'Envoi…') : pay === 'orange_money' ? `Payer ${quote ? formatGnf(total) : ''} et commander` : 'Lancer la commande'}
        </button>
      </div>
    </main>
  );
}

/** Le numéro où le livreur appelle (modifiable pour cette commande). */
function Telephone({ phone, edit, onEdit, onChange, appel }: { phone: string; edit: boolean; onEdit: () => void; onChange: (v: string) => void; appel: boolean }) {
  const titre = appel ? 'Le livreur vous appellera au' : 'Le livreur vous appelle au';
  return edit || !phone ? (
    <label className="flex flex-col gap-1.5">
      <span className="text-[15px] font-bold text-muted">{titre}</span>
      <input value={phone} onChange={(e) => onChange(e.target.value)} autoFocus={edit} inputMode="tel" autoComplete="tel" placeholder="6.. .. .. .." className="h-14 w-full rounded-2xl border border-line bg-bg px-4 text-[19px] font-bold outline-none focus:border-blue" />
    </label>
  ) : (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-bg"><Icon name="phone" size={20} stroke={2.2} /></span>
      <span className="flex min-w-0 flex-1 flex-col"><span className="text-[14px] font-bold text-muted">{titre}</span><span className="text-[20px] font-extrabold">{phone}</span></span>
      <button type="button" onClick={onEdit} className="h-11 shrink-0 px-2 text-[15px] font-extrabold text-blue-ink">Changer</button>
    </div>
  );
}

/**
 * Où livrer (§82). Sans adresse relevée : « Vous êtes à Kipé · Ratoma », le livreur vous appellera pour vous trouver — la première
 * fois seulement. Avec des adresses relevées par un livreur : l'adresse choisie en évidence, les autres repliées, et « Un autre
 * endroit » (même principe : le livreur appelle, puis relève ce nouvel emplacement).
 */
function Livraison(p: {
  addrs: Addr[]; choix: string | null; changer: boolean; onChanger: () => void; onChoisir: (id: string) => void;
  gpsEtat: 'attente' | 'cherche' | 'ok' | 'refus'; lieu: Lieu | null; autreQ: QuartierHit | null; qOuvert: boolean; onQOuvert: (v: boolean) => void;
  onQuartier: (h: QuartierHit) => void; onMaPosition: () => void; horsZone: boolean; commune: string | null;
  sb: ReturnType<typeof browserClient>; telephone: React.ReactNode;
}) {
  const appel = p.choix === APPEL;
  const choisie = p.addrs.find((a) => a.id === p.choix) ?? null;
  const ligneLieu = p.autreQ ? [p.autreQ.nom, p.autreQ.commune].filter(Boolean).join(' · ') : p.lieu ? [p.lieu.quartier, p.lieu.commune].filter(Boolean).join(' · ') : '';
  return (
    <section aria-labelledby="ou" className="flex flex-col gap-2.5">
      <h2 id="ou" className="text-[17px] font-bold text-muted">Où livrer ?</h2>
      {!appel && choisie ? (
        <div className="flex flex-col gap-3 rounded-[24px] border-[3px] border-blue bg-card p-4 shadow-[0_6px_20px_rgba(37,99,235,0.12)]">
          <div className="flex items-center gap-3.5">
            <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue text-white"><Icon name="pin" size={22} stroke={2.2} /></span>
            <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-[20px] font-extrabold leading-tight">{addrName(choisie)}</span><span className="truncate text-[15px] font-semibold text-muted">{addrPlace(choisie) || choisie.hailand_code}</span></span>
          </div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] font-semibold leading-snug text-ok">Le livreur connaît déjà votre porte.<Link href="/compte/adresses" className="font-extrabold text-blue-ink underline underline-offset-2">Voir mon adresse</Link></p>
          <div className="border-t border-line-soft pt-3">{p.telephone}</div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-[24px] border-[3px] border-blue bg-card p-4 shadow-[0_6px_20px_rgba(37,99,235,0.12)]">
          <div className="flex items-center gap-3.5">
            <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue text-white"><Icon name="pin" size={22} stroke={2.2} /></span>
            <span className="flex min-w-0 flex-1 flex-col" aria-live="polite">
              {ligneLieu ? (
                <><span className="text-[14px] font-bold text-muted">{p.autreQ ? 'Livraison à' : 'Vous êtes à'}</span><span className="text-[21px] font-extrabold leading-tight">{ligneLieu}</span></>
              ) : p.gpsEtat === 'refus' ? (
                <span className="text-[18px] font-extrabold leading-tight">Dans quel quartier livrer ?</span>
              ) : (
                <span className="text-[17px] font-bold text-muted">Recherche de votre quartier…</span>
              )}
            </span>
          </div>
          {p.horsZone && <p role="alert" className="rounded-2xl bg-[#fde8e4] px-3.5 py-3 text-[15px] font-semibold leading-snug text-[#8a2a1c]">Nous ne livrons pas encore à {p.commune}.</p>}
          <div className="border-t border-line-soft pt-3">{p.telephone}</div>
          <p className="text-[15px] font-semibold leading-snug">Il vous appellera pour vous trouver. <span className="text-muted">Seulement cette fois : ensuite, il connaîtra votre porte.</span></p>
          {p.qOuvert ? (
            <ChercheQuartier sb={p.sb} onChoix={p.onQuartier} onFermer={p.gpsEtat === 'refus' && !p.autreQ ? undefined : () => p.onQOuvert(false)} />
          ) : p.autreQ && p.gpsEtat !== 'refus' ? (
            <button type="button" onClick={p.onMaPosition} className="self-start text-[15px] font-bold text-blue-ink">Utiliser ma position</button>
          ) : (
            <button type="button" onClick={() => p.onQOuvert(true)} className="self-start text-[15px] font-bold text-blue-ink">Livrer dans un autre quartier ?</button>
          )}
        </div>
      )}
      {p.addrs.length > 0 && (
        <>
          <button type="button" onClick={p.onChanger} aria-expanded={p.changer} className="flex h-12 items-center justify-between rounded-[20px] bg-card px-4 text-[16px] font-extrabold">
            {appel ? 'Choisir une de mes adresses' : 'Changer d’adresse'}<Icon name="chevron" size={18} stroke={2.4} className={p.changer ? '-rotate-90' : 'rotate-90'} />
          </button>
          {p.changer && (
            <ul className="flex flex-col gap-2">
              {p.addrs.filter((a) => a.id !== p.choix).map((a) => (
                <li key={a.id}><button type="button" onClick={() => p.onChoisir(a.id)} className="flex w-full items-center gap-3 rounded-[20px] border border-line bg-card px-4 py-3 text-left">
                  <Icon name="pin" size={20} stroke={2.2} /><span className="flex min-w-0 flex-col"><span className="truncate text-[17px] font-extrabold">{addrName(a)}</span><span className="truncate text-[14px] font-semibold text-muted">{addrPlace(a) || a.hailand_code}</span></span>
                </button></li>
              ))}
              {!appel && (
                <li><button type="button" onClick={() => p.onChoisir(APPEL)} className="flex w-full items-center gap-3 rounded-[20px] border border-dashed border-line bg-card px-4 py-3 text-left">
                  <Icon name="phone" size={20} stroke={2.2} /><span className="flex min-w-0 flex-col"><span className="text-[17px] font-extrabold">Un autre endroit</span><span className="text-[14px] font-semibold text-muted">Le livreur vous appellera pour vous trouver.</span></span>
                </button></li>
              )}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

/** Recherche du quartier par son nom (table partagée `quartiers`). */
function ChercheQuartier({ sb, onChoix, onFermer }: { sb: ReturnType<typeof browserClient>; onChoix: (h: QuartierHit) => void; onFermer?: () => void }) {
  const [texte, setTexte] = useState('');
  const [hits, setHits] = useState<QuartierHit[]>([]);
  useEffect(() => {
    if (!sb || texte.trim().length < 2) { setHits([]); return; }
    let live = true;
    const t = window.setTimeout(() => { void searchQuartiers(sb, texte).then((h) => { if (live) setHits(h); }); }, 250);
    return () => { live = false; window.clearTimeout(t); };
  }, [sb, texte]);
  return (
    <div className="flex flex-col gap-2">
      <input value={texte} onChange={(e) => setTexte(e.target.value)} autoFocus type="search" enterKeyHint="search" placeholder="Votre quartier (ex. Kipé, Nongo…)" aria-label="Chercher votre quartier"
        className="h-14 w-full rounded-2xl border border-line bg-bg px-4 text-[17px] font-semibold outline-none focus:border-blue" />
      {hits.length > 0 && (
        <ul className="flex flex-col overflow-hidden rounded-2xl border border-line-soft">
          {hits.map((h) => (
            <li key={h.id}><button type="button" onClick={() => onChoix(h)} className="flex w-full flex-col items-start px-4 py-3 text-left active:bg-bg">
              <span className="text-[17px] font-extrabold">{h.nom}</span>{h.commune && <span className="text-[14px] font-semibold text-muted">{h.commune}</span>}
            </button></li>
          ))}
        </ul>
      )}
      {onFermer && <button type="button" onClick={onFermer} className="self-start text-[14px] font-bold text-muted">Annuler</button>}
    </div>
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
