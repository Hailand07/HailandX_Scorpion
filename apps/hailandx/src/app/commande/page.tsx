'use client';
import { peekResume, readDraft } from '@hailandx/scorpion/brouillon';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Chargement } from '@hailandx/ui';
import { communesTexte, type DeliveryWindow } from '@hailandx/commerce';
import { aUnNom, browserClient, HAILANDX_URL, Icon, PhoneLoginInline, useSession } from '@hailandx/kit';
import { useCart } from '@/lib/cart';
import { OrderSteps } from '@/components/OrderSteps';
import { AdresseClient } from '@/components/AdresseClient';
import { LienAdresse } from '@/components/LienAdresse';
import { addrDetails, addrName, addrPlace, myAddresses, type Addr } from '@/lib/addresses';

type Decl = Addr;
/** Dernière adresse choisie sur ce téléphone : reprise au retour de l'étape Paiement. */
const CLE = 'hx-adresse-choisie';
const souvenir = () => { try { return sessionStorage.getItem(CLE); } catch { return null; } };
const retenir = (id: string) => { try { sessionStorage.setItem(CLE, id); } catch { /* navigation privée */ } };

/**
 * Étape 2 sur 3 : l'adresse, et rien d'autre (refaite le 2026-11-30 à la demande du fondateur, §78).
 * L'adresse choisie est en grand, toujours en évidence ; les autres adresses du compte sont repliées sous « Changer d'adresse ».
 * Sans adresse (ou « Nouvelle adresse ») : le parcours d'adresse s'ouvre ICI (§49, §69). `?adresse=<id>` reste accepté.
 * Le moyen de paiement, le numéro du livreur, le code promo et le récapitulatif sont à l'étape 3 (/commande/paiement).
 */
