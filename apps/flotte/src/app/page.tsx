'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { courierGainGnf, formatGnf, missionJourTexte, missionPlusTard } from '@hailandx/commerce';
import { BandeauInstaller, telMasque } from '@hailandx/kit';
import { AppMark, Animation, Chargement } from '@hailandx/ui';
import { useCourierShare, useCreneauHeures } from '@/lib/useCourierShare';
import { browserClient, signOutFlotte } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { useGeo } from '@/lib/useGeo';
import { useTrajet } from '@/lib/trajet';
import { directionsUrl, legCoords, meters, minutes, profileOf, type LngLat, type Route } from '@/lib/nav';
import { NUIT } from '@/lib/hailandNuit';
import { newMissionIds, playMissionAlert, unlockAlert, useHeight, useMissionAlert, useWakeLock } from '@/lib/device';
import { resumer, SORTES_GAIN, type LigneGain } from '@/lib/gains';
import { FlotteMap, type Area, type Line, type Pin, type View } from '@/components/FlotteMap';
import { CTA, FLOAT_BTN, MAP_AREA, SHEET, SheetHead, StopBadge, TOP_BAR, WARN, useWide } from '@/components/Frame';
import { BAS_BARRE_FIXE } from '@/lib/barre';
import { JaugeEspeces } from '@/components/JaugeEspeces';
import { positionUneFois, Verification, type Activation } from '@/components/PassageEnService';
import { publierBadges } from '@/lib/badges';
import { Ico } from '@/components/Icons';
import { depuis, etatDe, messageErreur, TEXTES, type EtatChargement } from '@/lib/erreurs';

interface Courier { user_id: string; full_name: string; vehicle: string; status: 'candidat' | 'valide' | 'suspendu'; available: boolean; cash_balance_gnf: number; cash_limit_gnf: number }
interface Mission {
  parcel_id: string; fee_gnf: number; distance_km: number; cod_amount_gnf: number; pickup_m: number;
  /** Jour de livraison prévu (orders.delivery_date, §64). */
  delivery_date?: string | null;
  from_name: string; from_quartier: string | null; from_commune: string | null; from_lat: number; from_lng: number; from_level?: number; from_outline?: GeoJSON.Geometry | null;
  to_quartier: string | null; to_commune: string | null; to_level: number; to_lat: number; to_lng: number; to_outline?: GeoJSON.Geometry | null;
}
interface Mine { id: string; status: string; delivery_fee_gnf: number; shops: { name: string } | null }
interface RetourProduit { id: string; statut: 'a_recuperer' | 'accepte' | 'en_route' }

const short = (n: number) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
/** Rayon de recherche des missions (le serveur plafonne à 20 km). */
const RAYON_KM = 20;
const where = (q: string | null, c: string | null) => [q, c].filter(Boolean).join(', ') || 'Zone de livraison';
/** Durée approximative jusqu'au retrait (≈ 18 km/h en ville) : une indication, pas un calcul d'itinéraire. */
const minutesApprox = (m: number) => Math.max(1, Math.round(m / 300));
/** La jauge des espèces n'apparaît sur l'accueil qu'à l'approche du plafond (le détail est dans Gains). */
const SEUIL_JAUGE = 0.8;

/**
 * Accueil de Flotte = onglet Missions (lot L9, décision du fondateur — `HAILANDX.md` §103.25) : l'onglet Activité est supprimé,
 * l'argent est dans Gains. Carte plein écran avec les missions en pastilles de prix ; en bas, un panneau :
 * * **baissé** : une mission compacte à la fois, qu'on fait glisser pour passer à la suivante (la pastille s'allume sur la carte) ;
 * * **monté** (on tire la poignée ou « Tout voir ») : la liste complète ;
 * * toucher une mission ouvre sa fiche avec « Accepter la mission ».
 * Hors service : carte assombrie, « Passer en service » et la vérification pas à pas. Ordinateur : panneau fixe à gauche.
 */
