'use client';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { QrScanner, Chargement } from '@hailandx/ui';
import { MAX_HANDOVER_ATTEMPTS, courierGainGnf, formatGnf, formatGnPhone, missionJourTexte, missionPlusTard } from '@hailandx/commerce';
import { useCourierShare, useCreneauHeures } from '../../../lib/useCourierShare';
import { resumer, SORTES_GAIN, type LigneGain } from '@/lib/gains';
import { browserClient } from '@/lib/supabase';
import { ligneJusquaPorte, lireCheminPorte, mediaUrl, relancerSms, texteCheminPorte, type CheminPorte } from '@hailandx/kit';
import { useSession } from '@/lib/useSession';
import { useGeo } from '@/lib/useGeo';
import { envoyerTrajet, noterPoint, useTrajet } from '@/lib/trajet';
import { telHref, useHeight, useVoice, useWakeLock } from '@/lib/device';
import { uploadProof } from '@/lib/proof';
import { announcements, ARRIVAL_M, arrivalClock, arrived, directionsUrl, displayed, haversine, isOffRoute, legCoords, meters, minutes, prepare, profileOf, progress, splitAt, followZoom, speedKmh, turnOf, type LngLat, type Route } from '@/lib/nav';
import { FlotteMap, hasMap, type Area, type Line, type Pin, type View } from '@/components/FlotteMap';
import { NUIT } from '@/lib/hailandNuit';
import { Ico, TurnIcon } from '@/components/Icons';
import { Incident } from '@/components/Incident';
import { estReseau, TEXTES } from '@/lib/erreurs';
import { FLOAT_BTN, MAP_AREA, SHEET, SheetHead, StopBadge, WARN, useWide } from '@/components/Frame';

interface Stop {
  name?: string; phone: string | null; lat: number; lng: number; quartier: string | null; commune: string | null; code: string | null; level: number;
  landmark: string | null; floor: string | null; door: string | null; photo?: string | null; located_by?: string | null; fixed?: boolean; accuracy_m?: number | null; outline: GeoJSON.Geometry | null;
  /** Personne joignable sur place, quand le client a montré l'adresse sur la carte sans y être (§69). */
  contact_phone?: string | null;
}
interface Detail { status: 'accepte' | 'retire'; delivery_date?: string | null; fee_gnf: number; distance_km: number; cod_amount_gnf: number; handover_failures: number; pickup: Stop; dropoff: Stop }
type Mode = 'apercu' | 'guidage' | 'arrivee';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
const cta = 'flex h-14 w-full shrink-0 items-center justify-center gap-2.5 rounded-[18px] bg-lime text-[16px] font-extrabold text-ink disabled:opacity-40';
const ghost = 'flex h-[52px] w-full shrink-0 items-center justify-center gap-2.5 rounded-[18px] border border-night-line bg-night text-[14.5px] font-extrabold disabled:opacity-40';
const LEVEL: Record<number, string> = { 3: 'bâtiment certifié (niveau 3)', 2: 'bâtiment repéré (niveau 2)', 1: 'zone approximative (niveau 1) : appelez' };
/** Adresse « à guider par appel » (§82) : point indicatif, le client guide le livreur au téléphone, puis le livreur la relève (§83). */
const isAppel = (s: Stop) => s.located_by === 'appel';
const NOMS = ['Domicile', 'Travail', 'Autre'] as const;
const place = (s: Stop) => [s.quartier, s.commune && `commune de ${s.commune}`].filter(Boolean).join(' · ') || 'Quartier non renseigné';
const details = (s: Stop) => [s.floor && `étage ${s.floor}`, s.door && `porte ${s.door}`, s.landmark].filter(Boolean).join(' · ');
/** Message d'erreur clair : un réseau coupé est dit comme tel (lot L0), sinon le message de la base sans son préfixe. */
const errText = (e: { message: string }) => (estReseau(e) ? TEXTES.hors_ligne : e.message.replace(/^[^:]{0,60}:\s*/, ''));

/**
 * Mission en cours, carte plein écran dès l'acceptation :
 * aperçu (retrait R et dépôt D), guidage virage par virage avec voix et recalcul hors route, arrivée à moins de 50 m
 * (contour du bâtiment surligné), retrait par scan du QR, remise par photo et code. Aucun lien vers une autre application de cartes.
 */
