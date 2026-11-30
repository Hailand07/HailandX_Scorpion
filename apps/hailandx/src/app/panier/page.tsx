'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { PhotoSlot } from '@hailandx/ui';
import { formatGnf } from '@hailandx/commerce';
import { aUnNom, browserClient, Icon, PhoneLoginInline, useSession } from '@hailandx/kit';
import { cartCount, cartSubtotal, keepShop, removeLine, setQty, syncPrices, useCart, type CartLine } from '@/lib/cart';
import { OrderSteps } from '@/components/OrderSteps';

/** État en direct d'une offre du panier : prix du moment, offre active, stock de chaque variante, boutique ouverte. */
interface Live { price: number; active: boolean; open: boolean; stock: Map<string, number> }
type Issue = { tone: 'info' | 'warn' | 'block'; text: string } | null;

/** Relit les offres du panier dans la base (prix, stock, retrait) : le panier ne promet jamais ce qui n'est plus vrai. */
function useLive(lines: CartLine[]) {
  const ids = useMemo(() => [...new Set(lines.map((l) => l.offerId))].sort().join(','), [lines]);
  const [live, setLive] = useState<Map<string, Live> | null>(null);
  useEffect(() => {
    const sb = browserClient();
    if (!sb || !ids) { setLive(new Map()); return; }
    void sb.from('offers').select('id,price_gnf,active,offer_variants(id,stock),shops(status)').in('id', ids.split(',')).then(({ data, error }) => {
      if (error) return; // hors ligne : on garde l'affichage tel quel
      const m = new Map<string, Live>();
      for (const o of (data as unknown as { id: string; price_gnf: number; active: boolean; offer_variants: { id: string; stock: number }[] | null; shops: { status: string } | null }[]) ?? []) {
        m.set(o.id, { price: o.price_gnf, active: o.active, open: o.shops?.status === 'ouverte', stock: new Map((o.offer_variants ?? []).map((v) => [v.id, v.stock])) });
      }
      setLive(m);
    });
  }, [ids]);
  return live;
}

function issueOf(l: CartLine, live: Map<string, Live> | null, before?: number): Issue {
  if (!live) return null;
  const o = live.get(l.offerId);
  if (!o || !o.active || !o.open) return { tone: 'block', text: 'N’est plus en vente' };
  const stock = l.variantId ? o.stock.get(l.variantId) : [...o.stock.values()].reduce((n, s) => n + s, 0);
  if (stock !== undefined && stock <= 0) return { tone: 'block', text: 'Épuisé' };
  if (stock !== undefined && stock < l.qty) return { tone: 'block', text: `Plus que ${stock} en stock : réduisez la quantité` };
  if (before !== undefined && before !== o.price) return { tone: 'info', text: `Prix mis à jour (était ${formatGnf(before)})` };
  if (stock !== undefined && stock <= 3) return { tone: 'warn', text: `Plus que ${stock} en stock` };
  return null;
}

/**
 * Étape 1 sur 3 : le panier (refait le 2026-11-30 à la demande du fondateur, §78). Une carte par article, en grand : photo, nom,
 * prix, quantité (gros boutons − et +) ; « Retirer » à l'écart, en haut à droite, pour ne jamais le toucher par erreur.
 * Pas de « chez le vendeur » : un panier = une seule boutique. Nouveau client : nom et numéro ici, sans quitter la page.
 */
