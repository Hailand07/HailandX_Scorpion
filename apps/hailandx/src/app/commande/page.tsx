'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Chargement } from '@hailandx/ui';
import { ficheLivraison, formatGnf, formatGnPhone, normalizeGnPhone, type DeliveryWindow } from '@hailandx/commerce';
import { aUnNom, browserClient, Icon, useSession } from '@hailandx/kit';
import { searchQuartiers, type QuartierHit } from '@hailandx/scorpion';
import { useCart } from '@/lib/cart';
import { OrderSteps } from '@/components/OrderSteps';
import { addrName, addrPlace, myAddresses, type Addr } from '@/lib/addresses';
import { garderLivraison, lireLivraison } from '@/lib/livraison';

const NOUVELLE = 'nouvelle';
type Gps = { lng: number; lat: number; acc: number };
interface Quote { fee_gnf: number }

/**
 * Étape 2 sur 3 : Livraison (§88, demande du fondateur : l'adresse a sa propre page, complète, sans phrases inutiles).
 * - Adresse : les adresses du compte (relevées par un livreur et vérifiées) à choisir, ou « Nouvelle adresse » : la position du
 *   téléphone (prise en silence, montrée par le nom du quartier) ou un quartier cherché par son nom. Pour une nouvelle adresse,
 *   le livreur appelle le client pour trouver sa porte (§82), puis la relève.
 * - Contact : le numéro où le livreur appelle (celui du compte, modifiable pour cette commande).
 * - En bas : frais et créneau de livraison, « Continuer » vers le paiement. Zone non desservie : on ne continue pas.
 */