function Adresse() {
  const recue = useSearchParams().get('adresse');
  const session = useSession();
  const sb = browserClient();
  const lines = useCart();
  const [decls, setDecls] = useState<Addr[]>([]);
  const [decl, setDecl] = useState('');
  const [ready, setReady] = useState(false);
  // Parcours interrompu (appareil photo, rechargement, autorisation sur iPhone) : on le rouvre tel quel (§55, §66).
  const [adding, setAdding] = useState<null | 'domicile' | 'ici' | 'distance'>(null);
  useEffect(() => { const d = readDraft('client') ?? peekResume('client'); if (d) setAdding(d.extra?.temporary ? 'ici' : d.extra?.remote ? 'distance' : 'domicile'); }, []);
  /** Autres adresses dépliées ; « nouvelle adresse » ouverte. */
  const [open, setOpen] = useState(false);
  const [nouvelle, setNouvelle] = useState(false);
  const [linking, setLinking] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<string | null>(null);
  // Zone de livraison de la Flotte (§64) : une adresse hors des communes servies ne peut pas être choisie.
  const [win, setWin] = useState<DeliveryWindow | null>(null);
  useEffect(() => {
    if (!sb || !decl) return;
    let live = true;
    sb.rpc('fn_delivery_window', { p_declaration: decl }).then(({ data, error }) => { if (live) setWin(error ? null : (data as DeliveryWindow)); });
    return () => { live = false; };
  }, [sb, decl]);
  const horsZone = !!decl && win?.zone_ok === false;

  useEffect(() => {
    if (!sb || !session) return;
    const uid = session.user.id;
    (async () => {
      const list = await myAddresses(sb, uid);
      const lv: Record<string, number> = {};
      await Promise.all(list.map(async (d) => { const r = await sb.rpc('fn_declaration_level', { p_declaration: d.id }); lv[d.id] = typeof r.data === 'number' ? r.data : d.detected_level; }));
      const ok = list.filter((d) => (lv[d.id] ?? 0) >= 1);
      // Adresses reçues par un lien de localisation : on affiche le nom donné au lien (« Chez Maman »).
      const rq = await sb.from('address_requests').select('declaration_id,label').not('declaration_id', 'is', null);
      setNames(Object.fromEntries(((rq.data as { declaration_id: string; label: string }[] | null) ?? []).map((x) => [x.declaration_id, `Chez ${x.label}`])));
      const want = [added, recue, souvenir()].find((x) => x && ok.some((d) => d.id === x));
      setDecls(ok); setDecl(want ?? ok[0]?.id ?? ''); setReady(true);
    })();
  }, [sb, session, recue, added]);
  useEffect(() => { if (decl) retenir(decl); }, [decl]);

  const Head = <OrderSteps current={2} back="/panier" backLabel="Retour au panier" />;
  if (session === undefined) return <main className="mx-auto max-w-md">{Head}</main>;
  if (lines.length === 0) {
    return <main className="mx-auto flex max-w-md flex-col gap-4">{Head}<div className="flex flex-col gap-3 px-5"><p className="text-[16px] font-semibold text-muted">Votre panier est vide.</p><Link href="/commandes" className="text-[16px] font-extrabold text-blue-ink">Mes commandes</Link></div></main>;
  }
  // Un panier = une boutique (§49) : un ancien panier mélangé se corrige d'abord au panier.
  if (new Set(lines.map((l) => l.shopSlug)).size > 1) {
    return <main className="mx-auto flex max-w-md flex-col gap-4">{Head}<div className="flex flex-col gap-3 px-5"><p className="text-[16px] font-semibold text-muted">Une commande = une seule boutique.</p><Link href="/panier" className="text-[16px] font-extrabold text-blue-ink">Corriger le panier</Link></div></main>;
  }
  if (!aUnNom(session)) {
    return <main className="mx-auto flex max-w-md flex-col gap-4">{Head}<div className="px-5"><PhoneLoginInline sansMotDePasse title="Votre nom et votre numéro" hint="C’est tout ce qu’il faut. Déjà client ? Touchez « J’ai un compte »." /></div></main>;
  }
  if (linking) return <LienAdresse onDone={(id) => { setLinking(false); setNouvelle(false); setOpen(false); setReady(false); setAdded(id); }} onClose={() => setLinking(false)} />;
  if (adding) return <AdresseClient cta="Revenir à ma commande" temporary={adding === 'ici'} remote={adding === 'distance'} onDone={(id) => { setAdding(null); setNouvelle(false); setOpen(false); setReady(false); setAdded(id); }} onClose={() => setAdding(null)} />;

  const chosen = decls.find((d) => d.id === decl);
  const autres = decls.filter((d) => d.id !== decl);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-bg pb-40">
      {Head}
      <div className="flex flex-col gap-4 px-5">
        {!ready ? <Chargement enLigne texte="Chargement de vos adresses" />
          : decls.length === 0 || nouvelle ? (
            <section className="flex flex-col gap-3 rounded-[26px] bg-card p-5">
              <ChezVous first={!decls.some((d) => !d.temporary_until)} onHome={() => setAdding('domicile')} onHere={() => setAdding('ici')} onRemote={() => setAdding('distance')} onLink={() => setLinking(true)} />
              {decls.length > 0 && <button type="button" onClick={() => setNouvelle(false)} className="h-12 text-[15px] font-bold text-muted">Annuler</button>}
            </section>
          ) : (
            <>
              <p className="text-[17px] font-bold text-muted">Le colis sera livré ici :</p>
              {chosen && <AdresseCarte a={chosen} alias={names[chosen.id]} choisie />}
              {horsZone && win && (
                <div role="alert" className="flex items-start gap-3 rounded-[22px] bg-[#fde8e4] px-4 py-4 text-[#8a2a1c]">
                  <Icon name="alert" size={22} stroke={2.2} />
                  <span className="flex flex-col gap-1 text-[15px] font-semibold leading-snug">
                    <span className="text-[17px] font-extrabold">Pas encore de livraison {win.commune ? `à ${win.commune}` : 'ici'}</span>
                    Hailand livre pour l’instant à {communesTexte(win.communes)}.
                  </span>
                </div>
              )}
              {/* Autres adresses : repliées, pour que l'adresse choisie reste seule en évidence. */}
              <section className="flex flex-col overflow-hidden rounded-[22px] bg-card">
                <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-[60px] items-center justify-between gap-3 px-5 text-left">
                  <span className="text-[17px] font-extrabold">{autres.length ? 'Changer d’adresse' : 'Livrer ailleurs'}</span>
                  <span className="flex items-center gap-2 text-[14px] font-bold text-muted">{autres.length > 0 && `${autres.length} autre${autres.length > 1 ? 's' : ''}`}<span aria-hidden="true" className={`text-[20px] transition-transform ${open ? 'rotate-180' : ''}`}>⌄</span></span>
                </button>
                {open && (
                  <div className="flex flex-col gap-2.5 border-t border-line-soft p-3">
                    {autres.map((d) => <button key={d.id} type="button" onClick={() => { setDecl(d.id); setOpen(false); }} className="text-left"><AdresseCarte a={d} alias={names[d.id]} /></button>)}
                    <button type="button" onClick={() => { setNouvelle(true); setOpen(false); }} className="flex h-14 items-center justify-center gap-2 rounded-[18px] border-2 border-dashed border-line text-[16px] font-extrabold"><Icon name="plus" size={20} stroke={2.4} />Nouvelle adresse</button>
                  </div>
                )}
              </section>
            </>
          )}
      </div>

      {ready && decls.length > 0 && !nouvelle && (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md rounded-t-[28px] bg-card px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_30px_rgba(18,20,28,0.08)]">
          {decl && !horsZone
            ? <Link href={`/commande/paiement?adresse=${decl}`} className="flex h-[60px] items-center justify-center gap-2 rounded-[20px] bg-blue text-[18px] font-extrabold text-white">Continuer : paiement<Icon name="chevron" size={22} stroke={2.6} /></Link>
            : <span className="flex h-[60px] items-center justify-center rounded-[20px] bg-sand text-[16px] font-extrabold text-muted">{horsZone ? 'Choisissez une autre adresse' : 'Choisissez une adresse'}</span>}
        </div>
      )}
    </main>
  );
}

