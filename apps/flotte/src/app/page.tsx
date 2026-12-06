'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatGnf } from '@hailandx/commerce';
import { BandeauInstaller, telMasque } from '@hailandx/kit';
import { AppMark, Chargement } from '@hailandx/ui';
import { resumer, SORTES_GAIN, type LigneGain } from '@/lib/gains';
import { browserClient, signOutFlotte } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { useGeo } from '@/lib/useGeo';
import { meters } from '@/lib/nav';
import { newMissionIds, playMissionAlert, unlockAlert, useMissionAlert, useWakeLock } from '@/lib/device';
import { depuis, etatDe, messageErreur, TEXTES, type EtatChargement } from '@/lib/erreurs';
import { publierBadges } from '@/lib/badges';
import { EnTete } from '@/components/BarreBas';
import { BAS_BARRE } from '@/lib/barre';
import { CTA, GHOST } from '@/components/Frame';
import { Ico } from '@/components/Icons';
import { JaugeEspeces } from '@/components/JaugeEspeces';

interface Courier { user_id: string; full_name: string; vehicle: string; status: 'candidat' | 'valide' | 'suspendu'; available: boolean; cash_balance_gnf: number; cash_limit_gnf: number }
interface Mine { id: string; status: string; shops: { name: string } | null }
interface MissionCourte { parcel_id: string; pickup_m: number }
interface RetourProduit { id: string; statut: 'a_recuperer' | 'accepte' | 'en_route' }

const RAYON_KM = 20;
type Etape = 'compte' | 'localisation' | 'position' | 'service' | 'alertes';
const ETAPES: { id: Etape; texte: string }[] = [
  { id: 'compte', texte: 'Compte validé' },
  { id: 'localisation', texte: 'Localisation autorisée' },
  { id: 'position', texte: 'Position trouvée' },
  { id: 'service', texte: 'Passage en service enregistré' },
  { id: 'alertes', texte: 'Alertes des nouvelles missions' },
];
type Activation = { etape: Etape; erreur: string | null; precision: number | null } | null;

/** Demande une position au téléphone (une fois) : la vérification du passage en service. */
function positionUneFois(): Promise<GeolocationPosition> {
  return new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok, ko, { enableHighAccuracy: true, timeout: 20_000, maximumAge: 10_000 }));
}

/**
 * Activité (refonte, lot L2 — `FLOTTE_SPECIFICATIONS.md` §2) : « Où j'en suis aujourd'hui ? ».
 * Hors service : la journée et « Passer en service » ; au toucher, une vérification pas à pas (compte, localisation, position,
 * passage en service, alertes) qui dit exactement ce qui manque ; en service : livraison en cours, missions disponibles, gains,
 * espèces, alertes et « Mettre en pause ». Les missions elles-mêmes sont dans l'onglet Missions.
 */