function LivraisonEtape() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const lines = useCart();
  const [addrs, setAddrs] = useState<Addr[] | null>(null);
  const [choix, setChoix] = useState<string | null>(null);
  const [gps, setGps] = useState<Gps | null>(null);
  const [gpsEtat, setGpsEtat] = useState<'attente' | 'cherche' | 'ok' | 'refus'>('attente');
  const [lieuGps, setLieuGps] = useState<{ quartier: string | null; commune: string | null } | null>(null);
  const [quartier, setQuartier] = useState<QuartierHit | null>(null);
  const [cherche, setCherche] = useState(false);
  const [phone, setPhone] = useState('');
  const [editPhone, setEditPhone] = useState(false);
  const [win, setWin] = useState<DeliveryWindow | null>(null);
  const [quote, setQuote] = useState<Quote[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  // Adresses du compte, numéro du compte, créneau ; reprise du choix précédent si le client revient du paiement.
  useEffect(() => {
    if (!sb || !session) return;
    const avant = lireLivraison();
    setPhone(avant?.telephone || (session.user.phone ? formatGnPhone(session.user.phone.startsWith('+') ? session.user.phone : `+${session.user.phone}`) : ''));
    void sb.rpc('fn_delivery_window').then(({ data }) => setWin((data as DeliveryWindow | null) ?? null));
    void myAddresses(sb, session.user.id).then((list) => {
      setAddrs(list);
      if (avant?.sorte === 'adresse' && list.some((a) => a.id === avant.id)) setChoix(avant.id);
      else if (avant?.sorte === 'nouvelle' || list.length === 0) setChoix(NOUVELLE);
      else setChoix(list[0].id);
    });
  }, [sb, session]);

  // Nouvelle adresse : la position est lue une fois, sans rien demander d'autre ; refusée → recherche du quartier.
  useEffect(() => {
    if (choix !== NOUVELLE || gpsEtat !== 'attente') return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setGpsEtat('refus'); setCherche(true); return; }
    setGpsEtat('cherche');
    navigator.geolocation.getCurrentPosition(
      (p) => { setGps({ lng: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy }); setGpsEtat('ok'); },
      () => { setGpsEtat('refus'); setCherche(true); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [choix, gpsEtat]);
  useEffect(() => {
    if (!sb || !gps) return;
    void sb.rpc('fn_resolve_admin_address', { p_lng: gps.lng, p_lat: gps.lat }).then(({ data }) => {
      const r = (data as { quartier_nom: string | null; commune_nom: string | null }[] | null)?.[0];
      setLieuGps({ quartier: r?.quartier_nom ?? null, commune: r?.commune_nom ?? null });
    });
  }, [sb, gps]);

  const nouvelle = choix === NOUVELLE;
  const choisie = addrs?.find((a) => a.id === choix) ?? null;
  const point = !nouvelle ? null : quartier ? { lng: (quartier.bbox[0] + quartier.bbox[2]) / 2, lat: (quartier.bbox[1] + quartier.bbox[3]) / 2 } : gps;
  const nomQuartier = quartier ? quartier.nom : lieuGps?.quartier ?? '';
  const nomCommune = quartier ? quartier.commune : lieuGps?.commune ?? null;
  const lieuNouveau = [nomQuartier, nomCommune].filter(Boolean).join(' · ');
  const commune = !nouvelle ? choisie?.commune_nom ?? null : quartier ? quartier.commune : lieuGps?.commune ?? null;
  const horsZone = !!win && !win.partout && !!commune && !win.communes.includes(commune);

  // Frais de livraison pour le choix en cours.
  const offerKey = lines.map((l) => l.offerId).sort().join(',');
  const cle = nouvelle ? (point ? `${point.lng.toFixed(5)},${point.lat.toFixed(5)}` : '') : choix ?? '';
  useEffect(() => {
    if (!sb || !cle || !offerKey) { setQuote(null); return; }
    let live = true;
    const req = nouvelle && point
      ? sb.rpc('fn_delivery_quote_at', { p_lng: point.lng, p_lat: point.lat, p_offers: offerKey.split(',') })
      : sb.rpc('fn_delivery_quote', { p_declaration: choix, p_offers: offerKey.split(',') });
    void req.then(({ data, error }) => { if (live) setQuote(error ? null : ((data as Quote[]) ?? [])); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb, cle, offerKey]);
  const fee = (quote ?? []).reduce((n, x) => n + x.fee_gnf, 0);
  const quand = ficheLivraison(win)?.quand ?? null;

  function continuer() {
    setErreur(null);
    const tel = normalizeGnPhone(phone);
    if (!tel) { setEditPhone(true); return setErreur('Numéro de téléphone incorrect.'); }
    if (nouvelle) {
      if (!point) { setCherche(true); return setErreur('Choisissez le quartier de livraison.'); }
      garderLivraison({ sorte: 'nouvelle', lng: point.lng, lat: point.lat, acc: quartier ? null : gps?.acc ?? null, quartierId: quartier?.id ?? null, lieu: lieuNouveau, telephone: formatGnPhone(tel) });
    } else if (choisie) {
      garderLivraison({ sorte: 'adresse', id: choisie.id, nom: addrName(choisie), lieu: addrPlace(choisie), telephone: formatGnPhone(tel) });
    } else return;
    router.push('/commande/paiement');
  }

  const Head = <OrderSteps current={2} back="/panier" backLabel="Retour au panier" />;
  if (session === undefined || (session && addrs === null)) return <main className="mx-auto max-w-md">{Head}<div className="px-5"><Chargement /></div></main>;
  if (lines.length === 0 || !aUnNom(session)) {
    return <main className="mx-auto flex max-w-md flex-col gap-4">{Head}<div className="flex flex-col gap-3 px-5"><p className="text-[16px] font-semibold text-muted">Votre panier est vide.</p><Link href="/commandes" className="text-[16px] font-extrabold text-blue-ink">Mes commandes</Link></div></main>;
  }

  const pret = !!quote && !horsZone && (nouvelle ? !!point : !!choisie);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 bg-bg pb-44">
      {Head}
      <div className="flex flex-col gap-6 px-5">
        <section aria-labelledby="adresse" className="flex flex-col gap-2.5">
          <h2 id="adresse" className="px-1 text-[13px] font-extrabold uppercase tracking-[0.06em] text-muted">Adresse</h2>
          <div role="radiogroup" aria-labelledby="adresse" className="flex flex-col gap-2.5">
            {(addrs ?? []).map((a) => (
              <Option key={a.id} on={choix === a.id} onClick={() => { setChoix(a.id); setErreur(null); }}
                titre={addrName(a)} detail={addrPlace(a) || a.hailand_code || ''} code={a.hailand_code}
                badge={a.detected_level >= 3 ? 'Certifiée' : null} />
            ))}
            {(addrs ?? []).length > 0 ? (
              <Option on={nouvelle} onClick={() => { setChoix(NOUVELLE); setErreur(null); }} titre="Nouvelle adresse" detail={nouvelle ? '' : 'Ailleurs dans Conakry'} icone="plus" />
            ) : null}
          </div>

          {nouvelle && (
            <div className="flex flex-col gap-3 rounded-[22px] bg-card p-4">
              {cherche ? (
                <ChercheQuartier sb={sb} onChoix={(h) => { setQuartier(h); setCherche(false); setErreur(null); }}
                  onAnnuler={gpsEtat === 'refus' && !quartier ? undefined : () => setCherche(false)} />
              ) : (
                <div className="flex items-center gap-3.5">
                  <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-soft text-blue"><Icon name="pin" size={22} stroke={2.2} /></span>
                  <span className="flex min-w-0 flex-1 flex-col" aria-live="polite">
                    <span className="text-[13px] font-bold text-muted">{quartier ? 'Quartier choisi' : 'Position actuelle'}</span>
                    <span className="text-[19px] font-extrabold leading-tight [overflow-wrap:anywhere]">{nomQuartier || (gpsEtat === 'cherche' || (gps && !lieuGps) ? 'Localisation…' : 'Quartier inconnu')}</span>
                    {nomQuartier && nomCommune && <span className="text-[15px] font-semibold text-muted">{nomCommune}</span>}
                  </span>
                  <button type="button" onClick={() => setCherche(true)} className="h-11 shrink-0 px-1 text-[15px] font-extrabold text-blue-ink">Modifier</button>
                </div>
              )}
              {quartier && gpsEtat === 'ok' && !cherche && (
                <button type="button" onClick={() => setQuartier(null)} className="flex items-center gap-2 self-start text-[14px] font-bold text-muted"><Icon name="pin" size={16} stroke={2.2} />Utiliser ma position actuelle</button>
              )}
              <p className="flex items-start gap-2.5 border-t border-line-soft pt-3 text-[14.5px] font-semibold leading-snug text-muted">
                <Icon name="phone" size={18} stroke={2.2} className="mt-0.5 shrink-0" />Le livreur vous appellera pour trouver votre porte.
              </p>
            </div>
          )}
          {horsZone && <p role="alert" className="rounded-[18px] bg-[#fde8e4] px-4 py-3 text-[15px] font-semibold text-[#8a2a1c]">Livraison indisponible à {commune} pour le moment.</p>}
        </section>

        <section aria-labelledby="contact" className="flex flex-col gap-2.5">
          <h2 id="contact" className="px-1 text-[13px] font-extrabold uppercase tracking-[0.06em] text-muted">Contact</h2>
          {editPhone || !phone ? (
            <label className="flex flex-col gap-1.5 rounded-[22px] bg-card p-4">
              <span className="text-[13px] font-bold text-muted">Téléphone</span>
              <input value={phone} onChange={(e) => { setPhone(e.target.value); setErreur(null); }} autoFocus={editPhone} inputMode="tel" autoComplete="tel" placeholder="620 00 00 00"
                className="h-14 w-full rounded-2xl border border-line bg-bg px-4 text-[19px] font-bold outline-none focus:border-blue" />
            </label>
          ) : (
            <div className="flex items-center gap-3.5 rounded-[22px] bg-card p-4">
              <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-bg"><Icon name="phone" size={21} stroke={2.2} /></span>
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[13px] font-bold text-muted">Téléphone</span><span className="text-[19px] font-extrabold">{phone}</span></span>
              <button type="button" onClick={() => setEditPhone(true)} className="h-11 shrink-0 px-1 text-[15px] font-extrabold text-blue-ink">Modifier</button>
            </div>
          )}
        </section>

        {erreur && <p role="alert" className="rounded-[18px] bg-[#fde8e4] px-4 py-3 text-[15px] font-semibold text-[#8a2a1c]">{erreur}</p>}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md flex-col gap-3 rounded-t-[28px] bg-card px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_30px_rgba(18,20,28,0.08)]">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] font-bold">Livraison</span>
            {quand && <span className="truncate text-[13px] font-semibold text-muted">{quand}</span>}
          </span>
          <span className="shrink-0 text-[18px] font-extrabold">{quote ? formatGnf(fee) : horsZone || (nouvelle && !point) ? '—' : '…'}</span>
        </div>
        <button type="button" onClick={continuer} disabled={!pret} className="flex h-[60px] w-full items-center justify-center gap-2 rounded-[20px] bg-blue text-[18px] font-extrabold text-white disabled:opacity-40">
          Continuer<Icon name="chevron" size={22} stroke={2.6} />
        </button>
      </div>
    </main>
  );
}

/** Une adresse à choisir (bouton radio) : nom, quartier et commune, Hailand Code. */
function Option({ on, onClick, titre, detail, code, badge, icone = 'pin' }: { on: boolean; onClick: () => void; titre: string; detail: string; code?: string | null; badge?: string | null; icone?: 'pin' | 'plus' }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick}
      className={`flex w-full items-center gap-3.5 rounded-[22px] bg-card p-4 text-left ${on ? 'outline outline-[3px] -outline-offset-[3px] outline-blue' : 'outline outline-1 -outline-offset-1 outline-line-soft'}`}>
      <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${on ? 'bg-blue text-white' : 'bg-bg text-ink'}`}><Icon name={icone} size={22} stroke={2.2} /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span className="min-w-0 text-[18px] font-extrabold leading-tight [overflow-wrap:anywhere]">{titre}</span>
          {badge && <span className="shrink-0 rounded-full bg-ok-soft px-2 py-0.5 text-[11.5px] font-extrabold text-ok">{badge}</span>}
        </span>
        {detail && <span className="text-[15px] font-semibold text-muted">{detail}</span>}
        {code && detail !== code && <span className="truncate font-display text-[13px] font-semibold tracking-[0.03em] text-faint">{code}</span>}
      </span>
      <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[3px] ${on ? 'border-blue' : 'border-line'}`}>{on && <span className="h-3.5 w-3.5 rounded-full bg-blue" />}</span>
    </button>
  );
}

