'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatGnf, isOrderActive, orderStep, type ParcelStatus } from '@hailandx/commerce';
import { BackHeader, browserClient, Icon, mediaUrl, Screen, Segmented, useSession } from '@hailandx/kit';
import { Chargement } from '@hailandx/ui';
import { groupLines } from '@/lib/orderLines';

interface Item { offer_id: string | null; name_snapshot: string; variant_label: string | null; quantity: number; price_gnf_snapshot: number; offers: { photo_paths: string[] | null; catalog_products: { slug: string } | null } | null }
interface Parcel { id: string; status: ParcelStatus; delivered_at: string | null; shops: { name: string; slug: string } | null; order_items: Item[] }
interface Order { id: string; total_gnf: number; created_at: string; parcels: Parcel[] }

const PAR_PAGE = 12;
const jour = (iso: string) => {
  const d = new Date(iso); const auj = new Date(); const hier = new Date(Date.now() - 864e5);
  if (d.toDateString() === auj.toDateString()) return 'Aujourd’hui';
  if (d.toDateString() === hier.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};
const mois = (iso: string) => { const m = new Date(iso).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return m.charAt(0).toUpperCase() + m.slice(1); };

/** Résumé d'une commande pour une ligne : photo et nom du premier article, boutique, nombre d'articles. */
function resume(o: Order) {
  const items = o.parcels.flatMap((p) => p.order_items);
  const lignes = groupLines(items);
  const premier = items[0];
  const boutiques = [...new Set(o.parcels.map((p) => p.shops?.name).filter(Boolean))].join(', ');
  return {
    photo: mediaUrl(premier?.offers?.photo_paths?.[0]),
    nom: `${premier?.name_snapshot ?? 'Commande'}${lignes.length > 1 ? ` + ${lignes.length - 1}` : ''}`,
    boutique: boutiques || 'Boutique',
  };
}

/** État d'une commande en cours, en mots courts, avec sa couleur. */
const ETATS = [
  { cle: 'route', titre: 'En route', ton: 'bg-lime text-ink' },
  { cle: 'probleme', titre: 'Problème signalé', ton: 'bg-[#e0533d] text-white' },
  { cle: 'pret', titre: 'Prête pour le livreur', ton: 'bg-blue text-white' },
  { cle: 'prepa', titre: 'En préparation', ton: 'bg-[#f0a43a] text-ink' },
] as const;
type Etat = (typeof ETATS)[number]['cle'];
function etatDe(o: Order): Etat {
  const s = orderStep(o.parcels.map((p) => p.status));
  if (s.litige) return 'probleme';
  return s.index >= 2 ? 'route' : s.index === 1 ? 'pret' : 'prepa';
}

/**
 * Mes commandes (§90, demande du fondateur : « des cartes interminables, pas précis quand ça devient beaucoup ») :
 * - En cours : les colis EN ROUTE d'abord, en grande carte avec le code à donner au livreur (le seul moment où il sert) ;
 *   le reste en lignes compactes, rangées par état (en préparation, prête, problème), 12 à la fois.
 * - Terminées : lignes compactes rangées par mois, « Livrée » ou « Annulée », filtre Toutes / Livrées / Annulées ;
 *   « Donner mon avis » seulement quand il reste à donner. Le détail (articles, reçu, racheter) est dans l'Aperçu.
 */
export default function OrdersPage() {
  const session = useSession();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<'cours' | 'fini'>('cours');
  const [filtre, setFiltre] = useState<'toutes' | 'livrees' | 'annulees'>('toutes');
  const [voir, setVoir] = useState<Record<string, number>>({});
  // Groupes repliés / dépliés : réglage du client ; sinon le réglage « intelligent » calculé plus bas.
  const [ouvert, setOuvert] = useState<Record<string, boolean>>({});
  const basculer = (cle: string, defaut: boolean) => setOuvert((o) => ({ ...o, [cle]: !(o[cle] ?? defaut) }));

  const load = useCallback(async () => {
    const sb = browserClient(); const uid = session?.user.id;
    if (!sb || !uid) return;
    const [o, r] = await Promise.all([
      sb.from('orders').select('id,total_gnf,created_at,parcels(id,status,delivered_at,shops(name,slug),order_items(offer_id,name_snapshot,variant_label,quantity,price_gnf_snapshot,offers(photo_paths,catalog_products(slug))))').eq('buyer_id', uid).order('created_at', { ascending: false }).limit(100),
      sb.from('reviews').select('parcel_id').eq('buyer_id', uid),
    ]);
    const list = (o.data as unknown as Order[]) ?? [];
    setOrders(list);
    setReviewed(new Set(((r.data as { parcel_id: string }[]) ?? []).map((x) => x.parcel_id)));
    // Le code de remise de chaque colis en cours (montré sur sa carte, §92).
    const enRoute = list.filter((x) => isOrderActive(x.parcels.map((p) => p.status))).flatMap((x) => x.parcels).filter((p) => !['remis', 'annule', 'litige'].includes(p.status));
    const c: Record<string, string> = {};
    await Promise.all(enRoute.map(async (p) => { const res = await sb.rpc('fn_my_handover_code', { p_parcel: p.id }); if (typeof res.data === 'string') c[p.id] = res.data; }));
    setCodes(c);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    void load();
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [session, load]);

  const active = (orders ?? []).filter((o) => isOrderActive(o.parcels.map((p) => p.status)));
  const done = (orders ?? []).filter((o) => !isOrderActive(o.parcels.map((p) => p.status)));
  const livree = (o: Order) => o.parcels.some((p) => p.status === 'remis');
  const dateFin = (o: Order) => (livree(o) ? o.parcels.map((p) => p.delivered_at).filter(Boolean).sort().at(-1) : null) ?? o.created_at;
  const termines = done.filter((o) => filtre === 'toutes' || (filtre === 'livrees') === livree(o)).sort((x, y) => dateFin(y)!.localeCompare(dateFin(x)!));
  const plus = (cle: string, total: number) => {
    const n = voir[cle] ?? PAR_PAGE;
    return n < total ? <button type="button" onClick={() => setVoir((v) => ({ ...v, [cle]: n + PAR_PAGE }))} className="h-12 rounded-[16px] bg-card text-[15px] font-extrabold text-blue-ink">Afficher {Math.min(PAR_PAGE, total - n)} de plus</button> : null;
  };

  return (
    <Screen className="gap-4 pt-6">
      <BackHeader href="/compte" title="Mes commandes" label="Retour à mon espace" />
      {session === null && (
        <section className="flex flex-col gap-3 rounded-[22px] border border-line-soft bg-card p-5">
          <p className="text-[14px] font-semibold text-muted">Connectez-vous pour suivre vos colis.</p>
          <Link href="/connexion?next=/commandes" className="flex h-[52px] items-center justify-center rounded-2xl bg-ink text-[15px] font-extrabold text-white">Me connecter</Link>
        </section>
      )}
      {session && (
        <>
          <Segmented label="Filtrer les commandes" value={tab} onChange={setTab} items={[{ id: 'cours', label: `En cours · ${active.length}` }, { id: 'fini', label: `Terminées · ${done.length}` }]} />
          {orders === null && <Chargement />}

          {orders && tab === 'cours' && (
            active.length === 0 ? <Vide texte="Aucune commande en cours." /> : (
              <div className="flex flex-col gap-3">
                {(() => {
                  // §92 (demande du fondateur) : une seule liste de cartes compactes, la plus avancée d'abord ; seuls les colis
                  // signalés sont mis à part.
                  const etape = (o: Order) => orderStep(o.parcels.map((p) => p.status)).index;
                  const normales = active.filter((o) => etatDe(o) !== 'probleme').sort((x, y) => etape(y) - etape(x) || y.created_at.localeCompare(x.created_at));
                  const signalees = active.filter((o) => etatDe(o) === 'probleme');
                  const n = voir.cours ?? PAR_PAGE;
                  return (
                    <>
                      {normales.slice(0, n).map((o) => <CarteCommande key={o.id} o={o} codes={codes} />)}
                      {plus('cours', normales.length)}
                      {signalees.length > 0 && (
                        <section aria-label="Problème signalé" className="flex flex-col gap-3 pt-3">
                          <h2 className="flex items-center gap-2 px-1 text-[13px] font-extrabold uppercase tracking-[0.06em] text-muted"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#e0533d]" />Problème signalé · {signalees.length}</h2>
                          <ul className="overflow-hidden rounded-[22px] bg-card">{signalees.map((o, i) => <Ligne key={o.id} o={o} premiere={i === 0} droite={<span className="text-[13px] font-bold text-muted">{jour(o.created_at)}</span>} />)}</ul>
                        </section>
                      )}
                    </>
                  );
                })()}
              </div>
            )
          )}

          {orders && tab === 'fini' && (
            done.length === 0 ? <Vide texte="Aucune commande terminée pour l’instant." /> : (
              <div className="flex flex-col gap-5">
                <div role="tablist" aria-label="Filtrer les commandes terminées" className="flex gap-2">
                  {([['toutes', `Toutes · ${done.length}`], ['livrees', `Livrées · ${done.filter(livree).length}`], ['annulees', `Annulées · ${done.filter((o) => !livree(o)).length}`]] as const).map(([id, label]) => (
                    <button key={id} type="button" role="tab" aria-selected={filtre === id} onClick={() => setFiltre(id)} className={`h-10 shrink-0 rounded-full px-4 text-[14px] font-extrabold ${filtre === id ? 'bg-ink text-white' : 'bg-card text-ink'}`}>{label}</button>
                  ))}
                </div>
                {termines.length === 0 && <Vide texte="Aucune commande pour ce filtre." />}
                {(() => {
                  // Par mois ; seul le mois le plus récent est déplié d'office, les autres se déplient au toucher.
                  const groupes = termines.reduce<{ mois: string; list: Order[] }[]>((acc, o) => {
                    const m = mois(dateFin(o)!);
                    if (acc.at(-1)?.mois === m) acc.at(-1)!.list.push(o); else acc.push({ mois: m, list: [o] });
                    return acc;
                  }, []);
                  return groupes.map((g, gi) => {
                    const cle = `${filtre}-${g.mois}`;
                    const defaut = gi === 0;
                    const open = ouvert[cle] ?? defaut;
                    const n = voir[cle] ?? PAR_PAGE;
                    const nLiv = g.list.filter(livree).length;
                    return (
                      <section key={cle} aria-label={g.mois} className="flex flex-col gap-2.5">
                        <Entete open={open} onClick={() => basculer(cle, defaut)} titre={g.mois} nombre={g.list.length}
                          resume={[nLiv && `${nLiv} livrée${nLiv > 1 ? 's' : ''}`, g.list.length - nLiv && `${g.list.length - nLiv} annulée${g.list.length - nLiv > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
                          photos={g.list.slice(0, 3).map((o) => resume(o).photo)} />
                        {open && (
                          <ul className="overflow-hidden rounded-[22px] bg-card">
                            {g.list.slice(0, n).map((o, i) => {
                              const ok = livree(o);
                              const avis = ok && o.parcels.some((p) => p.status === 'remis' && !reviewed.has(p.id));
                              return (
                                <Ligne key={o.id} o={o} premiere={i === 0} attenue={!ok}
                                  sous={`${resume(o).boutique} · ${jour(dateFin(o)!)}`}
                                  droite={
                                    <span className="flex flex-col items-end gap-1">
                                      <span className={`text-[15px] font-extrabold ${ok ? '' : 'text-muted'}`}>{formatGnf(o.total_gnf)}</span>
                                      <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-extrabold ${ok ? 'bg-ok-soft text-ok' : 'bg-bg text-muted'}`}>{ok ? 'Livrée' : 'Annulée'}</span>
                                    </span>
                                  }
                                  apres={avis ? <span className="mt-0.5 flex items-center gap-1 text-[13px] font-semibold text-faint"><Icon name="star" size={13} stroke={2} />Donner un avis</span> : null} />
                              );
                            })}
                          </ul>
                        )}
                        {open && plus(cle, g.list.length)}
                      </section>
                    );
                  });
                })()}
              </div>
            )
          )}
        </>
      )}
    </Screen>
  );
}

