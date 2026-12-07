'use client';
import { BtnLink, EmptyState, EtatLecture, PageTitle } from '@/components/ui';
import { useSuiviLecture } from '@/lib/lecture';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatGnf, heureTexte, jourTexte, type DeliveryWindow, type ParcelStatus, sellerTab, type SellerTab } from '@hailandx/commerce';
import { browserClient, Chips, Icon, Screen } from '@hailandx/kit';
import { SellerGate } from '@/components/SellerGate';
import { blocage, etape, orderCode, parUrgence, payLabel, statusPill } from '@/lib/orders';
import { Chargement } from '@hailandx/ui';
import { useActualisation } from '@/lib/actualisation';

interface Parcel { id: string; status: ParcelStatus; subtotal_gnf: number; discount_gnf: number; created_at: string; orders: { payment_method: string; payment_status: string; confirmation?: string | null; delivery_date?: string | null } | null; order_items: { id: string; name_snapshot: string; quantity: number }[] }
const COLS = 'id,status,subtotal_gnf,discount_gnf,created_at,orders(payment_method,payment_status,confirmation,delivery_date),order_items(id,name_snapshot,quantity)';
const heure = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const TABS: SellerTab[] = ['preparer', 'route', 'terminees', 'problemes'];

/** Commandes (maquette v6 A2) : quatre onglets, recherche ; chaque carte ouvre la fiche du colis (préparer, QR, annuler avec motif). */
export default function SellerOrdersPage() {
  return <SellerGate title="Commandes">{({ shop }) => <Orders shopId={shop.id} />}</SellerGate>;
}

function Orders({ shopId }: { shopId: string }) {
  const sb = browserClient();
  const [parcels, setParcels] = useState<Parcel[] | null>(null);
  const [tab, setTab] = useState<SellerTab>('preparer');
  const [search, setSearch] = useState('');
  const { etat, noter, majLe } = useSuiviLecture();

  useEffect(() => { const t = new URLSearchParams(window.location.search).get('onglet'); if (TABS.includes(t as SellerTab)) setTab(t as SellerTab); }, []);

  const load = useCallback(async () => {
    if (!sb) return;
    const { data, error } = await sb.from('parcels').select(COLS).eq('shop_id', shopId).order('created_at', { ascending: false }).limit(200);
    // Lot V1 : en cas d'échec, la dernière liste reçue reste affichée (jamais remplacée par une liste vide).
    if (!noter(error)) return;
    setParcels((data as unknown as Parcel[]) ?? []);
  }, [sb, shopId, noter]);
  const [debut, setDebut] = useState<string | null>(null);
  useEffect(() => { sb?.rpc('fn_delivery_window').then(({ data, error }) => { if (!error && data) setDebut((data as DeliveryWindow).debut); }); }, [sb]);
  useActualisation(load); // lot V5 : même règle partout (retour sur l'écran, réseau, 15 s)

  // Lot V2 : la recherche va au-delà des 200 dernières commandes (numéro HX ou nom de produit, cherchés dans la base).
  const [trouvees, setTrouvees] = useState<Parcel[] | null>(null);
  const [cherche, setCherche] = useState(false);
  useEffect(() => {
    const n = search.trim().toLowerCase().replace(/^hx-?/, '');
    if (!sb || n.length < 3) { setTrouvees(null); return; }
    const t = setTimeout(async () => {
      setCherche(true);
      const hex = /^[0-9a-f]{3,8}$/.test(n);
      const bas = `${n}${'0'.repeat(8 - n.length)}-0000-0000-0000-000000000000`, haut = `${n}${'f'.repeat(8 - n.length)}-ffff-ffff-ffff-ffffffffffff`;
      const [parCode, parNom] = await Promise.all([
        hex ? sb.from('parcels').select(COLS).eq('shop_id', shopId).gte('id', bas).lte('id', haut).limit(50) : Promise.resolve({ data: [], error: null }),
        sb.from('parcels').select(COLS.replace('order_items(', 'order_items!inner(')).eq('shop_id', shopId).ilike('order_items.name_snapshot', `%${n.replace(/[%_]/g, '')}%`).order('created_at', { ascending: false }).limit(50),
      ]);
      setCherche(false);
      if (parCode.error || parNom.error) return;
      const vus = new Map<string, Parcel>();
      for (const p of [...((parCode.data as unknown as Parcel[]) ?? []), ...((parNom.data as unknown as Parcel[]) ?? [])]) vus.set(p.id, p);
      setTrouvees([...vus.values()]);
    }, 400);
    return () => clearTimeout(t);
  }, [sb, shopId, search]);

  const all = parcels ?? [];
  const count = (t: SellerTab) => all.filter((p) => sellerTab(p.status) === t).length;
  const needle = search.trim().toLowerCase().replace(/^hx-?/, '');
  const locales = all.filter((p) => p.id.startsWith(needle) || p.order_items.some((i) => i.name_snapshot.toLowerCase().includes(needle)));
  const resultats = needle ? [...new Map([...locales, ...(trouvees ?? [])].map((p) => [p.id, p])).values()].sort((a, b) => b.created_at.localeCompare(a.created_at)) : [];
  // Lot V2 : par urgence ; dans « À préparer », les commandes bloquées (appel Hailand, paiement) sont mises à part.
  const onglet = parUrgence(all.filter((p) => sellerTab(p.status) === tab));
  const list = needle ? resultats : tab === 'preparer' ? onglet.filter((p) => !blocage(p)) : onglet;
  const bloquees = !needle && tab === 'preparer' ? onglet.filter((p) => blocage(p)) : [];
  const aPreparer = all.filter((p) => etape(p) === 'a_preparer').length;

  return (
    <Screen className="pt-5">
      <PageTitle>Commandes</PageTitle>
      <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3.5 text-muted focus-within:border-blue">
        <Icon name="search" size={18} stroke={2} />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Numéro HX-… ou nom de produit" aria-label="Chercher une commande" className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-ink outline-none" />
      </label>
      {!needle && <Chips label="Filtrer les commandes" value={tab} onChange={setTab} items={[
        { id: 'preparer', label: `À préparer${aPreparer ? ` · ${aPreparer}` : ''}` }, { id: 'route', label: `En livraison${count('route') ? ` · ${count('route')}` : ''}` },
        { id: 'terminees', label: 'Terminées' }, { id: 'problemes', label: `Problèmes${count('problemes') ? ` · ${count('problemes')}` : ''}` },
      ]} />}
      <EtatLecture etat={etat} aDesDonnees={parcels !== null} majLe={majLe} quoi="vos commandes" onReessayer={() => void load()} />
      {parcels === null && etat === 'chargement' && <Chargement />}
      {parcels && list.length === 0 && (
        needle ? <EmptyState icon="search" title="Aucune commande ne correspond" text="Vérifiez le numéro ou le nom du produit." />
        : tab === 'problemes' ? <EmptyState icon="check" title="Aucun problème signalé" text="Vos clients sont satisfaits." />
        : tab === 'preparer' && bloquees.length > 0 ? <EmptyState icon="clock" title="Rien à préparer pour l’instant" text="Les commandes ci-dessous attendent l’appel de Hailand ou le paiement du client." />
        : tab === 'preparer' ? <EmptyState icon="box" title="Rien à préparer" text="Partagez le lien d’un produit pour recevoir des commandes." action={<BtnLink href="/produits" variant="secondary" size="md">Partager un produit</BtnLink>} />
        : <EmptyState icon="box" title="Rien ici pour l’instant" />
      )}
      {needle && cherche && <p className="text-[12.5px] font-semibold text-muted">Recherche dans toutes vos commandes…</p>}
      {list.map((p) => <Carte key={p.id} p={p} debut={debut} />)}
      {bloquees.length > 0 && (
        <section aria-label="Commandes en attente" className="flex flex-col gap-2.5">
          <h2 className="mx-1 mt-1 flex flex-col"><span className="text-[14px] font-extrabold">En attente · ne préparez pas encore</span><span className="text-[12px] font-semibold text-muted">Vous serez prévenu dès que la commande peut être préparée.</span></h2>
          {bloquees.map((p) => <Carte key={p.id} p={p} debut={debut} />)}
        </section>
      )}
    </Screen>
  );
}

