'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Chargement } from '@hailandx/ui';
import { ficheLivraison, formatGnf, formatGnPhone, normalizeGnPhone, type DeliveryWindow } from '@hailandx/commerce';
import { aUnNom, browserClient, Icon, useSession } from '@hailandx/kit';
import { searchQuartiers, type QuartierHit } from '@hailandx/scorpion';
import { useCart } from '@/lib/cart';
import { OrderSteps } from '@/components/OrderSteps';
import { AdresseCarte, AdresseLigne } from '@/components/AdresseCarte';
import { garderActuelle, lireActuelle, ordonner, useMesAdresses } from '@/lib/mesAdresses';
import { garderLivraison, lireLivraison } from '@/lib/livraison';

/** Ce qui est choisi : une adresse du compte (son id), la position actuelle (première commande), ou un autre endroit (quartier cherché). */
const POSITION = 'position';
const AUTRE = 'autre';
type Gps = { lng: number; lat: number; acc: number };
interface Quote { fee_gnf: number }

/**
 * Étape 2 sur 3 : Livraison (§88, refaite au §89 selon les précisions du fondateur).
 * - Client qui a déjà une adresse : une seule grande carte, l'adresse de livraison actuelle (vue du ciel et façade à faire défiler,
 *   quartier en grand, Hailand Code ; pas de « Domicile » ni « Travail »). Ses autres adresses sont repliées en petites cartes ;
 *   en choisir une la fait passer dans la grande carte.
 * - Première commande : « Votre position actuelle » (le GPS, pris en silence, donne le quartier ; il est dit clairement que c'est
 *   sa position du moment). Le livreur appelle pour trouver la porte (§82).
 * - Dans les deux cas, « Livrer à un autre endroit » : on cherche le quartier par son nom (le GPS n'intervient plus).
 * - Pour tous (§100, demande du fondateur) : « Me livrer ici » prend la position actuelle du téléphone (chez un cousin, au bureau…),
 *   sans passer par la recherche. Position refusée ou introuvable : on revient au choix d'avant, avec une phrase claire.
 * - Contact (téléphone), puis en bas : frais, créneau, « Continuer ».
 */