export default function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const session = useSession();
  const sb = browserClient();
  const { fix, error: geoError } = useGeo(true);
  const voice = useVoice();
  const [info, setInfo] = useState<Detail | null>(null);
  const [vehicle, setVehicle] = useState<string | null>(null);
  // Lot L0 (refonte §4.4) : « plus à vous » seulement quand c'est vrai, et en disant pourquoi ; un réseau coupé garde la mission.
  const [gone, setGone] = useState<null | 'annule' | 'remis' | 'autre'>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const infoRef = useRef<Detail | null>(null);
  const [mode, setMode] = useState<Mode>('apercu');
  const [overview, setOverview] = useState<Route | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [rerouting, setRerouting] = useState(false);
  const [follow, setFollow] = useState(true);
  /** Vue d'ensemble du trajet restant pendant le guidage (bouton à droite) ; « Recentrer » revient au suivi. */
  const [survol, setSurvol] = useState(false);
  const [scan, setScan] = useState(false);
  const [code, setCode] = useState('');
  const [shot, setShot] = useState<File | null>(null);
  // §91 : le client vérifie le produit devant le livreur avant de donner son code (le code vaut accord sur l'état visible).
  const [verifie, setVerifie] = useState(false);
  const [shotUrl, setShotUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [done, setDone] = useState<{ cod: number; releve?: 'ok' | string } | null>(null);
  // Relevé de l'emplacement (§83) : photo de la façade, nom de l'adresse, repère.
  const [facade, setFacade] = useState<File | null>(null);
  const [facadeUrl, setFacadeUrl] = useState<string | null>(null);
  const [nom, setNom] = useState<(typeof NOMS)[number] | null>(null);
  const [repere, setRepere] = useState('');
  const [busy, setBusy] = useState(false);
  // Lot L4 (§4) : colis récupéré (écran de réussite 1,5 s), espèces reçues (étape ④), « Un problème ? », libération confirmée.
  const [recupere, setRecupere] = useState(false);
  const [especes, setEspeces] = useState(false);
  const [probleme, setProbleme] = useState(false);
  const [rendre, setRendre] = useState(false);
  const lastAlong = useRef(0);
  const lastFetch = useRef(0);
  const lastPing = useRef(0);
  const [sheetRef, sheetH] = useHeight<HTMLElement>();
  const wide = useWide();
  const [day, setDay] = useState<{ count: number; fees: number } | null>(null);
  /** Part du livreur : gain = frais × part (§68). */
  const share = useCourierShare();
  const heures = useCreneauHeures();
  useWakeLock(mode !== 'apercu' && !done);

  const load = useCallback(async () => {
    if (!sb || done) return null;
    const r = await sb.rpc('fn_mission_detail', { p_parcel: id });
    // Réseau coupé ou erreur du serveur : on garde la mission affichée et on réessaie (jamais « mission perdue »).
    if (r.error) { setHorsLigne(true); return infoRef.current; }
    const d = r.data as Detail | null;
    if (d) { setHorsLigne(false); infoRef.current = d; setInfo(d); return d; }
    // Plus de détail pour ce livreur : on cherche pourquoi (le livreur lit encore le colis s'il lui était confié).
    const q = await sb.from('parcels').select('status').eq('id', id).maybeSingle();
    if (q.error) { setHorsLigne(true); return infoRef.current; }
    setHorsLigne(false);
    const st = (q.data as { status: string } | null)?.status;
    setGone(st === 'remis' ? 'remis' : st === 'annule' ? 'annule' : 'autre');
    return null;
  }, [sb, id, done]);
  // Hors ligne : nouvel essai toutes les 10 s, et tout de suite au retour du réseau.
  useEffect(() => {
    if (!horsLigne) return;
    const t = setInterval(() => void load(), 10_000);
    const now = () => void load();
    window.addEventListener('online', now);
    return () => { clearInterval(t); window.removeEventListener('online', now); };
  }, [horsLigne, load]);
  useEffect(() => { if (session) void load(); }, [session, load]);
  useEffect(() => {
    const uid = session?.user.id; if (!sb || !uid) return;
    void sb.from('couriers').select('vehicle').eq('user_id', uid).maybeSingle().then(({ data }) => setVehicle((data as { vehicle: string } | null)?.vehicle ?? null));
  }, [sb, session]);

  // Position envoyée au serveur pendant la mission (au plus toutes les 10 s, §72) : suivi de l'acheteur, SMS « le livreur arrive
  // dans 10 min » (mis en file par la base) et contrôle de proximité à la remise ; puis les SMS en attente sont envoyés.
  useEffect(() => {
    // Colis en main : toutes les 3 s (le client suit le livreur presque en direct) ; vers la boutique : toutes les 10 s.
    if (!sb || !fix || !session || Date.now() - lastPing.current < (infoRef.current?.status === 'retire' ? 3_000 : 10_000)) return;
    lastPing.current = Date.now();
    // `.then()` obligatoire : une requête Supabase n'est envoyée que lorsqu'on l'attend (sans lui, la position n'arrivait jamais).
    void sb.rpc('fn_courier_ping', { p_lat: fix.lat, p_lng: fix.lng }).then(() => relancerSms());
  }, [sb, fix, session]);

  const leg = info?.status === 'retire' ? 'dropoff' : 'pickup';
  // §106.2 : canal temps réel privé du colis (« suivi:<colis> », seul ce livreur y diffuse, seul l'acheteur l'écoute).
  // La position part dès qu'elle change (au plus une fois par seconde) ; un nouvel itinéraire ou un changement d'étape est signalé.
  const canal = useRef<ReturnType<NonNullable<typeof sb>['channel']> | null>(null);
  const enMission = info?.status === 'accepte' || info?.status === 'retire';
  useEffect(() => {
    if (!sb || !enMission) return;
    const ch = sb.channel(`suivi:${id}`, { config: { private: true } });
    ch.subscribe();
    canal.current = ch;
    return () => { canal.current = null; void sb.removeChannel(ch); };
  }, [sb, id, enMission]);
  const diffuser = useCallback((event: 'position' | 'itineraire' | 'statut', payload: Record<string, unknown> = {}) => {
    void canal.current?.send({ type: 'broadcast', event, payload }).catch(() => undefined);
  }, []);
  const derniereDiffusion = useRef(0);
  useEffect(() => {
    if (!fix || info?.status !== 'retire' || Date.now() - derniereDiffusion.current < 1000) return;
    derniereDiffusion.current = Date.now();
    diffuser('position', { lng: fix.lng, lat: fix.lat, cap: fix.heading ?? null });
  }, [fix, info?.status, diffuser]);
  // Lots T1 et DK1 (§104.6) : trajet de la mission ; la fin de l'itinéraire Mapbox vers le client est gardée pour le dernier kilomètre.
  useTrajet(sb, fix, Boolean(info) && !done, info?.status === 'retire' ? 'vers_client' : 'vers_retrait', info ? id : null);
  const target = info ? info[leg] : null;
  const targetAt: LngLat | null = target ? [target.lng, target.lat] : null;
  const me: LngLat | null = fix ? [fix.lng, fix.lat] : null;
  const distTarget = me && targetAt ? haversine(me, targetAt) : null;
  const near = Boolean(me && targetAt && target && arrived(me, targetAt, target.outline));
  const profile = profileOf(vehicle);

  // Aperçu : itinéraire position → retrait → dépôt (ou position → dépôt), calculé une fois par étape de la mission.
  // Aperçu recalculé quand le livreur quitte l'itinéraire affiché (il a pris un autre chemin), au plus toutes les 8 s.
  const [ovTick, setOvTick] = useState(0);
  const lastOv = useRef(0);
  const ovKey = info ? `${info.status}|${me ? 1 : 0}|${ovTick}` : '';
  useEffect(() => {
    if (!info || !TOKEN) return;
    const pts: LngLat[] = [...(me ? [me] : []), ...(info.status === 'accepte' ? [[info.pickup.lng, info.pickup.lat] as LngLat] : []), [info.dropoff.lng, info.dropoff.lat]];
    if (pts.length < 2) return;
    const ctrl = new AbortController();
    lastOv.current = Date.now();
    fetch(directionsUrl(pts, profile, TOKEN), { signal: ctrl.signal }).then((r) => r.json()).then((j: { routes?: Route[] }) => setOverview(j.routes?.[0] ?? null)).catch(() => undefined);
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ovKey, profile]);

  // Guidage : itinéraire position → arrêt en cours ; recalculé hors route (au plus toutes les 8 s).
  const fetchRoute = useCallback(async (from: LngLat, to: LngLat) => {
    if (!TOKEN) return;
    lastFetch.current = Date.now();
    setRerouting(true);
    try {
      const j = (await (await fetch(directionsUrl([from, to], profile, TOKEN))).json()) as { routes?: Route[] };
      if (j.routes?.[0]) { setRoute(j.routes[0]); lastAlong.current = 0; }
    } catch { /* réseau : on garde l'itinéraire précédent */ }
    setRerouting(false);
  }, [profile]);

  // DK3 (§104.6) : chemin certifié dans HailandMap entre la fin de la route et la porte (lu une fois par mission ; null s'il n'y en a pas).
  const [cheminPorte, setCheminPorte] = useState<CheminPorte | null>(null);
  const cheminLu = useRef(false);
  useEffect(() => {
    if (!sb || cheminLu.current || !info || (info.status !== 'accepte' && info.status !== 'retire')) return;
    cheminLu.current = true;
    void lireCheminPorte(sb, id).then(setCheminPorte);
  }, [sb, id, info?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // DK1 : là où l'itinéraire Mapbox vers le client s'arrête (dernier point de la route) ; au-delà commence le dernier kilomètre.
  const finRoute = useRef<LngLat | null>(null);
  useEffect(() => {
    const r = route ?? overview;
    const fin = r?.geometry.coordinates.at(-1);
    if (info?.status === 'retire' && fin) finRoute.current = [fin[0]!, fin[1]!];
  }, [route, overview, info?.status]);

  const prepared = useMemo(() => (route ? prepare(route) : null), [route]);
  const prog = useMemo(() => (prepared && me ? progress(prepared, me, lastAlong.current) : null), [prepared, me?.[0], me?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const overPrep = useMemo(() => (overview ? prepare(overview) : null), [overview]);
  // §106.2 : l'itinéraire exact suivi vers le client est publié (le client affiche celui-là, et son heure d'arrivée en découle).
  // En guidage : l'itinéraire de guidage ; sinon : l'aperçu (position → client une fois le colis retiré).
  const aPublier = info?.status === 'retire' ? (route ?? overview) : null;
  useEffect(() => {
    if (!sb || !aPublier) return;
    let c = aPublier.geometry.coordinates;
    if (c.length > 3000) { const pas = Math.ceil(c.length / 3000); c = c.filter((_, i) => i % pas === 0 || i === c.length - 1); }
    const coords = c.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]);
    const args = { p_parcel: id, p_coords: coords, p_distance: Math.round(aPublier.distance), p_duree: Math.round(aPublier.duration) };
    void sb.rpc('fn_itineraire_publier', args).then(({ error }) => { if (!error) diffuser('itineraire'); });
  }, [sb, id, aPublier, diffuser]);
  const overProg = useMemo(() => (overPrep && me ? progress(overPrep, me) : null), [overPrep, me?.[0], me?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (mode === 'apercu' && overProg && isOffRoute(overProg.offRoute, fix?.accuracy) && Date.now() - lastOv.current > 8000) setOvTick((n) => n + 1);
  }, [mode, overProg, fix?.accuracy]);
  // Flèche du livreur (demande du fondateur, 2026-12-08) : accrochée à l'itinéraire et orientée comme la route tant qu'il le suit ;
  // détachée (vraie position) s'il s'en écarte ou au bout de l'itinéraire, pour le dernier kilomètre jusqu'à la porte.
  const aff = me ? (mode === 'guidage' ? displayed(prepared, me, prog, fix?.accuracy, fix?.heading ?? null)
    : mode === 'apercu' ? displayed(overPrep, me, overProg, fix?.accuracy, fix?.heading ?? null)
    : { at: me, heading: fix?.heading ?? null, snapped: false }) : null;

  useEffect(() => {
    if (mode !== 'guidage' || !me || !targetAt) return;
    if (!route) { if (Date.now() - lastFetch.current > 3000) void fetchRoute(me, targetAt); return; }
    if (prog && isOffRoute(prog.offRoute, fix?.accuracy) && Date.now() - lastFetch.current > 8000) {
      voice.say('Nouvel itinéraire.', true);
      void fetchRoute(me, targetAt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, me?.[0], me?.[1], route, prog?.offRoute]);

  // Consignes vocales : celles franchies depuis la dernière position (la plus récente seulement, pour ne pas s'accumuler).
  useEffect(() => {
    if (mode !== 'guidage' || !prepared || !prog) return;
    const said = announcements(prepared, lastAlong.current, prog.along);
    if (said.length) voice.say(said[said.length - 1]!);
    lastAlong.current = Math.max(lastAlong.current, prog.along);
  }, [mode, prepared, prog, voice]);

  // Arrivée : à moins de 50 m du point ou dans le contour du bâtiment.
  useEffect(() => {
    if (mode === 'guidage' && near) { setMode('arrivee'); voice.say(`Vous êtes arrivé. ${leg === 'pickup' ? 'Scannez le QR du colis.' : 'Faites vérifier le produit, photographiez-le, puis demandez le code.'}`, true); }
  }, [mode, near, leg, voice]);

  function start() {
    setMsg(null); setFollow(true); setSurvol(false); setRoute(null); lastAlong.current = 0;
    if (near) { setMode('arrivee'); return; }
    setMode('guidage');
    if (me && targetAt) void fetchRoute(me, targetAt);
    voice.say(leg === 'pickup' ? `Navigation vers ${info?.pickup.name ?? 'la boutique'}.` : `Navigation vers le dépôt${info?.dropoff.quartier ? ` à ${info.dropoff.quartier}` : ''}.`, true);
  }

  async function pickup(qr: string) {
    setScan(false); setBusy(true); setMsg(null);
    const { error } = await sb!.rpc('fn_parcel_pickup', { p_qr: qr, p_lat: fix?.lat ?? null, p_lng: fix?.lng ?? null });
    setBusy(false);
    if (error) return setMsg({ tone: 'err', text: errText(error) });
    relancerSms(true); // SMS « colis en route » avec le code de remise (§72)
    diffuser('statut', { status: 'retire' });
    let d = await load();
    // Retrait enregistré mais réseau coupé juste après : on passe quand même à l'étape suivante.
    if (d && d.status !== 'retire') { d = { ...d, status: 'retire' }; infoRef.current = d; setInfo(d); }
    setMsg({ tone: 'ok', text: 'Colis récupéré : le client est prévenu. Direction le client.' });
    try { navigator.vibrate?.(180); } catch { /* pas de vibreur */ }
    setRecupere(true); setTimeout(() => setRecupere(false), 1500);
    setRoute(null); setOverview(null); lastAlong.current = 0; setFollow(true); setMode('apercu');
    voice.say(`Colis retiré. En route vers le dépôt${d?.dropoff.quartier ? ` à ${d.dropoff.quartier}` : ''}.`, true);
  }
  async function release() {
    setBusy(true);
    const { error } = await sb!.rpc('fn_courier_release', { p_parcel: id });
    setBusy(false);
    if (error) return setMsg({ tone: 'err', text: errText(error) });
    diffuser('statut', { status: 'rendu' });
    window.location.href = '/';
  }
  /** À la bonne porte alors que le point enregistré est faux : la position du livreur devient le point de remise (§51). */
  async function fixDropoff() {
    setMsg(null); setBusy(true);
    if (fix) await sb!.rpc('fn_courier_ping', { p_lat: fix.lat, p_lng: fix.lng });
    const { error } = await sb!.rpc('fn_mission_fix_dropoff', { p_parcel: id });
    setBusy(false);
    if (error) return setMsg({ tone: 'err', text: /fn_mission_fix_dropoff/.test(error.message) ? 'Correction pas encore disponible : appelez le client ou l’équipe Hailand.' : errText(error) });
    await load();
    setMsg({ tone: 'ok', text: 'Point de remise corrigé : vous pouvez valider la remise ici.' });
  }
  async function handover(e: React.FormEvent) {
    e.preventDefault(); setMsg(null); setBusy(true);
    // La position la plus récente est envoyée juste avant : le serveur vérifie la proximité de l'adresse.
    if (fix) await sb!.rpc('fn_courier_ping', { p_lat: fix.lat, p_lng: fix.lng });
    const appel = info ? isAppel(info.dropoff) : false;
    let photoPath: string; let facadePath: string | null = null;
    try {
      photoPath = await uploadProof(sb!, session!.user.id, id, shot!);
      // La photo de la façade s'envoie AVANT la remise : le stockage n'accepte les photos que pendant la livraison (§83).
      if (appel && facade) facadePath = await uploadProof(sb!, session!.user.id, id, facade);
    } catch (err) { setBusy(false); return setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Photo non envoyée.' }); }
    const { data, error } = await sb!.rpc('fn_parcel_handover_proof', { p_parcel: id, p_method: 'code', p_value: code, p_photo: photoPath });
    setBusy(false);
    if (error) return setMsg({ tone: 'err', text: errText(error) });
    if (data === 'remis') {
      voice.say('Livraison terminée. Merci.', true);
      diffuser('statut', { status: 'remis' });
      // DK1 (§104.6) : dernier point à la porte, envoi des points en attente, puis calcul du chemin (n'empêche jamais la fin de la livraison).
      if (fix) noterPoint(fix, 'vers_client', id);
      void (async () => {
        await envoyerTrajet(sb);
        const f = finRoute.current;
        if (f) await sb!.rpc('fn_dernier_km', { p_parcel: id, p_fin_lat: f[1], p_fin_lng: f[0] });
      })();
      // Relevé de l'emplacement (§83) : la porte enregistrée, la façade, le nom ; n'empêche jamais la fin de la livraison.
      let releve: 'ok' | string | undefined;
      if (appel && facadePath && nom) {
        const r = await sb!.rpc('fn_releve_emplacement', { p_parcel: id, p_photo: facadePath, p_label: nom, p_repere: repere.trim() || null });
        releve = r.error ? errText(r.error) : 'ok';
      }
      const since = new Date(); since.setHours(0, 0, 0, 0);
      // Lot L6 : même source que l'onglet Gains (montants déjà à la part du livreur, déplacements payés et retours compris).
      const t = await sb!.from('ledger_entries').select('id,kind,amount_gnf,created_at,parcels(status,distance_km,shops(name))').eq('account', 'courier').eq('account_id', session!.user.id).in('kind', [...SORTES_GAIN]).gte('created_at', since.toISOString());
      if (!t.error) { const r = resumer((t.data as unknown as LigneGain[] | null) ?? [], since); setDay({ count: r.livraisons, fees: r.total }); }
      return setDone({ cod: info?.cod_amount_gnf ?? 0, releve });
    }
    setCode(''); await load();
    setMsg({ tone: 'err', text: 'Code incorrect. Demandez-le à l’acheteur (visible dans son suivi de commande).' });
  }

  // ── Carte : repères, tracés, contour, cadrage ──────────────────────────────────────────────────────────────────────────
  const pins: Pin[] = useMemo(() => {
    if (!info) return [];
    const out: Pin[] = [];
    if (info.status === 'accepte') out.push({ id: 'R', kind: 'pickup', at: [info.pickup.lng, info.pickup.lat], label: info.pickup.name });
    if (mode === 'apercu' || leg === 'dropoff') out.push({ id: 'D', kind: 'dropoff', at: [info.dropoff.lng, info.dropoff.lat] });
    if (aff) out.push({ id: 'me', kind: 'me', at: aff.at, heading: aff.heading });
    return out;
  }, [info, mode, leg, aff?.at[0], aff?.at[1], aff?.heading]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasMe = me !== null;
  const porte = useMemo(() => {
    const fin = (leg === 'dropoff' ? route : null)?.geometry.coordinates.at(-1) ?? overview?.geometry.coordinates.at(-1);
    return ligneJusquaPorte(fin ? [fin[0]!, fin[1]!] : null, cheminPorte);
  }, [cheminPorte, route, overview, leg]);
  const lines: Line[] = useMemo(() => {
    if (mode === 'apercu' && overview) {
      const n = overview.legs.length;
      const etapes: Line[] = overview.legs.map((_, i) => {
        const current = i === 0 && hasMe;
        // Hailand Nuit : l'étape à faire maintenant en vert lumineux, la suivante en pointillé.
        return { id: `leg${i}`, coords: legCoords(overview, i), color: NUIT.itineraire, dashed: !current && n > 1, glow: current || n === 1, width: current || n === 1 ? 7 : 5 };
      });
      // DK3 : après la dernière étape (vers le client), le chemin Hailand en pointillé blanc jusqu'à la porte.
      return porte.length > 1 ? [...etapes, { id: 'porte', coords: porte, color: '#ffffff', dashed: true, width: 4 }] : etapes;
    }
    if (mode !== 'apercu' && route) {
      // Le trajet déjà parcouru s'éteint derrière le livreur.
      const { done, rest } = prepared && prog ? splitAt(prepared, prog.along) : { done: [] as LngLat[], rest: route.geometry.coordinates };
      const out: Line[] = [{ id: 'fait', coords: done, color: NUIT.parcouru, width: 7 }, { id: 'route', coords: rest, color: NUIT.itineraire, width: 8, glow: true }];
      if (leg === 'dropoff' && porte.length > 1) out.push({ id: 'porte', coords: porte, color: '#ffffff', dashed: true, width: 4 });
      return out;
    }
    return [];
  }, [mode, overview, route, hasMe, prepared, prog?.along, leg, porte]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bâtiments surlignés (demande du fondateur, 2026-10-21) : retrait en ambre tant que le colis n'est pas retiré, dépôt en vert ;
  // l'arrêt vers lequel on va maintenant est plus marqué (halo, volume plus haut).
  const areas: Area[] = useMemo(() => {
    if (!info) return [];
    const out: Area[] = [];
    // §107 : en volume 3D, avec l'étiquette flottante (R, D) au-dessus du bâtiment.
    if (info.status === 'accepte' && info.pickup.outline) out.push({ id: 'retrait', geometry: info.pickup.outline, color: NUIT.retrait, active: leg === 'pickup', lettre: 'R', name: info.pickup.name ?? undefined });
    if (info.dropoff.outline) out.push({ id: 'depot', geometry: info.dropoff.outline, color: NUIT.depot, active: leg === 'dropoff', lettre: 'D', name: place(info.dropoff) });
    return out;
  }, [info, leg]);

  const view: View | null = useMemo(() => {
    if (!info || !targetAt) return null;
    if (mode === 'guidage') {
      if (survol && route) return { mode: 'fit', points: [...(me ? [me] : []), ...route.geometry.coordinates.filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 40)) === 0), targetAt], padding: { top: 230, bottom: 170, left: 70, right: 80 } };
      return follow && aff ? { mode: 'follow', at: aff.at, bearing: aff.heading, zoom: followZoom(fix?.speed), padding: { top: 300, bottom: 150 } } : null;
    }
    const bottom = wide ? 60 : (sheetH || 360) + 30;
    if (mode === 'arrivee') {
      // Arrivée : le bâtiment (contour surligné) et le livreur, au plus près.
      const ring = target?.outline?.type === 'Polygon' ? (target.outline.coordinates[0] as LngLat[]) : [];
      return { mode: 'fit', points: [...ring, targetAt, ...(me && distTarget !== null && distTarget < 300 ? [me] : [])], padding: { top: 120, bottom, left: 60, right: 60 }, maxZoom: 18 };
    }
    const pts: LngLat[] = [...(me ? [me] : []), ...(info.status === 'accepte' ? [[info.pickup.lng, info.pickup.lat] as LngLat] : []), [info.dropoff.lng, info.dropoff.lat]];
    return { mode: 'fit', points: pts, padding: { top: 90, bottom, left: 50, right: 50 } };
  }, [info, mode, follow, survol, route, me?.[0], me?.[1], aff?.at[0], aff?.at[1], aff?.heading, fix?.speed, targetAt?.[0], targetAt?.[1], sheetH, wide]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── États simples ──────────────────────────────────────────────────────────────────────────────────────────────────────
  if (session === null) return <main className="mx-auto max-w-md px-5 pt-6"><Link href="/connexion" className="font-bold text-lime">Se connecter</Link></main>;
  if (done) {
    // Livraison terminée (§4.3) : le gain de la course en grand, la journée, les espèces à reverser.
    const row = 'flex items-baseline justify-between gap-3 text-[14px] font-bold';
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-lime text-ink shadow-[0_0_0_14px_rgba(200,242,90,.14),0_0_60px_rgba(200,242,90,.35)]">{Ico.check(48)}</div>
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-[26px] font-semibold">Livraison terminée</h1>
          <span className="font-display text-[40px] font-semibold leading-none text-lime">+ {formatGnf(courierGainGnf(info?.fee_gnf ?? 0, share))}</span>
          <p className="pt-1 text-[14px] font-semibold text-night-muted">Remise confirmée par le code et la photo.</p>
        </div>
        <div className="flex w-full flex-col gap-2.5 rounded-[22px] border border-night-line bg-night-card p-4 text-left">
          {day && <span className={row}><span className="text-night-muted">Gagné aujourd’hui</span><span className="font-display font-semibold">{formatGnf(day.fees)} · {day.count} livraison{day.count > 1 ? 's' : ''}</span></span>}
          {done.cod > 0 && <span className={row}><span className="text-night-muted">Espèces encaissées (à reverser)</span><span className="font-display font-semibold">{formatGnf(done.cod)}</span></span>}
          {done.releve && <><span className="h-px bg-night-line" /><span className={row}><span className="text-night-muted">Emplacement du client</span><span className={done.releve === 'ok' ? 'text-lime' : 'text-[#ffb4a8]'}>{done.releve === 'ok' ? 'Relevé · à vérifier' : 'Non relevé'}</span></span>{done.releve !== 'ok' && <span className="text-[12.5px] font-semibold text-night-muted">{done.releve}</span>}</>}
        </div>
        <Link href="/" className={cta}>Voir les missions</Link>
      </main>
    );
  }
  if (gone) {
    // Lot L0 : la raison exacte, et quoi faire ensuite.
    const texte = gone === 'remis' ? TEXTES.mission_remise : gone === 'annule' ? TEXTES.mission_annulee : TEXTES.mission_autre;
    const suite = gone === 'annule' && infoRef.current?.status === 'retire' ? 'Le colis est déjà avec vous : rapportez-le à la boutique, il apparaît sur votre accueil.' : null;
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
        <h1 className="font-display text-[24px] font-semibold leading-tight">{texte}</h1>
        {suite && <p className="text-[14.5px] font-semibold leading-relaxed text-amber">{suite}</p>}
        <Link href="/" className={cta}>Retour à l’accueil</Link>
      </main>
    );
  }
  // Premier chargement impossible (réseau) : on le dit et on réessaie, au lieu d'un chargement sans fin.
  if (!info && horsLigne) return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="font-display text-[22px] font-semibold leading-tight">Connexion perdue</h1>
      <p className="text-[14.5px] font-semibold leading-relaxed text-night-muted">La mission s’affichera dès le retour du réseau. Nouvel essai toutes les 10 secondes.</p>
      <button type="button" onClick={() => void load()} className={cta}>Réessayer</button>
    </main>
  );
  if (!info || !target || !targetAt) return <main className="mx-auto max-w-md px-5 pt-6"><Chargement texte="Chargement de la mission" /></main>;

  const left = Math.max(0, MAX_HANDOVER_ATTEMPTS - info.handover_failures);
  // Numéro de la première étape de remise : après le relevé de l'emplacement (2 étapes) pour une adresse « à guider par appel ».
  const n0 = isAppel(info.dropoff) ? 3 : 1;
  const stopName = leg === 'pickup' ? info.pickup.name ?? 'la boutique' : `l’acheteur${info.dropoff.quartier ? ` · ${info.dropoff.quartier}` : ''}`;
  const Msg = msg && <p role={msg.tone === 'err' ? 'alert' : 'status'} className={`rounded-2xl px-4 py-3 text-[13.5px] font-semibold ${msg.tone === 'err' ? 'bg-[#3a1a1a] text-[#ffb4a8]' : 'bg-night text-lime'}`}>{msg.text}</p>;
  const sheet = SHEET;
  const handle = <SheetHead />;
  const pickupTel = telHref(info.pickup.phone);
  const buyerTel = telHref(info.dropoff.phone);

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <div className={MAP_AREA}><FlotteMap className="absolute inset-0" pins={pins} lines={lines} areas={areas} view={view} onUserMove={() => setFollow(false)} /></div>
      {recupere && (
        <div role="status" className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-night/95">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-lime text-ink">{Ico.check(48)}</div>
          <span className="font-display text-[26px] font-semibold">Colis récupéré</span>
          <span className="text-[14px] font-semibold text-night-muted">Le client est prévenu. Direction le client.</span>
        </div>
      )}
      {horsLigne && <p role="status" className="absolute inset-x-0 top-[calc(max(14px,env(safe-area-inset-top))+60px)] z-40 mx-auto w-[min(94%,440px)] rounded-2xl border border-[#5a4a24] bg-[#3a2f12] px-4 py-2.5 text-center text-[13px] font-bold text-amber shadow-[0_8px_22px_rgba(0,0,0,.45)]">{TEXTES.mission_hors_ligne}</p>}
      {!hasMap && <div className="absolute inset-x-0 top-24 z-10 mx-auto max-w-md px-4 lg:left-[420px]"><p className="rounded-2xl bg-night-card px-4 py-3 text-[13px] font-semibold text-night-muted">Carte indisponible : suivez les adresses ci-dessous et appelez en cas de doute.</p></div>}

      {/* ── Aperçu de la mission ─────────────────────────────────────────────────────── */}
      {mode === 'apercu' && (
        <>
          <div className="absolute inset-x-0 top-0 z-20 mx-auto flex max-w-md items-start justify-between px-3.5 pt-[max(14px,env(safe-area-inset-top))] lg:left-[420px] lg:max-w-lg">
            <Link href="/" aria-label="Retour aux missions" className={FLOAT_BTN}>{Ico.back()}</Link>
            {info.cod_amount_gnf > 0 && <span className={`${WARN} shadow-[0_6px_18px_rgba(0,0,0,.35)]`}>{Ico.wallet(17)}Espèces : {formatGnf(info.cod_amount_gnf)}</span>}
          </div>
          <section ref={sheetRef} aria-label="Mission" className={sheet}>
            {handle}
            <Etapes retire={info.status === 'retire'} />
            <div className="flex items-baseline justify-between gap-3">
              <h1 className="font-display text-[21px] font-semibold">{info.status === 'accepte' ? 'Récupérer le colis' : 'Livrer le client'}</h1>
              <span className="text-[12.5px] font-bold text-night-muted">{overview ? `${meters(overview.distance)} · ≈ ${minutes(overview.duration)} · ` : ''}{formatGnf(courierGainGnf(info.fee_gnf, share))}</span>
            </div>
            {info.delivery_date && <span className={`w-fit rounded-full px-2.5 py-1 text-[12px] font-extrabold ${missionPlusTard(info.delivery_date) ? 'bg-night-line text-night-muted' : 'bg-lime/15 text-lime'}`}>Livraison prévue : {missionJourTexte(info.delivery_date, heures)}</span>}
            {Msg}
            {geoError && <p role="alert" className="rounded-2xl bg-[#3a2f12] px-4 py-3 text-[13px] font-semibold text-amber">{geoError}</p>}
            {info.status === 'accepte' && <StopCard letter="R" title="Retrait" stop={info.pickup} heading={info.pickup.name ?? 'Boutique'} leg={overview && hasMe ? overview.legs[0] ?? null : null} callLabel="Appeler la boutique" />}
            <StopCard letter="D" title="Dépôt" stop={info.dropoff} heading={place(info.dropoff)} leg={overview ? overview.legs[overview.legs.length - 1] ?? null : null} callLabel="Appeler l’acheteur" showPlace={false} />
            {isAppel(info.dropoff) && (
              <div className="flex flex-col gap-2 rounded-[18px] border border-lime/40 bg-lime/10 p-3.5">
                <span className="text-[14px] font-extrabold text-lime">Première livraison à cette adresse</span>
                <span className="text-[13px] font-semibold leading-snug">Le point D est la position du client au moment de la commande. Allez dans le quartier, puis <b>appelez le client : il vous guide jusqu’à sa porte</b>. À la porte, vous enregistrerez l’emplacement.</span>
                {buyerTel && <a href={buyerTel} className={cta}>{Ico.phone(18)}Appeler le client pour les indications</a>}
              </div>
            )}
            <button type="button" onClick={start} className={cta}>{Ico.nav(18)}{near ? 'Je suis arrivé' : leg === 'pickup' ? 'Démarrer la navigation vers le retrait' : isAppel(info.dropoff) ? 'Naviguer vers le quartier du client' : 'Démarrer la navigation vers le dépôt'}</button>
            {leg === 'dropoff' && isAppel(info.dropoff) && !near && <button type="button" onClick={() => setMode('arrivee')} className={ghost}>Je suis à la porte du client</button>}
            {!hasMap && <a href={`https://www.google.com/maps/dir/?api=1&destination=${targetAt[1]},${targetAt[0]}`} target="_blank" rel="noreferrer" className={ghost}>{Ico.nav(18)}Carte indisponible : ouvrir dans Google Maps</a>}
            {info.status === 'accepte' && (rendre ? (
              <div role="alertdialog" aria-label="Rendre la mission" className="flex flex-col gap-2.5 rounded-[18px] border border-[#5a2a24] bg-[#3a1a1a] p-3.5">
                <span className="text-[14px] font-extrabold text-[#ffd9d2]">Rendre cette mission ?</span>
                <span className="text-[13px] font-semibold leading-snug text-[#ffd9d2]">Elle sera proposée à un autre livreur. Si le colis n’est pas prêt, appelez plutôt la boutique et attendez quelques minutes.</span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => setRendre(false)} className="h-11 flex-1 rounded-xl border border-[#ffd9d2]/40 text-[13.5px] font-extrabold text-[#ffd9d2]">Garder la mission</button>
                  <button type="button" disabled={busy} onClick={release} className="h-11 flex-1 rounded-xl bg-[#ffd9d2] text-[13.5px] font-extrabold text-[#3a1a1a]">Oui, la rendre</button>
                </span>
              </div>
            ) : <button type="button" onClick={() => setRendre(true)} className="h-10 shrink-0 text-[13px] font-bold text-night-muted">Je ne peux plus faire cette mission</button>)}
          </section>
        </>
      )}

      {/* ── Guidage virage par virage ───────────────────────────────────────────────── */}
      {mode === 'guidage' && (
        <>
          {/* Ordinateur : le panneau de gauche rappelle la mission pendant le guidage. */}
          <aside className={`${SHEET} hidden lg:flex`} aria-label="Mission en cours">
            <SheetHead />
            <span className="text-[12.5px] font-extrabold tracking-[0.04em] text-night-muted">NAVIGATION EN COURS</span>
            <span className="flex items-center gap-3"><StopBadge letter={leg === 'pickup' ? 'R' : 'D'} size={32} /><span className="flex min-w-0 flex-col"><span className="truncate font-display text-[18px] font-semibold">{leg === 'pickup' ? `Retrait · ${info.pickup.name ?? 'Boutique'}` : 'Dépôt chez le client'}</span><span className="truncate text-[12.5px] font-bold text-night-muted">{place(target)}</span></span></span>
            {info.cod_amount_gnf > 0 && <p className={WARN}>{Ico.wallet(18)}Espèces à encaisser : {formatGnf(info.cod_amount_gnf)}</p>}
          </aside>
          {/* Bandeau de manœuvre (maquette v5 F4) : pictogramme, distance, consigne ; virage suivant en dessous. */}
          <div className="absolute inset-x-0 top-0 z-20 mx-auto flex max-w-md flex-col gap-2 px-3 pt-[max(12px,env(safe-area-inset-top))] lg:left-[420px] lg:max-w-lg">
            <section aria-live="polite" aria-label="Prochaine manœuvre" className="overflow-hidden rounded-[24px] shadow-[0_12px_30px_rgba(0,0,0,.5)]">
              <div className="flex items-center gap-3.5 rounded-t-[24px] border border-b-0 border-night-line bg-night-card px-4 py-3.5">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-lime text-ink"><TurnIcon turn={turnOf(prog?.next ?? null)} size={38} /></span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-display text-[32px] font-bold leading-none tracking-[-0.03em]">{prog ? <>{meters(prog.toManeuver).replace(/\s?(k?m)$/, '')}<span className="ml-1 text-[18px] text-night-muted">{/km$/.test(meters(prog.toManeuver)) ? 'km' : 'm'}</span></> : me ? '…' : 'GPS…'}</span>
                  <span className="mt-1 line-clamp-2 text-[15.5px] font-extrabold leading-snug">{prog?.next ? (prog.nextName && !prog.next.instruction.toLowerCase().includes(prog.nextName.toLowerCase()) ? `${prog.next.instruction.replace(/\.$/, '')} · ${prog.nextName}` : prog.next.instruction.replace(/\.$/, '')) : me ? (rerouting ? 'Calcul de l’itinéraire…' : 'Suivez la ligne verte') : 'Recherche de votre position…'}</span>
                </span>
              </div>
              <div className={`flex items-center gap-2 border border-night-line bg-[#1b2138] px-4 py-2.5 text-[13px] font-extrabold rounded-b-[24px] text-night-muted`}>
                {rerouting && route ? <span className="text-[#f3dc8a]">Nouvel itinéraire…</span>
                  : prog?.then ? <>Puis <span className="text-night-text"><TurnIcon turn={turnOf(prog.then.maneuver)} size={17} /></span><span className="truncate text-night-text">{prog.then.maneuver.instruction.replace(/\.$/, '')}</span><span className="shrink-0">· {meters(prog.then.distance)}</span></>
                  : <>{leg === 'pickup' ? 'Retrait' : 'Dépôt'} · {stopName}</>}
              </div>
            </section>
            {Msg}
          </div>
          <div className="absolute right-3 top-[44%] z-20 flex -translate-y-1/2 flex-col gap-2.5">
            {voice.supported && <button type="button" onClick={voice.toggle} aria-pressed={voice.on} aria-label={voice.on ? 'Couper la voix' : 'Activer la voix'} className={FLOAT_BTN}>{voice.on ? Ico.sound() : Ico.mute()}</button>}
            <button type="button" onClick={() => { setSurvol((v) => !v); setFollow(false); }} aria-pressed={survol} aria-label="Vue d’ensemble du trajet" className={`${FLOAT_BTN} ${survol ? 'text-lime' : ''}`}>{Ico.overview()}</button>
            {(!follow || survol) && <button type="button" onClick={() => { setSurvol(false); setFollow(true); }} aria-label="Recentrer sur ma position" className={`${FLOAT_BTN} text-lime`}>{Ico.locate()}</button>}
          </div>
          {speedKmh(fix?.speed) !== null && (
            <span aria-label={`Vitesse ${speedKmh(fix?.speed)} kilomètres par heure`} className="absolute bottom-[136px] left-3.5 z-20 flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-night-line bg-night-card/95 shadow-[0_6px_18px_rgba(0,0,0,.35)] lg:left-[436px]">
              <span className="font-display text-[22px] font-bold leading-none">{speedKmh(fix?.speed)}</span><span className="text-[10px] font-extrabold text-night-muted">km/h</span>
            </span>
          )}
          {/* Barre du bas : progression, temps et distance restants, heure d'arrivée, étape de la mission. */}
          <div className="absolute inset-x-0 bottom-0 z-20 mx-auto flex max-w-md flex-col gap-3 rounded-t-[26px] border-t border-night-line bg-night-card px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3.5 shadow-[0_-12px_30px_rgba(0,0,0,.45)] lg:left-[420px] lg:mb-4 lg:max-w-lg lg:rounded-[24px] lg:border">
            <span className="h-1 overflow-hidden rounded-full bg-night-line" role="progressbar" aria-label="Trajet parcouru" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((prog?.fraction ?? 0) * 100)}><span className="block h-1 rounded-full bg-lime transition-[width] duration-700" style={{ width: `${Math.round((prog?.fraction ?? 0) * 100)}%` }} /></span>
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-display text-[24px] font-semibold"><span className="text-lime">{prog ? minutes(prog.remainingSeconds) : '–'}</span> · {prog ? meters(prog.remaining) : distTarget !== null ? meters(distTarget) : '–'}</span>
                <span className="truncate text-[12.5px] font-bold text-night-muted">{prog ? `Arrivée ${arrivalClock(new Date(), prog.remainingSeconds)} · ` : ''}{info.status === 'accepte' ? `Étape 1 sur 2 : retrait chez ${info.pickup.name ?? 'la boutique'}` : `Étape 2 sur 2 : dépôt chez ${stopName}${cheminPorte ? ' · chemin jusqu’à la porte en pointillé' : ''}`}</span>
              </div>
              {near || (leg === 'dropoff' && isAppel(info.dropoff))
                ? <button type="button" onClick={() => setMode('arrivee')} className="h-[52px] shrink-0 rounded-2xl bg-lime px-4 text-[14px] font-extrabold text-ink">{near ? 'Je suis arrivé' : 'À la porte'}</button>
                : <button type="button" onClick={() => { setMode('apercu'); setSurvol(false); if (voice.supported) window.speechSynthesis.cancel(); }} aria-label="Arrêter le guidage" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-[#3a1a1a] text-[#ffb4a8]">{Ico.close(22)}</button>}
            </div>
          </div>
        </>
      )}

      {/* ── Arrivée : retrait (scan) ou remise (photo + code) ───────────────────────── */}
      {mode === 'arrivee' && (
        <>
          <div className="absolute inset-x-0 top-0 z-20 mx-auto max-w-md px-3 pt-[max(12px,env(safe-area-inset-top))] lg:left-[420px] lg:max-w-lg">
            <div className="flex items-center gap-3 rounded-[20px] border border-night-line bg-night-card/95 px-3.5 py-3">
              <StopBadge letter={leg === 'pickup' ? 'R' : 'D'} size={40} />
              <span className="flex min-w-0 flex-col">
                <span className="font-display text-[18px] font-semibold">{near ? 'Vous êtes arrivé' : 'Presque arrivé'}</span>
                <span className="truncate text-[12.5px] font-bold text-night-muted">{leg === 'pickup' ? info.pickup.name : place(info.dropoff)}{target.outline ? ' · bâtiment surligné' : ''}{distTarget !== null ? ` · ${meters(distTarget)}` : ''}</span>
                {leg === 'dropoff' && cheminPorte && <span className="truncate text-[12.5px] font-bold text-white">{texteCheminPorte(cheminPorte)} (pointillé blanc)</span>}
              </span>
            </div>
          </div>
          <section ref={sheetRef} aria-label={leg === 'pickup' ? 'Retrait du colis' : 'Remise du colis'} className={sheet}>
            {handle}
            {Msg}
            {!near && distTarget !== null && <p className="rounded-2xl bg-[#3a2f12] px-4 py-3 text-[13px] font-semibold text-amber">Vous êtes à {meters(distTarget)} du point (arrivée à moins de {ARRIVAL_M} m). Approchez-vous : la base vérifie la position.</p>}
            {leg === 'pickup' ? (
              <>
                {/* Maquette F5 : au retrait, le scan du QR est la preuve. */}
                <div className="flex items-center gap-3"><StopBadge letter="R" size={32} /><span className="flex min-w-0 flex-col"><span className="truncate font-display text-[19px] font-semibold">Chez {info.pickup.name ?? 'la boutique'}</span><span className="truncate text-[12.5px] font-bold text-night-muted">{place(info.pickup)}{target.outline ? ' · bâtiment surligné' : ''}</span></span></div>
                <div className="flex items-center gap-3.5 rounded-[20px] border border-night-line bg-night p-3.5">
                  <span className="flex h-[70px] w-[70px] shrink-0 items-center justify-center rounded-2xl border-2 border-dashed border-lime text-lime">{Ico.qr(34)}</span>
                  <span className="text-[13.5px] font-bold leading-relaxed">{details(info.pickup) ? `Repère : ${details(info.pickup)}. ` : ''}Le vendeur vous montre le QR de l’étiquette : scannez-le, c’est la preuve du retrait.</span>
                </div>
                <button type="button" disabled={busy} onClick={() => setScan(true)} className={cta}>{Ico.qr(20)}Scanner le QR du colis</button>
                {pickupTel && <a href={pickupTel} className={ghost}>{Ico.phone(18)}Appeler la boutique</a>}
                <p className="text-center text-[12.5px] font-semibold text-night-muted">Colis pas encore prêt ? Appelez la boutique et attendez quelques minutes. Ensuite, la carte vous guide vers le client{info.dropoff.quartier ? ` à ${info.dropoff.quartier}` : ''}.</p>
              </>
            ) : (
              <>
                {/* Maquette F6 : remise au client, dans l'ordre code → photo → espèces. */}
                <div className="flex items-center gap-3"><StopBadge letter="D" size={32} /><span className="flex min-w-0 flex-col"><span className="font-display text-[19px] font-semibold">Remise au client</span><span className="truncate text-[12.5px] font-bold text-night-muted">{place(info.dropoff)}{info.dropoff.code ? ` · code ${info.dropoff.code}` : ''}</span></span></div>
                {isAppel(info.dropoff) ? (
                  <Releve fixed={!!info.dropoff.fixed} busy={busy} canFix={!!fix} onFix={fixDropoff} tel={buyerTel}
                    facadeUrl={facadeUrl} onFacade={(f) => { setFacade(f); setFacadeUrl((u) => { if (u) URL.revokeObjectURL(u); return f ? URL.createObjectURL(f) : null; }); }}
                    nom={nom} onNom={setNom} repere={repere} onRepere={setRepere} />
                ) : (<>
                {(details(info.dropoff) || info.dropoff.level < 3) && <p className="rounded-2xl bg-night px-3.5 py-3 text-[13px] font-bold leading-relaxed">{[details(info.dropoff), info.dropoff.level < 3 ? LEVEL[info.dropoff.level] : ''].filter(Boolean).join(' · ')}</p>}
                {info.dropoff.located_by && info.dropoff.located_by !== 'gps' && <p className="rounded-2xl bg-[#3a2f12] px-3.5 py-3 text-[13px] font-bold leading-relaxed text-[#fcd38a]">Adresse montrée sur la carte par le client, sans mesure GPS : vérifiez l’endroit avec lui avant de remettre.</p>}
                {mediaUrl(info.dropoff.photo) && (
                  <a href={mediaUrl(info.dropoff.photo)!} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl bg-night p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(info.dropoff.photo)!} alt="Photo de l’entrée donnée par le client" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                    <span className="text-[13px] font-bold leading-snug">Photo de l’entrée, donnée par le client. Touchez pour l’agrandir.</span>
                  </a>
                )}
                {info.dropoff.fixed
                  ? <p className="rounded-2xl bg-night px-3.5 py-3 text-[13px] font-bold leading-relaxed text-lime">Point de remise corrigé à votre position.</p>
                  : <button type="button" onClick={fixDropoff} disabled={busy || !fix} className={ghost}>Je suis à la bonne porte, le point est faux</button>}
                {buyerTel && <a href={buyerTel} className={ghost}>{Ico.phone(18)}Appeler le client · {formatGnPhone(buyerTel.slice(4))}</a>}
                </>)}
                {info.dropoff.contact_phone && <a href={telHref(info.dropoff.contact_phone) ?? undefined} className={ghost}>{Ico.phone(18)}Appeler la personne sur place · {formatGnPhone(info.dropoff.contact_phone)}</a>}
                <form onSubmit={handover} className="flex flex-col gap-3">
                  {/* §91 et lot L4 (§4.2) : une étape après l'autre — vérification → photo → code → espèces ; les suivantes attendent. */}
                  <Etape n={n0} titre="Le client vérifie le produit" fait={verifie} actif>
                    <p className="rounded-2xl bg-night px-3.5 py-3 text-[13px] font-bold leading-relaxed">Montrez-lui le produit, déballé si possible. Abîmé ou pas le bon : il le refuse ici, vous le rapportez.</p>
                    <button type="button" onClick={() => setVerifie((v) => !v)} aria-pressed={verifie} className={`${ghost} ${verifie ? 'border-lime text-lime' : ''}`}>{verifie ? '✓ Produit vérifié par le client' : 'Le client a vérifié le produit'}</button>
                  </Etape>
                  <Etape n={n0 + 1} titre="Photo du produit remis" fait={!!shot} actif={verifie}>
                    <label className={`${ghost} cursor-pointer ${shot ? 'border-lime text-lime' : ''}`}>
                      {Ico.camera(20)}{shot ? 'Photo prise · la reprendre' : 'Photographier le produit'}
                      <input type="file" accept="image/*" capture="environment" aria-label="Photo du produit remis" className="sr-only" onChange={(e) => { const f = e.target.files?.[0] ?? null; setShot(f); setShotUrl((u) => { if (u) URL.revokeObjectURL(u); return f ? URL.createObjectURL(f) : null; }); }} />
                    </label>
                    {shotUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={shotUrl} alt="Aperçu de la photo du produit remis" className="h-28 w-full shrink-0 rounded-2xl object-cover" />}
                  </Etape>
                  <Etape n={n0 + 2} titre="Code à 4 chiffres donné par le client" fait={code.length === 4} actif={verifie && !!shot}>
                    <input id="code-remise" aria-label="Code à 4 chiffres donné par le client" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" autoComplete="one-time-code" placeholder="• • • •" disabled={left === 0} style={{ outline: 'none' }}
                      className={`h-[62px] w-full shrink-0 rounded-[18px] border-[1.5px] bg-night text-center font-display text-[30px] font-bold tracking-[0.6em] outline-none focus:border-lime ${code.length === 4 ? 'border-lime' : 'border-night-line'}`} />
                    <p className="text-center text-[12px] font-semibold text-night-muted">{left === 0 ? 'Colis verrouillé : contactez l’équipe Hailand.' : info.handover_failures > 0 ? `${left} essai${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}.` : 'Le client voit ce code dans son suivi de commande ; il peut aussi scanner lui-même le QR du colis.'}</p>
                  </Etape>
                  {info.cod_amount_gnf > 0 && (
                    <Etape n={n0 + 3} titre={`Encaisser ${formatGnf(info.cod_amount_gnf)} en espèces`} fait={especes} actif={verifie && !!shot && code.length === 4}>
                      <button type="button" onClick={() => setEspeces((v) => !v)} aria-pressed={especes} className={`${ghost} ${especes ? 'border-lime text-lime' : ''}`}>{Ico.wallet(18)}{especes ? `✓ ${formatGnf(info.cod_amount_gnf)} reçus` : 'Espèces reçues'}</button>
                    </Etape>
                  )}
                  <button type="submit" disabled={busy || !verifie || code.length !== 4 || left === 0 || !shot || (info.cod_amount_gnf > 0 && !especes) || (isAppel(info.dropoff) && (!info.dropoff.fixed || !facade || !nom))} className={cta}>{busy ? 'Envoi et vérification…' : isAppel(info.dropoff) && !info.dropoff.fixed ? 'Enregistrez d’abord la porte' : isAppel(info.dropoff) && (!facade || !nom) ? 'Photo de la façade et nom de l’adresse' : !verifie ? 'Faites vérifier le produit' : !shot ? 'Photographiez le produit' : code.length !== 4 ? 'Saisissez le code' : info.cod_amount_gnf > 0 && !especes ? 'Encaissez les espèces' : 'Confirmer la livraison'}</button>
                </form>
                {left > 0 && !probleme && <button type="button" onClick={() => setProbleme(true)} className={`${ghost} text-night-muted`}>Un problème ? Client absent, colis refusé ou abîmé</button>}
                {left > 0 && probleme && (
                  <Incident sb={sb!} parcelId={id} courierId={session!.user.id} shopName={info.pickup.name ?? 'la boutique'} buyerPhone={info.dropoff.phone} contactPhone={info.dropoff.contact_phone ?? null}
                    ping={async () => { if (fix) await sb!.rpc('fn_courier_ping', { p_lat: fix.lat, p_lng: fix.lng }); }}
                    onDone={(text) => { voice.say('Colis à rapporter à la boutique.', true); setMsg({ tone: 'ok', text }); setTimeout(() => { window.location.href = '/'; }, 2500); }} />
                )}
              </>
            )}
            <button type="button" onClick={() => { setFollow(true); setMode('guidage'); }} className="h-10 shrink-0 text-[13px] font-bold text-night-muted">Reprendre le guidage</button>
          </section>
        </>
      )}
      {scan && <QrScanner dark onClose={() => setScan(false)} onResult={pickup} />}
    </main>
  );
}