export default function Activite() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const uid = session?.user.id;
  const alerte = useMissionAlert();
  const [courier, setCourier] = useState<Courier | null | undefined>(undefined);
  const [mine, setMine] = useState<Mine[]>([]);
  const [aRapporter, setARapporter] = useState(0);
  const [retours, setRetours] = useState<RetourProduit[]>([]);
  const [today, setToday] = useState({ count: 0, fees: 0, km: 0 });
  const [missions, setMissions] = useState<MissionCourte[]>([]);
  const [etat, setEtat] = useState<EtatChargement>('chargement');
  const [maj, setMaj] = useState<number | null>(null);
  const [enLigne, setEnLigne] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [activation, setActivation] = useState<Activation>(null);
  const [, tic] = useState(0);
  const enService = courier?.status === 'valide' && courier.available;
  const { fix, error: geoError } = useGeo(!!enService);
  useWakeLock(!!enService);
  const vus = useRef<Set<string> | null>(null);

  const loadCourier = useCallback(async () => {
    if (!sb || !uid) return;
    await sb.rpc('fn_flotte_rejoindre');
    const { data, error } = await sb.from('couriers').select('user_id,full_name,vehicle,status,available,cash_balance_gnf,cash_limit_gnf').eq('user_id', uid).maybeSingle();
    if (error) { setEtat(etatDe(error)); setCourier((c) => (c === undefined ? undefined : c)); return; }
    setCourier((data as Courier | null) ?? null);
  }, [sb, uid]);
  useEffect(() => { if (session === null) router.replace('/connexion'); else if (uid) void loadCourier(); }, [session, uid, loadCourier, router]);

  const load = useCallback(async () => {
    if (!sb || !uid || courier?.status !== 'valide') return;
    const since = new Date(); since.setHours(0, 0, 0, 0);
    const [m, rt, rp, d] = await Promise.all([
      sb.from('parcels').select('id,status,shops(name)').eq('courier_id', uid).in('status', ['accepte', 'retire']),
      sb.rpc('fn_my_returns'),
      sb.rpc('fn_retours_disponibles'),
      // Lot L6 : même source que l'onglet Gains (`ledger_entries`), déplacements payés et retours compris.
      sb.from('ledger_entries').select('id,kind,amount_gnf,created_at,parcels(status,distance_km,shops(name))').eq('account', 'courier').eq('account_id', uid).in('kind', [...SORTES_GAIN]).gte('created_at', since.toISOString()),
    ]);
    // Une lecture ratée ne remplace rien (lot L0) : les dernières valeurs restent affichées.
    if (!m.error) setMine((m.data as unknown as Mine[]) ?? []);
    if (!rt.error) setARapporter(((rt.data as unknown[] | null) ?? []).length);
    if (!rp.error) setRetours((rp.data as RetourProduit[] | null) ?? []);
    if (!d.error) {
      const r = resumer((d.data as unknown as LigneGain[] | null) ?? [], since);
      setToday({ count: r.livraisons, fees: r.total, km: r.km });
    }
    const occupe = ((m.data as unknown[] | null) ?? []).length > 0 || ((rp.data as RetourProduit[] | null) ?? []).some((x) => x.statut !== 'a_recuperer');
    const err = m.error ?? rt.error ?? rp.error ?? d.error;
    if (courier.available && fix && !occupe) {
      const r = await sb.rpc('fn_missions_carte', { p_lat: fix.lat, p_lng: fix.lng, p_radius_km: RAYON_KM });
      const e = etatDe(r.error ?? err);
      setEtat(e);
      if (!r.error) {
        const liste = (r.data as MissionCourte[] | null) ?? [];
        setMissions(liste); setMaj(Date.now());
        // Nouvelle mission : son et vibration (la première liste ne sonne pas).
        const n = newMissionIds(vus.current, liste.map((x) => x.parcel_id));
        vus.current = n.seen;
        if (n.fresh.length && alerte.on) playMissionAlert();
      }
    } else {
      if (!courier.available || occupe) { setMissions([]); vus.current = null; }
      setEtat(etatDe(err));
      if (!err) setMaj(Date.now());
    }
  }, [sb, uid, courier?.status, courier?.available, fix, alerte.on]);
  useEffect(() => { void load(); const t = setInterval(load, 10_000); return () => clearInterval(t); }, [load]);
  useEffect(() => {
    const now = () => { setEnLigne(navigator.onLine); if (document.visibilityState === 'visible') void load(); };
    setEnLigne(navigator.onLine);
    window.addEventListener('online', now); window.addEventListener('offline', now); document.addEventListener('visibilitychange', now);
    const t = setInterval(() => tic((n) => n + 1), 5_000); // « il y a X s » se met à jour
    return () => { window.removeEventListener('online', now); window.removeEventListener('offline', now); document.removeEventListener('visibilitychange', now); clearInterval(t); };
  }, [load]);

  const occupe = mine.length > 0 || retours.some((x) => x.statut !== 'a_recuperer');
  useEffect(() => {
    publierBadges({ missions: enService && !occupe ? missions.length : 0, retours: aRapporter + retours.length, cachee: courier === null || (!!courier && courier.status !== 'valide') });
  }, [missions.length, enService, occupe, aRapporter, retours, courier]);

  /** Passage en service vérifié pas à pas (§2.2) : chaque étape se coche, ou dit ce qui manque. */
  async function passerEnService() {
    if (!courier || !sb) return;
    unlockAlert(); // le toucher autorise le son des alertes
    setMsg(null);
    setActivation({ etape: 'localisation', erreur: null, precision: null });
    if (!navigator.geolocation) return setActivation({ etape: 'localisation', erreur: 'La localisation n’est pas disponible sur ce téléphone.', precision: null });
    let pos: GeolocationPosition;
    try { pos = await positionUneFois(); }
    catch (e) {
      const code = (e as GeolocationPositionError).code;
      return setActivation({ etape: code === 1 ? 'localisation' : 'position', erreur: code === 1 ? TEXTES.position_refusee : 'Position introuvable pour l’instant : sortez à l’air libre, puis réessayez.', precision: null });
    }
    setActivation({ etape: 'service', erreur: null, precision: Math.round(pos.coords.accuracy) });
    const { error } = await sb.from('couriers').update({ available: true }).eq('user_id', courier.user_id);
    if (error) return setActivation({ etape: 'service', erreur: messageErreur(error), precision: Math.round(pos.coords.accuracy) });
    setActivation({ etape: 'alertes', erreur: null, precision: Math.round(pos.coords.accuracy) });
    await new Promise((r) => setTimeout(r, 700));
    setActivation(null);
    await loadCourier();
  }
  // « Passer en service » touché depuis l'onglet Missions (/?service=1) : la vérification démarre ici.
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || !courier || courier.status !== 'valide' || courier.available) return;
    if (new URLSearchParams(window.location.search).get('service') !== '1') return;
    auto.current = true;
    window.history.replaceState(null, '', '/');
    void passerEnService();
  }); // eslint-disable-line react-hooks/exhaustive-deps

  async function pause() {
    if (!courier || !sb) return;
    setBusy(true);
    const { error } = await sb.from('couriers').update({ available: false }).eq('user_id', courier.user_id);
    setBusy(false);
    if (error) setMsg(messageErreur(error)); else await loadCourier();
  }

  // ── Entrée : pas encore livreur, dossier en validation, compte suspendu (sans barre du bas) ─────────────────────
  const Simple = ({ children }: { children: React.ReactNode }) => (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3.5 px-5 pb-16 pt-[max(20px,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between"><span className="flex items-center gap-2.5"><AppMark app="flotte" size={38} /><span className="font-display text-xl font-bold tracking-[-0.03em]">Hailand <span className="text-lime">Flotte</span></span></span>
        {session && <button type="button" onClick={() => void signOutFlotte()} className="h-11 px-2 text-[13px] font-bold text-night-muted">Déconnexion</button>}</header>
      {children}
    </main>
  );
  if (session === undefined || session === null || courier === undefined) {
    return <Simple>{etat === 'hors_ligne' ? <><h1 className="font-display text-[22px] font-semibold">Connexion perdue</h1><p className="text-[14px] font-medium text-night-muted">{TEXTES.hors_ligne}</p><button type="button" onClick={() => void loadCourier()} className={CTA}>Réessayer</button></> : <Chargement />}</Simple>;
  }
  if (courier === null) {
    return (
      <Simple>
        <h1 className="mt-4 font-display text-[24px] font-semibold leading-tight tracking-tight">Ce numéro n’est pas enregistré comme livreur Hailand</h1>
        <p className="text-[14px] font-medium leading-relaxed text-night-muted">Les livreurs sont recrutés par l’équipe Hailand. Si vous avez été recruté, demandez à votre responsable d’ajouter ce numéro, puis revenez ici.</p>
        <div className="flex flex-col gap-0.5 rounded-[18px] border border-night-line bg-night-card px-4 py-3"><span className="text-[12px] font-bold text-night-muted">Connecté avec</span><span className="text-[15px] font-extrabold">{telMasque(session.user.phone) || 'votre numéro'}</span></div>
        <button type="button" disabled={busy} onClick={async () => { setBusy(true); await loadCourier(); setBusy(false); }} className={`${CTA} mt-auto`}>{busy ? 'Vérification…' : 'Vérifier à nouveau'}</button>
      </Simple>
    );
  }
  if (courier.status !== 'valide') {
    return (
      <Simple>
        <h1 className="mt-4 font-display text-[24px] font-semibold tracking-tight">{courier.status === 'candidat' ? 'Dossier en cours de validation' : 'Compte suspendu'}</h1>
        <p className="text-[14px] font-medium text-night-muted">{courier.status === 'candidat' ? `Merci ${courier.full_name}. Hailand vous prévient dès que votre compte est validé : revenez ici ensuite.` : 'Contactez l’équipe Hailand.'}</p>
        <button type="button" onClick={() => void loadCourier()} className={CTA}>Actualiser</button>
      </Simple>
    );
  }

  const prenom = courier.full_name.split(/\s+/)[0] ?? '';
  const current = mine[0];
  const retourPris = retours.find((x) => x.statut !== 'a_recuperer');
  const gain = formatGnf(today.fees);
  const plusProche = missions.length ? Math.min(...missions.map((x) => x.pickup_m)) : null;

  // Bandeau d'état (§0.2) : service, position (précision, âge), réseau.
  const bandeau = !enService ? null
    : !enLigne || etat === 'hors_ligne' ? { ton: 'ambre', texte: `Connexion perdue${maj ? ` · mis à jour ${depuis(maj)}` : ''}` }
    : geoError && !fix ? { ton: 'rouge', texte: 'Localisation refusée' }
    : !fix ? { ton: 'ambre', texte: TEXTES.position_recherche }
    : { ton: 'citron', texte: `En service · ±${Math.round(fix.accuracy)} m · ${depuis(fix.at)}` };

  return (
    <main className={`mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-5 pt-[max(18px,env(safe-area-inset-top))] ${BAS_BARRE}`}>
      <EnTete titre="Activité" prenom={prenom}
        sous={<span className="flex items-center gap-2 text-[13px] font-bold text-night-muted"><span className={`h-2.5 w-2.5 rounded-full ${enService ? 'bg-lime shadow-[0_0_0_4px_rgba(200,242,90,.2)]' : 'bg-[#6e7694]'}`} aria-hidden="true" />{enService ? 'En service' : 'Hors service'}</span>} />

      {bandeau && (
        <p role="status" className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-[13px] font-bold ${bandeau.ton === 'citron' ? 'bg-lime/10 text-lime' : bandeau.ton === 'rouge' ? 'bg-[#3a1a1a] text-[#ffb4a8]' : 'bg-[#3a2f12] text-amber'}`}>
          {Ico.locate(16)}<span className="min-w-0 flex-1">{bandeau.texte}</span>
          {bandeau.ton !== 'citron' && <button type="button" onClick={() => void load()} className="shrink-0 underline underline-offset-2">Réessayer</button>}
        </p>
      )}
      {enService && geoError && !fix && <p className="-mt-2 text-[12.5px] font-semibold leading-relaxed text-night-muted">Autorisez la localisation de Hailand Flotte dans les réglages du téléphone (Applications › navigateur › Autorisations › Position), puis revenez.</p>}
      {msg && <p role="alert" className="rounded-2xl bg-[#3a1a1a] px-4 py-3 text-[13.5px] font-semibold text-[#ffb4a8]">{msg}</p>}

      {/* Mission ou retour en cours : toujours en tête (obligation). */}
      {current && (
        <Link href={`/mission/${current.id}`} className="flex items-center justify-between gap-3 rounded-[20px] bg-lime px-4 py-4 text-ink">
          <span className="flex min-w-0 flex-col"><span className="text-[11.5px] font-extrabold tracking-[0.04em]">LIVRAISON EN COURS</span><span className="truncate text-[15px] font-extrabold">{current.shops?.name ?? 'Boutique'} · {current.status === 'retire' ? 'en route vers le client' : 'colis à récupérer'}</span></span>
          <span className="shrink-0 text-[13.5px] font-extrabold">Reprendre →</span>
        </Link>
      )}
      {!current && retourPris && (
        <Link href={`/retour/${retourPris.id}`} className="flex items-center justify-between gap-3 rounded-[20px] bg-[#ffe7b8] px-4 py-4 text-[#3a2a12]">
          <span className="flex min-w-0 flex-col"><span className="text-[11.5px] font-extrabold tracking-[0.04em]">RETOUR EN COURS</span><span className="truncate text-[15px] font-extrabold">Produit à rapporter à la boutique</span></span>
          <span className="shrink-0 text-[13.5px] font-extrabold">Reprendre →</span>
        </Link>
      )}
      {aRapporter > 0 && (
        <Link href="/retours" className="flex items-center justify-between gap-3 rounded-[18px] bg-[#3a1a1a] px-4 py-3 text-[#ffd9d2]">
          <span className="text-[14px] font-extrabold">{aRapporter} colis à rapporter à la boutique</span><span className="shrink-0">{Ico.chevron(18)}</span>
        </Link>
      )}

      {/* En service : les missions disponibles (le détail est dans l'onglet Missions). */}
      {enService && !current && !retourPris && fix && (
        <Link href="/missions" className="flex items-center justify-between gap-3 rounded-[20px] border border-night-line bg-night-card px-4 py-4">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-display text-[20px] font-semibold">{etat === 'erreur' ? 'Missions indisponibles' : missions.length === 0 ? 'Aucune mission pour l’instant' : `${missions.length} mission${missions.length > 1 ? 's' : ''} disponible${missions.length > 1 ? 's' : ''}`}</span>
            <span className="text-[13px] font-semibold text-night-muted">{etat === 'erreur' ? TEXTES.erreur_missions : plusProche !== null ? `La plus proche à ${meters(plusProche)}` : `Rayon de ${RAYON_KM} km · ${alerte.on ? 'vous serez prévenu' : 'la liste se met à jour toute seule'}`}</span>
          </span>
          <span className="shrink-0 text-night-muted">{Ico.chevron(20)}</span>
        </Link>
      )}

      {/* La journée : gains, livraisons, distance, espèces. */}
      <section aria-label="Ma journée" className="flex flex-col gap-3 rounded-[22px] border border-night-line bg-night-card p-4">
        <div className="flex items-end justify-between gap-3">
          <span className="flex flex-col gap-1"><span className="text-[12.5px] font-bold text-night-muted">Gagné aujourd’hui</span><span className="font-display text-[32px] font-semibold leading-none tracking-[-0.02em] text-lime">{gain}</span></span>
          <span className="pb-1 text-[12.5px] font-bold capitalize text-night-muted">{new Date().toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        </div>
        <div className="flex gap-2">
          <span className="flex flex-1 flex-col gap-0.5 rounded-2xl bg-night px-3 py-2.5"><span className="text-[11.5px] font-bold text-night-muted">Livraisons</span><span className="font-display text-[17px] font-semibold">{today.count}</span></span>
          <span className="flex flex-1 flex-col gap-0.5 rounded-2xl bg-night px-3 py-2.5"><span className="text-[11.5px] font-bold text-night-muted">Distance</span><span className="font-display text-[17px] font-semibold">{today.km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km</span></span>
        </div>
        <JaugeEspeces balance={courier.cash_balance_gnf} limit={courier.cash_limit_gnf} />
      </section>

      {/* Action principale. */}
      {!enService && !activation && (
        <>
          <button type="button" onClick={() => void passerEnService()} className={CTA}>{Ico.bolt(20)}Passer en service</button>
          <p className="-mt-1 text-center text-[12.5px] font-semibold text-night-muted">Votre position n’est partagée que pendant le service.</p>
          <BandeauInstaller nom="Hailand Flotte" cle="flotte" tone="nuit" texte="Ouvrez Flotte en un geste depuis une icône sur votre écran d’accueil." icone={<AppMark app="flotte" size={44} />} />
        </>
      )}
      {activation && <Verification activation={activation} onReessayer={() => void passerEnService()} onAnnuler={() => setActivation(null)} />}
      {enService && (
        <div className="flex flex-col gap-2.5">
          <button type="button" onClick={alerte.toggle} aria-pressed={alerte.on} className="flex h-14 w-full items-center justify-between gap-3 rounded-[18px] border border-night-line bg-night px-4 text-left text-[15px] font-extrabold">
            <span className="flex min-w-0 items-center gap-2.5">{alerte.on ? Ico.sound(19) : Ico.mute(19)}Alertes des missions</span>
            <span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${alerte.on ? 'bg-lime text-ink' : 'bg-night-line text-night-muted'}`}>{alerte.on ? 'Activées' : 'Coupées'}</span>
          </button>
          <button type="button" disabled={busy || !!current || !!retourPris} onClick={() => void pause()} className={GHOST}>{current || retourPris ? 'Terminez d’abord la livraison en cours' : busy ? 'Mise en pause…' : 'Mettre en pause'}</button>
        </div>
      )}
    </main>
  );
}