function LivraisonEtape() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const lines = useCart();
  const list = useMesAdresses();
  const [actuelle, setActuelle] = useState<string | null>(null);
  const [choix, setChoix] = useState<string | null>(null);
  const [avantAutre, setAvantAutre] = useState<string | null>(null);
  const [replie, setReplie] = useState(true);
  const [gps, setGps] = useState<Gps | null>(null);
  const [gpsEtat, setGpsEtat] = useState<'attente' | 'cherche' | 'ok' | 'refus'>('attente');
  const [lieuGps, setLieuGps] = useState<{ quartier: string | null; commune: string | null } | null>(null);
  const [quartier, setQuartier] = useState<QuartierHit | null>(null);
  const [phone, setPhone] = useState('');
  const [editPhone, setEditPhone] = useState(false);
  const [win, setWin] = useState<DeliveryWindow | null>(null);
  const [quote, setQuote] = useState<Quote[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [gpsErreur, setGpsErreur] = useState(false);
  // Position demandée exprès (« Me livrer ici ») : en cas d'échec, on revient au choix d'avant au lieu de la recherche.
  const voulue = useRef<string | null>(null);

  useEffect(() => {
    if (!sb || !session) return;
    const avant = lireLivraison();
    setPhone(avant?.telephone || (session.user.phone ? formatGnPhone(session.user.phone.startsWith('+') ? session.user.phone : `+${session.user.phone}`) : ''));
    void sb.rpc('fn_delivery_window').then(({ data }) => setWin((data as DeliveryWindow | null) ?? null));
  }, [sb, session]);

  // Choix de départ : l'adresse retenue au paiement précédent, sinon l'adresse de livraison actuelle ; sans adresse, la position.
  useEffect(() => {
    if (!list || choix) return;
    const avant = lireLivraison();
    const act = avant?.sorte === 'adresse' && list.some((a) => a.id === avant.id) ? avant.id : lireActuelle();
    setActuelle(act);
    const rang = ordonner(list, act);
    setChoix(rang[0]?.id ?? POSITION);
  }, [list, choix]);

  // Position actuelle (première commande seulement) : lue une fois, en silence ; refusée → recherche du quartier.
  useEffect(() => {
    if (choix !== POSITION || gpsEtat !== 'attente') return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setGpsEtat('refus'); setChoix(AUTRE); return; }
    setGpsEtat('cherche');
    navigator.geolocation.getCurrentPosition(
      (p) => { setGps({ lng: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy }); setGpsEtat('ok'); },
      () => {
        setGpsEtat('refus');
        const retour = voulue.current; voulue.current = null;
        if (retour) { setChoix(retour); setGpsErreur(true); } else setChoix(AUTRE);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  }, [choix, gpsEtat]);
  useEffect(() => {
    if (!sb || !gps) return;
    void sb.rpc('fn_resolve_admin_address', { p_lng: gps.lng, p_lat: gps.lat }).then(({ data }) => {
      const r = (data as { quartier_nom: string | null; commune_nom: string | null }[] | null)?.[0];
      setLieuGps({ quartier: r?.quartier_nom ?? null, commune: r?.commune_nom ?? null });
    });
  }, [sb, gps]);

  const rangees = list ? ordonner(list, choix && choix !== POSITION && choix !== AUTRE ? choix : actuelle) : [];
  const choisie = rangees.find((a) => a.id === choix) ?? null;
  const autres = rangees.filter((a) => a.id !== choisie?.id);
  const point = choix === POSITION ? gps : choix === AUTRE && quartier ? { lng: (quartier.bbox[0] + quartier.bbox[2]) / 2, lat: (quartier.bbox[1] + quartier.bbox[3]) / 2 } : null;
  const commune = choisie ? choisie.commune : choix === POSITION ? lieuGps?.commune ?? null : quartier?.commune ?? null;
  const horsZone = !!win && !win.partout && !!commune && !win.communes.includes(commune);

  const offerKey = lines.map((l) => l.offerId).sort().join(',');
  const cle = choisie ? choisie.id : point ? `${point.lng.toFixed(5)},${point.lat.toFixed(5)}` : '';
  useEffect(() => {
    if (!sb || !cle || !offerKey) { setQuote(null); return; }
    let live = true;
    const req = choisie
      ? sb.rpc('fn_delivery_quote', { p_declaration: choisie.id, p_offers: offerKey.split(',') })
      : sb.rpc('fn_delivery_quote_at', { p_lng: point!.lng, p_lat: point!.lat, p_offers: offerKey.split(',') });
    void req.then(({ data, error }) => { if (live) setQuote(error ? null : ((data as Quote[]) ?? [])); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb, cle, offerKey]);
  const fee = (quote ?? []).reduce((n, x) => n + x.fee_gnf, 0);
  const quand = ficheLivraison(win)?.quand ?? null;

  const versAutre = () => { setGpsErreur(false); setAvantAutre(choix); setChoix(AUTRE); setQuartier(null); setErreur(null); };
  const versPosition = () => {
    voulue.current = choix && choix !== POSITION ? choix : rangees[0]?.id ?? null;
    setAvantAutre(choix); setChoix(POSITION); setErreur(null); setGpsErreur(false);
    if (gpsEtat !== 'ok') { setGps(null); setLieuGps(null); setGpsEtat('attente'); }
  };
  const annulerAutre = () => { setQuartier(null); setChoix(avantAutre && avantAutre !== AUTRE ? avantAutre : rangees[0]?.id ?? POSITION); };
  const choisirAdresse = (id: string) => { setGpsErreur(false); setChoix(id); setReplie(true); setErreur(null); };

  function continuer() {
    setErreur(null);
    const tel = normalizeGnPhone(phone);
    if (!tel) { setEditPhone(true); return setErreur('Numéro de téléphone incorrect.'); }
    if (choisie) {
      garderActuelle(choisie.id);
      garderLivraison({ sorte: 'adresse', id: choisie.id, nom: choisie.quartier || choisie.hailand_code || 'Mon adresse', lieu: choisie.commune ?? '', telephone: formatGnPhone(tel) });
    } else if (point) {
      const nom = choix === POSITION ? lieuGps?.quartier : quartier?.nom;
      garderLivraison({ sorte: 'nouvelle', lng: point.lng, lat: point.lat, acc: choix === POSITION ? gps?.acc ?? null : null, quartierId: choix === AUTRE ? quartier?.id ?? null : null, lieu: [nom, commune].filter(Boolean).join(' · '), telephone: formatGnPhone(tel) });
    } else return setErreur('Choisissez le quartier de livraison.');
    router.push('/commande/paiement');
  }

  // §96 : pas encore de compte nommé → l'étape « Votre numéro », seule sur sa page.
  useEffect(() => { if (session !== undefined && !aUnNom(session) && lines.length > 0) router.replace('/commande/numero'); }, [session, lines.length, router]);
  const Head = <OrderSteps etape="livraison" back="/panier" backLabel="Retour au panier" />;
  if (session === undefined || (session && (list === null || choix === null))) return <main className="mx-auto max-w-md">{Head}<div className="px-5"><Chargement /></div></main>;
  if (lines.length === 0 || !aUnNom(session)) {
    return <main className="mx-auto flex max-w-md flex-col gap-4">{Head}<div className="flex flex-col gap-3 px-5"><p className="text-[16px] font-semibold text-muted">Votre panier est vide.</p><Link href="/commandes" className="text-[16px] font-extrabold text-blue-ink">Mes commandes</Link></div></main>;
  }

  const pret = !!quote && !horsZone && (!!choisie || !!point);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 bg-bg pb-44">
      {Head}
      <div className="flex flex-col gap-6 px-5">
        <section aria-labelledby="adresse" className="flex flex-col gap-3">
          <h2 id="adresse" className="px-1 text-[13px] font-extrabold uppercase tracking-[0.06em] text-muted">Adresse de livraison</h2>

          {choisie ? (
            <AdresseCarte a={choisie} />
          ) : choix === POSITION ? (
            <PositionActuelle quartier={lieuGps?.quartier ?? null} commune={lieuGps?.commune ?? null} enCours={gpsEtat === 'cherche' || (!!gps && !lieuGps)} onAnnuler={rangees.length > 0 ? annulerAutre : undefined} />
          ) : (
            <AutreEndroit sb={sb} quartier={quartier} onPosition={versPosition} onQuartier={(h) => { setQuartier(h); setErreur(null); }} onAnnuler={avantAutre !== null || rangees.length > 0 || gpsEtat === 'ok' ? annulerAutre : undefined} />
          )}

          {horsZone && <p role="alert" className="rounded-[18px] bg-[#fde8e4] px-4 py-3 text-[15px] font-semibold text-[#8a2a1c]">Livraison indisponible à {commune} pour le moment.</p>}

          {/* Position refusée ou introuvable : dit juste sous l'adresse, là où le client regarde. */}
          {gpsErreur && choix !== POSITION && <p role="alert" className="rounded-[18px] bg-[#fde8e4] px-4 py-3 text-[15px] font-semibold text-[#8a2a1c]">Position introuvable. Autorisez la localisation du téléphone, ou cherchez le quartier.</p>}

          {/* Deux façons de livrer ailleurs, côte à côte : ici (la position du téléphone), ou un quartier cherché par son nom. */}
          {choix !== AUTRE && (
            <div className="flex flex-col">
              {choix !== POSITION && (
                <button type="button" onClick={versPosition} className="flex h-12 items-center gap-2 self-start px-1 text-[16px] font-extrabold text-blue-ink">
                  <Icon name="pin" size={19} stroke={2.4} />Me livrer ici, à ma position actuelle
                </button>
              )}
              <button type="button" onClick={versAutre} className="flex h-12 items-center gap-2 self-start px-1 text-[16px] font-extrabold text-blue-ink">
                <Icon name="search" size={19} stroke={2.4} />Livrer à un autre endroit
              </button>
            </div>
          )}

          {autres.length > 0 && (
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => setReplie((v) => !v)} aria-expanded={!replie} className="flex h-12 items-center justify-between px-1 text-[15px] font-extrabold text-muted">
                {choisie ? 'Mes autres adresses' : 'Mes adresses'} · {autres.length}
                <Icon name="chevron" size={18} stroke={2.4} className={replie ? 'rotate-90' : '-rotate-90'} />
              </button>
              {!replie && autres.map((a) => <AdresseLigne key={a.id} a={a} onClick={() => choisirAdresse(a.id)} droite={<span className="shrink-0 text-[14px] font-extrabold text-blue-ink">Choisir</span>} />)}
            </div>
          )}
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
          <span className="shrink-0 text-[18px] font-extrabold">{quote ? formatGnf(fee) : horsZone || (!choisie && !point) ? '—' : '…'}</span>
        </div>
        <button type="button" onClick={continuer} disabled={!pret} className="flex h-[60px] w-full items-center justify-center gap-2 rounded-[20px] bg-blue text-[18px] font-extrabold text-white disabled:opacity-40">
          Continuer<Icon name="chevron" size={22} stroke={2.6} />
        </button>
      </div>
    </main>
  );
}

/** Première commande : la position du téléphone, dite comme telle (« Votre position actuelle »), et l'appel du livreur. */
function PositionActuelle({ quartier, commune, enCours, onAnnuler }: { quartier: string | null; commune: string | null; enCours: boolean; onAnnuler?: () => void }) {
  return (
    <article className="flex flex-col gap-4 rounded-[26px] bg-card p-5 outline outline-[3px] -outline-offset-[3px] outline-blue">
      <div className="flex items-center justify-between gap-2">
        <span className="flex w-fit items-center gap-2 rounded-full bg-blue-soft px-3 py-1.5 text-[13px] font-extrabold text-blue-ink">
          <span aria-hidden="true" className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-blue" /></span>
          Votre position actuelle
        </span>
        {onAnnuler && <button type="button" onClick={onAnnuler} className="h-9 px-1 text-[14px] font-bold text-muted">Annuler</button>}
      </div>
      <div className="flex flex-col gap-0.5" aria-live="polite">
        <h3 className="font-display text-[26px] font-semibold leading-tight [overflow-wrap:anywhere]">{quartier || (enCours ? 'Localisation…' : 'Quartier inconnu')}</h3>
        {quartier && commune && <span className="text-[16px] font-semibold text-muted">{commune}</span>}
      </div>
      <p className="flex items-start gap-2.5 border-t border-line-soft pt-3.5 text-[15px] font-semibold leading-snug text-muted">
        <Icon name="phone" size={18} stroke={2.2} className="mt-0.5 shrink-0" />Le livreur vous appellera pour trouver votre porte.
      </p>
    </article>
  );
}

/** « Livrer à un autre endroit » : le quartier se cherche par son nom ; une fois choisi, il s'affiche en grand. */
function AutreEndroit({ sb, quartier, onQuartier, onAnnuler, onPosition }: { sb: ReturnType<typeof browserClient>; quartier: QuartierHit | null; onQuartier: (h: QuartierHit | null) => void; onAnnuler?: () => void; onPosition: () => void }) {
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
    <article className="flex flex-col gap-4 rounded-[26px] bg-card p-5 outline outline-[3px] -outline-offset-[3px] outline-blue">
      <div className="flex items-center justify-between gap-2">
        <span className="w-fit rounded-full bg-bg px-3 py-1.5 text-[13px] font-extrabold text-muted">Autre endroit</span>
        {onAnnuler && <button type="button" onClick={onAnnuler} className="h-9 px-1 text-[14px] font-bold text-muted">Annuler</button>}
      </div>
      {quartier ? (
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="font-display text-[26px] font-semibold leading-tight [overflow-wrap:anywhere]">{quartier.nom}</h3>
            {quartier.commune && <span className="text-[16px] font-semibold text-muted">{quartier.commune}</span>}
          </div>
          <button type="button" onClick={() => { onQuartier(null); setTexte(''); }} className="mt-1 h-10 shrink-0 px-1 text-[15px] font-extrabold text-blue-ink">Modifier</button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-bold text-muted">Quartier de livraison</span>
            <input value={texte} onChange={(e) => setTexte(e.target.value)} autoFocus type="search" enterKeyHint="search" placeholder="Ex. Kipé, Nongo, Matoto"
              className="h-14 w-full rounded-2xl border border-line bg-bg px-4 text-[17px] font-semibold outline-none focus:border-blue" />
          </label>
          {/* Pas besoin de taper : la position du téléphone, en un geste. */}
          {texte.trim().length < 2 && (
            <button type="button" onClick={onPosition} className="flex h-14 items-center gap-3 rounded-2xl bg-blue-soft px-4 text-left text-[16px] font-extrabold text-blue-ink">
              <Icon name="pin" size={20} stroke={2.4} />Utiliser ma position actuelle
            </button>
          )}
          {hits && hits.length > 0 && (
            <ul className="flex flex-col overflow-hidden rounded-2xl border border-line-soft">
              {hits.map((h) => (
                <li key={h.id} className="border-b border-line-soft last:border-b-0"><button type="button" onClick={() => onQuartier(h)} className="flex w-full flex-col items-start px-4 py-3 text-left active:bg-bg">
                  <span className="text-[17px] font-extrabold">{h.nom}</span>{h.commune && <span className="text-[14px] font-semibold text-muted">{h.commune}</span>}
                </button></li>
              ))}
            </ul>
          )}
          {texte.trim().length >= 2 && hits?.length === 0 && <p className="px-1 text-[14px] font-semibold text-muted">Aucun quartier trouvé.</p>}
        </div>
      )}
      <p className="flex items-start gap-2.5 border-t border-line-soft pt-3.5 text-[15px] font-semibold leading-snug text-muted">
        <Icon name="phone" size={18} stroke={2.2} className="mt-0.5 shrink-0" />Le livreur vous appellera pour trouver votre porte.
      </p>
    </article>
  );
}

export default function CommandePage() { return <Suspense><LivraisonEtape /></Suspense>; }
