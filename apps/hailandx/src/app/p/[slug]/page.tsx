import { FraisLivraison } from '@/components/FraisLivraison';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PhotoSlot, VerifiedMark } from '@hailandx/ui';
import { brandOf, discountPercent, ficheLivraison, formatGnf, onVacation, readAttributes, specRows, type DeliveryWindow } from '@hailandx/commerce';
import { getCatalog, getCatalogFrais } from '@/lib/catalog';
import { pickOffers } from '@/lib/pickOffer';
import { HAILANDX_URL, serverClient } from '@hailandx/kit';
import { BuyBar } from '@/components/BuyBar';
import { CartButton } from '@/components/CartButton';
import { SuiviCommande } from '@/components/SuiviCommande';
import { ProductGallery, ReadMore } from '@/components/ProductGallery';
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
  // Fiche détaillée : marque (au-dessus du nom), points forts, un seul tableau « Détails » (§119 : « En bref » le répétait).
  const brand = brandOf(p.attributes);
  const specs = specRows(p.categoryId, p.attributes).filter((r) => r.key !== 'marque');
  const points = readAttributes(p.attributes).points;
  const left = (p.variants ?? []).reduce((n, v) => n + Math.max(0, v.stock), 0);
  const stockText = p.inStock === false ? 'Rupture de stock' : left > 0 && left <= 5 ? `En stock · plus que ${left}` : 'En stock';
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-card pb-44">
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

      {/* Ordre de lecture (§119, demande du fondateur) : nom et PRIX, une ligne d'état, livraison et garanties en un bloc,
          à propos, détails (un seul tableau), mot du vendeur, la boutique, ses autres produits. Une rubrique vide n'apparaît pas. */}
      <div className="flex flex-col gap-2 px-[18px]">
        {brand && <span className="text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-blue-ink">{brand}</span>}
        <h1 className="text-[21px] font-extrabold leading-snug">{p.name}</h1>
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-display text-[30px] font-bold leading-none tracking-tight">{formatGnf(p.priceGnf)}</span>
          {remise && <><span className="text-[14px] font-semibold text-muted line-through">{formatGnf(p.compareAtGnf!)}</span><span className="text-[13px] font-extrabold text-ok">−{remise} %</span></>}
        </div>
        <p className="text-[14px] font-bold text-muted"><span className={p.inStock === false ? 'text-ink' : 'text-ok'}>{stockText}</span> · {p.condition === 'occasion' ? 'Occasion' : 'Neuf'}</p>
      </div>

      {/* Livraison et garanties (§119) : un seul bloc au lieu de quatre cases. */}
      <section aria-label="Livraison et garanties" className="mx-[18px] flex flex-col divide-y divide-line rounded-[20px] bg-bg px-4">
        <div className="flex gap-3 py-3.5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0 text-ok" aria-hidden="true"><path d="M3 7h11v9H3z M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.6" /><circle cx="17" cy="17.5" r="1.6" /></svg>
          <span className="flex min-w-0 flex-col gap-0.5"><span className="text-[15px] font-extrabold text-ok">{livraison ? livraison.quand : 'Livré à votre porte'}</span><FraisLivraison offerId={p.offerId} /></span>
        </div>
        <div className="flex gap-3 py-3.5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0 " aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z M9 12l2 2 4-4" /></svg>
          <span className="flex flex-col gap-0.5"><span className="text-[15px] font-extrabold">Vous vérifiez avant de payer</span><span className="text-[13.5px] font-semibold text-muted">Votre argent est protégé jusqu’à la remise</span></span>
        </div>
        {garantie && (
          <div className="flex gap-3 py-3.5">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0 " aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5" /></svg>
            <span className="flex flex-col gap-0.5"><span className="text-[15px] font-extrabold">{garantieTitre(garantie)}</span>{garantieSous(garantie) && <span className="text-[13.5px] font-semibold text-muted">{garantieSous(garantie)}</span>}</span>
          </div>
        )}
      </section>

      {(p.description || points.length > 0) && (
        <section aria-labelledby="apropos" className="flex flex-col gap-2.5 px-[18px] pt-2">
          <h2 id="apropos" className="text-[17px] font-extrabold">À propos de ce produit</h2>
          {p.description && <ReadMore text={p.description} />}
          {points.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {points.map((x) => <li key={x} className="flex gap-2.5 text-[14.5px] font-semibold leading-snug"><span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />{x}</li>)}
            </ul>
          )}
        </section>
      )}

      {specs.length > 0 && (
        <section aria-labelledby="details" className="flex flex-col gap-2.5 px-[18px] pt-2">
          <h2 id="details" className="text-[17px] font-extrabold">Détails</h2>
          <dl className="overflow-hidden rounded-[18px] border border-line-soft">
            {specs.map((r, i) => (
              <div key={r.key} className={`grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3.5 py-3 text-[14px] ${i % 2 ? 'bg-card' : 'bg-bg'}`}>
                <dt className="font-bold text-muted">{r.label}</dt>
                <dd className="m-0 whitespace-pre-line font-bold [overflow-wrap:anywhere]">{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {p.offerNote && (
        <section aria-labelledby="note" className="mx-[18px] mt-2 flex flex-col gap-1.5 rounded-[18px] border border-line-soft px-4 py-3.5">
          <h2 id="note" className="text-[14px] font-extrabold">Le mot du vendeur</h2>
          <p className="whitespace-pre-line text-[14.5px] font-medium leading-relaxed">{p.offerNote}</p>
        </section>
      )}

      {/* La boutique (§119) : certification, quartier et avis réunis ; la note n'apparaît qu'avec au moins un avis. */}
      <section aria-label={`La boutique ${shop.name}`} className="mx-[18px] mt-2 flex flex-col gap-3.5 rounded-[20px] border border-line p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[15px] bg-ink font-display text-[16px] font-bold" style={{ color: shop.color }}>{shop.logoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={shop.logoUrl} alt="" className="h-full w-full object-cover" /> : shop.initials}</span>
          <span className="flex min-w-0 flex-col gap-0.5"><span className="flex items-center gap-1.5 truncate text-[16px] font-extrabold">{shop.name}<VerifiedMark size={15} /></span><span className="text-[13px] font-bold text-blue-ink">Boutique certifiée Hailand</span></span>
        </div>
        {(quartier || rating) && (
          <div className="flex flex-wrap gap-x-[18px] gap-y-1 text-[13.5px] font-bold text-muted">
            {quartier && <span className="flex items-center gap-1.5"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>{quartier}</span>}
            {rating && <span>★ {rating} · {shop.stats.reviewCount} avis</span>}
          </div>
        )}
        <Link href={`/b/${shop.slug}`} className="flex h-[46px] items-center justify-center rounded-[14px] bg-bg text-[14.5px] font-extrabold">Voir toute la boutique</Link>
      </section>

      {together.length > 0 && (
        <section aria-label="Souvent achetés ensemble" className="flex flex-col gap-2.5 px-[18px] pt-2">
          <h2 className="text-[17px] font-extrabold">Souvent achetés ensemble</h2>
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
        <section aria-label={`Aussi chez ${shop.name}`} className="flex flex-col gap-2.5 px-[18px] pt-2">
          <h2 className="text-[17px] font-extrabold">Aussi chez {shop.name}</h2>
          <div className="flex snap-x gap-2.5 overflow-x-auto [scrollbar-width:none]">
            {others.map((o) => (
              <Link key={o.slug} href={`/p/${o.slug}?b=${o.shopSlug}`} className="flex w-[130px] shrink-0 snap-start flex-col gap-1">
                <PhotoSlot src={o.photoUrl} color={o.color} className="h-[130px] rounded-2xl" label={o.name} />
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

/** Garantie en deux lignes (§119) : le titre, puis la condition. */
const garantieTitre = (g: { heures: number; non_ouvert: boolean }) =>
  g.heures <= 0 ? 'Pas de retour après la vérification' : `Retour possible ${g.heures >= 168 ? `${g.heures / 24} jours` : `${g.heures} h`}`;
const garantieSous = (g: { heures: number; non_ouvert: boolean }) =>
  g.heures <= 0 ? 'Vérifiez bien le produit à la porte' : `Après la remise${g.non_ouvert ? ', si le produit n’est pas ouvert' : ''}`;