/** Vérification du passage en service (§2.2) : les étapes se cochent une à une ; l'étape qui bloque dit quoi faire. */
function Verification({ activation, onReessayer, onAnnuler }: { activation: NonNullable<Activation>; onReessayer: () => void; onAnnuler: () => void }) {
  const rang = ETAPES.findIndex((e) => e.id === activation.etape);
  return (
    <section aria-label="Passage en service" aria-live="polite" className="flex flex-col gap-2.5 rounded-[22px] border border-night-line bg-night-card p-4">
      <h2 className="font-display text-[18px] font-semibold">Passage en service</h2>
      <ul className="flex flex-col gap-2">
        {ETAPES.map((e, i) => {
          const fait = i < rang || (i === rang && activation.etape === 'alertes' && !activation.erreur);
          const bloque = i === rang && !!activation.erreur;
          const enCours = i === rang && !fait && !bloque;
          return (
            <li key={e.id} className={`flex items-center gap-3 text-[14.5px] font-bold ${i > rang ? 'text-night-muted' : ''}`}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${fait ? 'bg-lime text-ink' : bloque ? 'bg-[#ff8a75] text-ink' : 'border-2 border-night-line'}`}>
                {fait ? Ico.check(15) : bloque ? '!' : enCours ? <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-lime" /> : null}
              </span>
              <span className="min-w-0 flex-1">{e.texte}{e.id === 'position' && activation.precision !== null && i <= rang ? ` · ±${activation.precision} m` : ''}</span>
            </li>
          );
        })}
      </ul>
      {activation.erreur && (
        <>
          <p role="alert" className="rounded-2xl bg-[#3a1a1a] px-3.5 py-3 text-[13.5px] font-bold leading-relaxed text-[#ffb4a8]">{activation.erreur}</p>
          {activation.etape === 'localisation' && <p className="text-[13px] font-semibold leading-relaxed text-night-muted">Pour l’autoriser : touchez le cadenas à côté de l’adresse en haut du navigateur › Autorisations › Position › Autoriser. Ou dans les réglages du téléphone : Applications › votre navigateur › Autorisations › Position.</p>}
          <button type="button" onClick={onReessayer} className={CTA}>Réessayer</button>
          <button type="button" onClick={onAnnuler} className="h-10 text-[13.5px] font-bold text-night-muted">Rester hors service</button>
        </>
      )}
    </section>
  );
}