/**
 * Carte d'une commande en cours (§92 : le design de la carte « en route » de §90, choisi par le fondateur, pour toutes) :
 * les photos des articles (empilées comme des cartes à jouer quand il y en a plusieurs), l'article et la boutique, la flèche
 * vers le détail, le parcours en points, le « Code de remise ». Le détail complet est dans la commande.
 */
function CarteCommande({ o, codes }: { o: Order; codes: Record<string, string> }) {
  const r = resume(o);
  const photos = groupLines(o.parcels.flatMap((p) => p.order_items).map((i) => ({ ...i, photo: mediaUrl(i.offers?.photo_paths?.[0]) }))).map((l) => l.photo);
  const live = o.parcels.filter((p) => codes[p.id]).map((p) => ({ shop: p.shops?.name ?? 'Colis', code: codes[p.id]! }));
  return (
    <Link href={`/commandes/${o.id}`} className="flex flex-col gap-4 rounded-[24px] bg-ink p-4 text-white">
      <div className="flex items-center gap-3">
        <Pile photos={photos} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-display text-[19px] font-semibold leading-tight">{r.nom}</span>
          <span className="truncate text-[14px] font-semibold text-white/70">{r.boutique}</span>
        </span>
        <Icon name="chevron" size={18} stroke={2.2} className="shrink-0 text-white/60" />
      </div>
      <Etapes index={orderStep(o.parcels.map((p) => p.status)).index} sombre />
      {live.length > 0 && (
        <div className="flex flex-col gap-0.5 rounded-[18px] bg-white/[0.08] px-4 py-3">
          <span className="text-[13px] font-bold text-white/70">Code de remise</span>
          {live.length === 1
            ? <span className="font-display text-[28px] font-semibold tracking-[0.2em] text-lime">{live[0]!.code}</span>
            : live.map((c) => <span key={c.shop} className="truncate text-[15px] font-bold">{c.shop} : <b className="font-display tracking-[0.14em] text-lime">{c.code}</b></span>)}
        </div>
      )}
    </Link>
  );
}

