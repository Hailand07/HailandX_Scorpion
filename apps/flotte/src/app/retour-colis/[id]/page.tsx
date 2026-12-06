'use client';
import { use, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { formatGnf } from '@hailandx/commerce';
import { Chargement } from '@hailandx/ui';
import { browserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { useGeo } from '@/lib/useGeo';
import { useWakeLock } from '@/lib/device';
import { ARRIVAL_M, directionsUrl, haversine, meters, minutes, profileOf, type LngLat, type Route } from '@/lib/nav';
import { NUIT } from '@/lib/hailandNuit';
import { etatDe, messageErreur, TEXTES } from '@/lib/erreurs';
import { FlotteMap, hasMap, type Line, type Pin, type View } from '@/components/FlotteMap';
import { CTA, FLOAT_BTN, MAP_AREA, SHEET, SheetHead, StopBadge } from '@/components/Frame';
import { Ico } from '@/components/Icons';

interface ColisARapporter { parcel_id: string; shop_name: string; shop_lat: number | null; shop_lng: number | null; courier_gnf: number }
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

/**
 * Colis à rapporter (refonte, lot L5 — `FLOTTE_SPECIFICATIONS.md` §6) : le client a annulé après le retrait (§45) ; le livreur
 * rapporte le colis à la boutique. Carte Hailand Nuit : sa position, la boutique (R), l'itinéraire ; distance et durée ; puis
 * « Rendu à la boutique » (`fn_parcel_returned`). Sans barre du bas (mode mission).
 */
export default function RetourColis({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const session = useSession();
  const sb = browserClient();
  const { fix, error: geoError } = useGeo(true);
  useWakeLock(true);
  const [r, setR] = useState<ColisARapporter | null | undefined>(undefined);
  const [horsLigne, setHorsLigne] = useState(false);
  const [vehicle, setVehicle] = useState<string | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [rendu, setRendu] = useState(false);

  const load = useCallback(async () => {
    if (!sb) return;
    const { data, error } = await sb.rpc('fn_my_returns');
    if (error) { setHorsLigne(etatDe(error) === 'hors_ligne'); return; }
    setHorsLigne(false);
    setR(((data as ColisARapporter[] | null) ?? []).find((x) => x.parcel_id === id) ?? null);
  }, [sb, id]);
  useEffect(() => { if (session) void load(); }, [session]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!horsLigne) return; const t = setInterval(() => void load(), 10_000); return () => clearInterval(t); }, [horsLigne, load]);
  useEffect(() => {
    const uid = session?.user.id; if (!sb || !uid) return;
    void sb.from('couriers').select('vehicle').eq('user_id', uid).maybeSingle().then(({ data }) => setVehicle((data as { vehicle: string } | null)?.vehicle ?? null));
  }, [sb, session]);

  const shop: LngLat | null = r && r.shop_lat !== null && r.shop_lng !== null ? [r.shop_lng, r.shop_lat] : null;
  const me: LngLat | null = fix ? [fix.lng, fix.lat] : null;
  const dist = me && shop ? haversine(me, shop) : null;
  const pres = dist !== null && dist <= ARRIVAL_M;
  // Itinéraire position → boutique, demandé une fois (puis si le livreur s'est éloigné de plus de 300 m du départ).
  const [depart, setDepart] = useState<LngLat | null>(null);
  useEffect(() => {
    if (!me || !shop || !TOKEN) return;
    if (depart && haversine(depart, me) < 300) return;
    setDepart(me);
    const ctrl = new AbortController();
    fetch(directionsUrl([me, shop], profileOf(vehicle), TOKEN), { signal: ctrl.signal }).then((x) => x.json()).then((j: { routes?: Route[] }) => setRoute(j.routes?.[0] ?? null)).catch(() => undefined);
    return () => ctrl.abort();
  }, [me?.[0], me?.[1], shop?.[0], shop?.[1], vehicle]); // eslint-disable-line react-hooks/exhaustive-deps

  const pins: Pin[] = useMemo(() => [
    ...(shop ? [{ id: 'R', kind: 'pickup' as const, at: shop, label: r?.shop_name }] : []),
    ...(me ? [{ id: 'me', kind: 'me' as const, at: me, heading: fix?.heading ?? null }] : []),
  ], [shop?.[0], shop?.[1], me?.[0], me?.[1], fix?.heading, r?.shop_name]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines: Line[] = useMemo(() => (route ? [{ id: 'retour', coords: route.geometry.coordinates, color: NUIT.retrait, glow: true, width: 5 }] : shop && me ? [{ id: 'retour', coords: [me, shop], color: NUIT.retrait, dashed: true, width: 3 }] : []), [route, shop?.[0], me !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  const view: View | null = useMemo(() => {
    const pts = [me, shop].filter((x): x is LngLat => x !== null);
    return pts.length ? { mode: 'fit', points: pts, padding: { top: 110, bottom: 360, left: 50, right: 50 } } : null;
  }, [me !== null, shop?.[0]]); // eslint-disable-line react-hooks/exhaustive-deps

  async function rendre() {
    if (!sb) return;
    setBusy(true); setMsg(null);
    const { error } = await sb.rpc('fn_parcel_returned', { p_parcel: id });
    setBusy(false);
    if (error) return setMsg(messageErreur(error));
    try { navigator.vibrate?.(180); } catch { /* pas de vibreur */ }
    setRendu(true);
  }

  if (rendu && r) return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-lime text-ink">{Ico.check(48)}</div>
      <h1 className="font-display text-[26px] font-semibold">Colis rendu à {r.shop_name}</h1>
      {r.courier_gnf > 0 && <span className="font-display text-[32px] font-semibold text-lime">+ {formatGnf(r.courier_gnf)}</span>}
      <p className="text-[14px] font-semibold text-night-muted">La boutique est prévenue.{r.courier_gnf > 0 ? ' Votre déplacement vous est payé.' : ''}</p>
      <Link href="/missions" className={CTA}>Voir les missions</Link>
      <Link href="/" className="h-11 text-[14px] font-bold text-night-muted">Retour à l’activité</Link>
    </main>
  );
  if (r === null) return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="font-display text-[22px] font-semibold">Ce colis n’est plus à rapporter.</h1>
      <Link href="/retours" className={CTA}>Voir les retours</Link>
    </main>
  );
  if (r === undefined) return horsLigne ? (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="font-display text-[22px] font-semibold">Connexion perdue</h1>
      <p className="text-[14.5px] font-semibold text-night-muted">{TEXTES.hors_ligne}</p>
      <button type="button" onClick={() => void load()} className={CTA}>Réessayer</button>
    </main>
  ) : <main className="mx-auto max-w-md px-5 pt-6"><Chargement texte="Chargement du retour" /></main>;

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <div className={MAP_AREA}><FlotteMap className="absolute inset-0" pins={pins} lines={lines} view={view} /></div>
      <div className="absolute inset-x-0 top-0 z-20 mx-auto flex max-w-md items-start justify-between px-3.5 pt-[max(14px,env(safe-area-inset-top))] lg:left-[420px] lg:max-w-lg">
        <Link href="/retours" aria-label="Retour aux retours" className={FLOAT_BTN}>{Ico.back()}</Link>
        <span className="rounded-full bg-[#3a1a1a] px-3 py-1.5 text-[12.5px] font-extrabold text-[#ffd9d2] shadow-[0_6px_18px_rgba(0,0,0,.35)]">Colis à rapporter</span>
      </div>
      <section aria-label="Rapporter le colis" className={SHEET}>
        <SheetHead />
        <span className="text-[12px] font-extrabold tracking-[0.04em] text-[#ffb4a8]">LE CLIENT A ANNULÉ APRÈS LE RETRAIT</span>
        <div className="flex items-center gap-3">
          <StopBadge letter="R" size={34} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-display text-[20px] font-semibold">Rapporter à {r.shop_name}</span>
            <span className="text-[13px] font-bold text-night-muted">{pres ? 'Vous êtes arrivé' : route ? `${meters(route.distance)} · ≈ ${minutes(route.duration)}` : dist !== null ? `À ${meters(dist)}` : geoError ? 'Localisation refusée' : TEXTES.position_recherche}</span>
          </span>
        </div>
        {r.courier_gnf > 0 && <p className="flex items-center justify-between rounded-2xl bg-night px-3.5 py-3 text-[13.5px] font-bold"><span className="text-night-muted">Déplacement payé</span><span className="font-display text-[17px] text-lime">{formatGnf(r.courier_gnf)}</span></p>}
        <p className="text-[13px] font-semibold leading-relaxed text-night-muted">Rendez le colis tel quel à la boutique, puis touchez « Rendu à la boutique » : elle est prévenue.</p>
        {!hasMap && shop && <a href={`https://www.google.com/maps/dir/?api=1&destination=${shop[1]},${shop[0]}`} target="_blank" rel="noreferrer" className="flex h-[52px] items-center justify-center gap-2 rounded-[18px] border border-night-line bg-night text-[14.5px] font-extrabold">{Ico.nav(18)}Carte indisponible : ouvrir dans Google Maps</a>}
        {msg && <p role="alert" className="rounded-2xl bg-[#3a1a1a] px-4 py-3 text-[13.5px] font-semibold text-[#ffb4a8]">{msg}</p>}
        {horsLigne && <p role="status" className="rounded-2xl bg-[#3a2f12] px-4 py-3 text-[13px] font-bold text-amber">{TEXTES.hors_ligne}</p>}
        <button type="button" disabled={busy} onClick={() => void rendre()} className={CTA}>{busy ? 'Envoi…' : 'Rendu à la boutique'}</button>
      </section>
    </main>
  );
}