export default function CartPage() {
  const lines = useCart();
  const session = useSession();
  const live = useLive(lines);
  // Prix vus avant la mise à jour, pour signaler un changement au client.
  const [before, setBefore] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    if (!live) return;
    const changed = new Map<string, number>();
    for (const l of lines) { const o = live.get(l.offerId); if (o && o.price !== l.priceGnf) changed.set(l.offerId, l.priceGnf); }
    if (changed.size) { setBefore((b) => new Map([...b, ...changed])); syncPrices(new Map([...live].map(([k, v]) => [k, v.price]))); }
  }, [live, lines]);

  const shops = [...new Map(lines.map((l) => [l.shopSlug, l.shopName])).entries()];
  const shop = shops[0];
  const count = cartCount(lines);
  const blocked = lines.some((l) => issueOf(l, live, before.get(l.offerId))?.tone === 'block');
  const ready = aUnNom(session);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 bg-bg pb-44">
      <OrderSteps current={1} back={shop ? `/b/${shop[0]}` : '/commandes'} backLabel="Retour à la boutique" />

      {lines.length === 0 || !shop ? (
        <section className="mx-5 flex flex-col items-center gap-4 rounded-[26px] bg-card px-6 py-10 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-[26px] bg-sand"><Icon name="box" size={36} /></span>
          <p className="font-display text-[24px] font-semibold">Votre panier est vide</p>
          <Link href="/commandes" className="flex h-14 items-center justify-center rounded-2xl bg-ink px-8 text-[16px] font-extrabold text-white">Mes commandes</Link>
        </section>
      ) : (
        <>
          {shops.length > 1 && (
            <section role="alert" className="mx-5 flex flex-col gap-2.5 rounded-[22px] bg-amber-soft px-4 py-4 text-[15px] font-bold text-[#6b5317]">
              <p>Une commande = une seule boutique. Laquelle gardez-vous ?</p>
              <div className="flex flex-wrap gap-2">{shops.map(([slug, name]) => <button key={slug} type="button" onClick={() => keepShop(slug)} className="h-12 rounded-2xl bg-card px-4 text-[15px] font-extrabold text-ink">{name}</button>)}</div>
            </section>
          )}
          {blocked && <p role="alert" className="mx-5 rounded-[22px] bg-[#fde8e4] px-4 py-3.5 text-[15px] font-bold text-[#8a2a1c]">Un article n’est plus disponible : corrigez-le pour continuer.</p>}
          <ul className="flex flex-col gap-3 px-5">
            {lines.map((l) => <Line key={`${l.offerId}-${l.variantId}`} l={l} issue={issueOf(l, live, before.get(l.offerId))} />)}
          </ul>
          <Link href={`/b/${shop[0]}`} className="mx-5 flex h-14 items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-line text-[15px] font-extrabold text-ink">
            <Icon name="plus" size={20} stroke={2.4} />Ajouter un autre article
          </Link>
          {session !== undefined && !ready && <div className="mx-5"><PhoneLoginInline sansMotDePasse title="Votre nom et votre numéro" hint="C’est tout ce qu’il faut. Déjà client ? Touchez « J’ai un compte »." /></div>}
        </>
      )}

      {lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md flex-col gap-3 rounded-t-[28px] bg-card px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_30px_rgba(18,20,28,0.08)]">
          <span className="flex items-baseline justify-between">
            <span className="text-[16px] font-bold text-muted">{count} article{count > 1 ? 's' : ''}</span>
            <span className="font-display text-[28px] font-semibold leading-none">{formatGnf(cartSubtotal(lines))}</span>
          </span>
          {blocked || shops.length > 1
            ? <span className="flex h-[60px] items-center justify-center rounded-[20px] bg-sand text-center text-[16px] font-extrabold text-muted">Corrigez le panier</span>
            : !ready
              ? <span className="flex h-[60px] items-center justify-center rounded-[20px] bg-sand px-4 text-center text-[15px] font-extrabold text-muted">Écrivez d’abord votre nom et votre numéro</span>
              : <Link href="/commande" className="flex h-[60px] items-center justify-center gap-2 rounded-[20px] bg-blue text-[18px] font-extrabold text-white">Continuer : où livrer ?<Icon name="chevron" size={22} stroke={2.6} /></Link>}
        </div>
      )}
    </main>
  );
}

/** Un article (§78) : grande photo, nom, prix ; « Retirer » seul en haut à droite ; quantité en bas, avec de gros boutons. */
function Line({ l, issue }: { l: CartLine; issue: Issue }) {
  const href = `/p/${l.slug}?b=${l.shopSlug}`;
  const tone = issue?.tone === 'block' ? 'bg-[#fde8e4] text-[#8a2a1c]' : issue?.tone === 'warn' ? 'bg-amber-soft text-[#6b5317]' : 'bg-blue-soft text-blue-ink';
  return (
    <li className="relative flex flex-col gap-3 rounded-[24px] bg-card p-4">
      <button type="button" onClick={() => removeLine(l.offerId, l.variantId)} aria-label={`Retirer ${l.name} du panier`} className="absolute right-3 top-3 flex h-11 items-center gap-1.5 rounded-full px-3 text-[13px] font-extrabold text-[#a3321f]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
        Retirer
      </button>
      <div className="flex gap-3.5 pr-20">
        <Link href={href} className="block h-[96px] w-[96px] shrink-0 overflow-hidden rounded-[20px] bg-[#f2f0ea]"><PhotoSlot src={l.photoUrl} color="#f2f0ea" className="h-full" label={l.name} /></Link>
        <div className="flex min-w-0 flex-col gap-1">
          <Link href={href} className="line-clamp-2 text-[16px] font-bold leading-snug">{l.name}</Link>
          {l.variantLabel && <span className="text-[14px] font-semibold text-muted">{l.variantLabel}</span>}
          <span className="font-display text-[20px] font-semibold">{formatGnf(l.priceGnf)}</span>
        </div>
      </div>
      {issue && <span className={`self-start rounded-full px-3 py-1 text-[13px] font-extrabold ${tone}`}>{issue.text}</span>}
      <div className="flex items-center justify-between gap-3 border-t border-line-soft pt-3">
        <span className="flex items-center gap-1 rounded-full bg-bg p-1">
          <button type="button" aria-label="Un de moins" disabled={l.qty <= 1} onClick={() => setQty(l.offerId, l.variantId, l.qty - 1)} className="flex h-11 w-11 items-center justify-center rounded-full bg-card text-[24px] font-bold leading-none shadow-[0_1px_3px_rgba(18,20,28,0.1)] disabled:opacity-30">−</button>
          <span className="w-10 text-center font-display text-[20px] font-semibold" aria-live="polite" aria-label={`Quantité ${l.qty}`}>{l.qty}</span>
          <button type="button" aria-label="Un de plus" onClick={() => setQty(l.offerId, l.variantId, l.qty + 1)} className="flex h-11 w-11 items-center justify-center rounded-full bg-card text-[24px] font-bold leading-none shadow-[0_1px_3px_rgba(18,20,28,0.1)]">+</button>
        </span>
        {l.qty > 1 && <span className="text-[14px] font-bold text-muted">Total <span className="font-display text-[17px] font-semibold text-ink">{formatGnf(l.priceGnf * l.qty)}</span></span>}
      </div>
    </li>
  );
}