/**
 * Relevé de l'emplacement à la porte (§83), pour une adresse « à guider par appel » : 1) la porte (position du livreur),
 * 2) la photo de la façade et le nom de l'adresse (demandé au client) avec un repère facultatif. Envoyé avec la remise.
 */
function Releve(p: { fixed: boolean; busy: boolean; canFix: boolean; onFix: () => void; tel: string | null; facadeUrl: string | null; onFacade: (f: File | null) => void; nom: (typeof NOMS)[number] | null; onNom: (n: (typeof NOMS)[number]) => void; repere: string; onRepere: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-[18px] border border-lime/40 bg-lime/10 p-3.5">
      <span className="text-[14px] font-extrabold text-lime">Première livraison ici : enregistrez l’emplacement</span>
      {p.tel && <a href={p.tel} className={ghost}>{Ico.phone(18)}Appeler le client pour les indications</a>}
      <span className="text-[13.5px] font-extrabold">1. La porte du client</span>
      {p.fixed
        ? <p className="flex items-center gap-2 rounded-2xl bg-night px-3.5 py-3 text-[13.5px] font-bold text-lime">{Ico.check(18)}Porte enregistrée à votre position</p>
        : <button type="button" onClick={p.onFix} disabled={p.busy || !p.canFix} className={cta}>{Ico.locate(18)}Je suis à la porte du client</button>}
      <span className="text-[13.5px] font-extrabold">2. Photo de la façade et nom de l’adresse</span>
      <label className={`${ghost} cursor-pointer ${p.facadeUrl ? 'border-lime text-lime' : ''}`}>
        {Ico.camera(20)}{p.facadeUrl ? 'Façade prise · la reprendre' : 'Photographier la façade'}
        <input type="file" accept="image/*" capture="environment" aria-label="Photo de la façade" className="sr-only" onChange={(e) => p.onFacade(e.target.files?.[0] ?? null)} />
      </label>
      {p.facadeUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.facadeUrl} alt="Aperçu de la façade" className="h-28 w-full shrink-0 rounded-2xl object-cover" />}
      <div role="radiogroup" aria-label="Nom de l’adresse (demandez au client)" className="grid grid-cols-3 gap-2">
        {NOMS.map((n) => <button key={n} type="button" role="radio" aria-checked={p.nom === n} onClick={() => p.onNom(n)} className={`h-12 rounded-2xl border text-[14px] font-extrabold ${p.nom === n ? 'border-lime bg-lime text-ink' : 'border-night-line bg-night'}`}>{n}</button>)}
      </div>
      <input value={p.repere} onChange={(e) => p.onRepere(e.target.value.slice(0, 200))} placeholder="Repère (facultatif) : portail bleu, après la mosquée…" aria-label="Repère"
        className="h-12 rounded-2xl border border-night-line bg-night px-3.5 text-[14px] font-semibold outline-none focus:border-lime" />
    </div>
  );
}

