import { FraisLivraison } from '@/components/FraisLivraison';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, PhotoSlot, VerifiedMark } from '@hailandx/ui';
import { brandOf, discountPercent, ficheLivraison, formatGnf, onVacation, keyFacts, readAttributes, specRows, type DeliveryWindow } from '@hailandx/commerce';
import { getCatalog, getCatalogFrais } from '@/lib/catalog';
import { pickOffers } from '@/lib/pickOffer';
import { HAILANDX_URL, serverClient } from '@hailandx/kit';
import { BuyBar } from '@/components/BuyBar';
import { CartButton } from '@/components/CartButton';
import { SuiviCommande } from '@/components/SuiviCommande';
import { ProductGallery, ReadMore } from '@/components/ProductGallery';
import { Rassurance } from '@/components/Rassurance';
import { BienvenueBandeau } from '@/components/BienvenueBandeau';

/**
 * Produits de la MÊME boutique souvent achetés ensemble (§35, §49) et quartier de la boutique (§78).
 * En cas d'échec (base injoignable ou fonction pas encore en place), la page s'affiche sans.
 */
async function extras(productId: string | undefined, shopSlug: string): Promise<{ together: { product_id: string; orders: number }[]; quartier: string | null }> {
  const sb = serverClient();
  if (!sb) return { together: [], quartier: null };
  const [bt, q] = await Promise.all([
    productId ? sb.rpc('fn_bought_together', { p_product: productId, p_limit: 8 }) : Promise.resolve({ data: [] as unknown, error: null }),
    sb.rpc('fn_shop_quartier', { p_slug: shopSlug }),
  ]);
  return { together: (bt.data as { product_id: string; orders: number }[]) ?? [], quartier: q.error ? null : ((q.data as string | null) ?? null) };
}

/** Prochain créneau de livraison de la Flotte (§64), lisible sans compte. Null si la base est injoignable. */
async function fenetre(): Promise<DeliveryWindow | null> {
  const sb = serverClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc('fn_delivery_window');
  return error || !data ? null : (data as DeliveryWindow);
}

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ b?: string }> };


/**
 * Aperçu riche (titre, description, image) lu par WhatsApp, TikTok et Facebook quand un vendeur partage ce lien :
 * c'est la raison d'être du rendu côté serveur (HAILANDX.md §7).
 */
export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const { slug } = await params;
  const { b } = await searchParams;
  // Produit tout neuf, pas encore dans le cache : lecture directe (§101). L'image de l'aperçu (/apercu) est, elle, toujours à jour.
  let cat = await getCatalog();
  let p = pickOffers(cat, slug, b).selected;
  if (!p) { cat = await getCatalogFrais(); p = pickOffers(cat, slug, b).selected; }
  if (!p) return { title: 'Produit indisponible', robots: { index: false } };
  const shop = cat.shops.find((x) => x.slug === p.shopSlug)!;
  const title = `${p.name} — ${formatGnf(p.priceGnf)}`;
  // Description : celle que le vendeur a écrite pour son offre, sinon celle du produit (§101).
  const intro = (p.offerNote || p.description || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  // Créneau réel de la Flotte (§64, §68) : l'ancien « ≈ 35 min » ne correspondait à aucune livraison possible.
  const quand = ficheLivraison(await fenetre())?.quand;
  // Ce que montre WhatsApp sous le titre (§101) : la description du produit d'abord, puis la boutique, la livraison et ce qu'est HailandX.
  const description = `${intro ? intro + ' · ' : ''}Vendu par ${shop.name}, vendeur certifié Hailand. ${quand ? `${quand}, à votre porte.` : 'Livré à votre porte.'} Sur HailandX, vous vérifiez le produit à la livraison : votre argent est protégé jusqu’à la remise.`;
  // Aperçu du lien (§54) : une carte 1200 × 630 générée par HailandX (photo entière, nom, prix, boutique), en JPEG léger.
  const page = `${HAILANDX_URL}/p/${p.slug}?b=${shop.slug}`;
  const image = { url: `${HAILANDX_URL}/p/${p.slug}/apercu?b=${shop.slug}`, width: 1200, height: 630, type: 'image/jpeg', alt: `${p.name} — ${formatGnf(p.priceGnf)}` };
  return { title, description, alternates: { canonical: page }, openGraph: { title, description, url: page, type: 'website', siteName: 'HailandX', locale: 'fr_GN', images: [image] }, twitter: { card: 'summary_large_image', title, description, images: [image] } };
}

