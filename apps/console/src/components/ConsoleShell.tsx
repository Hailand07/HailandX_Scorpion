'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { browserClient, Icon, unreadNotifications, useSession, signOutHailand } from '@hailandx/kit';
import { Barre, IconeEspaceSvg, useBarre, type Pastille } from '@/components/Barre';
import { Palette } from '@/components/Palette';
import { ESPACES, situer } from '@/lib/espaces';
import { trier, type Element, type Evalue } from '@/lib/file';
import { pire, services, type Sante } from '@/lib/sante';
import { phoneText } from '@/lib/format';
import { Chargement } from '@hailandx/ui';

/** Chiffres de la vue d'ensemble (fn_console_overview) : servent aussi aux pastilles de la barre latérale. */
export interface Overview {
  orders_today: number; sales_today: number; commission_today: number; couriers_valid: number; couriers_online: number; couriers_pending: number;
  parcels_stuck: number; certifs_pending: number; disputes_open: number; reports_open: number; cash_over_limit: number; shops_open: number;
}

/** file : la file « À traiter » triée (null = pas encore lue) ; fileErreur : la lecture a échoué (jamais confondu avec « rien à faire »). */
interface Ctx { sb: SupabaseClient; uid: string; role: 'fondateur' | 'operateur'; phone: string | null; overview: Overview | null; file: Evalue[] | null; fileErreur: boolean; sante: Sante | null; refresh: () => Promise<void> }
const ConsoleCtx = createContext<Ctx | null>(null);
/** Accès à la console depuis une page : client Supabase, rôle de la personne connectée, chiffres du jour. */
export function useConsole(): Ctx {
  const c = useContext(ConsoleCtx);
  if (!c) throw new Error('useConsole hors de la console');
  return c;
}

/** Pastilles de la barre : ce qui attend une action, par espace (rouge = urgent, orange = à décider). */
function pastilles(o: Overview | null, file: Evalue[] | null, sante: Sante | null): Partial<Record<string, Pastille>> {
  if (!o) return {};
  const etat = sante ? pire(services(sante)) : 'ok';
  const admin: Pastille | undefined = sante ? { n: sante.anomalies.length + services(sante).filter((x) => x.etat === 'panne').length, ton: etat === 'panne' ? 'rouge' : 'orange' } : undefined;
  const urgent = o.disputes_open + o.parcels_stuck;
  return {
    traiter: file ? { n: file.length, ton: file.some((e) => e.priorite === 1) ? 'rouge' : 'orange' }
      : { n: o.certifs_pending + o.disputes_open + o.reports_open, ton: urgent > 0 ? 'rouge' : 'orange' },
    operations: { n: o.couriers_pending + o.cash_over_limit + o.parcels_stuck, ton: o.parcels_stuck > 0 ? 'rouge' : 'orange' },
    ...(admin && admin.n > 0 ? { admin } : {}),
  };
}

/** Espaces de la barre du bas sur téléphone. */
const BAS = ['jour', 'traiter', 'operations', 'argent'];

const dateDuJour = () => new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * Cadre de Hailand Console (refonte §105) : réservé à l'équipe (is_admin), rôle fondateur ou opérateur.
 * Ordinateur : rail de 7 espaces qui se déplie au survol (épinglable), barre du haut (recherche Ctrl K, notifications),
 * onglets de l'espace. Téléphone : barre du haut et menu en tiroir.
 */