/** Carte d'une commande (lot V2) : numéro, montant, produits, étape, paiement, heure de réception, jour de livraison. */
function Carte({ p, debut }: { p: Parcel; debut: string | null }) {
  const b = blocage(p);
  const [pillClass, pillText] = statusPill(p.status, p.created_at);
  const pay = payLabel(p.orders?.payment_method, p.orders?.payment_status);
  const items = p.order_items.map((i) => (i.quantity > 1 ? `${i.name_snapshot} ×${i.quantity}` : i.name_snapshot)).join(' · ');
  return (
    <Link href={`/commandes/${p.id}`} className={`flex flex-col gap-2 rounded-[20px] border bg-card p-4 active:bg-bg ${b ? 'border-dashed border-line' : 'border-line-soft'}`}>
      <span className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-extrabold text-muted">{orderCode(p.id)} · reçue le {heure(p.created_at)}</span>
        <span className="font-display text-[15px] font-semibold">{formatGnf(p.subtotal_gnf)}</span>
      </span>
      <span className="line-clamp-2 text-[15px] font-extrabold leading-snug">{items}</span>
      <span className="flex flex-wrap items-center gap-1.5">
        {b === 'a_confirmer' ? <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[12px] font-extrabold text-[#7a5500]">Hailand confirme avec le client</span>
          : b === 'paiement' ? <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[12px] font-extrabold text-[#7a5500]">Paiement du client en attente</span>
          : <span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${pillClass}`}>{pillText}</span>}
        <span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${pay.paid ? 'bg-ok-soft text-ok' : 'bg-sand'}`}>{pay.text}</span>
        {p.discount_gnf > 0 && <span className="rounded-full bg-blue-soft px-2.5 py-1 text-[12px] font-extrabold text-blue-ink">code promo</span>}
        {p.orders?.delivery_date && debut && ['attente_vendeur', 'prepare', 'mission_proposee'].includes(p.status) && <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[12px] font-extrabold text-[#7a5500]">livraison {jourTexte(p.orders.delivery_date)} · prêt avant {heureTexte(debut)}</span>}
      </span>
    </Link>
  );
}