/**
 * Page d'un lien partagé (maquettes v9, HAILANDX.md §49) : la fiche riche du produit chez CE vendeur, puis le reste de sa boutique.
 * Pas de comparaison entre vendeurs, pas de produits d'autres boutiques : le client vient du lien du vendeur.
 */
export default async function ProductLinkPage({ params, searchParams }: Params) {
  const { slug } = await params;
  const { b } = await searchParams;
  let cat = await getCatalog();
  let { selected: p } = pickOffers(cat, slug, b);
  // Produit tout neuf, pas encore dans le cache : lecture directe plutôt qu'une page « introuvable » (§101).
  if (!p) { cat = await getCatalogFrais(); p = pickOffers(cat, slug, b).selected; }
  if (!p) notFound();
  const shop = cat.shops.find((x) => x.slug === p.shopSlug)!;
  const others = cat.products.filter((o) => o.shopSlug === shop.slug && o.slug !== p.slug).sort((x, y) => Number(!!y.featured) - Number(!!x.featured)).slice(0, 10);
  // Fiche détaillée : marque, « En bref », points forts, tableau des caractéristiques (fiche type de la catégorie).
  const brand = brandOf(p.attributes);
  const facts = keyFacts(p.categoryId, p.attributes);
  const specs = specRows(p.categoryId, p.attributes);
  const points = readAttributes(p.attributes).points;
  const left = (p.variants ?? []).reduce((n, v) => n + Math.max(0, v.stock), 0);
  const stockText = p.inStock === false ? 'Rupture de stock' : left > 0 && left <= 5 ? `Plus que ${left} en stock` : 'En stock';
  const [{ together: pairs, quartier }, win, garantie] = await Promise.all([extras(p.productId, shop.slug), fenetre(), garantieDe(p.productId)]);
  const livraison = ficheLivraison(win);
  // Souvent achetés ensemble : seulement les produits de cette boutique.
  const together = pairs.flatMap((x) => { const o = cat.products.find((c) => c.productId === x.product_id && c.shopSlug === shop.slug); return o ? [{ ...o, orders: x.orders }] : []; });
  const rating = shop.stats.reviewCount > 0 ? shop.stats.rating.toFixed(1).replace('.', ',') : null;
  const remise = discountPercent(p.priceGnf, p.compareAtGnf);
  // Bouton WhatsApp toujours présent (§78) : la boutique, sinon l'équipe Hailand.
  const support = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP?.replace(/\D/g, '') || null;
  const wa = shop.whatsapp?.replace(/\D/g, '') || null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-card pb-32">
      <BienvenueBandeau />
      <header className="flex items-center justify-between gap-3 px-[18px] py-3">
        <Link href={`/b/${shop.slug}`} className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-ink font-display text-sm font-bold" style={{ color: shop.color }}>{shop.logoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={shop.logoUrl} alt="" className="h-full w-full object-cover" /> : shop.initials}</span>
          <span className="flex min-w-0 flex-col">
            <span className="flex items-center gap-1.5 truncate text-[14.5px] font-extrabold">{shop.name}<VerifiedMark size={15} /></span>
            <span className="text-[11.5px] font-bold text-blue-ink">Voir la boutique</span>
          </span>
        </Link>
        <span className="flex shrink-0 items-center gap-2"><SuiviCommande retour={{ href: `/p/${p.slug}?b=${shop.slug}`, titre: p.name, sous: shop.name, photo: p.photoUrls?.[0] ?? p.photoUrl ?? null, sorte: 'produit' }} /><CartButton /></span>
      </header>

      <div className="px-[18px]">
        <ProductGallery photos={p.photoUrls?.length ? p.photoUrls : p.photoUrl ? [p.photoUrl] : []} color={p.color} label={p.name} />
      </div>

      {/* Nom puis PRIX en grand (§78) : le prix est ce que l'acheteur cherche d'abord, dans une pastille qui se voit tout de suite. */}
      <div className="flex flex-col gap-2.5 px-[18px]">
        {brand && <span className="text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-blue-ink">{brand}</span>}
        <h1 className="text-[19px] font-bold leading-snug">{p.name}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="rounded-[18px] bg-ink px-4 py-2 font-display text-[30px] font-bold leading-none tracking-tight text-lime">{formatGnf(p.priceGnf)}</span>
          {remise && <span className="flex flex-col leading-tight"><span className="text-[14px] font-semibold text-muted line-through">{formatGnf(p.compareAtGnf!)}</span><span className="text-[13px] font-extrabold text-ok">−{remise} %</span></span>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={p.inStock === false ? 'ink' : 'ok'}>{stockText}</Badge>
          <Badge tone="sand">{p.condition === 'occasion' ? 'Occasion' : 'Neuf'}</Badge>
          <Badge tone="blue">Boutique certifiée</Badge>
          {rating && <Badge>★ {rating} · avis</Badge>}
        </div>
      </div>

      {/* Adresse de la boutique (§78) : le quartier seulement. */}
      {quartier && (
        <div className="mx-[18px] flex items-center gap-3 rounded-2xl border border-line-soft px-4 py-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-soft text-blue-ink">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>
          </span>
          <span className="flex min-w-0 flex-col"><span className="text-[12px] font-bold text-muted">La boutique est à</span><span className="truncate text-[16px] font-extrabold">{quartier}</span></span>
        </div>
      )}

      <Rassurance />
      {garantie && (
        <p className="mx-[18px] flex items-center gap-2.5 rounded-2xl bg-bg px-4 py-3 text-[14.5px] font-bold">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5" /></svg>
          {garantieTexte(garantie)}
        </p>
      )}

      {/* Livraison (§78) : quand, et combien. Rien d'autre. */}
      <section aria-label="Livraison" className="mx-[18px] flex flex-col gap-1 rounded-2xl bg-bg px-4 py-3">
        <span className="text-[16px] font-extrabold text-ok">{livraison ? livraison.quand : 'Livré à votre porte'}</span>
        <FraisLivraison offerId={p.offerId} />
      </section>

      {facts.length > 0 && (
        <section aria-labelledby="bref" className="flex flex-col gap-2 px-[18px]">
          <h2 id="bref" className="text-sm font-extrabold">En bref</h2>
          <div className="grid grid-cols-2 gap-2">
            {facts.map((f) => (
              <div key={f.key} className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-bg px-3.5 py-3">
                <span className="text-[11.5px] font-bold text-muted">{f.label}</span>
                <span className="truncate text-[14.5px] font-extrabold">{f.value}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {p.description && (
        <section aria-labelledby="desc" className="flex flex-col gap-2 px-[18px]">
          <h2 id="desc" className="text-sm font-extrabold">Description</h2>
          <ReadMore text={p.description} />
        </section>
      )}

      {points.length > 0 && (
        <section aria-labelledby="pf" className="flex flex-col gap-2 px-[18px]">
          <h2 id="pf" className="text-sm font-extrabold">Points forts</h2>
          <ul className="flex flex-col gap-1.5">
            {points.map((x) => <li key={x} className="flex gap-2.5 text-[14px] font-semibold leading-snug"><span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />{x}</li>)}
          </ul>
        </section>
      )}

      {specs.length > 0 && (
        <section aria-labelledby="carac" className="flex flex-col gap-2 px-[18px]">
          <h2 id="carac" className="text-sm font-extrabold">Caractéristiques</h2>
          <dl className="overflow-hidden rounded-2xl border border-line-soft">
            {specs.map((r, i) => (
              <div key={r.key} className={`grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3.5 py-2.5 text-[13.5px] ${i % 2 ? 'bg-card' : 'bg-bg'}`}>
                <dt className="font-bold text-muted">{r.label}</dt>
                <dd className="m-0 whitespace-pre-line font-semibold [overflow-wrap:anywhere]">{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {p.offerNote && (
        <section aria-labelledby="note" className="mx-[18px] flex flex-col gap-1.5 rounded-2xl border border-line-soft px-4 py-3">
          <h2 id="note" className="text-[13px] font-extrabold">Le mot du vendeur</h2>
          <p className="whitespace-pre-line text-[14px] font-medium leading-relaxed">{p.offerNote}</p>
        </section>
      )}

      {together.length > 0 && (
        <section aria-label="Souvent achetés ensemble" className="flex flex-col gap-2.5 px-[18px]">
          <h2 className="text-sm font-extrabold">Souvent achetés ensemble</h2>
          <div className="flex snap-x gap-2.5 overflow-x-auto [scrollbar-width:none]">
            {together.map((o) => (
              <Link key={o.productId} href={`/p/${o.slug}?b=${o.shopSlug}`} className="flex w-[130px] shrink-0 snap-start flex-col gap-1">
                <PhotoSlot src={o.photoUrl} color={o.color} className="h-[130px] rounded-2xl" label={o.name} />
                <span className="line-clamp-2 text-xs font-bold leading-tight">{o.name}</span>
                <span className="text-[12.5px] font-extrabold">{formatGnf(o.priceGnf)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section aria-label={`Autres produits de ${shop.name}`} className="flex flex-col gap-2.5 px-[18px]">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-extrabold">Autres produits de {shop.name}</h2>
            <Link href={`/b/${shop.slug}`} className="text-[12.5px] font-extrabold text-blue-ink">Toute la boutique</Link>
          </div>
          <div className="flex snap-x gap-2.5 overflow-x-auto [scrollbar-width:none]">
            {others.map((o) => (
              <Link key={o.slug} href={`/p/${o.slug}?b=${o.shopSlug}`} className="flex w-[120px] shrink-0 snap-start flex-col gap-1.5">
                <PhotoSlot src={o.photoUrl} color={o.color} className="h-[120px] rounded-2xl" label={o.name} />
                <span className="line-clamp-2 text-xs font-bold leading-tight">{o.name}</span>
                <span className="text-[12.5px] font-extrabold">{formatGnf(o.priceGnf)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <BuyBar available={p.inStock !== false && !onVacation(shop.vacationUntil)} closedLabel={onVacation(shop.vacationUntil) ? `Boutique en congé jusqu’au ${new Date(shop.vacationUntil!).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : undefined} variants={p.variants ?? []} line={p.offerId ? { offerId: p.offerId, variantId: p.variantId ?? null, slug: p.slug, name: p.name, priceGnf: p.priceGnf, shopSlug: shop.slug, shopName: shop.name, photoUrl: p.photoUrl ?? null } : null}
        whatsapp={wa || support ? { shop: wa ? shop.name : 'Hailand', href: `https://wa.me/${wa ?? support}?text=${encodeURIComponent(`Bonjour ${wa ? shop.name : 'Hailand'}, je suis intéressé par « ${p.name} » (${formatGnf(p.priceGnf)}) de ${shop.name}, vu sur HailandX.`)}` } : null} />
    </main>
  );
}

/** Garantie du produit (§93) : la sienne, sinon celle de sa catégorie, sinon 48 h ; réglée par l'équipe dans la Console. */
async function garantieDe(productId: string | undefined): Promise<{ heures: number; non_ouvert: boolean } | null> {
  const sb = serverClient();
  if (!sb || !productId) return null;
  const { data } = await sb.rpc('fn_garantie_produit', { p_product: productId });
  return (data as { heures: number; non_ouvert: boolean }[] | null)?.[0] ?? null;
}

const garantieTexte = (g: { heures: number; non_ouvert: boolean }) =>
  g.heures <= 0 ? 'Pas de retour après la vérification à la porte'
    : `Garantie ${g.heures >= 168 ? `${g.heures / 24} jours` : `${g.heures} h`} après la remise${g.non_ouvert ? ', non ouvert' : ''}`;