/** Photos des articles empilées comme des cartes à jouer (3 au plus) ; une seule photo s'affiche simplement. */
function Pile({ photos }: { photos: (string | null)[] }) {
  const pile = photos.slice(0, 3);
  // Éventail : la première photo devant, les suivantes derrière, décalées vers la droite et inclinées.
  const tour = ['', 'translate-x-[9px] rotate-[8deg]', 'translate-x-[18px] rotate-[16deg]'];
  return (
    <span aria-hidden="true" className="relative h-14 w-14 shrink-0" style={{ marginRight: (pile.length - 1) * 14 }}>
      {pile.map((_, i) => i).reverse().map((i) => {
        const src = pile[i];
        const cls = `absolute inset-0 h-14 w-14 origin-bottom-left rounded-[16px] ${pile.length > 1 ? `shadow-[0_2px_8px_rgba(0,0,0,0.45)] ring-2 ring-ink ${tour[i]}` : ''}`;
        return src
          ? /* eslint-disable-next-line @next/next/no-img-element */ <img key={i} src={src} alt="" className={`${cls} bg-white object-cover`} />
          : <span key={i} className={`${cls} flex items-center justify-center bg-[#2a2d38] text-white/50`}><Icon name="box" size={20} stroke={2} /></span>;
      })}
    </span>
  );
}

