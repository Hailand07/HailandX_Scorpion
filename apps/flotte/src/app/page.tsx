'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { courierGainGnf, formatGnf, missionJourTexte, missionPlusTard } from '@hailandx/commerce';
import { useCourierShare, useCreneauHeures } from '../lib/useCourierShare';
import { BandeauInstaller, telMasque } from '@hailandx/kit';
import { AppMark, Chargement, Animation } from '@hailandx/ui';
import { browserClient, signOutFlotte } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { useGeo } from '@/lib/useGeo';
import { directionsUrl, legCoords, meters, minutes, profileOf, type LngLat, type Route } from '@/lib/nav';
import { NUIT } from '@/lib/hailandNuit';
import { newMissionIds, playMissionAlert, unlockAlert, useHeight, useMissionAlert, useWakeLock } from '@/lib/device';
import { FlotteMap, type Area, type Line, type Pin, type View } from '@/components/FlotteMap';
import { CTA, FLOAT_BTN, GHOST, MAP_AREA, Menu, SHEET, SheetHead, Stat, StopBadge, TOP_BAR, WARN, useWide } from '@/components/Frame';
import { Ico } from '@/components/Icons';
import { depuis, etatDe, messageErreur, TEXTES, type EtatChargement } from '@/lib/erreurs';

interface Courier { user_id: string; full_name: string; vehicle: string; status: 'candidat' | 'valide' | 'suspendu'; available: boolean; cash_balance_gnf: number; cash_limit_gnf: number }
interface Mission {
  parcel_id: string; fee_gnf: number; distance_km: number; cod_amount_gnf: number; pickup_m: number;
  /** Jour de livraison prévu (orders.delivery_date, §64) ; absent tant que la migration du 2026-11-29 n'est pas appliquée. */
  delivery_date?: string | null;
  from_name: string; from_quartier: string | null; from_commune: string | null; from_lat: number; from_lng: number; from_level?: number; from_outline?: GeoJSON.Geometry | null;
  to_quartier: string | null; to_commune: string | null; to_level: number; to_lat: number; to_lng: number; to_outline?: GeoJSON.Geometry | null;
}
interface Return { parcel_id: string; shop_name: string; shop_lat: number | null; shop_lng: number | null; courier_gnf: number }
interface Mine { id: string; status: string; delivery_fee_gnf: number; shops: { name: string } | null }

const cta = CTA;
const short = (n: number) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
/** Rayon de recherche des missions (le serveur plafonne à 20 km) : à l'échelle de Conakry–Dubréka, 8 km laissait des missions invisibles. */
const RAYON_KM = 20;
const where = (q: string | null, c: string | null) => [q, c].filter(Boolean).join(', ') || 'Zone de livraison';

/**
 * Hailand Flotte, accueil du livreur (maquettes v5) : hors service (ma journée, F1), en service (missions proches sur la carte, F2),
 * mission proposée (F3, avant d'accepter), menu (F8). Téléphone : panneau du bas ; ordinateur : panneau à gauche.
 */
interface RetourProduit { id: string; statut: 'a_recuperer' | 'accepte' | 'en_route'; frais_gnf: number; produit: string | null; boutique: string; quartier_client: string | null; quartier_boutique: string | null }

