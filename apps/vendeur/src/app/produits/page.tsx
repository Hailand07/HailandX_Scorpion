'use client';
import { ActionBar, Btn, BtnLink, EmptyState, EtatLecture, PageTitle } from '@/components/ui';
import { useSuiviLecture } from '@/lib/lecture';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatGnf } from '@hailandx/commerce';
import { browserClient, colorOf, errText, Icon, mediaUrl, Notice, Screen, Switch } from '@hailandx/kit';
import { SellerGate } from '@/components/SellerGate';
import { etatProduit, pastilleEtat, stockTotal, texteBilan, type Bilan } from '@/lib/stock';
import { ShareSheet, type ShareTarget } from '@/components/ShareSheet';
import { Chargement } from '@hailandx/ui';

interface Offer { id: string; section_id: string | null; price_gnf: number; compare_at_gnf: number | null; active: boolean; photo_paths: string[] | null; offer_variants: { stock: number }[] | null; product_id: string; catalog_products: { name: string; slug: string } | null }
interface Section { id: string; name: string }

/** Produits de ma boutique : recherche, rayons en puces, visibilité d'un geste, sélection groupée (masquer, afficher, promotion) ; l'ajout, la modification et la duplication ont leur écran. */
export default function ProductsPage() {
  return <SellerGate title="Produits">{({ shop }) => <Products shopId={shop.id} shopSlug={shop.slug} shopName={shop.name} />}</SellerGate>;
}