/** Une commande en une ligne : photo, nom, boutique et date, et ce qui compte à droite. */
function Ligne({ o, premiere, droite, sous, apres, attenue }: { o: Order; premiere: boolean; droite: React.ReactNode; sous?: string; apres?: React.ReactNode; attenue?: boolean }) {
  const r = resume(o);
  return (
    <li className={premiere ? '' : 'border-t border-line-soft'}>
      <Link href={`/commandes/${o.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-bg">
        {r.photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={r.photo} alt="" className={`h-12 w-12 shrink-0 rounded-[14px] object-cover ${attenue ? 'opacity-60 grayscale' : ''}`} /> : <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-bg text-faint"><Icon name="box" size={20} stroke={2} /></span>}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={`truncate text-[16px] font-extrabold ${attenue ? 'text-muted' : ''}`}>{r.nom}</span>
          <span className="truncate text-[13.5px] font-semibold text-muted">{sous ?? r.boutique}</span>
          {apres}
        </span>
        <span className="shrink-0">{droite}</span>
      </Link>
    </li>
  );
}

const ETAPES = ['Confirmée', 'Prête', 'En route', 'Remise'] as const;

/** Étapes de la commande en points reliés (§90, choix du fondateur : des points plutôt que des barres), avec leur nom. */
function Etapes({ index, sombre = false }: { index: number; sombre?: boolean }) {
  const fait = sombre ? 'bg-lime' : 'bg-blue';
  const trait = sombre ? 'bg-white/20' : 'bg-line';
  return (
    <ol aria-label={`Étape ${index + 1} sur ${ETAPES.length} : ${ETAPES[index]}`} className="grid grid-cols-4">
      {ETAPES.map((nom, i) => (
        <li key={nom} className="relative flex flex-col items-center gap-1.5">
          {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[7px] h-[2px] w-full ${i <= index ? fait : trait}`} />}
          <span aria-hidden="true" className={`relative z-10 flex h-4 w-4 items-center justify-center rounded-full ${i <= index ? fait : sombre ? 'bg-[#2a2d38] ring-2 ring-white/25' : 'bg-card ring-2 ring-line'} ${i === index ? (sombre ? 'ring-4 ring-lime/30' : 'ring-4 ring-blue/20') : ''}`}>
            {i < index && <span className={`h-1.5 w-1.5 rounded-full ${sombre ? 'bg-ink' : 'bg-white'}`} />}
          </span>
          <span className={`text-[12px] font-bold ${i === index ? (sombre ? 'text-white' : 'text-ink') : sombre ? 'text-white/50' : 'text-muted'}`}>{nom}</span>
        </li>
      ))}
    </ol>
  );
}