/** Fiche d'un arrêt (R : retrait, D : dépôt) dans l'aperçu de la mission. */
function StopCard({ letter, title, stop, heading, leg, callLabel, showPlace = true }: { letter: 'R' | 'D'; title: string; stop: Stop; heading: string; leg: { distance: number; duration: number } | null; callLabel: string; showPlace?: boolean }) {
  const tel = telHref(stop.phone);
  const extra = details(stop);
  return (
    <article className="flex items-start gap-3 rounded-[18px] border border-night-line bg-night px-3.5 py-3">
      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center text-[13px] font-extrabold text-ink ${letter === 'D' ? 'rounded-full bg-lime' : 'rounded-[9px] bg-[#ffb547]'}`}>{letter}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[11.5px] font-extrabold tracking-[0.04em] text-night-muted">{title.toUpperCase()}{leg ? ` · ${meters(leg.distance)} · ${minutes(leg.duration)}` : ''}</span>
        <span className="text-[15px] font-extrabold">{heading}</span>
        {showPlace && <span className="text-[13px] font-semibold text-night-text/85">{place(stop)}</span>}
        {(stop.code || letter === 'D') && <span className="text-[12.5px] font-semibold text-night-muted">{stop.code ? `Code ${stop.code}` : 'Sans code'}{letter === 'D' ? ` · ${isAppel(stop) ? 'à guider par appel' : LEVEL[stop.level] ?? ''}` : ''}</span>}
        {extra && <span className="text-[12.5px] font-semibold text-night-muted">{letter === 'R' ? 'Repère : ' : ''}{extra}</span>}
        {stop.contact_phone && <a href={telHref(stop.contact_phone) ?? undefined} className="mt-1 w-fit rounded-full bg-lime/15 px-2.5 py-1 text-[12px] font-extrabold text-lime">Personne sur place · {formatGnPhone(stop.contact_phone)}</a>}
      </div>
      {tel && <a href={tel} aria-label={callLabel} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-night-line">{Ico.phone(18)}</a>}
    </article>
  );
}

/** Fil des deux étapes de la livraison (§4) : ● Retrait ── ○ Livraison ; l'étape faite est cochée. */
function Etapes({ retire }: { retire: boolean }) {
  const point = (fait: boolean, actif: boolean, lettre: 'R' | 'D', texte: string) => (
    <span className={`flex items-center gap-2 text-[13px] font-extrabold ${actif ? 'text-night-text' : fait ? 'text-lime' : 'text-night-muted'}`}>
      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${fait ? 'bg-lime text-ink' : actif ? (lettre === 'R' ? 'bg-[#ffb547] text-ink' : 'bg-lime text-ink') : 'border-2 border-night-line'}`}>{fait ? Ico.check(13) : lettre}</span>{texte}
    </span>
  );
  return (
    <div aria-label={retire ? 'Étape 2 sur 2 : livraison' : 'Étape 1 sur 2 : retrait'} className="flex items-center gap-2">
      {point(retire, !retire, 'R', 'Retrait')}
      <span aria-hidden="true" className={`h-0.5 flex-1 rounded-full ${retire ? 'bg-lime' : 'bg-night-line'}`} />
      {point(false, retire, 'D', 'Livraison')}
    </div>
  );
}

/** Une étape de la remise (§4.2) : numéro, titre ; contenu actif seulement quand les précédentes sont faites. */
function Etape({ n, titre, fait, actif, children }: { n: number; titre: string; fait: boolean; actif: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col gap-2.5 ${actif ? '' : 'pointer-events-none opacity-40'}`} aria-disabled={!actif}>
      <span className="flex items-center gap-2.5 text-[14px] font-extrabold">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] ${fait ? 'bg-lime text-ink' : 'border-2 border-night-line'}`}>{fait ? Ico.check(14) : n}</span>{titre}
      </span>
      {actif && children}
    </div>
  );
}
