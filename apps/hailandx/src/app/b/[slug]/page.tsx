import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Badge, VerifiedMark } from '@hailandx/ui';
import { badgesOf } from '@/data/sample';
import { getCatalog, getCatalogFrais, trustFor } from '@/lib/catalog';
import { serverClient } from '@hailandx/kit';
import { hoursSummary, isOpenNow, onVacation } from '@hailandx/commerce';
import { ShareButton } from '@/components/ShareButton';
import { SuiviCommande } from '@/components/SuiviCommande';
import { ShopProducts, type Section } from '@/components/ShopProducts';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const s = (await getCatalog()).shops.find((x) => x.slug === slug) ?? (await getCatalogFrais()).shops.find((x) => x.slug === slug); // boutique toute neuve (§101)
  if (!s) return { title: 'Boutique indisponible', robots: { index: false } };
  const description = `${[s.tagline, s.place].filter(Boolean).join(' · ')}. Vendeur certifié Hailand, livré par la Flotte Hailand.`;
  return { title: s.name, description, openGraph: { title: s.name, description, type: 'website', siteName: 'HailandX', locale: 'fr_GN' } };
}

/**
 * Boutique d'un vendeur (maquette v9 A3) : seulement ses produits, par rayon. Pas de recherche ni de produits d'autres vendeurs
 * (phase de lancement, HAILANDX.md §49).
 */
export default async function ShopPage({ params }: Params) {
  const { slug } = await params;
  let cat = await getCatalog();
  if (!cat.shops.some((x) => x.slug === slug)) cat = await getCatalogFrais(); // boutique toute neuve, pas encore dans le cache (§101)
  const s = cat.shops.find((x) => x.slug === slug);
  if (!s) notFound();
  // Produits mis en avant par le vendeur d'abord (HAILANDX.md §37).
  const products = cat.products.filter((p) => p.shopSlug === s.slug).sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  const away = onVacation(s.vacationUntil);
  const open = isOpenNow(s.hours);
  const summary = hoursSummary(s.hours);
  // Rayons : lus à la demande (la vitrine mise en cache ne les porte pas).
  let sections: Section[] = [];
  const sb = cat.source === 'base' ? serverClient() : null;
  if (sb) {
    const { data: row } = await sb.from('shops').select('id').eq('slug', s.slug).maybeSingle();
    const shopId = (row as { id: string } | null)?.id;
    if (shopId) sections = ((await sb.from('shop_sections').select('id,name').eq('shop_id', shopId).order('position').order('name')).data as Section[]) ?? [];
  }
  const wa = s.whatsapp ? s.whatsapp.replace(/\D/g, '') : '';

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 pb-10">
      <div className="h-[132px] bg-cover bg-center" style={{ background: s.coverUrl ? `center / cover url(${s.coverUrl})` : s.color }} />
      {/* Le logo chevauche la couverture : la section passe AU-DESSUS (relative z-10), sinon la couverture en cache la moitié (§56). */}
      <section className="relative z-10 -mt-9 flex flex-col gap-3 px-5">
        <div className="flex items-end justify-between gap-3">
          <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-3xl border-4 border-bg bg-ink font-display text-2xl font-bold" style={{ color: s.color }}>{s.logoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.logoUrl} alt="" className="h-full w-full object-cover" /> : s.initials}</span>
          {/* Client venu par un lien : ses commandes restent accessibles depuis la boutique, sous la couverture et non plus dessus (§56). */}
          <SuiviCommande className="mb-1" retour={{ href: `/b/${s.slug}`, titre: s.name, sous: 'La boutique', photo: s.logoUrl ?? null, sorte: 'boutique' }} />
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 font-display text-[22px] font-semibold tracking-tight">{s.name}<VerifiedMark size={20} /></h1>
          <span className="text-[13px] font-semibold text-muted">{[s.tagline, s.place].filter(Boolean).join(' · ')}</span>
        </div>
        {away && (
          <p role="status" className="rounded-2xl bg-[#fff1e6] px-4 py-3 text-[13px] font-bold text-[#8a3a0c]">
            En congé jusqu’au {new Date(s.vacationUntil!).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} inclus : les commandes reprennent ensuite.{s.vacationNote ? ` « ${s.vacationNote} »` : ''}
          </p>
        )}
        {summary && !away && (
          <p className="flex items-center gap-2 text-[13px] font-bold">
            <span className={`h-2 w-2 shrink-0 rounded-full ${open ? 'bg-ok' : 'bg-[#c9c4b6]'}`} />
            <span className={open ? 'text-ok' : 'text-muted'}>{open ? 'Ouvert maintenant' : 'Fermé pour le moment'}</span>
            <span className="truncate font-semibold text-muted">· {summary}</span>
          </p>
        )}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-line-soft bg-card px-3 py-2.5"><div className="font-display text-[17px] font-semibold">★ {s.stats.rating.toFixed(1).replace('.', ',')}</div><div className="text-[11.5px] font-semibold text-muted">{s.stats.reviewCount} avis vérifiés</div></div>
          <div className="rounded-2xl border border-line-soft bg-card px-3 py-2.5"><div className="font-display text-[17px] font-semibold">{Math.round(s.stats.reliability * 100)} %</div><div className="text-[11.5px] font-semibold text-muted">livrés sans litige</div></div>
          <div className="rounded-2xl border border-line-soft bg-card px-3 py-2.5"><div className="font-display text-[17px] font-semibold">{trustFor(s)}</div><div className="text-[11.5px] font-semibold text-muted">indice de confiance</div></div>
        </div>
        <div className="flex flex-wrap gap-1.5">{badgesOf(s).map((b) => <Badge key={b}>{b}</Badge>)}</div>
        <div className="flex flex-wrap items-center gap-2">
          {wa && <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Bonjour ${s.name}, je vous écris depuis HailandX.`)}`} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center gap-1.5 rounded-full bg-ok px-4 text-[13.5px] font-extrabold text-white">Écrire sur WhatsApp</a>}
          <ShareButton title={s.name} path={`/b/${s.slug}`} />
        </div>
      </section>

      <ShopProducts shopSlug={s.slug} products={products} sections={sections} />
      <p className="px-5 pt-1 text-[12px] font-semibold text-muted">Seuls les produits de {s.name}. Livrés à votre porte par la Flotte Hailand.</p>
      {s.policy && (
        <section aria-labelledby="politique" className="mx-5 mt-2 flex flex-col gap-1 rounded-2xl border border-line-soft bg-card px-4 py-3">
          <h2 id="politique" className="text-[13px] font-extrabold">Échanges et garantie de la boutique</h2>
          <p className="whitespace-pre-line text-[13px] font-semibold leading-snug text-muted">{s.policy}</p>
        </section>
      )}
    </main>
  );
}