function Products({ shopId, shopSlug, shopName }: { shopId: string; shopSlug: string; shopName: string }) {
  const [sharing, setSharing] = useState<ShareTarget | null>(null);
  const sb = browserClient();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [rayon, setRayon] = useState<string>('tous');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [sname, setSname] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  // Sélection groupée (maquette v6 A4) : masquer, afficher, promotion en un geste sur plusieurs produits.
  const [selecting, setSelecting] = useState(false);
  const { etat, noter, majLe } = useSuiviLecture();
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => { const f = new URLSearchParams(window.location.search).get('filtre'); if (f === 'rupture' || f === 'faible' || f === 'masque') setRayon(f); }, []);

  const load = useCallback(async () => {
    if (!sb) return;
    const [o, s] = await Promise.all([
      sb.from('offers').select('id,section_id,price_gnf,compare_at_gnf,active,photo_paths,product_id,offer_variants(stock),catalog_products(name,slug)').eq('shop_id', shopId).order('created_at', { ascending: false }),
      sb.from('shop_sections').select('id,name').eq('shop_id', shopId).order('position').order('name'),
    ]);
    // Lot V1 : une lecture ratée ne vide jamais le catalogue affiché (un vendeur croirait ses produits supprimés).
    if (!noter(o.error ?? s.error)) return;
    const mine = (o.data as unknown as Offer[]) ?? [];
    setOffers(mine);
    setSections((s.data as Section[]) ?? []);
  }, [sb, shopId]);
  useEffect(() => { void load(); }, [load]);

  const stockOf = (o: Offer) => stockTotal(o.offer_variants);
  const etatDe = (o: Offer) => etatProduit(o.active, stockOf(o));
  const all = offers ?? [];
  const term = q.trim().toLowerCase();
  const list = all.filter((o) => (rayon === 'tous' || (rayon === 'rupture' ? stockOf(o) === 0 : rayon === 'faible' ? etatDe(o) === 'faible' : rayon === 'masque' ? !o.active : o.section_id === rayon)) && (!term || (o.catalog_products?.name ?? '').toLowerCase().includes(term)));
  const ruptures = all.filter((o) => stockOf(o) === 0).length;
  const faibles = all.filter((o) => etatDe(o) === 'faible').length;
  const masques = all.filter((o) => !o.active).length;
  const visible = all.filter((o) => o.active).length;

  async function toggle(o: Offer, active: boolean) {
    setOffers((xs) => xs?.map((x) => (x.id === o.id ? { ...x, active } : x)) ?? null);
    const { error } = await sb!.from('offers').update({ active }).eq('id', o.id);
    if (error) { setMsg({ tone: 'err', text: errText(error) }); await load(); }
  }
  /** Applique la même modification aux produits sélectionnés, un par un (chaque prix est arrondi à 500 GNF). */
  async function bulk(kind: 'masquer' | 'afficher' | 'promo10' | 'promo20' | 'stop') {
    const chosen = all.filter((o) => picked.has(o.id));
    // Lot V3 : bilan précis — modifiés, laissés tels quels, en échec (avec leurs noms).
    const bilan: Bilan = { modifies: 0, inchanges: [], echecs: [] };
    for (const o of chosen) {
      const nom = o.catalog_products?.name ?? 'Produit';
      const base = o.compare_at_gnf ?? o.price_gnf;
      const patch = kind === 'masquer' ? { active: false } : kind === 'afficher' ? { active: true }
        : kind === 'stop' ? (o.compare_at_gnf ? { price_gnf: o.compare_at_gnf, compare_at_gnf: null } : null)
        : { price_gnf: Math.max(500, Math.round((base * (kind === 'promo10' ? 0.9 : 0.8)) / 500) * 500), compare_at_gnf: base };
      if (!patch) { bilan.inchanges.push(nom); continue; }
      const { error } = await sb!.from('offers').update(patch).eq('id', o.id);
      if (error) bilan.echecs.push(nom); else bilan.modifies++;
    }
    setMsg(texteBilan(bilan));
    setPicked(new Set()); setSelecting(false);
    await load();
  }
  const pick = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function addSection() {
    const name = sname.trim();
    if (name.length < 2) return setMsg({ tone: 'err', text: 'Donnez un nom au rayon (2 lettres au minimum).' });
    const { error } = await sb!.from('shop_sections').insert({ shop_id: shopId, name, position: sections.length });
    if (error) return setMsg({ tone: 'err', text: error.code === '23505' ? 'Ce rayon existe déjà.' : errText(error) });
    setSname(''); setAdding(false); setMsg({ tone: 'ok', text: `Rayon « ${name} » ajouté. Rangez-y un produit depuis sa fiche.` }); await load();
  }
  async function removeSection(s: Section) {
    if (!confirm(`Supprimer le rayon « ${s.name} » ? Ses produits restent en vente, sans rayon.`)) return;
    const { error } = await sb!.from('shop_sections').delete().eq('id', s.id);
    if (error) return setMsg({ tone: 'err', text: errText(error) });
    setRayon('tous'); await load();
  }

  const chip = (on: boolean) => `h-9 shrink-0 rounded-full px-3.5 text-[13px] font-extrabold ${on ? 'bg-ink text-white' : 'border border-line bg-card'}`;
  const current = sections.find((s) => s.id === rayon);
  return (
    <Screen className="pt-5">
      {/* Onglet de la barre du bas : un titre, pas de flèche de retour (comme Commandes). */}
      <PageTitle right={offers && all.length > 0 ? <Btn variant="secondary" size="sm" block={false} onClick={() => { setSelecting((x) => !x); setPicked(new Set()); }}>{selecting ? 'Terminer' : 'Sélectionner'}</Btn> : null}>Produits</PageTitle>
      {offers && <p className="-mt-1 text-[13px] font-bold text-muted">{visible} visible{visible > 1 ? 's' : ''} sur {all.length}</p>}
      <label className="flex h-[48px] items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5">
        <Icon name="search" size={17} stroke={2} className="text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Chercher dans mes produits" aria-label="Chercher dans mes produits" className="h-full min-w-0 flex-1 bg-transparent text-[16px] font-medium outline-none" />
      </label>
      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]" role="tablist" aria-label="Rayons">
        <button type="button" role="tab" aria-selected={rayon === 'tous'} onClick={() => setRayon('tous')} className={chip(rayon === 'tous')}>Tous</button>
        {sections.map((s) => <button key={s.id} type="button" role="tab" aria-selected={rayon === s.id} onClick={() => setRayon(s.id)} className={chip(rayon === s.id)}>{s.name}</button>)}
        {ruptures > 0 && <button type="button" role="tab" aria-selected={rayon === 'rupture'} onClick={() => setRayon('rupture')} className={`${chip(rayon === 'rupture')} ${rayon === 'rupture' ? '' : 'text-warn'}`}>Rupture · {ruptures}</button>}
        {faibles > 0 && <button type="button" role="tab" aria-selected={rayon === 'faible'} onClick={() => setRayon('faible')} className={`${chip(rayon === 'faible')} ${rayon === 'faible' ? '' : 'text-[#7a5500]'}`}>Stock faible · {faibles}</button>}
        {masques > 0 && <button type="button" role="tab" aria-selected={rayon === 'masque'} onClick={() => setRayon('masque')} className={chip(rayon === 'masque')}>Masqués · {masques}</button>}
        <button type="button" onClick={() => setAdding((x) => !x)} className="h-9 shrink-0 rounded-full border border-dashed border-line px-3 text-[13px] font-extrabold text-muted">+ Rayon</button>
      </div>
      {adding && (
        <form onSubmit={(e) => { e.preventDefault(); void addSection(); }} className="flex gap-2">
          <input autoFocus value={sname} onChange={(e) => setSname(e.target.value)} maxLength={40} placeholder="Nom du rayon (ex. Boubous)" aria-label="Nom du rayon" className="h-12 min-w-0 flex-1 rounded-[14px] border border-line bg-card px-3.5 text-[16px] font-semibold outline-none focus:border-blue" />
          <button type="submit" className="h-12 rounded-[14px] bg-ink px-4 text-[14px] font-extrabold text-white">Ajouter</button>
        </form>
      )}
      {current && <button type="button" onClick={() => removeSection(current)} className="self-start text-[13px] font-bold text-muted underline">Supprimer le rayon « {current.name} »</button>}
      <Notice msg={msg} />

      <EtatLecture etat={etat} aDesDonnees={offers !== null} majLe={majLe} quoi="vos produits" onReessayer={() => void load()} />
      {offers === null && etat === 'chargement' && <Chargement />}
      {offers && all.length === 0 && (
        <EmptyState icon="tag" title="Aucun produit pour l’instant" text="Une photo réelle, un prix, un stock : c’est tout ce qu’il faut pour vendre." />
      )}
      {offers && all.length > 0 && list.length === 0 && <EmptyState icon="search" title="Aucun produit ici" text="Changez de rayon ou de recherche." />}
      <div className="flex flex-col gap-2">
        {list.map((o) => {
          const stock = stockOf(o);
          const photo = mediaUrl(o.photo_paths?.[0]);
          const name = o.catalog_products?.name ?? 'Produit';
          return (
            <div key={o.id} className={`flex items-center gap-3 rounded-[20px] border bg-card py-2.5 pl-2.5 pr-3 ${selecting && picked.has(o.id) ? 'border-blue' : 'border-line-soft'} ${o.active ? '' : 'opacity-55'}`}>
              {selecting && (
                <button type="button" role="checkbox" aria-checked={picked.has(o.id)} aria-label={`Sélectionner ${name}`} onClick={() => pick(o.id)} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${picked.has(o.id) ? 'bg-blue text-white' : 'border-2 border-line'}`}>
                  {picked.has(o.id) && <Icon name="check" size={15} stroke={3} />}
                </button>
              )}
              <Link href={selecting ? '#' : `/produits/${o.id}`} onClick={(e) => { if (selecting) { e.preventDefault(); pick(o.id); } }} className="flex min-w-0 flex-1 items-center gap-3">
                {photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photo} alt="" className="h-[54px] w-[52px] shrink-0 rounded-[14px] object-cover" /> : <span className="h-[54px] w-[52px] shrink-0 rounded-[14px]" style={{ background: colorOf(name) }} />}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[14px] font-extrabold">{name}</span>
                  <span className="text-[13px] font-bold"><span className="font-display font-semibold">{formatGnf(o.price_gnf)}</span>{o.compare_at_gnf ? <> <span className="font-semibold text-muted line-through">{formatGnf(o.compare_at_gnf)}</span></> : null} </span>
                  {(() => { const [c, t] = pastilleEtat(etatDe(o), stock); return <span className={`self-start rounded-full px-2 py-0.5 text-[11.5px] font-extrabold ${c}`}>{t}</span>; })()}
                </span>
              </Link>
              {!selecting && o.active && o.catalog_products && (
                <button type="button" onClick={() => setSharing({ shopId, shopSlug, shopName, offerId: o.id, productSlug: o.catalog_products!.slug, name, priceGnf: o.price_gnf })} aria-label={`Partager le lien de ${name}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></svg>
                </button>
              )}
              {!selecting && <Switch on={o.active} onChange={(v) => toggle(o, v)} label={`Visible dans la boutique : ${name}`} />}
            </div>
          );
        })}
      </div>

      {sharing && <ShareSheet target={sharing} onClose={() => setSharing(null)} />}
      {selecting ? (
        <div className="fixed inset-x-3 bottom-[96px] z-30 mx-auto flex max-w-[calc(28rem-1.5rem)] flex-col gap-2 rounded-[20px] bg-ink p-2.5 text-white shadow-[0_10px_30px_rgba(18,20,28,0.25)]">
          <span className="px-1.5 text-[13px] font-extrabold">{picked.size} produit{picked.size > 1 ? 's' : ''} sélectionné{picked.size > 1 ? 's' : ''}</span>
          <div className="grid grid-cols-5 gap-1.5">
            {([['masquer', 'Masquer'], ['afficher', 'Afficher'], ['promo10', 'Promo −10 %'], ['promo20', 'Promo −20 %'], ['stop', 'Fin promo']] as const).map(([k, l]) => (
              <button key={k} type="button" disabled={picked.size === 0} onClick={() => void bulk(k)} className="flex h-[54px] items-center justify-center rounded-xl bg-white/10 px-1 text-center text-[12px] font-extrabold leading-tight disabled:opacity-40">{l}</button>
            ))}
          </div>
        </div>
      ) : (
      <ActionBar nav><BtnLink href="/produits/nouveau"><Icon name="plus" size={18} stroke={2.4} />Ajouter un produit</BtnLink></ActionBar>
      )}
    </Screen>
  );
}
