'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ago, barHeights, formatGnf, onVacation, periodStats, type SalesDay } from '@hailandx/commerce';
import { AppMark } from '@hailandx/ui';
import { BandeauInstaller, browserClient, premiereErreur, HAILANDX_URL, Icon, LienHailand, mediaUrl, NotificationBell, Screen, unreadLatest, unreadNotifications } from '@hailandx/kit';
import type { MyShop } from '@/lib/useMyShop';
import { ShareSheet } from './ShareSheet';
import { SoldeAccueil } from './SoldeCard';
import { btn, EtatLecture } from './ui';
import { useSuiviLecture } from '@/lib/lecture';
import { blocage, etape, type CommandeVendeur } from '@/lib/orders';
import { etatProduit, stockTotal } from '@/lib/stock';
import { useActualisation } from '@/lib/actualisation';

interface Review { rating: number; comment: string | null; created_at: string }
interface OfferStock { id: string; active: boolean; photo_paths: string[] | null; compare_at_gnf: number | null; offer_variants: { stock: number }[] | null; catalog_products: { name: string } | null }
interface Data {
  series: SalesDay[]; actifs: CommandeVendeur[]; disputes: number; recent: Review[];
  offers: OfferStock[]; balance: number; questions: number; shares: number;
  notifs: { list: Awaited<ReturnType<typeof unreadLatest>>; count: number };
}
type Period = 'jour' | 'semaine' | 'mois';
const DAYS: Record<Period, number> = { jour: 1, semaine: 7, mois: 30 };

/**
 * Accueil (§52, §62, refait au lot V2 — `HAILANDX.md` §104.5, plan en 5 blocs) : 1. l'en-tête de la boutique et la notification la plus
 * récente ; 2. « À traiter maintenant » — le colis réellement à préparer en carte pleine, puis les commandes que Hailand confirme,
 * les paiements en attente, les litiges, avis, questions et ruptures ; 3. les commandes en cours (à préparer, prêts, livreur en route,
 * vers le client) ; 4. les deux gestes qui font vendre ; 5. UNE carte sombre : le solde (« Retirer ») et les ventes.
 * Puis « Bien démarrer » (disparaît une fois tout fait) et l'installation. Le reste est dans l'onglet Boutique.
 */