export function ConsoleShell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? '/';
  const router = useRouter();
  const session = useSession();
  const [sb] = useState(() => browserClient());
  const [access, setAccess] = useState<'chargement' | 'refuse' | 'ok'>('chargement');
  const [role, setRole] = useState<'fondateur' | 'operateur'>('operateur');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [unread, setUnread] = useState(0);
  const [file, setFile] = useState<Evalue[] | null>(null);
  const [fileErreur, setFileErreur] = useState(false);
  const [sante, setSante] = useState<Sante | null>(null);
  const [palette, setPalette] = useState(false);
  const [tiroir, setTiroir] = useState(false);
  const barre = useBarre();

  const refresh = useCallback(async () => {
    if (!sb) return;
    const [{ data }, n, f, sa] = await Promise.all([sb.rpc('fn_console_overview'), unreadNotifications(sb, 'console'), sb.rpc('fn_console_a_traiter'), sb.rpc('fn_console_sante')]);
    const row = Array.isArray(data) ? data[0] : data;
    if (row) setOverview(row as Overview);
    setUnread(n);
    setFileErreur(Boolean(f.error));
    if (!f.error) setFile(trier((f.data as Element[]) ?? []));
    if (!sa.error) setSante(sa.data as Sante);
  }, [sb]);

  useEffect(() => {
    if (!sb || !session) return;
    void (async () => {
      const { data } = await sb.rpc('fn_console_role');
      if (data !== 'fondateur' && data !== 'operateur') { setAccess('refuse'); return; }
      setRole(data); setAccess('ok'); await refresh();
    })();
  }, [sb, session, refresh]);
  useEffect(() => { if (access !== 'ok') return; const t = setInterval(refresh, 60_000); return () => clearInterval(t); }, [access, refresh]);
  // Ctrl K / ⌘K partout, et « / » hors d'un champ de saisie.
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const saisie = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setPalette((x) => !x); }
      else if (e.key === '/' && !saisie && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  useEffect(() => { setTiroir(false); }, [path]);
  // La connexion et « mot de passe oublié » (§59) restent ouvertes sans session.
  const ouvert = path === '/connexion' || path === '/mot-de-passe';
  useEffect(() => { if (session === null && !ouvert) router.replace(`/connexion?next=${encodeURIComponent(path)}`); }, [session, path, router]);

  if (ouvert) return <>{children}</>;
  if (!sb) return <Center title="Base non configurée" text="Les variables publiques Supabase manquent sur ce déploiement." />;
  if (session === undefined || session === null || access === 'chargement') return <Chargement />;
  if (access === 'refuse') {
    return (
      <Center title="Réservé à l’équipe Hailand" text="Ce numéro n’a pas accès à la console. Si vous faites partie de l’équipe, demandez au fondateur de vous ajouter.">
        <button type="button" onClick={async () => { await signOutHailand(sb); window.location.replace('/connexion'); }} className="h-12 rounded-2xl border border-line bg-card px-5 text-[14px] font-semibold">Changer de numéro</button>
      </Center>
    );
  }

  const phone = session.user.phone ?? null;
  const { espace, onglet } = situer(path);
  const pts = pastilles(overview, file, sante);
  const etatSysteme = sante ? pire(services(sante)) : null;
  const sortir = async () => { await signOutHailand(sb); window.location.replace('/connexion'); };
  const pied = (
    <div className="flex items-center gap-3 rounded-[10px] py-1.5 pl-[9px]">
      <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-lime-soft text-[12px] font-bold text-lime-ink">{role === 'fondateur' ? 'F' : 'O'}</span>
      <span className="cx-libelle flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] font-semibold">{phoneText(phone)}</span>
        <button type="button" onClick={sortir} className="self-start text-[12px] text-muted underline-offset-2 hover:underline">{role === 'fondateur' ? 'Fondateur' : 'Opérateur'} · se déconnecter</button>
      </span>
    </div>
  );
  return (
    <ConsoleCtx.Provider value={{ sb, uid: session.user.id, role, phone, overview, file, fileErreur, sante, refresh }}>
      <Barre courant={espace?.id ?? null} pastilles={pts} ouverte={barre.ouverte} epinglee={barre.epinglee} onEpingler={barre.epingler}
        onEntrer={barre.entrer} onSortir={barre.sortir} onFocus={barre.setFocus} pied={pied} />
      {/* Téléphone : menu en tiroir */}
      {tiroir && (
        <div className="cx-voile fixed inset-0 z-50 bg-[rgba(20,22,29,.45)] lg:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) setTiroir(false); }}>
          <nav aria-label="Console" className="cx-palette flex h-full w-[280px] flex-col gap-1 overflow-y-auto bg-card p-3">
            {ESPACES.map((e) => (
              <div key={e.id} className="flex flex-col">
                <Link href={e.href} aria-current={espace?.id === e.id ? 'page' : undefined} className={`flex h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] ${espace?.id === e.id ? 'bg-ink font-semibold text-white' : 'font-medium'}`}>
                  <span className={espace?.id === e.id ? 'text-lime' : 'text-muted'}><IconeEspaceSvg nom={e.icone} /></span>{e.label}
                  {pts[e.id] && pts[e.id]!.n > 0 && <span className="ml-auto rounded-full bg-danger px-2 text-[12px] font-bold text-white">{pts[e.id]!.n}</span>}
                </Link>
              </div>
            ))}
            <div className="mt-auto border-t border-line-soft pt-3">{pied}</div>
          </nav>
        </div>
      )}
      <div className={`cx-contenu flex min-h-dvh flex-col ${barre.epinglee ? 'lg:pl-[248px]' : 'lg:pl-[68px]'}`}>
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line-soft bg-card/95 px-4 py-2.5 backdrop-blur lg:px-8">
          <Link href="/" aria-label="Aujourd’hui" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-ink lg:hidden"><span className="h-[11px] w-[11px] rounded-[3px] bg-lime" /></Link>
          <button type="button" onClick={() => setPalette(true)} className="flex h-10 min-w-0 max-w-[520px] flex-1 items-center gap-2.5 rounded-[10px] border border-line bg-[#f8f8f6] px-3 text-left text-[14px] text-muted hover:border-faint">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
            <span className="flex-1 truncate">Rechercher une page, une personne, une boutique…</span>
            <kbd className="hidden rounded-md border border-line bg-card px-1.5 py-0.5 font-mono text-[12px] sm:block">Ctrl K</kbd>
          </button>
          <span className="ml-auto hidden text-[13.5px] text-muted first-letter:uppercase md:block">{dateDuJour()}</span>
          {etatSysteme && (
            <Link href="/systeme" title="Santé du système" aria-label={`Santé du système : ${etatSysteme === 'ok' ? 'tout fonctionne' : etatSysteme === 'panne' ? 'un service est en panne' : 'un point à surveiller'}`}
              className="flex h-10 shrink-0 items-center gap-2 rounded-[10px] border border-line bg-card px-2.5 text-[13px] text-muted hover:border-faint">
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${etatSysteme === 'ok' ? 'bg-ok' : etatSysteme === 'panne' ? 'animate-pulse bg-danger' : 'bg-warn'}`} />
              <span className="hidden xl:inline">{etatSysteme === 'ok' ? 'Système' : etatSysteme === 'panne' ? 'Panne' : 'À surveiller'}</span>
            </Link>
          )}
          <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} non lues` : 'Notifications'} className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-card hover:border-faint">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" /></svg>
            {unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger" />}
          </Link>
        </header>
        {espace && espace.onglets.length > 1 && (
          <div role="navigation" aria-label={`Onglets de ${espace.label}`} className="flex gap-1 overflow-x-auto border-b border-line-soft bg-card px-4 lg:px-8">
            {espace.onglets.map((o) => {
              const on = onglet?.href === o.href;
              return <Link key={o.href} href={o.href} aria-current={on ? 'page' : undefined} className={`shrink-0 border-b-2 px-3 py-3 text-[14px] ${on ? 'border-ink font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{o.label}</Link>;
            })}
          </div>
        )}
        <main className="mx-auto flex w-full min-w-0 max-w-[1320px] flex-1 flex-col gap-5 px-4 pb-28 pt-5 lg:px-8 lg:py-7">{children}</main>
      </div>
      {/* Téléphone : les 4 espaces du quotidien sous le pouce, le reste dans « Menu » (§105). */}
      <nav aria-label="Console (téléphone)" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line-soft bg-card/95 backdrop-blur lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {BAS.map((id) => {
          const e = ESPACES.find((x) => x.id === id)!;
          const on = espace?.id === id;
          const p = pts[id];
          return (
            <Link key={id} href={e.href} aria-current={on ? 'page' : undefined} className={`relative flex h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] ${on ? 'font-semibold text-ink' : 'text-muted'}`}>
              <span className={`relative flex h-7 w-12 items-center justify-center rounded-full ${on ? 'bg-ink text-lime' : ''}`}>
                <IconeEspaceSvg nom={e.icone} taille={18} />
                {p && p.n > 0 && <span className={`absolute -right-1 -top-1 min-w-[18px] rounded-full px-1 text-center text-[10.5px] font-bold leading-[18px] ${p.ton === 'rouge' ? 'bg-danger text-white' : 'bg-warn text-white'}`}>{p.n > 99 ? '99+' : p.n}<span className="sr-only"> à traiter</span></span>}
              </span>
              <span className="truncate">{e.label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setTiroir(true)} className={`flex h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] ${espace && !BAS.includes(espace.id) ? 'font-semibold text-ink' : 'text-muted'}`}>
          <span className={`flex h-7 w-12 items-center justify-center rounded-full ${espace && !BAS.includes(espace.id) ? 'bg-ink text-lime' : ''}`}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></svg>
          </span>
          {espace && !BAS.includes(espace.id) ? espace.label : 'Menu'}
        </button>
      </nav>
      <Palette sb={sb} ouverte={palette} fermer={() => setPalette(false)} />
    </ConsoleCtx.Provider>
  );
}

function Center({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-6">
      <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-ink text-lime"><Icon name="shield" size={26} stroke={2} /></span>
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{title}</h1>
      <p className="text-[15px] leading-relaxed text-muted">{text}</p>
      {children}
    </main>
  );
}

/** En-tête de page. */
export function PageHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] lg:text-[28px]">{title}</h1>
        {sub && <span className="text-[14px] text-muted">{sub}</span>}
      </div>
      {right}
    </header>
  );
}

/** Bloc blanc arrondi, avec titre facultatif. */
export function Panel({ title, right, children, className = '', label }: { title?: string; right?: ReactNode; children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-label={label ?? title} className={`rounded-[16px] border border-line-soft bg-card ${className}`}>
      {title && <div className="flex items-center justify-between gap-3 px-[18px] pb-3 pt-4"><h2 className="text-[16.5px] font-semibold tracking-[-0.01em]">{title}</h2>{right}</div>}
      {children}
    </section>
  );
}

/** Message de retour après une action (succès ou erreur). */
export function Flash({ msg }: { msg: { tone: 'ok' | 'err'; text: string } | null }) {
  if (!msg) return null;
  return <p role={msg.tone === 'err' ? 'alert' : 'status'} className={`rounded-[12px] px-4 py-3 text-[13.5px] font-semibold ${msg.tone === 'err' ? 'bg-danger-soft text-danger-ink' : 'bg-ok-soft text-ok'}`}>{msg.text}</p>;
}

export const btn = {
  dark: 'inline-flex h-11 items-center justify-center rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white hover:bg-[#2a2d38] disabled:opacity-50',
  line: 'inline-flex h-11 items-center justify-center rounded-[10px] border border-line bg-card px-4 text-[14px] font-semibold hover:border-faint disabled:opacity-50',
  danger: 'inline-flex h-11 items-center justify-center rounded-[10px] border border-[#f3c7c0] bg-card px-4 text-[14px] font-semibold text-danger-ink hover:bg-danger-soft disabled:opacity-50',
  small: 'inline-flex h-9 items-center justify-center rounded-[9px] border border-line bg-card px-3 text-[13px] font-semibold hover:border-faint disabled:opacity-50',
};

/** Exécute une action de la console et renvoie le message à afficher. */
export function useAction() {
  const { refresh } = useConsole();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const run = useCallback(async (p: PromiseLike<{ error: { message: string } | null }>, ok: string, after?: () => Promise<void> | void) => {
    setBusy(true); setMsg(null);
    const { error } = await p;
    setMsg(error ? { tone: 'err', text: error.message.replace(/^[^:]{0,60}:\s*/, '') } : { tone: 'ok', text: ok });
    if (!error) { await after?.(); await refresh(); }
    setBusy(false);
    return !error;
  }, [refresh]);
  return { busy, msg, setMsg, run };
}