/** Une adresse : le quartier en grand, le code Hailand, puis le nom et les précisions (§58). Choisie : encadrée, avec la coche. */
function AdresseCarte({ a, alias, choisie = false }: { a: Addr; alias?: string; choisie?: boolean }) {
  const lieu = addrPlace(a);
  const plus = [addrName(a, alias), addrDetails(a)].filter(Boolean).join(' · ');
  return (
    <div className={`flex items-center gap-4 rounded-[24px] px-4 py-4 ${choisie ? 'border-[3px] border-blue bg-card shadow-[0_6px_20px_rgba(37,99,235,0.12)]' : 'border border-line bg-card'}`}>
      <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full ${choisie ? 'h-14 w-14 bg-blue text-white' : 'h-11 w-11 bg-bg text-muted'}`}><Icon name="pin" size={choisie ? 26 : 20} stroke={2.2} /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`truncate font-extrabold leading-tight ${choisie ? 'text-[22px]' : 'text-[17px]'}`}>{lieu || 'Mon adresse'}</span>
        {a.hailand_code && <span className="font-display text-[15px] font-semibold tracking-[0.05em] text-blue-ink">{a.hailand_code}</span>}
        {plus && <span className="truncate text-[14px] font-semibold text-muted">{plus}</span>}
      </span>
      {choisie && <span aria-label="Adresse choisie" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ok text-white"><Icon name="check" size={20} stroke={3} /></span>}
    </div>
  );
}

export default function AdressePage() { return <Suspense><Adresse /></Suspense>; }

/**
 * Question unique du flux client cible (§69, d'après les pages du fondateur) : « Êtes-vous à l'endroit où vous recevrez le colis ? »
 *  - oui, chez moi → domicile repéré sur place, une fois pour toutes ;
 *  - oui, mais pas chez moi → même repérage, adresse TEMPORAIRE (30 jours, §53) ;
 *  - non → trois choix : envoyer un lien à une personne sur place (elle repère l'endroit) ; placer soi-même le point sur la carte,
 *    avec le numéro d'une personne sur place (Hailand confirme avant la livraison) ; ou garder le panier et se le rappeler plus tard.
 */
function ChezVous({ first, onHome, onHere, onRemote, onLink }: { first: boolean; onHome: () => void; onHere: () => void; onRemote: () => void; onLink: () => void }) {
  const [away, setAway] = useState(false);
  const [later, setLater] = useState(false);
  const reminder = `Rappel HailandX : terminer ma commande une fois à l’adresse de livraison. ${typeof window !== 'undefined' ? window.location.origin : HAILANDX_URL}/panier`;
  const big = 'flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-[15px] font-extrabold';
  const choice = 'flex w-full items-start gap-3 rounded-2xl border border-line bg-card p-3.5 text-left';
  if (away) {
    return (
      <div className="flex flex-col gap-2.5">
        <p className="text-[16px] font-extrabold">Vous n’y êtes pas : comment trouver l’endroit ?</p>
        <button type="button" onClick={onLink} className={choice}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-soft text-[14px] font-extrabold text-blue-ink">1</span>
          <span className="flex flex-col gap-0.5"><span className="text-[15px] font-extrabold">Envoyer un lien à une personne sur place</span><span className="text-[12.5px] font-semibold leading-snug text-muted">Un proche ouvre le lien là-bas : son téléphone repère la porte. Le plus précis.</span></span>
        </button>
        <button type="button" onClick={onRemote} className={choice}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-soft text-[14px] font-extrabold text-blue-ink">2</span>
          <span className="flex flex-col gap-0.5"><span className="text-[15px] font-extrabold">Placer moi-même le point sur la carte</span><span className="text-[12.5px] font-semibold leading-snug text-muted">Vous trouvez la maison sur la vue satellite et donnez le numéro d’une personne sur place. Hailand vous appelle pour confirmer avant la livraison.</span></span>
        </button>
        {later ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-sand p-3.5">
            <p className="text-[13px] font-semibold leading-snug text-muted">Votre panier est gardé sur ce téléphone. Une fois sur place, rouvrez le lien du produit : l’adresse s’enregistre en une minute.</p>
            <a href={`https://wa.me/?text=${encodeURIComponent(reminder)}`} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center justify-center rounded-xl bg-ok text-[13px] font-extrabold text-white">M’envoyer un rappel sur WhatsApp</a>
          </div>
        ) : (
          <button type="button" onClick={() => setLater(true)} className={choice}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-soft text-[14px] font-extrabold text-blue-ink">3</span>
            <span className="flex flex-col gap-0.5"><span className="text-[15px] font-extrabold">Me le rappeler plus tard</span><span className="text-[12.5px] font-semibold leading-snug text-muted">Vous terminez la commande une fois sur place. Rien n’est payé d’ici là.</span></span>
          </button>
        )}
        <button type="button" onClick={() => { setAway(false); setLater(false); }} className="h-10 text-[13px] font-bold text-muted">Retour</button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="text-[16px] font-extrabold">{first ? 'Êtes-vous à l’endroit où vous voulez recevoir le colis ?' : 'Êtes-vous à la nouvelle adresse de livraison ?'}</p>
        <p className="text-[13px] font-semibold leading-snug text-muted">Si oui, votre téléphone repère la porte en une minute : le livreur la trouve du premier coup.</p>
      </div>
      <button type="button" onClick={onHome} className={`${big} bg-blue text-white`}><Icon name="pin" size={18} />Oui, je suis chez moi</button>
      <button type="button" onClick={onHere} className={`${big} border border-line bg-card`}>Oui, mais ce n’est pas chez moi</button>
      <button type="button" onClick={() => setAway(true)} className={`${big} border border-line bg-card`}>Non, je n’y suis pas</button>
    </div>
  );
}