export default function Accueil() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const uid = session?.user.id;
  const [courier, setCourier] = useState<Courier | null | undefined>(undefined);
  const [etatCourier, setEtatCourier] = useState<EtatChargement>('chargement');
  const [missions, setMissions] = useState<Mission[]>([]);
  // Lot L0 (refonte §3.4) : une erreur n'est jamais affichée comme « aucune mission » ; la dernière liste reçue reste visible.
  const [etatMissions, setEtatMissions] = useState<EtatChargement>('chargement');
  const [majMissions, setMajMissions] = useState<number | null>(null);
  const [mine, setMine] = useState<Mine[]>([]);
  const [aRapporter, setARapporter] = useState(0);
  const [retoursProduits, setRetoursProduits] = useState<RetourProduit[]>([]);
  const [gainJour, setGainJour] = useState(0);
  /** Part du livreur : le gain affiché est frais × part, pas le frais entier (§68). */
  const share = useCourierShare();
  const heures = useCreneauHeures();
  const [detail, setDetail] = useState(false);
  const [deplie, setDeplie] = useState(false);
  const [activation, setActivation] = useState<Activation>(null);
  /** Itinéraire réel (routes Mapbox) de la mission choisie : position → retrait → dépôt, gardé par mission. */
  const [trajets, setTrajets] = useState<Record<string, Route | null>>({});
  const wide = useWide();
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 5000); return () => clearTimeout(t); }, [msg]);
  const [busy, setBusy] = useState(false);
  const enServiceNow = courier?.status === 'valide' && courier.available;
  const { fix, error: geoError } = useGeo(enServiceNow);
  // Lot T1 (§104.6) : trajet enregistré pendant le service (phase selon la livraison en cours), envoyé par paquets.
  const enCours = mine[0];
  useTrajet(sb, fix, Boolean(enServiceNow), enCours ? (enCours.status === 'retire' ? 'vers_client' : 'vers_retrait') : 'libre', enCours?.id ?? null);
  const lastPing = useRef(0);
  const [sheetRef, sheetH] = useHeight<HTMLElement>();
  // En service, l'écran reste allumé et une nouvelle mission sonne et vibre (§73).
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
    const { data, error } = await sb.from('couriers').select('user_id,full_name,vehicle,status,available,cash_balance_gnf,cash_limit_gnf').eq('user_id', uid).maybeSingle();
    setEtatCourier(etatDe(error));
    if (!error) setCourier((data as Courier | null) ?? null);
  }, [sb, uid]);
  useEffect(() => { if (session === null) router.replace('/connexion'); else if (uid) void loadCourier(); }, [session, uid, loadCourier, router]);

  // Position envoyée au serveur (au plus toutes les 20 s) : sert à proposer les missions proches et à contrôler la remise.
  useEffect(() => {
    if (!sb || !fix || courier?.status !== 'valide' || Date.now() - lastPing.current < 20_000) return;
    lastPing.current = Date.now();
    // `.then()` obligatoire : une requête Supabase n'est envoyée que lorsqu'on l'attend.
    void sb.rpc('fn_courier_ping', { p_lat: fix.lat, p_lng: fix.lng }).then(() => undefined);
  }, [sb, fix, courier?.status]);

  const loadMissions = useCallback(async () => {
    if (!sb || courier?.status !== 'valide') return;
    // Chaque lecture ne remplace l'affichage que si elle a réussi (lot L0).
    const since = new Date(); since.setHours(0, 0, 0, 0);
    const [m, rt, rp, g] = await Promise.all([
      sb.from('parcels').select('id,status,delivery_fee_gnf,shops(name)').eq('courier_id', uid!).in('status', ['accepte', 'retire']),
      sb.rpc('fn_my_returns'),
      sb.rpc('fn_retours_disponibles'),
      // Gain du jour : même source que l'onglet Gains (`ledger_entries`, lot L6).
      sb.from('ledger_entries').select('id,kind,amount_gnf,created_at,parcels(status,distance_km,shops(name))').eq('account', 'courier').eq('account_id', uid!).in('kind', [...SORTES_GAIN]).gte('created_at', since.toISOString()),
    ]);
    if (!m.error) setMine((m.data as unknown as Mine[]) ?? []);
    if (!rt.error) setARapporter(((rt.data as unknown[] | null) ?? []).length);
    if (!rp.error) setRetoursProduits((rp.data as RetourProduit[] | null) ?? []);
    if (!g.error) setGainJour(resumer((g.data as unknown as LigneGain[] | null) ?? [], since).total);
    // Lot L1 (§103.17) : une seule mission à la fois. Occupé (colis accepté ou en route, retour pris) : pas d'autres missions.
    const occupeNow = ((m.data as unknown as Mine[] | null) ?? []).length > 0 || ((rp.data as RetourProduit[] | null) ?? []).some((x) => x.statut !== 'a_recuperer');
    if (courier.available && fix && occupeNow) { setMissions([]); setEtatMissions('ok'); setMajMissions(Date.now()); }
    else if (courier.available && fix) {
      const r = await sb.rpc('fn_missions_carte', { p_lat: fix.lat, p_lng: fix.lng, p_radius_km: RAYON_KM });
      const etat = etatDe(r.error);
      setEtatMissions(etat);
      if (etat === 'ok') { setMissions(((r.data as Mission[] | null) ?? []).slice().sort((a, b) => a.pickup_m - b.pickup_m)); setMajMissions(Date.now()); }
    } else if (!courier.available) { setMissions([]); setEtatMissions('chargement'); setMajMissions(null); }
  }, [sb, uid, courier?.status, courier?.available, fix]);
  useEffect(() => { void loadMissions(); const t = setInterval(loadMissions, 10_000); return () => clearInterval(t); }, [loadMissions]);
  // Retour du réseau ou de l'application à l'écran : on recharge tout de suite (sans attendre les 10 s).
  useEffect(() => {
    const now = () => { if (document.visibilityState === 'visible') void loadMissions(); };
    window.addEventListener('online', now); document.addEventListener('visibilitychange', now);
    return () => { window.removeEventListener('online', now); document.removeEventListener('visibilitychange', now); };
  }, [loadMissions]);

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
    const precision = Math.round(pos.coords.accuracy);
    setActivation({ etape: 'service', erreur: null, precision });
    const { error } = await sb.from('couriers').update({ available: true }).eq('user_id', courier.user_id);
    if (error) return setActivation({ etape: 'service', erreur: messageErreur(error), precision });
    setActivation({ etape: 'alertes', erreur: null, precision });
    await new Promise((r) => setTimeout(r, 700));
    setActivation(null);
    await loadCourier();
  }
  async function pause() {
    if (!courier || !sb) return;
    setBusy(true);
    const { error } = await sb.from('couriers').update({ available: false }).eq('user_id', courier.user_id);
    setBusy(false);
    if (error) setMsg(messageErreur(error)); else { setDetail(false); setDeplie(false); await loadCourier(); }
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
      : missions.map((m) => ({ id: m.parcel_id, kind: 'fee', at: [m.from_lng, m.from_lat], label: short(courierGainGnf(m.fee_gnf, share)), active: m.parcel_id === selected?.parcel_id, onClick: () => { setSel(m.parcel_id); setDeplie(false); } }));
    if (selected) out.push({ id: 'D', kind: 'dropoff', at: [selected.to_lng, selected.to_lat] });
    if (me) out.push({ id: 'me', kind: 'me', at: me, heading: fix?.heading ?? null });
    return out;
  }, [missions, selected, detail, share, me?.[0], me?.[1], fix?.heading]); // eslint-disable-line react-hooks/exhaustive-deps
  // Itinéraire par les routes : demandé à Mapbox une fois par mission choisie.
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
      ...(selected.from_outline ? [{ id: 'retrait', geometry: selected.from_outline, color: NUIT.retrait, active: true, lettre: 'R' as const, name: selected.from_name ?? undefined }] : []),
      ...(selected.to_outline ? [{ id: 'depot', geometry: selected.to_outline, color: NUIT.depot, active: false, lettre: 'D' as const }] : []),
    ];
  }, [selected]);
  const view: View | null = useMemo(() => {
    const pts: LngLat[] = [...(me ? [me] : []), ...(selected ? [[selected.from_lng, selected.from_lat] as LngLat, [selected.to_lng, selected.to_lat] as LngLat] : missions.map((m) => [m.from_lng, m.from_lat] as LngLat))];
    const padding = wide ? { top: 110, bottom: 60, left: 60, right: 60 } : { top: 120, bottom: (sheetH || 260) + 30, left: 50, right: 50 };
    return pts.length ? { mode: 'fit', points: pts, padding } : null;
  }, [selected?.parcel_id, missions.length, me !== null, sheetH, wide]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Défilement des missions (panneau baissé) : la carte au centre est la mission choisie, et inversement. ─────────
  const rail = useRef<HTMLDivElement | null>(null);
  const finDefilement = useRef<ReturnType<typeof setTimeout> | null>(null);
  function surDefilement() {
    if (finDefilement.current) clearTimeout(finDefilement.current);
    finDefilement.current = setTimeout(() => {
      const el = rail.current; if (!el) return;
      const centre = el.scrollLeft + el.clientWidth / 2;
      let meilleur = 0, ecart = Infinity;
      Array.from(el.children).forEach((c, i) => { const h = c as HTMLElement; const d = Math.abs(h.offsetLeft + h.offsetWidth / 2 - centre); if (d < ecart) { ecart = d; meilleur = i; } });
      const id = missions[meilleur]?.parcel_id;
      if (id && id !== selected?.parcel_id) setSel(id);
    }, 140);
  }
  useEffect(() => {
    const el = rail.current; if (!el || !selected) return;
    const i = missions.findIndex((m) => m.parcel_id === selected.parcel_id);
    const c = el.children[i] as HTMLElement | undefined; if (!c) return;
    const cible = c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2;
    if (Math.abs(el.scrollLeft - cible) > 4) el.scrollTo({ left: cible, behavior: 'smooth' });
  }, [selected?.parcel_id, missions, deplie]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tirer la poignée : vers le haut, la liste complète ; vers le bas, le panneau se baisse.
  const toucheY = useRef<number | null>(null);
  const tirer = {
    onTouchStart: (e: React.TouchEvent) => { toucheY.current = e.touches[0]?.clientY ?? null; },
    onTouchEnd: (e: React.TouchEvent) => {
      const y0 = toucheY.current; toucheY.current = null; const y1 = e.changedTouches[0]?.clientY;
      if (y0 === null || y1 === undefined) return;
      if (y1 - y0 < -30) setDeplie(true); else if (y1 - y0 > 30) setDeplie(false);
    },
  };

  const occupe = mine.length > 0 || retoursProduits.some((x) => x.statut !== 'a_recuperer');
  useEffect(() => {
    publierBadges({ missions: courier?.available && !occupe ? missions.length : 0, retours: aRapporter + retoursProduits.length, cachee: courier === null || (!!courier && courier.status !== 'valide') });
  }, [missions.length, courier, occupe, aRapporter, retoursProduits.length]);

  // ── Entrée : pas encore livreur, dossier en validation, compte suspendu (sans barre du bas) ─────────────────────
  const Simple = ({ children }: { children: React.ReactNode }) => (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3.5 px-5 pb-16 pt-[max(20px,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between"><span className="flex items-center gap-2.5"><AppMark app="flotte" size={38} /><span className="font-display text-xl font-bold tracking-[-0.03em]">Hailand <span className="text-lime">Flotte</span></span></span>
        {session && <button type="button" onClick={() => void signOutFlotte()} className="h-11 px-2 text-[13px] font-bold text-night-muted">Déconnexion</button>}</header>
      {children}
    </main>
  );
  if (session === undefined || session === null || courier === undefined) {
    return <Simple>{etatCourier === 'hors_ligne' ? <><h1 className="font-display text-[22px] font-semibold">Connexion perdue</h1><p className="text-[14px] font-medium text-night-muted">{TEXTES.hors_ligne}</p><button type="button" onClick={() => void loadCourier()} className={CTA}>Réessayer</button></> : <Chargement />}</Simple>;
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

  const current = mine[0];
  const retourPris = retoursProduits.find((x) => x.statut !== 'a_recuperer');
  const enService = courier.available;
  // La mission ouverte doit rester celle choisie : si elle disparaît (prise par un autre livreur), on revient aux missions.
  const open = enService && detail && selected !== null && selected.parcel_id === sel;
  // Mission payable à la livraison au-delà du plafond d'espèces : refusée par la base, on le dit avant (montants exacts).
  const trop = selected !== null && courier.cash_balance_gnf + selected.cod_amount_gnf > courier.cash_limit_gnf;
  const jaugeVisible = courier.cash_limit_gnf <= 0 || courier.cash_balance_gnf / courier.cash_limit_gnf >= SEUIL_JAUGE;
  const n = missions.length;
  const avecMissions = enService && !occupe && !!fix && n > 0;
  const liste = wide || deplie;
  const ouvrir = (id: string) => { setSel(id); setDetail(true); setDeplie(false); };

  const EnCours = current ? (
    <Link href={`/mission/${current.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-lime px-4 py-3.5 text-ink shadow-[0_8px_22px_rgba(0,0,0,.35)]">
      <span className="flex min-w-0 flex-col"><span className="text-[11.5px] font-extrabold tracking-[0.04em]">LIVRAISON EN COURS</span><span className="truncate text-[14.5px] font-extrabold">{current.shops?.name ?? 'Boutique'} · {current.status === 'retire' ? 'en route vers le client' : 'colis à récupérer'}</span></span>
      <span className="shrink-0 text-[13px] font-extrabold">Reprendre →</span>
    </Link>
  ) : retourPris ? (
    <Link href={`/retour/${retourPris.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-[#ffe7b8] px-4 py-3.5 text-[#3a2a12] shadow-[0_8px_22px_rgba(0,0,0,.35)]">
      <span className="flex min-w-0 flex-col"><span className="text-[11.5px] font-extrabold tracking-[0.04em]">RETOUR EN COURS</span><span className="truncate text-[14.5px] font-extrabold">Produit à rapporter à la boutique</span></span>
      <span className="shrink-0 text-[13px] font-extrabold">Reprendre →</span>
    </Link>
  ) : null;
  const capsule = 'flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-night-line bg-night-card/95 pl-3.5 pr-1.5 shadow-[0_6px_18px_rgba(0,0,0,.35)]';
  const etatCapsule = occupe ? (current ? 'Livraison en cours' : 'Retour en cours') : !fix ? (geoError ? 'Localisation refusée' : TEXTES.position_recherche)
    : etatMissions === 'hors_ligne' ? 'Connexion perdue' : etatMissions === 'erreur' ? 'Missions indisponibles' : etatMissions === 'chargement' ? 'Recherche des missions…'
    : `${n === 0 ? 'Aucune mission proche' : `${n} mission${n > 1 ? 's' : ''} proche${n > 1 ? 's' : ''}`} · ${formatGnf(gainJour)}`;

  return (
    <main className={`fixed inset-x-0 top-0 ${BAS_BARRE_FIXE} overflow-hidden bg-night`}>
      <div className={MAP_AREA}>
        <FlotteMap className="absolute inset-0" pins={enService ? pins : []} lines={enService ? lines : []} areas={enService ? areas : []} view={enService ? view : null} />
        {!enService && <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-night/55" />}
      </div>

      {/* ── Barre du haut : compte (ou fermer la fiche), état du service, son, pause ─────────────────────── */}
      <div className={TOP_BAR}>
        <div className="flex items-center gap-2.5">
          {open
            ? <button type="button" onClick={() => setDetail(false)} aria-label="Retour aux missions" className={FLOAT_BTN}>{Ico.close(20)}</button>
            : <Link href="/compte" aria-label="Mon compte" className={`${FLOAT_BTN} font-display text-[18px] font-semibold text-lime`}>{courier.full_name.trim().charAt(0).toUpperCase()}</Link>}
          {!open && (enService ? (
            <div className={capsule}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-lime shadow-[0_0_0_4px_rgba(200,242,90,.2)]" aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[14px] font-extrabold leading-tight">En service</span><span className="truncate text-[11.5px] font-bold text-night-muted">{etatCapsule}</span></span>
              <button type="button" onClick={alerte.toggle} aria-pressed={alerte.on} aria-label={alerte.on ? 'Couper l’alerte des nouvelles missions' : 'Activer l’alerte des nouvelles missions'} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-night-line bg-night ${alerte.on ? 'text-lime' : 'text-night-muted'}`}>{alerte.on ? Ico.sound(17) : Ico.mute(17)}</button>
              {!occupe && <button type="button" disabled={busy} onClick={() => void pause()} className="h-9 shrink-0 rounded-xl border border-night-line bg-night px-3 text-[12.5px] font-extrabold disabled:opacity-40">Pause</button>}
            </div>
          ) : (
            <div className={capsule}><span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#6e7694]" aria-hidden="true" /><span className="text-[14px] font-extrabold">Hors service</span></div>
          ))}
        </div>
        {!open && EnCours}
        {!open && aRapporter > 0 && (
          <Link href="/retours" className="flex items-center justify-between gap-3 rounded-2xl bg-[#3a1a1a] px-4 py-3 text-[#ffd9d2] shadow-[0_8px_22px_rgba(0,0,0,.35)]">
            <span className="text-[14px] font-extrabold">{aRapporter} colis à rapporter à la boutique</span><span className="shrink-0">{Ico.chevron(18)}</span>
          </Link>
        )}
        {enService && geoError && <p role="alert" className={WARN}>{geoError}</p>}
      </div>

      {/* ── Panneau du bas ─────────────────────────────────────────────────────────────────────────────── */}
      <section ref={sheetRef} aria-label={!enService ? 'Passer en service' : open ? 'Mission proposée' : 'Missions proches'} className={SHEET}>
        <div {...tirer} className="contents">
          <SheetHead />
          {avecMissions && !open && (
            <div className="flex items-center justify-between gap-3">
              <h1 className="font-display text-[18px] font-semibold">{n} mission{n > 1 ? 's' : ''} proche{n > 1 ? 's' : ''}</h1>
              {!wide && <button type="button" onClick={() => setDeplie(!deplie)} aria-expanded={deplie} className="flex h-9 items-center gap-1 rounded-xl border border-night-line bg-night px-3 text-[12.5px] font-extrabold">
                {deplie ? 'Réduire' : 'Tout voir'}<span className={deplie ? 'rotate-90' : '-rotate-90'}>{Ico.chevron(15)}</span></button>}
            </div>
          )}
        </div>
        {msg && <p role="status" className="rounded-2xl bg-night px-4 py-3 text-[13.5px] font-semibold">{msg}</p>}

        {/* Hors service : la vérification pas à pas. */}
        {!enService && (activation ? <Verification activation={activation} onReessayer={() => void passerEnService()} onAnnuler={() => setActivation(null)} /> : (
          <>
            <h1 className="font-display text-[20px] font-semibold">Vous êtes hors service</h1>
            <p className="text-[13.5px] font-medium leading-relaxed text-night-muted">Passez en service pour voir les missions autour de vous. Votre position n’est partagée que pendant le service.</p>
            <button type="button" onClick={() => void passerEnService()} className={CTA}>{Ico.bolt(20)}Passer en service</button>
            {jaugeVisible && <JaugeEspeces balance={courier.cash_balance_gnf} limit={courier.cash_limit_gnf} compact />}
            <BandeauInstaller nom="Hailand Flotte" cle="flotte" tone="nuit" texte="Ouvrez Flotte en un geste depuis une icône sur votre écran d’accueil." icone={<AppMark app="flotte" size={44} />} />
          </>
        ))}

        {enService && !open && (
          <>
            {occupe && <p className="rounded-2xl border border-night-line bg-night px-3.5 py-3 text-[13.5px] font-bold leading-relaxed">Une seule mission à la fois : terminez votre {current ? 'livraison' : 'retour'} en cours pour voir les autres missions.</p>}
            {/* États (refonte §3.4) : position, chargement, réseau coupé, erreur, aucune mission — jamais confondus. */}
            {!fix && (geoError
              ? <p role="alert" className="rounded-2xl border border-[#5a2a24] bg-[#3a1a1a] px-3.5 py-3 text-[13.5px] font-bold leading-relaxed text-[#ffb4a8]">{TEXTES.position_refusee} Autorisez la localisation de Flotte dans les réglages du téléphone, puis revenez.</p>
              : <p className="text-[13.5px] font-medium text-night-muted">{TEXTES.position_recherche} Restez à l’air libre si possible.</p>)}
            {fix && !occupe && etatMissions === 'chargement' && <p className="text-[13.5px] font-medium text-night-muted">Recherche des missions autour de vous…</p>}
            {fix && !occupe && (etatMissions === 'hors_ligne' || etatMissions === 'erreur') && (
              <div role="alert" className={`flex items-center gap-3 rounded-2xl border border-[#5a4a24] bg-[#3a2f12] px-3.5 py-3`}>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[13.5px] font-extrabold text-amber">{etatMissions === 'hors_ligne' ? TEXTES.hors_ligne : TEXTES.erreur_missions}</span>
                  {majMissions !== null && <span className="text-[12px] font-semibold text-night-muted">Missions affichées : mises à jour {depuis(majMissions)}.</span>}
                </span>
                <button type="button" onClick={() => void loadMissions()} className="h-10 shrink-0 rounded-xl bg-amber px-3.5 text-[13px] font-extrabold text-ink">Réessayer</button>
              </div>
            )}
            {fix && !occupe && etatMissions === 'ok' && n === 0 && (
              <div className="flex items-center gap-3">
                <Animation src="/animations/livreur.json" loop viewBox="500 200 1060 740" className="h-[64px] w-[92px] shrink-0" />
                <p className="text-[13.5px] font-medium text-night-muted">{TEXTES.aucune_mission(RAYON_KM, alerte.on)}</p>
              </div>
            )}
            {!occupe && jaugeVisible && <JaugeEspeces balance={courier.cash_balance_gnf} limit={courier.cash_limit_gnf} compact />}

            {/* Panneau baissé : une mission à la fois, on glisse pour passer à la suivante. */}
            {avecMissions && !liste && (
              <div ref={rail} onScroll={surDefilement} aria-label="Missions, glisser pour voir la suivante"
                className="flex snap-x snap-mandatory -mx-[18px] shrink-0 gap-2.5 overflow-x-auto scroll-px-[18px] px-[18px] pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {missions.map((m) => <CarteMission key={m.parcel_id} m={m} share={share} on={m.parcel_id === selected?.parcel_id} auDela={courier.cash_balance_gnf + m.cod_amount_gnf > courier.cash_limit_gnf} terne={etatMissions !== 'ok'} compacte onOuvrir={() => ouvrir(m.parcel_id)} />)}
              </div>
            )}
            {avecMissions && !liste && n > 1 && (
              <div aria-hidden="true" className="-mt-1 flex justify-center gap-1.5">
                {missions.slice(0, 12).map((m) => <span key={m.parcel_id} className={`h-1.5 rounded-full ${m.parcel_id === selected?.parcel_id ? 'w-4 bg-lime' : 'w-1.5 bg-night-line'}`} />)}
              </div>
            )}
            {/* Panneau monté (et ordinateur) : la liste complète. */}
            {avecMissions && liste && missions.map((m) => (
              <CarteMission key={m.parcel_id} m={m} share={share} on={m.parcel_id === selected?.parcel_id} heures={heures} auDela={courier.cash_balance_gnf + m.cod_amount_gnf > courier.cash_limit_gnf} terne={etatMissions !== 'ok'} onOuvrir={() => ouvrir(m.parcel_id)} />
            ))}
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
            <button type="button" disabled={busy || trop} onClick={() => accept(selected.parcel_id)} className={CTA}>{busy ? 'Acceptation…' : trop ? 'Au-delà de votre plafond d’espèces' : 'Accepter la mission'}</button>
            <button type="button" onClick={() => setDetail(false)} className="h-11 shrink-0 text-[14px] font-bold text-night-muted">Retour aux missions</button>
          </>
        )}
      </section>
    </main>
  );
}

/** Une mission : gain, distance, R → D, retrait. `compacte` : la version du panneau baissé (une à la fois, à glisser). */
function CarteMission({ m, share, on, auDela, terne, compacte = false, heures = null, onOuvrir }: {
  m: Mission; share: number; on: boolean; auDela: boolean; terne: boolean; compacte?: boolean; heures?: { debut: string; fin: string } | null; onOuvrir: () => void;
}) {
  return (
    <button type="button" onClick={onOuvrir}
      className={`flex shrink-0 flex-col text-left ${compacte ? 'w-[calc(100%-28px)] snap-center gap-2 rounded-[20px] p-3.5' : 'gap-2.5 rounded-[20px] p-4'} border bg-night ${on ? 'border-[1.5px] border-lime' : 'border-night-line'} ${terne || auDela ? 'opacity-60' : ''}`}>
      <span className="flex items-baseline justify-between gap-2"><span className="font-display text-[22px] font-semibold text-lime">{formatGnf(courierGainGnf(m.fee_gnf, share))}</span><span className="text-[13px] font-extrabold text-night-muted">{Number(m.distance_km).toLocaleString('fr-FR')} km</span></span>
      <span className="flex items-center gap-2 text-[14px] font-bold"><StopBadge letter="R" size={22} /><span className="truncate">{m.from_name} · {where(m.from_quartier, m.from_commune)}</span></span>
      <span className="flex items-center gap-2 text-[14px] font-bold"><StopBadge letter="D" size={22} /><span className="truncate">{where(m.to_quartier, m.to_commune)}</span></span>
      <span className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-night-muted">
        <span className="truncate">Retrait à {meters(m.pickup_m)} · ≈ {minutesApprox(m.pickup_m)} min{compacte && m.cod_amount_gnf > 0 ? ' · espèces' : ''}</span>
        {compacte && <span className="shrink-0 text-lime">Voir →</span>}
      </span>
      {!compacte && m.cod_amount_gnf > 0 && <span className="text-[12.5px] font-extrabold text-[#f3dc8a]">Espèces à encaisser : {formatGnf(m.cod_amount_gnf)}</span>}
      {auDela && <span className="text-[12.5px] font-extrabold text-[#ffb4a8]">Au-delà de votre plafond d’espèces</span>}
      {!compacte && m.delivery_date && <JourLivraison jour={m.delivery_date} heures={heures} />}
    </button>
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