/** En-tête d'un groupe, à toucher pour déplier ou replier ; replié, il résume le groupe (photos, nombre, dernière date). */
function Entete({ open, onClick, point, titre, nombre, resume: texte, photos }: { open: boolean; onClick: () => void; point?: string; titre: string; nombre: number; resume: string; photos: (string | null)[] }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open}
      className={`flex w-full items-center gap-3 text-left ${open ? 'px-1 py-1' : 'rounded-[22px] bg-card px-4 py-3.5'}`}>
      {point && <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${point}`} />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={open ? 'text-[13px] font-extrabold uppercase tracking-[0.06em] text-muted' : 'text-[16px] font-extrabold'}>{titre} · {nombre}</span>
        {!open && texte && <span className="truncate text-[13.5px] font-semibold text-muted">{texte}</span>}
      </span>
      {!open && (
        <span aria-hidden="true" className="flex shrink-0 -space-x-3">
          {photos.map((ph, i) => ph
            ? /* eslint-disable-next-line @next/next/no-img-element */ <img key={i} src={ph} alt="" className="h-9 w-9 rounded-[11px] border-2 border-card object-cover" />
            : <span key={i} className="flex h-9 w-9 items-center justify-center rounded-[11px] border-2 border-card bg-bg text-faint"><Icon name="box" size={15} stroke={2} /></span>)}
        </span>
      )}
      <Icon name="chevron" size={18} stroke={2.4} className={`shrink-0 text-faint ${open ? '-rotate-90' : 'rotate-90'}`} />
    </button>
  );
}

function Vide({ texte }: { texte: string }) {
  return <p className="rounded-[22px] bg-card px-5 py-8 text-center text-[15px] font-semibold text-muted">{texte}</p>;
}