/** Recherche du quartier par son nom (table partagée `quartiers`). */
function ChercheQuartier({ sb, onChoix, onAnnuler }: { sb: ReturnType<typeof browserClient>; onChoix: (h: QuartierHit) => void; onAnnuler?: () => void }) {
  const [texte, setTexte] = useState('');
  const [hits, setHits] = useState<QuartierHit[] | null>([]);
  useEffect(() => {
    if (!sb || texte.trim().length < 2) { setHits([]); return; }
    let live = true;
    setHits(null);
    const t = window.setTimeout(() => { void searchQuartiers(sb, texte).then((h) => { if (live) setHits(h); }); }, 250);
    return () => { live = false; window.clearTimeout(t); };
  }, [sb, texte]);
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-muted">Quartier de livraison</span>
        <input value={texte} onChange={(e) => setTexte(e.target.value)} autoFocus type="search" enterKeyHint="search" placeholder="Ex. Kipé, Nongo, Matoto"
          className="h-14 w-full rounded-2xl border border-line bg-bg px-4 text-[17px] font-semibold outline-none focus:border-blue" />
      </label>
      {hits && hits.length > 0 && (
        <ul className="flex flex-col overflow-hidden rounded-2xl border border-line-soft">
          {hits.map((h) => (
            <li key={h.id} className="border-b border-line-soft last:border-b-0"><button type="button" onClick={() => onChoix(h)} className="flex w-full flex-col items-start px-4 py-3 text-left active:bg-bg">
              <span className="text-[17px] font-extrabold">{h.nom}</span>{h.commune && <span className="text-[14px] font-semibold text-muted">{h.commune}</span>}
            </button></li>
          ))}
        </ul>
      )}
      {texte.trim().length >= 2 && hits?.length === 0 && <p className="px-1 text-[14px] font-semibold text-muted">Aucun quartier trouvé.</p>}
      {onAnnuler && <button type="button" onClick={onAnnuler} className="self-start px-1 text-[14px] font-bold text-muted">Annuler</button>}
    </div>
  );
}

export default function CommandePage() { return <Suspense><LivraisonEtape /></Suspense>; }