export function Dashboard({ shop }: { shop: MyShop }) {
  const [d, setD] = useState<Data | null>(null);
  const [period, setPeriod] = useState<Period>('jour');
  const [sharing, setSharing] = useState(false);
  const { etat, noter, majLe } = useSuiviLecture();

  const load = useCallback(async () => {
    const sb = browserClient(); if (!sb) return;
    const week = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const [sales, prep, disputes, recent, offers, ledger, questions, shares, nList, nCount] = await Promise.all([
      sb.rpc('fn_shop_sales', { p_shop: shop.id, p_days: 60 }),
      // Lot V2 : toutes les commandes en cours, avec ce qui peut les bloquer (appel Hailand, paiement en ligne).
      sb.from('parcels').select('status,created_at,orders(payment_method,payment_status,confirmation)').eq('shop_id', shop.id).in('status', ['attente_vendeur', 'prepare', 'mission_proposee', 'accepte', 'retire']).order('created_at'),
      sb.from('parcels').select('id', { count: 'exact', head: true }).eq('shop_id', shop.id).eq('status', 'litige'),
      sb.from('reviews').select('rating,comment,created_at').eq('shop_id', shop.id).gte('created_at', week).order('created_at', { ascending: false }),
      sb.from('offers').select('id,active,photo_paths,compare_at_gnf,offer_variants(stock),catalog_products(name)').eq('shop_id', shop.id),
      sb.from('ledger_entries').select('amount_gnf').eq('account', 'shop').eq('account_id', shop.id),
      sb.rpc('fn_shop_questions', { p_shop: shop.id }),
      sb.from('share_links').select('id', { count: 'exact', head: true }).eq('shop_id', shop.id),
      unreadLatest(sb, 'vendeur', 1),
      unreadNotifications(sb, 'vendeur'),
    ]);
    // Lot V1 : si une lecture essentielle échoue, on garde le dernier tableau de bord reçu et on le dit (jamais de faux zéros).
    if (!noter(premiereErreur(sales, prep, disputes, offers, ledger))) return;
    setD({
      series: ((sales.data as SalesDay[]) ?? []).map((x) => ({ ...x, revenue_gnf: Number(x.revenue_gnf), delivered_gnf: Number(x.delivered_gnf ?? 0) })),
      actifs: (prep.data as unknown as CommandeVendeur[]) ?? [],
      disputes: disputes.count ?? 0,
      recent: (recent.data as Review[]) ?? [],
      offers: (offers.data as unknown as OfferStock[]) ?? [],
      balance: ((ledger.data as { amount_gnf: number }[]) ?? []).reduce((n, e) => n + e.amount_gnf, 0),
      questions: ((questions.data as { answer: string | null }[]) ?? []).filter((q) => !q.answer).length,
      shares: shares.count ?? 0,
      notifs: { list: nList, count: nCount },
    });
  }, [shop.id]);

  useActualisation(load); // lot V5 : même règle partout (retour sur l'écran, réseau, 15 s)

  const stats = d ? periodStats(d.series, DAYS[period]) : null;
  const last7 = d ? d.series.slice(-7) : [];
  const heights = barHeights(last7);
  const live = d?.offers.filter((o) => o.active) ?? [];
  const empty = live.filter((o) => (o.offer_variants ?? []).reduce((n, v) => n + v.stock, 0) === 0);
  const logo = mediaUrl(shop.logo_path);
  const initials = shop.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const todo: { href: string; badge: React.ReactNode; tone: string; title: string; sub: string }[] = [];
  // Lot V2 (§104.5) : « À traiter maintenant » sépare ce qui est vraiment à préparer de ce qui attend Hailand ou le client.
  const actifs = d?.actifs ?? [];
  const aPreparer = actifs.filter((c) => etape(c) === 'a_preparer');
  const aConfirmer = actifs.filter((c) => blocage(c) === 'a_confirmer');
  const paiement = actifs.filter((c) => blocage(c) === 'paiement');
  if (aPreparer.length) todo.push({ href: '/commandes', badge: aPreparer.length, tone: 'bg-lime text-ink', title: aPreparer.length > 1 ? 'Colis à préparer' : 'Colis à préparer', sub: `Le plus ancien attend depuis ${ago(aPreparer[0]!.created_at).replace('il y a ', '')}` });
  if (aConfirmer.length) todo.push({ href: '/commandes', badge: aConfirmer.length, tone: 'bg-amber-soft text-[#7a5500]', title: aConfirmer.length > 1 ? 'Commandes que Hailand confirme' : 'Commande que Hailand confirme', sub: 'Hailand appelle le client : ne préparez pas encore' });
  if (paiement.length) todo.push({ href: '/commandes', badge: paiement.length, tone: 'bg-amber-soft text-[#7a5500]', title: paiement.length > 1 ? 'Paiements en ligne en attente' : 'Paiement en ligne en attente', sub: 'Préparez dès que l’argent est bloqué par Hailand' });
  if (d?.disputes) todo.push({ href: '/commandes?onglet=problemes', badge: d.disputes, tone: 'bg-danger-soft text-danger', title: d.disputes > 1 ? 'Problèmes signalés' : 'Problème signalé', sub: 'Donnez votre version à l’équipe Hailand' });
  if (d?.recent.length) todo.push({ href: '/avis', badge: d.recent.length, tone: 'bg-blue-soft text-blue', title: d.recent.length > 1 ? 'Nouveaux avis clients' : 'Nouvel avis client', sub: `${'★'.repeat(d.recent[0]!.rating)}${'☆'.repeat(5 - d.recent[0]!.rating)}${d.recent[0]!.comment ? ` « ${d.recent[0]!.comment.slice(0, 40)}${d.recent[0]!.comment.length > 40 ? '…' : ''} »` : ''}` });
  if (d?.questions) todo.push({ href: '/questions', badge: d.questions, tone: 'bg-blue-soft text-blue', title: d.questions > 1 ? 'Questions de clients sans réponse' : 'Question de client sans réponse', sub: 'Une réponse rapide fait vendre' });
  if (empty.length) todo.push({ href: '/produits?filtre=rupture', badge: <Icon name="alert" size={18} stroke={2.2} />, tone: 'bg-warn-soft text-warn', title: `${empty.length} produit${empty.length > 1 ? 's' : ''} en rupture`, sub: empty.map((o) => o.catalog_products?.name).filter(Boolean).slice(0, 2).join(', ') + ' · stock 0' });
  // Lot V3 : alerte de réapprovisionnement (moins de 5 pièces), après les ruptures.
  const faibles = live.filter((o) => etatProduit(true, stockTotal(o.offer_variants)) === 'faible');
  if (faibles.length) todo.push({ href: '/produits?filtre=faible', badge: faibles.length, tone: 'bg-amber-soft text-[#7a5500]', title: `${faibles.length} produit${faibles.length > 1 ? 's' : ''} presque épuisé${faibles.length > 1 ? 's' : ''}`, sub: faibles.map((o) => `${o.catalog_products?.name} (${stockTotal(o.offer_variants)})`).slice(0, 2).join(', ') + ' · à réapprovisionner' });

  // Un colis à préparer (ou, à défaut, un litige) passe en carte pleine ; le reste suit en liste.
  const urgent = todo.find((t) => t.title.startsWith('Colis à préparer') || t.href.startsWith('/commandes?onglet=problemes')) ?? null;
  const rest = todo.filter((t) => t !== urgent);

  // « Bien démarrer » (maquette v6 A1) : disparaît quand tout est fait.
  const owner = shop.role === 'proprietaire';
  const steps: { done: boolean; label: string; href: string }[] = d ? [
    { done: live.length > 0, label: 'Mettre un premier produit en vente', href: '/produits/nouveau' },
    { done: d.shares > 0, label: 'Partager le lien d’un produit (WhatsApp, TikTok…)', href: '/produits' },
    { done: !!shop.logo_path, label: 'Ajouter mon logo', href: '/reglages' },
  ].filter((x) => owner || x.href !== '/reglages') : [];
  const doneCount = steps.filter((x) => x.done).length;

  // Les ventes, dans la même carte que le solde : période en petits onglets, chiffre du jour, barres des 7 derniers jours.
  const ventes = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12.5px] font-bold text-white/65">Ventes</span>
        <span role="tablist" aria-label="Période" className="flex gap-0.5 rounded-full bg-white/[0.07] p-0.5">
          {([['jour', 'Auj.'], ['semaine', '7 j'], ['mois', '30 j']] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={period === id} onClick={() => setPeriod(id)} className={`h-7 rounded-full px-2.5 text-[11.5px] font-extrabold ${period === id ? 'bg-white text-ink' : 'text-white/70'}`}>{label}</button>
          ))}
        </span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="font-display text-[22px] font-semibold leading-tight">{stats ? formatGnf(stats.revenue, false) : '…'} <span className="text-[13px] text-white/60">GNF commandés</span></span>
          <span className="truncate text-[12px] font-bold text-white/60">{stats ? `${stats.parcels} commande${stats.parcels > 1 ? 's' : ''} · ${formatGnf(stats.delivered)} encaissés` : ' '}</span>
        </span>
        {stats?.trendPct != null && stats.revenue > 0 && <span className="shrink-0 whitespace-nowrap rounded-full bg-lime/15 px-2 py-0.5 text-[11.5px] font-extrabold text-lime">{stats.trendPct > 0 ? '+' : ''}{stats.trendPct} %</span>}
      </div>
      <Link href="/statistiques" aria-label="Détail des ventes" className="flex items-end gap-3">
        <span role="img" aria-label="Ventes des 7 derniers jours" className="grid h-[38px] flex-1 grid-cols-7 items-end gap-1.5">
          {last7.map((x, i) => <span key={x.day} className={`block rounded-[5px] ${i === last7.length - 1 ? 'bg-lime' : 'bg-white/20'}`} style={{ height: `${Math.max(8, heights[i] ?? 0)}%` }} />)}
        </span>
        <span className="flex shrink-0 items-center gap-0.5 text-[12px] font-extrabold text-white/75">Détail<Icon name="chevron" size={14} stroke={2.4} /></span>
      </Link>
    </>
  );

  return (
    <Screen className="gap-3.5">
      <header className="flex items-center gap-3 pt-1">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#f6d8bd] font-display text-[16px] font-bold">
          {logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="" className="h-full w-full object-cover" /> : initials}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-display text-[20px] font-semibold tracking-tight">{shop.name}</span>
          {onVacation(shop.vacation_until)
            ? <Link href={owner ? '/boutique' : '/'} className="flex items-center gap-1.5 text-[12px] font-bold text-warn"><span className="h-[7px] w-[7px] rounded-full bg-warn" />En congé · commandes fermées</Link>
            : <span className="flex items-center gap-1.5 text-[12px] font-bold text-ok"><span className="h-[7px] w-[7px] rounded-full bg-ok" />Ouverte{owner ? '' : ' · employé'}{d && todo.length === 0 ? <span className="font-semibold text-muted"> · tout est à jour</span> : null}</span>}
        </span>
        <NotificationBell scope="vendeur" />
        <LienHailand app="hailandx" href={`${HAILANDX_URL}/b/${shop.slug}`} target="_blank" aria-label="Voir ma boutique sur HailandX" className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-card"><Icon name="eye" /></LienHailand>
      </header>

      <EtatLecture etat={etat} aDesDonnees={d !== null} majLe={majLe} quoi="votre tableau de bord" onReessayer={() => void load()} />

      {/* Notifications non lues (§62) : la plus récente, sous l'en-tête ; la cloche en haut à droite garde la liste complète. */}
      {d && d.notifs.count > 0 && d.notifs.list[0] && (
        <div className="flex items-center gap-3 rounded-[20px] border border-blue/20 bg-blue-soft px-3.5 py-3">
          <Link href={d.notifs.list[0].link ?? '/notifications'} className="flex min-w-0 flex-1 items-center gap-3">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-card text-blue"><Icon name="bell" size={19} stroke={2} /><span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-blue px-1 text-[10.5px] font-extrabold text-white">{d.notifs.count > 9 ? '9+' : d.notifs.count}</span></span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[14px] font-extrabold">{d.notifs.list[0].title}</span>
            <span className="truncate text-[12px] font-semibold text-muted">{[d.notifs.list[0].body, ago(d.notifs.list[0].created_at)].filter(Boolean).join(' · ')}</span>
          </span>
          </Link>
          {d.notifs.count > 1 && <Link href="/notifications" aria-label={`Voir les ${d.notifs.count} notifications`} className="shrink-0 rounded-full bg-card px-2.5 py-1 text-[12px] font-extrabold text-blue-ink">+ {d.notifs.count - 1}</Link>}
        </div>
      )}

      {/* 2. À traiter maintenant (lot V2, §104.5) : d'abord le colis réellement à préparer (ou un litige), en carte pleine. */}
      {urgent && (
        <Link href={urgent.href} className="flex items-center gap-3.5 rounded-[20px] bg-lime p-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink font-display text-[20px] font-bold text-lime">{urgent.badge}</span>
          <span className="flex min-w-0 flex-1 flex-col"><span className="text-[16px] font-extrabold">{urgent.title}</span><span className="truncate text-[13px] font-bold text-ink/70">{urgent.sub}</span></span>
          <Icon name="chevron" size={18} stroke={2.4} />
        </Link>
      )}

      {/* 2. À traiter maintenant (suite) : bloquées, litiges, avis, questions, ruptures. */}
      {rest.length > 0 && (
        <section aria-label="À traiter maintenant" className="overflow-hidden rounded-[20px] border border-line-soft bg-card">
          {rest.map((t, i) => (
            <Link key={t.title} href={t.href} className={`flex items-center gap-3 px-4 py-3 ${i ? 'border-t border-line-soft' : ''}`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] font-display text-[16px] font-bold ${t.tone}`}>{t.badge}</span>
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[15px] font-extrabold">{t.title}</span><span className="truncate text-[12px] font-semibold text-muted">{t.sub}</span></span>
              <Icon name="chevron" size={16} stroke={2} className="text-faint" />
            </Link>
          ))}
        </section>
      )}

      {/* 3. Commandes en cours (lot V2) : où en est chaque colis, sans ouvrir chaque commande. */}
      {actifs.length > 0 && (
        <section aria-label="Commandes en cours" className="grid grid-cols-5 gap-1 rounded-[20px] border border-line-soft bg-card p-1.5">
          {([['À préparer', aPreparer.length, '/commandes'], ['En attente', aConfirmer.length + paiement.length, '/commandes'], ['Prêts', actifs.filter((c) => etape(c) === 'attend_livreur').length, '/commandes?onglet=route'], ['Livreur en route', actifs.filter((c) => etape(c) === 'livreur_en_route').length, '/commandes?onglet=route'], ['Vers le client', actifs.filter((c) => etape(c) === 'retiree').length, '/commandes?onglet=route']] as const).map(([l, n, href]) => (
            <Link key={l} href={href} className="flex flex-col items-center gap-0.5 rounded-[14px] px-1 py-2 text-center active:bg-bg">
              <span className={`font-display text-[20px] font-semibold ${n ? '' : 'text-faint'}`}>{n}</span>
              <span className="text-[11px] font-bold leading-tight text-muted">{l}</span>
            </Link>
          ))}
        </section>
      )}

      {/* 4. Les deux gestes qui font vendre, sous le pouce (au-dessus de la carte, demande du fondateur). */}
      <div className="grid grid-cols-2 gap-2.5">
        <Link href="/produits/nouveau" className={`${btn('primary', 'lg')} whitespace-nowrap !px-3`}><Icon name="plus" size={18} stroke={2.4} />Nouveau produit</Link>
        <button type="button" onClick={() => setSharing(true)} className={btn('secondary', 'lg')}><Icon name="share" size={18} stroke={2} />Partager</button>
      </div>
      {sharing && <ShareSheet target={{ shopId: shop.id, shopSlug: shop.slug, shopName: shop.name }} onClose={() => setSharing(false)} />}

      {/* 5. Une seule carte : le solde et les ventes (§62). L'employé ne voit que les ventes. */}
      {owner ? <SoldeAccueil shopId={shop.id} nom={shop.name}>{ventes}</SoldeAccueil> : (
        <section aria-label="Ventes" className="relative flex flex-col gap-3 overflow-hidden rounded-[26px] bg-ink p-[18px] text-white">{ventes}</section>
      )}

      {d && doneCount < steps.length && (
        <section aria-label="Bien démarrer" className="flex flex-col gap-1 rounded-[20px] border border-line-soft bg-card px-4 pb-2 pt-3.5">
          <div className="flex items-baseline justify-between"><h2 className="text-[15px] font-extrabold">Bien démarrer</h2><span className="text-[12px] font-extrabold text-ok">{doneCount} sur {steps.length}</span></div>
          <span className="my-1.5 block h-1.5 overflow-hidden rounded-full bg-sand"><span className="block h-full rounded-full bg-ok" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></span>
          {steps.map((x) => x.done
            ? <span key={x.label} className="flex items-center gap-2.5 py-1.5 text-[14px] font-bold text-muted line-through"><span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-ok text-white"><Icon name="check" size={13} stroke={3} /></span>{x.label}</span>
            : <Link key={x.label} href={x.href} className="flex items-center gap-2.5 py-1.5 text-[14px] font-extrabold"><span aria-hidden="true" className="h-[22px] w-[22px] shrink-0 rounded-full border-2 border-line" /><span className="flex-1">{x.label}</span><Icon name="chevron" size={15} stroke={2} className="text-faint" /></Link>)}
        </section>
      )}

      {/* L'installation (§60), discrète, en bas. */}
      <BandeauInstaller nom="HailandX Vendeur" cle="vendeur" texte="Ouvrez votre boutique en un geste et voyez vos commandes dès qu’elles arrivent." icone={<AppMark app="vendeur" size={44} />} />
    </Screen>
  );
}
