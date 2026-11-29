'use client';
import React, { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { pointOnFeature } from '@turf/turf';
import type { Detection } from '../buildingDetection';
import type { GpsSummary } from '../gpsAcquisition';
import { combineAttempts, guidanceFor, type RetryCause } from '../attempts';
import { RegistrationGuide } from './RegistrationGuide';
import { GpsAcquisitionView } from './GpsAcquisitionView';
import { BuildingScan, type PickedBuilding } from './BuildingScan';
import { useGpsAcquisition } from './useGpsAcquisition';
import { clearDraft, clearResume, markResume, peekResume, readDraft, writeDraft } from '../parcoursDraft';
import { DeclarationError, effectiveLevelOf, myDeclarations, resolveAdminAddress, submitDeclaration, type AdminAddress, type DeclarationRecord, type DeclaredLevel, type LocatedBy, type SubmitInput, TEMPORARY_DAYS, temporaryUntil } from './declarations';
import { Ico, LevelBadge } from './ui';
import { hailandCodeShareText, satelliteSnapshotUrl } from '../snapshot';
import { normalizeGnPhone } from '@hailandx/commerce';

type Step = 'guide' | 'acquire' | 'detect' | 'free' | 'info' | 'done';

/** Centre de Conakry : point de départ de la carte quand aucune position n'est connue (jamais enregistré comme adresse). */
const CONAKRY: [number, number] = [-13.6773, 9.537];

export interface AdresseSurPlaceProps {
  sb: SupabaseClient;
  /** Jeton public Mapbox (`NEXT_PUBLIC_MAPBOX_TOKEN`). */
  token: string;
  /** « client » : adresse de livraison (Domicile, Travail…) ; « boutique » : emplacement de la boutique (type Commerce). */
  usage: 'client' | 'boutique';
  guide: { kicker?: string; title: string; intro: string; aside?: React.ReactNode; startLabel?: string };
  /** Envoi de la photo du portail (stockage de l'application) : renvoie le chemin enregistré. Absent = pas de photo proposée. */
  uploadPhoto?: (file: File) => Promise<string>;
  /** Écran final : note propre à l'application et bouton de retour (« Revenir à ma commande »). */
  done: { note?: React.ReactNode; cta: string };
  /** Adresse enregistrée (ou déjà au compte) : l'application reprend la main avec son identifiant. */
  onDone: (d: DeclarationRecord) => void;
  onClose: () => void;
  /**
   * Enregistrement propre à l'application, à la place de l'insertion au compte connecté : sert au lien de localisation
   * (le destinataire, sans compte, enregistre l'adresse pour le demandeur — `fn_address_request_fulfil`).
   */
  submit?: (input: SubmitInput) => Promise<DeclarationRecord>;
  /**
   * Adresse temporaire (§53) : le client n'est pas chez lui mais veut être livré là où il est. Même repérage sur place,
   * mais l'adresse n'est pas son domicile : pas de nom (Domicile / Travail), proposée 30 jours, signalée comme temporaire.
   */
  temporary?: boolean;
  /**
   * Clé du brouillon (§55) : l'étape « infos » est gardée sur le téléphone et reprise si la page se recharge ou si le parcours
   * est remonté (appareil photo). Absent : pas de reprise.
   */
  draftKey?: string;
  /** Adresse publique d'une photo du stockage, pour montrer la photo du portail reprise d'un brouillon. */
  photoUrl?: (path: string) => string | null;
  /** Faux : pas de « Je ne suis pas sur place » (le lien de localisation s'utilise sur place). Vrai par défaut. */
  allowRemote?: boolean;
  /**
   * Le client a répondu « je n'y suis pas » et choisi de placer le point lui-même (§69) : le parcours s'ouvre directement sur la carte
   * (désignation à distance), puis demande le numéro d'une personne sur place.
   */
  startRemote?: boolean;
}

const BUILDING_TYPES = [
  { code: 'R', label: 'Maison' },
  { code: 'M', label: 'Immeuble' },
  { code: 'C', label: 'Commerce' },
];
const LABELS = ['Domicile', 'Travail', 'Autre'];
const adminLine = (a: AdminAddress) => [a.quartier_nom, a.commune_nom, a.prefecture_nom].filter(Boolean).join(' · ') || 'Adresse administrative en cours…';
const field = 'h-12 w-full rounded-2xl border border-line bg-card px-4 text-[16px] font-semibold outline-none focus:border-blue';
const chip = (on: boolean) => `flex h-11 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[14px] font-bold ${on ? 'border-blue bg-blue-soft text-blue-ink' : 'border-line bg-card'}`;

/**
 * Parcours « adresse sur place » recopié de NavigationX (`RegistrationFlow`, maquettes v9 AdrGuide → AdrPrete, HAILANDX.md §49) :
 * guide → plusieurs mesures GPS → bâtiment sur la vue satellite (certifié Hailand, sinon contour OSM, sinon zone) → infos
 * facultatives → adresse prête. Écrit une ligne de `declarations` (niveau 1 ou 2, ou rattachement à un bâtiment certifié) ;
 * ne certifie jamais rien et n'écrit jamais dans `buildings`.
 */
export const AdresseSurPlace: React.FC<AdresseSurPlaceProps> = ({ sb, token, usage, guide, done, onDone, onClose, uploadPhoto, submit: customSubmit, allowRemote = true, temporary = false, draftKey, photoUrl, startRemote = false }) => {
  // Brouillon repris (une seule lecture, au montage) : on revient directement à l'étape « infos ».
  const [draft] = useState(() => (draftKey ? readDraft(draftKey) : null));
  const [homes, setHomes] = useState<DeclarationRecord[]>([]);
  useEffect(() => { void myDeclarations(sb).then(setHomes); }, [sb]);
  // Retour après rechargement pour autoriser la localisation (iPhone, §66) : la recherche de position reprend tout de suite.
  const [resumed] = useState(() => (!draft && draftKey ? peekResume(draftKey) : null));
  useEffect(() => { if (draftKey) clearResume(draftKey); }, [draftKey]);
  const remoteStart = startRemote && !draft && !resumed;
  const [step, setStep] = useState<Step>(draft ? 'info' : resumed ? 'acquire' : remoteStart ? 'free' : 'guide');
  const [attempt, setAttempt] = useState(0);
  // Tentatives GPS terminées (on les garde toutes : la meilleure est retenue, deux qui s'accordent se confirment).
  const [attempts, setAttempts] = useState<GpsSummary[]>([]);
  const [cause, setCause] = useState<RetryCause | null>(null);
  // Désignation libre : sur place mais GPS écarté (`hors_cercle`), ou pas sur place (`a_distance`, clients seulement).
  const [locatedBy, setLocatedBy] = useState<LocatedBy>(draft?.locatedBy ?? (remoteStart ? 'a_distance' : 'gps'));
  const [freeStart, setFreeStart] = useState<[number, number]>(CONAKRY);
  /**
   * Photo du portail : envoyée DÈS qu'elle est choisie (pas à l'enregistrement), pour que le résultat se voie tout de suite :
   * envoi en cours, envoyée, ou échec avec la raison et un « Réessayer ». Avant, un échec passait inaperçu.
   */
  const [gate, setGate] = useState<{ file?: File; url: string | null; status: 'envoi' | 'ok' | 'erreur'; path?: string; error?: string } | null>(
    draft?.gatePath ? { url: photoUrl?.(draft.gatePath) ?? null, status: 'ok', path: draft.gatePath } : null);
  const sendGate = useCallback((file: File, url: string) => {
    if (!uploadPhoto) return;
    setGate({ file, url, status: 'envoi' });
    uploadPhoto(file)
      .then((path) => setGate((g) => (g && g.url === url ? { ...g, status: 'ok', path } : g)))
      .catch((e: unknown) => setGate((g) => (g && g.url === url ? { ...g, status: 'erreur', error: e instanceof Error ? e.message : 'La photo n’a pas pu être envoyée.' } : g)));
  }, [uploadPhoto]);
  // Sur Android, vider le sélecteur retire l'accès à la photo : on la copie en mémoire d'abord (§61), sinon elle devient illisible.
  const pickGate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target; const f0 = input.files?.[0];
    let f: File | null = null;
    if (f0) { try { f = new File([await f0.arrayBuffer()], f0.name || 'portail.jpg', { type: f0.type || 'image/jpeg' }); } catch { f = null; } }
    input.value = '';
    if (f) sendGate(f, URL.createObjectURL(f));
  };
  useEffect(() => () => { if (gate?.url?.startsWith('blob:')) URL.revokeObjectURL(gate.url); }, [gate]);
  const [gps, setGps] = useState<{ lngLat: [number, number]; accuracy: number } | null>(draft?.gps ?? null);
  const [polygon, setPolygon] = useState<GeoJSON.Polygon | null>(draft?.polygon ?? null);
  const [osmId, setOsmId] = useState<string | null>(draft?.osmId ?? null);
  const [tapPoint, setTapPoint] = useState<[number, number] | null>(draft?.tapPoint ?? null);
  const [certifiedId, setCertifiedId] = useState<string | null>(draft?.certifiedId ?? null);
  const [admin, setAdmin] = useState<AdminAddress>((draft?.admin as AdminAddress | undefined) ?? {});
  const [level, setLevel] = useState<DeclaredLevel>(draft?.level ?? 1);
  // La base n'admet que Domicile, Travail ou Autre (contrainte de `declarations.declared_label`) : une boutique est un lieu de travail.
  const [label, setLabel] = useState(draft?.label ?? (usage === 'boutique' ? 'Travail' : temporary ? 'Autre' : 'Domicile'));
  const [buildingType, setBuildingType] = useState(draft?.buildingType ?? (usage === 'boutique' ? 'C' : 'R'));
  const [floor, setFloor] = useState(draft?.floor ?? '');
  const [door, setDoor] = useState(draft?.door ?? '');
  const [landmark, setLandmark] = useState(draft?.landmark ?? '');
  // Adresse montrée à distance (§69) : numéro d'une personne joignable sur place, pour que le livreur trouve la porte.
  const [contact, setContact] = useState(typeof draft?.extra?.contact === 'string' ? draft.extra.contact : '');
  const needContact = usage === 'client' && locatedBy === 'a_distance';
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [record, setRecord] = useState<DeclarationRecord | null>(null);
  // Étape « infos » : tout ce qui a été repéré et saisi est gardé sur le téléphone, avant d'ouvrir l'appareil photo.
  useEffect(() => {
    if (!draftKey || step !== 'info' || !gps) return;
    writeDraft(draftKey, { gps, polygon, osmId, tapPoint, certifiedId, admin: admin as Record<string, unknown>, level, locatedBy, label, buildingType, floor, door, landmark,
      gatePath: gate?.status === 'ok' ? gate.path ?? null : null, extra: { temporary, contact, remote: startRemote } });
  }, [draftKey, step, gps, polygon, osmId, tapPoint, certifiedId, admin, level, locatedBy, label, buildingType, floor, door, landmark, gate, temporary, contact, startRemote]);
  /** Fermer le parcours efface le brouillon : on ne reprend que ce qui a été interrompu malgré soi. */
  const close = () => { if (draftKey) clearDraft(draftKey); onClose(); };

  const acq = useGpsAcquisition(step === 'acquire', attempt);
  const reset = () => { setPolygon(null); setOsmId(null); setTapPoint(null); setCertifiedId(null); setAdmin({}); };
  /** Fin d'une récupération : la tentative rejoint les précédentes ; un GPS instable renvoie aux consignes renforcées. */
  const startDetection = (s: GpsSummary) => {
    const all = [...attempts, s];
    setAttempts(all);
    const c = combineAttempts(all)!;
    if (c.verdict === 'instable' && all.length < 3) { setCause('instable'); setAttempt((n) => n + 1); setStep('guide'); return; }
    setGps({ lngLat: c.best.position, accuracy: Math.round(c.best.accuracy) });
    setLocatedBy('gps'); reset();
    setStep('detect');
  };
  /** Désignation libre sur la carte. À distance : la carte s'ouvre près de l'appareil si une position grossière est disponible. */
  const startFree = (mode: 'hors_cercle' | 'a_distance') => {
    const best = combineAttempts(attempts)?.best ?? null;
    setLocatedBy(mode); reset();
    setFreeStart(best?.position ?? CONAKRY);
    if (!best && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((p) => setFreeStart([p.coords.longitude, p.coords.latitude]), () => {}, { enableHighAccuracy: false, timeout: 4000, maximumAge: 600000 });
    }
    setStep('free');
  };
  // Ouverture directe sur la carte (« je placerai le point moi-même ») : la carte part de la position approximative du téléphone.
  useEffect(() => { if (remoteStart) startFree('a_distance'); /* une seule fois, au montage */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const anchorOf = (g: GeoJSON.Polygon) => pointOnFeature({ type: 'Feature', properties: {}, geometry: g }).geometry.coordinates as [number, number];
  // Même règle que NavigationX : bâtiment certifié → rattachement demandé à la base ; contour OSM → niveau 2 ; sinon niveau 1.
  const applyDetection = (d: Detection) => {
    if (!gps) return;
    const osmInside = d.examined.filter((c) => c.source === 'osm' && c.contains).sort((x, y) => x.area - y.area)[0];
    const osm = d.chosen?.source === 'osm' ? d.chosen : d.method === 'hailand' ? osmInside : undefined;
    setTapPoint(null);
    setCertifiedId(d.chosen?.source === 'hailand' ? d.chosen.id : null);
    setPolygon(osm?.polygon ?? null);
    setOsmId(osm && !osm.id.startsWith('osm-') ? osm.id : null);
    setLevel(osm ? 2 : 1);
    const a = d.chosen ? anchorOf(d.chosen.polygon) : gps.lngLat;
    void resolveAdminAddress(sb, a[0], a[1]).then(setAdmin);
  };
  const applyPicked = (p: PickedBuilding) => {
    if (locatedBy !== 'gps') {
      // Sans GPS fiable, le point montré tient lieu de position (la base le sait par `located_by`) ; jamais de rattachement certifié.
      const best = locatedBy === 'hors_cercle' ? combineAttempts(attempts)?.best ?? null : null;
      setGps({ lngLat: best?.position ?? p.point, accuracy: best ? Math.round(best.accuracy) : 0 });
    }
    setPolygon(p.polygon); setOsmId(p.osmId); setLevel(p.polygon ? 2 : 1); setTapPoint(p.point); setCertifiedId(locatedBy === 'gps' ? p.certifiedId : null);
    const a = p.polygon ? anchorOf(p.polygon) : p.point;
    void resolveAdminAddress(sb, a[0], a[1]).then(setAdmin);
    setStep('info');
  };
  /** Nouvelle tentative : on repasse par les consignes, adaptées au numéro de l'essai et à la raison. */
  const retry = useCallback((why: RetryCause = 'choix') => { setCause(why); setAttempt((n) => n + 1); setStep('guide'); }, []);

  const submit = async (withDetails: boolean) => {
    if (!gps) return;
    const contactPhone = needContact ? normalizeGnPhone(contact) : null;
    if (needContact && !contactPhone) { setSaveError('Indiquez le numéro guinéen d’une personne qui sera à cette adresse : le livreur l’appellera pour trouver la porte.'); return; }
    setSaving(true); setSaveError('');
    try {
      // La photo du portail est facultative : si son envoi échoue, l'adresse est quand même enregistrée.
      const gatePhotoPath = gate?.status === 'ok' ? gate.path ?? null : null;
      const rec = await (customSubmit ?? ((i: SubmitInput) => submitDeclaration(sb, i)))({
        locatedBy,
        gatePhotoPath,
        ...(temporary ? { temporaryUntil: temporaryUntil() } : {}),
        ...(contactPhone ? { contactPhone } : {}),
        gps: gps.lngLat,
        accuracy: gps.accuracy,
        osmPolygonId: level === 2 ? osmId : null,
        polygon: level === 2 ? polygon : null,
        anchor: tapPoint,
        certifiedBuildingId: certifiedId,
        declared: withDetails ? { label, buildingType, floor: floor.trim(), door: door.trim(), landmark: landmark.trim() } : { label },
      });
      if (draftKey) clearDraft(draftKey);
      setRecord(rec); if (rec.admin.commune_nom || rec.admin.quartier_nom) setAdmin(rec.admin); setStep('done');
    } catch (e) {
      setSaveError(e instanceof DeclarationError || (customSubmit && e instanceof Error) ? e.message : 'L’enregistrement a échoué. Réessayez dans un instant.');
    } finally { setSaving(false); }
  };

  const n = attempt + 1; // numéro de la tentative en cours ou à venir
  // Localisation refusée puis autorisée dans les réglages : sur iPhone, Safari garde le refus tant que la page n'est pas rechargée.
  // On recharge donc la page (la page hôte rouvre le parcours, déjà sur la recherche de position) — sur Android aussi, c'est sans risque.
  const reloadForPermission = () => {
    if (draftKey) markResume(draftKey, { temporary });
    window.location.reload();
  };
  if (step === 'guide') {
    const alternatives = [
      // Après deux essais sans résultat sûr : montrer son bâtiment sans le GPS (toujours sur place).
      ...(attempts.length >= 2 || (n >= 3) ? [{ label: 'Indiquer mon bâtiment sur la carte, sans GPS', onClick: () => startFree('hors_cercle') }] : []),
      // Pas sur place : réservé aux adresses de livraison (une boutique se repère toujours sur place, avant la visite de l'agent).
      ...(usage === 'client' && allowRemote ? [{ label: 'Je ne suis pas sur place', onClick: () => startFree('a_distance') }] : []),
    ];
    return <RegistrationGuide {...guide} guidance={guidanceFor(n, cause)} attempt={n} alternatives={alternatives} onStart={() => setStep('acquire')} onClose={close} onPermissionRetry={draftKey ? reloadForPermission : undefined} />;
  }
  if (step === 'acquire') return <GpsAcquisitionView acq={acq} attempt={n} onContinue={startDetection} onRetry={(why) => { if (acq.help?.problem === 'refuse' && draftKey) { reloadForPermission(); return; } const sm = acq.summary; if (sm) setAttempts((l) => [...l, sm]); retry(why); }} onClose={close} />;
  if (step === 'detect' && gps) {
    return <BuildingScan sb={sb} token={token} position={gps.lngLat} accuracy={gps.accuracy} adminLine={adminLine(admin)} homes={homes}
      onDetected={applyDetection} onConfirm={() => setStep('info')} onPicked={applyPicked} onRetry={() => retry('choix')} onOutside={() => retry('hors_cercle')} onClose={close} onUseExisting={onDone} />;
  }
  if (step === 'free') {
    return <BuildingScan key={`${locatedBy}-${freeStart[0]}-${freeStart[1]}`} sb={sb} token={token} position={freeStart} accuracy={0} adminLine="" homes={homes} free={locatedBy === 'a_distance' ? 'a_distance' : 'hors_cercle'}
      onDetected={() => {}} onConfirm={() => {}} onPicked={applyPicked} onRetry={() => retry('choix')} onClose={close} onUseExisting={onDone} />;
  }

  const head = (n: number) => (
    <div className="flex items-center gap-3.5 px-5 pt-5">
      <button type="button" onClick={close} aria-label="Fermer" className="flex h-11 w-11 items-center justify-center rounded-full bg-card shadow-[0_2px_8px_rgba(0,0,0,0.08)]"><Ico name="x" /></button>
      <div className="flex flex-1 gap-1.5" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <div key={i} className={`h-[5px] flex-1 rounded-full ${i <= n ? 'bg-blue' : 'bg-line'}`} />)}</div>
      <span className="text-[12.5px] font-bold text-muted">Adresse · {n} sur 5</span>
    </div>
  );

  if (step === 'info') {
    return (
      <div className="fixed inset-0 z-[60] mx-auto flex max-w-md flex-col bg-bg font-sans text-ink">
        {head(4)}
        <div className="flex-1 overflow-y-auto px-6 pb-4 pt-6">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-[25px] font-semibold leading-tight tracking-[-0.02em]">{usage === 'boutique' ? 'Aidez les livreurs' : 'Aidez le livreur'}</h1>
            <span className="shrink-0 rounded-md bg-amber-soft px-2 py-1 text-[11px] font-extrabold tracking-wide text-[#7a5500]">FACULTATIF</span>
          </div>
          <p className="mt-2 text-[14px] font-medium leading-relaxed text-muted">Ces informations <b className="text-ink">ne changent pas votre niveau</b>. Elles aident à trouver la bonne porte.</p>
          <p className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-muted"><LevelBadge level={certifiedId ? 3 : level} />{adminLine(admin)}</p>
          {needContact && (
            <label className="mt-5 flex flex-col gap-1.5 rounded-2xl border-[1.5px] border-blue bg-blue-soft p-3.5">
              <span className="text-[15px] font-extrabold text-ink">Une personne sur place</span>
              <span className="text-[13px] font-semibold leading-snug text-blue-ink">Vous n’êtes pas à cette adresse : donnez le numéro de quelqu’un qui y sera (un proche). Le livreur l’appellera pour trouver la porte, et Hailand confirmera l’endroit avant la livraison.</span>
              <input value={contact} onChange={(e) => setContact(e.target.value.slice(0, 20))} inputMode="tel" autoComplete="off" placeholder="Ex. 620 00 00 00" aria-label="Numéro de la personne sur place" className={`${field} mt-1`} />
            </label>
          )}
          {usage === 'client' && !temporary && (
            <>
              <div className="mt-5 text-[12px] font-bold tracking-[0.09em] text-muted">NOM DE L’ADRESSE</div>
              <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Nom de l’adresse">
                {LABELS.map((l) => <button key={l} type="button" role="radio" aria-checked={label === l} onClick={() => setLabel(l)} className={chip(label === l)}>{label === l && <Ico name="check" size={15} stroke={3} />}{l}</button>)}
              </div>
            </>
          )}
          <div className="mt-5 text-[12px] font-bold tracking-[0.09em] text-muted">TYPE DE BÂTIMENT</div>
          <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Type de bâtiment">
            {BUILDING_TYPES.map((t) => <button key={t.code} type="button" role="radio" aria-checked={buildingType === t.code} onClick={() => setBuildingType(t.code)} className={`flex-1 justify-center ${chip(buildingType === t.code)}`}>{t.label}</button>)}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1.5 text-[13px] font-bold text-muted">Étage<input value={floor} onChange={(e) => setFloor(e.target.value.slice(0, 20))} placeholder="Ex. 2e" className={field} /></label>
            <label className="flex flex-col gap-1.5 text-[13px] font-bold text-muted">Porte<input value={door} onChange={(e) => setDoor(e.target.value.slice(0, 20))} placeholder="Ex. B" className={field} /></label>
          </div>
          {uploadPhoto && (
            <div className="mt-4 flex flex-col gap-2.5 rounded-2xl border border-line bg-card p-3">
              <div className="flex items-center gap-3.5">
                <span className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-soft text-blue-ink">
                  {gate?.url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={gate.url} alt="Photo de l’entrée" className={`h-full w-full object-cover ${gate.status === 'envoi' ? 'opacity-50' : ''}`} /> : <Ico name="camera" size={26} />}
                  {gate?.status === 'ok' && <span className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-ok text-white"><Ico name="check" size={14} stroke={3} /></span>}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-extrabold text-ink">{usage === 'boutique' ? 'Photo de la devanture' : 'Photo du portail ou de l’entrée'}</span>
                  <span role="status" className={`text-[13px] font-semibold leading-snug ${gate?.status === 'erreur' ? 'text-[#a3321f]' : gate?.status === 'ok' ? 'text-ok' : 'text-muted'}`}>
                    {!gate ? 'Le livreur la voit en arrivant : il reconnaît l’endroit sans appeler.' : gate.status === 'envoi' ? 'Envoi de la photo…' : gate.status === 'ok' ? 'Photo enregistrée.' : gate.error}
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-ink text-[13px] font-extrabold text-white">
                  <Ico name="camera" size={17} />{gate ? 'Reprendre' : 'Prendre la photo'}
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pickGate} />
                </label>
                {gate?.status === 'erreur' && gate.file
                  ? <button type="button" onClick={() => gate.file && sendGate(gate.file, gate.url ?? '')} className="flex h-11 items-center justify-center rounded-xl border border-line text-[13px] font-extrabold">Réessayer l’envoi</button>
                  : <label className="flex h-11 cursor-pointer items-center justify-center rounded-xl border border-line text-[13px] font-extrabold">Galerie<input type="file" accept="image/*" className="sr-only" onChange={pickGate} /></label>}
              </div>
            </div>
          )}
          <label className="mt-2.5 flex flex-col gap-1.5 text-[13px] font-bold text-muted">Repère<input value={landmark} onChange={(e) => setLandmark(e.target.value.slice(0, 120))} placeholder="Ex. portail bleu, en face de la pharmacie" className={field} /></label>
        </div>
        {saveError && <p role="alert" className="px-6 pb-3 text-center text-[14px] font-bold text-[#a3321f]">{saveError}</p>}
        <div className="flex gap-2.5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => submit(false)} disabled={saving || gate?.status === 'envoi'} className="flex h-[56px] w-[100px] shrink-0 items-center justify-center text-[15px] font-bold text-muted">Passer</button>
          <button type="button" onClick={() => submit(true)} disabled={saving || gate?.status === 'envoi'} className="flex h-[56px] flex-1 items-center justify-center rounded-[18px] bg-blue text-[16px] font-bold text-white disabled:opacity-50">{saving ? 'Enregistrement…' : gate?.status === 'envoi' ? 'Envoi de la photo…' : 'Enregistrer l’adresse'}</button>
        </div>
      </div>
    );
  }

  // Adresse prête (§68, lot B) : quartier, Hailand Code, vue satellite du bâtiment, photo de l'entrée, ce que le code permet ensuite.
  const lv = record ? effectiveLevelOf(record) : level;
  const place = [admin.quartier_nom, admin.commune_nom, admin.prefecture_nom].filter(Boolean).join(' · ');
  const snapPoint = record ? (record.polygon ? anchorOf(record.polygon) : tapPoint ?? record.gps) : null;
  const snap = snapPoint ? satelliteSnapshotUrl(token, snapPoint, record?.polygon ?? polygon) : null;
  const share = record ? hailandCodeShareText(record.hailandCode, place) : '';
  const partager = async () => {
    try { if (navigator.share) { await navigator.share({ text: share }); return; } } catch { return; /* partage annulé */ }
    window.open(`https://wa.me/?text=${encodeURIComponent(share)}`, '_blank', 'noopener');
  };
  return (
    <div className="fixed inset-0 z-[60] mx-auto flex max-w-md flex-col bg-bg font-sans text-ink">
      {head(5)}
      <div className="flex flex-1 flex-col overflow-y-auto px-6 pb-4 pt-5">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok"><Ico name="check" size={28} stroke={3} /></span>
          <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em]">{usage === 'boutique' ? 'L’adresse de la boutique est prête' : temporary ? 'Adresse temporaire prête' : 'Votre adresse est prête'}</h1>
        </div>
        {snap && (
          <div className="relative mt-4 overflow-hidden rounded-[20px] bg-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={snap} alt="Vue satellite du bâtiment" className="aspect-[15/8] w-full object-cover" />
            {gate?.url && gate.status === 'ok' && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={gate.url} alt="Photo de l’entrée" className="absolute bottom-2.5 right-2.5 h-[74px] w-[74px] rounded-xl border-[3px] border-white object-cover shadow-[0_4px_12px_rgba(0,0,0,0.3)]" />
            )}
          </div>
        )}
        <div className="mt-4 flex flex-col items-center gap-1.5 rounded-[20px] bg-card px-4 py-4 text-center">
          <span className="text-[11.5px] font-extrabold tracking-[0.08em] text-muted">VOTRE HAILAND CODE</span>
          <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-3.5 font-mono text-[17px] font-bold tracking-wide text-white"><span className="text-lime">#</span>{record?.hailandCode}</span>
          <p className="text-[14px] font-semibold text-muted">{place}</p>
          <LevelBadge level={lv} text={lv === 3 ? 'Niveau 3 · bâtiment certifié' : lv === 2 ? 'Niveau 2 · bâtiment repéré' : 'Niveau 1 · zone'} />
        </div>
        {usage === 'client' && !temporary && (
          <p className="mt-3 text-[14px] font-medium leading-snug text-muted">Ce code est votre adresse : il sert à <b className="text-ink">toutes vos prochaines commandes</b>, sans refaire ce repérage. Le livreur de la Flotte Hailand est guidé jusqu’à cette porte ; à son premier passage, il complète ce qui manque.</p>
        )}
        {temporary && (
          <p className="mt-3 w-full rounded-2xl bg-blue-soft px-4 py-3 text-left text-[13px] font-semibold leading-snug text-blue-ink">Ce n’est pas votre domicile : cette adresse sert aux livraisons ici pendant {TEMPORARY_DAYS} jours, puis elle n’est plus proposée.</p>
        )}
        {record && record.locatedBy !== 'gps' && (
          <p className="mt-3 w-full rounded-2xl bg-amber-soft px-4 py-3 text-left text-[13px] font-semibold leading-snug text-[#6b5317]">Adresse montrée sur la carte, sans mesure GPS : le livreur confirmera l’endroit exact à la première livraison.</p>
        )}
        {usage === 'client' && record && (
          <button type="button" onClick={partager} className="mt-3 flex h-11 items-center justify-center gap-2 self-start rounded-full border border-line bg-card px-4 text-[13.5px] font-extrabold">Partager mon Hailand Code</button>
        )}
        {done.note && <div className="mt-4 w-full text-left">{done.note}</div>}
      </div>
      <div className="px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => record && onDone(record)} className="flex h-[58px] w-full items-center justify-center rounded-[18px] bg-blue text-[16.5px] font-bold text-white">{done.cta}</button>
      </div>
    </div>
  );
};