export default function Home() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const uid = session?.user.id;
  const [courier, setCourier] = useState<Courier | null | undefined>(undefined);
  const [missions, setMissions] = useState<Mission[]>([]);
  // Lot L0 (refonte §3.4) : une erreur n'est jamais affichée comme « aucune mission » ; la dernière liste reçue reste visible.
  const [etatMissions, setEtatMissions] = useState<EtatChargement>('chargement');
  const [majMissions, setMajMissions] = useState<number | null>(null);
  const [mine, setMine] = useState<Mine[]>([]);
  // Colis annulés par le client pendant la course : à rapporter à la boutique (§45).
  const [returns, setReturns] = useState<Return[]>([]);
  // §95 : retours de produits à récupérer chez un client (litige gagné par le client), libres ou déjà pris par ce livreur.
  const [retoursProduits, setRetoursProduits] = useState<RetourProduit[]>([]);
  const [today, setToday] = useState({ count: 0, fees: 0, km: 0 });
  /** Part du livreur : le gain affiché est frais × part, pas le frais entier (§68). */
  const share = useCourierShare();
  const heures = useCreneauHeures();
  const [detail, setDetail] = useState(false);
  const [menu, setMenu] = useState(false);
  /** Itinéraire réel (routes Mapbox) de la mission choisie : position → retrait → dépôt, gardé par mission. */
  const [trajets, setTrajets] = useState<Record<string, Route | null>>({});
  const wide = useWide();
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { fix, error: geoError } = useGeo(courier?.status === 'valide' && courier.available);
  const lastPing = useRef(0);
  const [sheetRef, sheetH] = useHeight<HTMLElement>();
  // Lot F (§73) : en service, l'écran reste allumé et une nouvelle mission sonne et vibre (le livreur n'a plus à surveiller l'écran).
  const enServiceNow = courier?.status === 'valide' && courier.available;
  useWakeLock(enServiceNow);
  const alerte = useMissionAlert();
  const seenMissions = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!enServiceNow || !fix) { seenMissions.current = null; return; }
    const r = newMissionIds(seenMissions.current, missions.map((m) => m.parcel_id));
    seenMissions.current = r.seen;
    if (r.fresh.length && alerte.on) playMissionAlert();
  }, [missions, enServiceNow, fix !== null, alerte.on]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCourier = useCallback(async () => {
    if (!sb || !uid) return;
    // Livreurs recrutés par l'équipe (Hailand Console) : une invitation en attente pour ce numéro devient ici un livreur validé.
    await sb.rpc('fn_flotte_rejoindre');
    const { data } = await sb.from('couriers').select('user_id,full_name,vehicle,status,available,cash_balance_gnf,cash_limit_gnf').eq('user_id', uid).maybeSingle();
    setCourier((data as Courier | null) ?? null);
  }, [sb, uid]);
  useEffect(() => { if (session === null) router.replace('/connexion'); else if (uid) void loadCourier(); }, [session, uid, loadCourier, router]);

  // Position envoyée au serveur (au plus toutes les 20 s) : sert à proposer les missions proches et à contrôler la remise.
  useEffect(() => {
    if (!sb || !fix || courier?.status !== 'valide' || Date.now() - lastPing.current < 20_000) return;
    lastPing.current = Date.now();
    // `.then()` obligatoire : une requête Supabase n'est envoyée que lorsqu'on l'attend (sans lui, la position n'arrivait jamais).
    void sb.rpc('fn_courier_ping', { p_lat: fix.lat, p_lng: fix.lng }).then(() => undefined);
  }, [sb, fix, courier?.status]);

  const loadMissions = useCallback(async () => {
    if (!sb || courier?.status !== 'valide') return;
    // Chaque lecture ne remplace l'affichage que si elle a réussi : un réseau coupé ne fait disparaître ni la mission en cours,
    // ni les retours, ni les gains du jour (lot L0).
    const m = await sb.from('parcels').select('id,status,delivery_fee_gnf,shops(name)').eq('courier_id', uid!).in('status', ['accepte', 'retire']);
    if (!m.error) setMine((m.data as unknown as Mine[]) ?? []);
    const rt = await sb.rpc('fn_my_returns');
    if (!rt.error) setReturns((rt.data as Return[] | null) ?? []);
    const rp = await sb.rpc('fn_retours_disponibles');
    if (!rp.error) setRetoursProduits((rp.data as RetourProduit[] | null) ?? []);
    // Lot L1 (§103.17) : une seule mission à la fois. Occupé (colis accepté ou en route, retour pris) : pas d'autres missions.
    const occupeNow = ((m.data as unknown as Mine[] | null) ?? []).length > 0 || ((rp.data as RetourProduit[] | null) ?? []).some((x) => x.statut !== 'a_recuperer');
    const since = new Date(); since.setHours(0, 0, 0, 0);
    const d = await sb.from('parcels').select('delivery_fee_gnf,distance_km').eq('courier_id', uid!).eq('status', 'remis').gte('delivered_at', since.toISOString());
    if (!d.error) {
      const rows = (d.data as { delivery_fee_gnf: number; distance_km: number | null }[]) ?? [];
      setToday({ count: rows.length, fees: rows.reduce((n, r) => n + r.delivery_fee_gnf, 0), km: rows.reduce((n, r) => n + Number(r.distance_km ?? 0), 0) });
    }
    if (courier.available && fix && occupeNow) { setMissions([]); setEtatMissions('ok'); setMajMissions(Date.now()); }
    else if (courier.available && fix) {
      const r = await sb.rpc('fn_missions_carte', { p_lat: fix.lat, p_lng: fix.lng, p_radius_km: RAYON_KM });
      const etat = etatDe(r.error);
      setEtatMissions(etat);
      if (etat === 'ok') { setMissions((r.data as Mission[] | null) ?? []); setMajMissions(Date.now()); }
    } else if (!courier.available) { setMissions([]); setEtatMissions('chargement'); setMajMissions(null); }
  }, [sb, uid, courier?.status, courier?.available, fix]);
  useEffect(() => { void loadMissions(); const t = setInterval(loadMissions, 10_000); return () => clearInterval(t); }, [loadMissions]);
  // Retour du réseau ou de l'application à l'écran : on recharge tout de suite (sans attendre les 10 s).
  useEffect(() => {
    const now = () => { if (document.visibilityState === 'visible') void loadMissions(); };
    window.addEventListener('online', now); document.addEventListener('visibilitychange', now);
    return () => { window.removeEventListener('online', now); document.removeEventListener('visibilitychange', now); };
  }, [loadMissions]);

  async function toggle() {
    if (!courier) return;
    if (!courier.available) unlockAlert(); // le toucher « Passer en service » autorise le son des alertes
    const { error } = await sb!.from('couriers').update({ available: !courier.available }).eq('user_id', courier.user_id);
    if (error) setMsg(messageErreur(error)); else { setDetail(false); await loadCourier(); }
  }
  async function accept(id: string) {
    setMsg(null); setBusy(true);
    const { error } = await sb!.rpc('fn_courier_accept', { p_parcel: id });
    setBusy(false);
    if (error) { setMsg(messageErreur(error)); setDetail(false); return loadMissions(); }
    // Dès l'acceptation : la carte de la mission s'ouvre en plein écran.
    router.push(`/mission/${id}`);
  }

  const selected = missions.find((m) => m.parcel_id === sel) ?? missions[0] ?? null;
  const me: LngLat | null = fix ? [fix.lng, fix.lat] : null;
  const pins: Pin[] = useMemo(() => {
    const out: Pin[] = detail && selected
      ? [{ id: 'R', kind: 'pickup', at: [selected.from_lng, selected.from_lat], label: selected.from_name }]
      : missions.map((m) => ({ id: m.parcel_id, kind: 'fee', at: [m.from_lng, m.from_lat], label: short(m.fee_gnf), active: m.parcel_id === selected?.parcel_id, onClick: () => setSel(m.parcel_id) }));
    if (selected) out.push({ id: 'D', kind: 'dropoff', at: [selected.to_lng, selected.to_lat] });
    if (me) out.push({ id: 'me', kind: 'me', at: me, heading: fix?.heading ?? null });
    return out;
  }, [missions, selected, detail, me?.[0], me?.[1], fix?.heading]); // eslint-disable-line react-hooks/exhaustive-deps
  // Itinéraire par les routes (et non plus une ligne droite) : demandé à Mapbox une fois par mission choisie.
  const meKnown = me !== null;
  useEffect(() => {
    if (!selected || !TOKEN || selected.parcel_id in trajets) return;
    const pts: LngLat[] = [...(me ? [me] : []), [selected.from_lng, selected.from_lat], [selected.to_lng, selected.to_lat]];
    const ctrl = new AbortController();
    fetch(directionsUrl(pts, profileOf(courier?.vehicle), TOKEN), { signal: ctrl.signal }).then((r) => r.json())
      .then((j: { routes?: Route[] }) => setTrajets((t) => ({ ...t, [selected.parcel_id]: j.routes?.[0] ?? null })))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [selected?.parcel_id, meKnown]); // eslint-disable-line react-hooks/exhaustive-deps
  const trajet = selected ? trajets[selected.parcel_id] ?? null : null;
  const lines: Line[] = useMemo(() => {
    if (!selected) return [];
    if (trajet) {
      const n = trajet.legs.length; // 2 : position → retrait, retrait → dépôt ; 1 sans position connue
      const course = legCoords(trajet, n - 1);
      return [
        ...(n > 1 ? [{ id: 'approche', coords: legCoords(trajet, 0), color: NUIT.retrait, dashed: true, width: 4 }] : []),
        { id: 'course', coords: course, color: NUIT.itineraire, glow: detail, width: detail ? 6 : 4.5 },
      ];
    }
    return [{ id: 'trajet', coords: [[selected.from_lng, selected.from_lat], [selected.to_lng, selected.to_lat]], color: '#c8f25a', dashed: true, width: 3 }];
  }, [selected, trajet, detail]);
  // Bâtiments de retrait (ambre) et de dépôt (vert) surlignés ; le retrait est l'arrêt suivant.
  const areas: Area[] = useMemo(() => {
    if (!selected) return [];
    return [
      ...(selected.from_outline ? [{ id: 'retrait', geometry: selected.from_outline, color: NUIT.retrait, active: true }] : []),
      ...(selected.to_outline ? [{ id: 'depot', geometry: selected.to_outline, color: NUIT.depot, active: false }] : []),
    ];
  }, [selected]);
  const view: View | null = useMemo(() => {
    const pts: LngLat[] = [...(me ? [me] : []), ...(selected ? [[selected.from_lng, selected.from_lat] as LngLat, [selected.to_lng, selected.to_lat] as LngLat] : missions.map((m) => [m.from_lng, m.from_lat] as LngLat))];
    const padding = wide ? { top: 110, bottom: 60, left: 60, right: 60 } : { top: 120, bottom: (sheetH || 340) + 30, left: 50, right: 50 };
    return pts.length ? { mode: 'fit', points: pts, padding } : null;
  }, [selected?.parcel_id, missions.length, me !== null, sheetH, wide]); // eslint-disable-line react-hooks/exhaustive-deps

  const Head = (
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-2.5"><AppMark app="flotte" size={38} /><div><div className="font-display text-xl font-bold tracking-[-0.03em]">Hailand <span className="text-lime">Flotte</span></div><div className="text-xs font-semibold text-night-muted">Application des livreurs</div></div></div>
      {session && <button type="button" onClick={() => void signOutFlotte()} className="h-11 px-2 text-[13px] font-bold text-night-muted">Déconnexion</button>}
    </header>
  );
  const Shell = ({ children }: { children: React.ReactNode }) => <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3.5 px-5 pb-16 pt-[max(20px,env(safe-area-inset-top))] lg:justify-center">{Head}{children}</main>;

  if (session === undefined || session === null || courier === undefined) return <Shell><Chargement /></Shell>;

  // Flotte n'est proposée à personne : sans dossier livreur, on explique simplement que l'équipe recrute (maquette F1 v4).
  if (courier === null) {
    return (
      <Shell>
        <span className="mt-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-night-card text-lime" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h13v10H3z" /><path d="M16 10h3l2 3v4h-5" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></svg></span>
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-tight">Ce numéro n’est pas enregistré comme livreur Hailand</h1>
        <p className="text-[14px] font-medium leading-relaxed text-night-muted">Les livreurs sont recrutés par l’équipe Hailand. Si vous avez été recruté, demandez à votre responsable d’ajouter ce numéro, puis revenez ici.</p>
        <div className="flex flex-col gap-0.5 rounded-[18px] border border-night-line bg-night-card px-4 py-3">
          <span className="text-[12px] font-bold text-night-muted">Connecté avec</span>
          <span className="text-[15px] font-extrabold">{telMasque(session.user.phone) || 'votre numéro'}</span>
        </div>
        <div className="mt-auto flex flex-col gap-2.5 lg:mt-4">
          <button type="button" disabled={busy} onClick={async () => { setBusy(true); await loadCourier(); setBusy(false); }} className={cta}>{busy ? 'Vérification…' : 'Vérifier à nouveau'}</button>
          <button type="button" onClick={() => void signOutFlotte()} className="flex h-12 items-center justify-center text-[14px] font-extrabold text-night-muted">Changer de numéro</button>
        </div>
      </Shell>
    );
  }
  if (courier.status !== 'valide') {
    return (
      <Shell>
        <h1 className="font-display text-[24px] font-semibold tracking-tight">{courier.status === 'candidat' ? 'Dossier en cours de validation' : 'Compte suspendu'}</h1>
        <p className="text-[14px] font-medium text-night-muted">{courier.status === 'candidat' ? `Merci ${courier.full_name}. Hailand vous prévient dès que votre compte est validé : revenez ici ensuite.` : 'Contactez l’équipe Hailand.'}</p>
        <button type="button" onClick={loadCourier} className={cta}>Actualiser</button>
      </Shell>
    );
  }

  const current = mine[0];
  const retourPris = retoursProduits.find((x) => x.statut !== 'a_recuperer');
  const occupe = !!current || !!retourPris;
  const enService = courier.available;
  // La mission ouverte doit rester celle choisie : si elle disparaît (prise par un autre livreur), on revient à la liste.
  const open = enService && detail && selected !== null && selected.parcel_id === sel;
  // Mission payable à la livraison au-delà du plafond d'espèces : refusée par la base, on le dit avant (montants exacts).
  const trop = selected !== null && courier.cash_balance_gnf + selected.cod_amount_gnf > courier.cash_limit_gnf;
  const Current = current && (
    <Link href={`/mission/${current.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-lime px-4 py-3.5 text-ink shadow-[0_8px_22px_rgba(0,0,0,.35)]">
      <span className="flex min-w-0 flex-col"><span className="text-[11.5px] font-extrabold tracking-[0.04em]">MISSION EN COURS</span><span className="truncate text-[14.5px] font-extrabold">{current.shops?.name ?? 'Boutique'} · {current.status === 'retire' ? 'en route vers le dépôt' : 'à récupérer'}</span></span>
      <span className="shrink-0 text-[13px] font-extrabold">Reprendre →</span>
    </Link>
  );
  const capsule = 'flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-night-line bg-night-card/95 pl-3.5 pr-1.5 shadow-[0_6px_18px_rgba(0,0,0,.35)]';

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <div className={MAP_AREA}>
        <FlotteMap className="absolute inset-0" pins={enService ? pins : []} lines={enService ? lines : []} areas={enService ? areas : []} view={enService ? view : null} />
        {!enService && <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-night/55" />}
      </div>

      {/* ── Barre du haut : menu (ou retour) et état du service ─────────────────────────── */}
      <div className={TOP_BAR}>
        <div className="flex items-center gap-2.5">
          {open
            ? <button type="button" onClick={() => setDetail(false)} aria-label="Retour aux missions" className={FLOAT_BTN}>{Ico.close(20)}</button>
            : <button type="button" onClick={() => setMenu(true)} aria-label="Menu" className={FLOAT_BTN}>{Ico.menu(20)}</button>}
          {!open && (enService ? (
            <div className={capsule}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-lime shadow-[0_0_0_4px_rgba(200,242,90,.2)]" aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[14px] font-extrabold leading-tight">En service</span><span className="truncate text-[11.5px] font-bold text-night-muted">{occupe ? (current ? 'Livraison en cours' : 'Retour en cours') : !fix ? (geoError ? 'Localisation refusée' : TEXTES.position_recherche) : etatMissions === 'hors_ligne' ? 'Connexion perdue' : etatMissions === 'erreur' ? 'Missions indisponibles' : etatMissions === 'chargement' ? 'Recherche des missions…' : `${missions.length === 0 ? 'Aucune mission proche' : `${missions.length} mission${missions.length > 1 ? 's' : ''} proche${missions.length > 1 ? 's' : ''}`} · ${formatGnf(courierGainGnf(today.fees, share))}`}</span></span>
              <button type="button" onClick={alerte.toggle} aria-pressed={alerte.on} aria-label={alerte.on ? 'Couper l’alerte des nouvelles missions' : 'Activer l’alerte des nouvelles missions'} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-night-line bg-night ${alerte.on ? 'text-lime' : 'text-night-muted'}`}>{alerte.on ? Ico.sound(17) : Ico.mute(17)}</button>
              <button type="button" onClick={toggle} className="h-9 shrink-0 rounded-xl border border-night-line bg-night px-3 text-[12.5px] font-extrabold">Pause</button>
            </div>
          ) : (
            <div className={capsule}><span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#6e7694]" aria-hidden="true" /><span className="text-[14px] font-extrabold">Hors service</span></div>
          ))}
        </div>
        {!open && returns.map((r) => (
          <div key={r.parcel_id} role="alert" className="flex flex-col gap-2 rounded-2xl bg-[#3a1a1a] px-4 py-3.5 text-[#ffd9d2] shadow-[0_8px_22px_rgba(0,0,0,.35)]">
            <span className="text-[11.5px] font-extrabold tracking-[0.04em]">COLIS À RAPPORTER À LA BOUTIQUE</span>
            <span className="text-[14px] font-extrabold">Rapportez-le à {r.shop_name}{r.courier_gnf > 0 ? ` · ${formatGnf(r.courier_gnf)} vous sont dus` : ''}</span>
            <span className="flex gap-2">
              {r.shop_lat !== null && r.shop_lng !== null && <a href={`https://www.google.com/maps/dir/?api=1&destination=${r.shop_lat},${r.shop_lng}`} target="_blank" rel="noreferrer" className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[#ffd9d2]/40 text-[13px] font-extrabold">Itinéraire</a>}
              <button type="button" onClick={async () => { const { error } = await sb!.rpc('fn_parcel_returned', { p_parcel: r.parcel_id }); setMsg(error ? messageErreur(error) : 'Merci : la boutique est prévenue.'); await loadMissions(); }} className="h-10 flex-1 rounded-xl bg-[#ffd9d2] text-[13px] font-extrabold text-[#3a1a1a]">Rendu à la boutique</button>
            </span>
          </div>
        ))}
        {!open && retoursProduits.map((r) => (
          <div key={r.id} className="flex flex-col gap-2 rounded-2xl bg-[#3a2a12] px-4 py-3.5 text-[#ffe7b8] shadow-[0_8px_22px_rgba(0,0,0,.35)]">
            <span className="text-[11.5px] font-extrabold tracking-[0.04em]">RETOUR DE PRODUIT{r.statut === 'a_recuperer' ? '' : ' · EN COURS'}</span>
            <span className="text-[14px] font-extrabold">{r.produit ?? 'Produit'} · de {r.quartier_client ?? 'chez le client'} à {r.boutique}{r.quartier_boutique ? ` (${r.quartier_boutique})` : ''}</span>
            <span className="flex items-center gap-2">
              <span className="flex-1 text-[13px] font-bold">{formatGnf(r.frais_gnf)}</span>
              {r.statut === 'a_recuperer'
                ? occupe ? <span className="text-[12px] font-bold">Après votre livraison en cours</span> : <button type="button" onClick={async () => { const { error } = await sb!.rpc('fn_retour_accepter', { p_retour: r.id }); if (error) { setMsg(messageErreur(error)); await loadMissions(); } else window.location.assign(`/retour/${r.id}`); }} className="h-10 rounded-xl bg-[#ffe7b8] px-4 text-[13px] font-extrabold text-[#3a2a12]">Prendre</button>
                : <a href={`/retour/${r.id}`} className="flex h-10 items-center rounded-xl bg-[#ffe7b8] px-4 text-[13px] font-extrabold text-[#3a2a12]">Ouvrir</a>}
            </span>
          </div>
        ))}
        {!open && Current}
        {enService && geoError && <p role="alert" className={WARN}>{geoError}</p>}
      </div>

      {/* ── Panneau : ma journée (F1), missions proches (F2) ou mission proposée (F3) ─────── */}
      <section ref={sheetRef} aria-label={!enService ? 'Ma journée' : open ? 'Mission proposée' : 'Missions proches'} className={SHEET}>
        <SheetHead />
        {msg && <p role="status" className="rounded-2xl bg-night px-4 py-3 text-[13.5px] font-semibold">{msg}</p>}

        {!enService && (
          <>
            <div className="flex items-end justify-between gap-3">
              <span className="flex flex-col gap-0.5"><span className="text-[12.5px] font-bold text-night-muted">Gagné aujourd’hui</span><span className="font-display text-[34px] font-semibold leading-none tracking-[-0.02em]">{formatGnf(courierGainGnf(today.fees, share))}</span></span>
              <span className="pb-1 text-[12.5px] font-bold capitalize text-night-muted">{new Date().toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </div>
            <div className="flex gap-2">
              <Stat label="Livraisons" value={String(today.count)} />
              <Stat label="Distance" value={`${today.km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`} />
            </div>
            <Especes balance={courier.cash_balance_gnf} limit={courier.cash_limit_gnf} />
            <button type="button" onClick={toggle} className={cta}>{Ico.bolt(20)}Passer en service</button>
            <p className="text-center text-[12.5px] font-semibold text-night-muted">Les missions proches apparaissent dès que vous êtes en service. Votre position n’est partagée que pendant le service.</p>
            {/* §60 : hors service seulement, pour ne jamais gêner une mission. */}
            <BandeauInstaller nom="Hailand Flotte" cle="flotte" tone="nuit" texte="Ouvrez Flotte en un geste depuis une icône sur votre écran d’accueil." icone={<AppMark app="flotte" size={44} />} />
          </>
        )}

        {enService && !open && (
          <>
            <div className="flex items-baseline justify-between"><h1 className="font-display text-[18px] font-semibold">Missions proches</h1>{missions.length > 1 && <span className="text-[12.5px] font-bold text-night-muted">{missions.length} disponibles</span>}</div>
            {courier.cash_balance_gnf > 0 && <Especes balance={courier.cash_balance_gnf} limit={courier.cash_limit_gnf} compact />}
            {/* Une seule mission à la fois (§103.17) : occupé, on ne propose rien d'autre. */}
            {occupe && <p className="rounded-2xl border border-night-line bg-night px-3.5 py-3 text-[13.5px] font-bold leading-relaxed">Terminez votre {current ? 'livraison' : 'retour'} en cours pour voir les autres missions.</p>}
            {/* États de la liste (refonte §3.4) : position, chargement, réseau coupé, erreur, aucune mission — jamais confondus. */}
            {!fix && (geoError
              ? <p role="alert" className="rounded-2xl border border-[#5a2a24] bg-[#3a1a1a] px-3.5 py-3 text-[13.5px] font-bold leading-relaxed text-[#ffb4a8]">{TEXTES.position_refusee} Autorisez la localisation de Flotte dans les réglages du téléphone, puis revenez.</p>
              : <p className="text-[13.5px] font-medium text-night-muted">{TEXTES.position_recherche} Restez à l’air libre si possible.</p>)}
            {fix && etatMissions === 'chargement' && <p className="text-[13.5px] font-medium text-night-muted">Recherche des missions autour de vous…</p>}
            {fix && (etatMissions === 'hors_ligne' || etatMissions === 'erreur') && (
              <div role="alert" className="flex items-center gap-3 rounded-2xl border border-[#5a4a24] bg-[#3a2f12] px-3.5 py-3">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[13.5px] font-extrabold text-amber">{etatMissions === 'hors_ligne' ? TEXTES.hors_ligne : TEXTES.erreur_missions}</span>
                  {majMissions !== null && <span className="text-[12px] font-semibold text-night-muted">Liste ci-dessous mise à jour {depuis(majMissions)}.</span>}
                </span>
                <button type="button" onClick={() => void loadMissions()} className="h-10 shrink-0 rounded-xl bg-amber px-3.5 text-[13px] font-extrabold text-ink">Réessayer</button>
              </div>
            )}
            {fix && !occupe && etatMissions === 'ok' && missions.length === 0 && (
              <div className="flex items-center gap-3">
                <Animation src="/animations/livreur.json" loop viewBox="500 200 1060 740" className="h-[64px] w-[92px] shrink-0" />
                <p className="text-[13.5px] font-medium text-night-muted">{TEXTES.aucune_mission(RAYON_KM, alerte.on)}</p>
              </div>
            )}
            {missions.map((m) => {
              const on = m.parcel_id === selected?.parcel_id;
              return (
                <button key={m.parcel_id} type="button" onClick={() => { setSel(m.parcel_id); setDetail(true); }} className={`flex shrink-0 flex-col gap-2.5 rounded-[20px] border bg-night p-3.5 text-left ${on ? 'border-[1.5px] border-lime' : 'border-night-line'} ${etatMissions === 'ok' ? '' : 'opacity-60'}`}>
                  <span className="flex items-baseline justify-between gap-2"><span className={`font-display text-[20px] font-semibold ${on ? 'text-lime' : ''}`}>{formatGnf(courierGainGnf(m.fee_gnf, share))}</span><span className="text-[12.5px] font-extrabold text-night-muted">{Number(m.distance_km).toLocaleString('fr-FR')} km · à {meters(m.pickup_m)}</span></span>
                  <span className="flex items-center gap-2 text-[13.5px] font-bold"><StopBadge letter="R" size={20} /><span className="truncate">{m.from_name} · {where(m.from_quartier, m.from_commune)}</span></span>
                  <span className="flex items-center gap-2 text-[13.5px] font-bold"><StopBadge letter="D" size={20} /><span className="truncate">{where(m.to_quartier, m.to_commune)}</span></span>
                  {m.cod_amount_gnf > 0 && <span className="text-[12px] font-extrabold text-[#f3dc8a]">Espèces à encaisser : {formatGnf(m.cod_amount_gnf)}</span>}
                  {m.delivery_date && <JourLivraison jour={m.delivery_date} heures={heures} />}
                </button>
              );
            })}
          </>
        )}

        {open && selected && (
          <>
            {selected.delivery_date && <JourLivraison jour={selected.delivery_date} heures={heures} />}
            <div className="flex items-end justify-between gap-3">
              <span className="flex flex-col gap-0.5"><span className="text-[12.5px] font-bold text-night-muted">Votre gain</span><span className="font-display text-[34px] font-semibold leading-none tracking-[-0.02em] text-lime">{formatGnf(courierGainGnf(selected.fee_gnf, share))}</span></span>
              <span className="flex flex-col items-end gap-0.5 pb-0.5"><span className="font-display text-[18px] font-semibold">{trajet ? meters(trajet.legs[trajet.legs.length - 1]!.distance) : `${Number(selected.distance_km).toLocaleString('fr-FR')} km`}</span><span className="text-[12.5px] font-bold text-night-muted">{trajet && trajet.legs.length > 1 ? `retrait à ${meters(trajet.legs[0]!.distance)} · ≈ ${minutes(trajet.duration)} en tout` : `retrait à ${meters(selected.pickup_m)}`}</span></span>
            </div>
            <div className="flex flex-col">
              <div className="flex gap-3">
                <span className="flex flex-col items-center"><StopBadge letter="R" /><span aria-hidden="true" className="w-0.5 flex-1 bg-[repeating-linear-gradient(#c8f25a_0_4px,transparent_4px_9px)]" /></span>
                <span className="flex min-w-0 flex-col gap-0.5 pb-3.5"><span className="text-[15px] font-extrabold">Retrait · {selected.from_name}</span><span className="text-[12.5px] font-semibold text-night-muted">{where(selected.from_quartier, selected.from_commune)}</span></span>
              </div>
              <div className="flex gap-3">
                <StopBadge letter="D" />
                <span className="flex min-w-0 flex-col gap-0.5"><span className="text-[15px] font-extrabold">Dépôt · {where(selected.to_quartier, selected.to_commune)}</span><span className="text-[12.5px] font-semibold text-night-muted">{selected.to_level === 3 ? 'Bâtiment certifié Hailand' : selected.to_level === 2 ? 'Bâtiment repéré' : 'Zone approximative : il faudra appeler'}</span></span>
              </div>
            </div>
            {selected.cod_amount_gnf > 0 && <p className={WARN}>{Ico.wallet(18)}Paiement à la livraison : encaisser {formatGnf(selected.cod_amount_gnf)}</p>}
            {trop && <p role="alert" className="rounded-2xl border border-[#5a2a24] bg-[#3a1a1a] px-3.5 py-3 text-[13px] font-bold leading-relaxed text-[#ffb4a8]">{courier.cash_balance_gnf > 0 ? `Vous avez déjà ${formatGnf(courier.cash_balance_gnf)} en main : avec cette mission vous dépasseriez votre plafond d’espèces (${formatGnf(courier.cash_limit_gnf)}). Reversez vos espèces ou demandez à l’équipe de relever le plafond.` : `Cette mission demande d’encaisser ${formatGnf(selected.cod_amount_gnf)}, plus que votre plafond d’espèces (${formatGnf(courier.cash_limit_gnf)}). Demandez à l’équipe Hailand de le relever.`}</p>}
            <button type="button" disabled={busy || trop} onClick={() => accept(selected.parcel_id)} className={cta}>{busy ? 'Acceptation…' : trop ? 'Au-delà de votre plafond d’espèces' : 'Accepter la mission'}</button>
            <button type="button" onClick={() => setDetail(false)} className={`${GHOST} lg:flex hidden`}>Retour aux missions</button>
          </>
        )}
      </section>
      {menu && <Menu courier={courier} onClose={() => setMenu(false)} onSignOut={() => void signOutFlotte()} />}
    </main>
  );
}

/** Jour de livraison prévu d'une mission (§68) : vert pour aujourd'hui, discret pour un jour suivant. */
function JourLivraison({ jour, heures }: { jour: string; heures: { debut: string; fin: string } | null }) {
  const later = missionPlusTard(jour);
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-extrabold ${later ? 'bg-night-line text-night-muted' : 'bg-lime/15 text-lime'}`}>
      {later ? 'À livrer ' : 'À livrer · '}{missionJourTexte(jour, heures)?.replace(/^./, (c) => (later ? c.toLowerCase() : c))}
    </span>
  );
}

/**
 * Espèces en main (lot F, §73) : jauge vers le plafond (500 000 GNF par défaut, réglé par l'équipe). À 80 % : prévenir ;
 * plafond atteint : plus de mission payable à la livraison avant d'avoir reversé l'argent à Hailand (Console → Livreurs).
 */
function Especes({ balance, limit, compact = false }: { balance: number; limit: number; compact?: boolean }) {
  const ratio = limit > 0 ? Math.min(balance / limit, 1) : 1;
  const full = balance >= limit;
  const tone = full ? 'bg-[#ff8a75]' : ratio >= 0.8 ? 'bg-amber' : 'bg-lime';
  return (
    <div className="flex flex-col gap-2 rounded-[18px] border border-night-line bg-night px-3.5 py-3">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-[12.5px] font-bold text-night-muted">Espèces à reverser à Hailand</span>
        <span className="text-[13.5px] font-extrabold tabular-nums">{formatGnf(balance)}<span className="font-bold text-night-muted"> / {formatGnf(limit)}</span></span>
      </span>
      <span className="h-2 overflow-hidden rounded-full bg-night-line" role="progressbar" aria-label="Espèces en main par rapport au plafond" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={balance}>
        <span className={`block h-2 rounded-full ${tone}`} style={{ width: `${Math.round(ratio * 100)}%` }} />
      </span>
      {full ? <span className="text-[12.5px] font-bold leading-snug text-[#ffb4a8]">Plafond atteint : reversez vos espèces à l’équipe Hailand pour recevoir à nouveau des missions payables à la livraison.</span>
        : ratio >= 0.8 ? <span className="text-[12.5px] font-bold leading-snug text-amber">Encore {formatGnf(limit - balance)} avant le plafond : pensez à reverser vos espèces.</span>
        : !compact && balance === 0 ? <span className="text-[12.5px] font-semibold text-night-muted">Rien à reverser.</span> : null}
    </div>
  );
}
