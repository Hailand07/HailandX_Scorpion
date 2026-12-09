'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  appartsAuNiveau, clientTexte, COTES, numeroPorte, porteDeAppt, COULEURS, courProposee, erreursFiche, logements, nettoyerFiche, niveaux, niveauTexte, nouveauBatiment, resumeBatiment, USAGES,
  type BatimentLieu, type CouleurPortail, type FicheLieu, type GenreLieu, type LngLat,
} from '@hailandx/kit';
import { uploadProof } from '@/lib/proof';
import { CameraPhoto } from '@/components/CameraPhoto';
import { Ico } from '@/components/Icons';

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
const NOMS = ['Domicile', 'Travail', 'Autre'] as const;
type Etape = 'accord' | 'genre' | 'carte' | 'fiches' | 'entree' | 'envoi';
type Outil = 'batiment' | 'cour' | 'portail';
const ETAPES: Etape[] = ['genre', 'carte', 'fiches', 'entree', 'envoi'];

const cta = 'flex h-[54px] w-full shrink-0 items-center justify-center gap-2.5 rounded-[18px] bg-lime text-[16px] font-extrabold text-ink disabled:opacity-40';
const ghost = 'flex h-[50px] w-full shrink-0 items-center justify-center gap-2.5 rounded-[18px] border border-night-line bg-night text-[14.5px] font-extrabold disabled:opacity-40';
const puce = (on: boolean) => `h-10 rounded-[13px] border px-3 text-[13.5px] font-extrabold ${on ? 'border-lime bg-lime text-ink' : 'border-night-line bg-night'}`;

/**
 * Relevé du lieu par le livreur (HAILANDX.md §108, plan validé par le fondateur le 2026-12-09) — après la remise, si le client
 * l'accepte. Une seule question décide du parcours (bâtiment seul · cour · grand immeuble) ; sur la vue du ciel, le livreur touche
 * chaque bâtiment (pastilles 1, 2, 3… ; contour repris de la carte quand elle le connaît), la cour est proposée autour et se corrige,
 * le portail est posé à sa position ; puis une petite fiche par pastille, l'entrée (photo, couleur, repère) et l'envoi à HailandMap.
 */
export function ReleveLieu({ sb, courierId, parcelId, position, onFin }: {
  sb: SupabaseClient; courierId: string; parcelId: string; position: LngLat | null; onFin: (resultat: 'ok' | 'plus_tard') => void;
}) {
  const [etape, setEtape] = useState<Etape>('accord');
  const [genre, setGenre] = useState<GenreLieu | null>(null);
  const [bats, setBats] = useState<BatimentLieu[]>([]);
  const [cour, setCour] = useState<LngLat[] | null>(null);
  const [courManuelle, setCourManuelle] = useState(false);
  const [portail, setPortail] = useState<LngLat | null>(position);
  const [outil, setOutil] = useState<Outil>('batiment');
  const [actif, setActif] = useState(0);
  const [couleur, setCouleur] = useState<CouleurPortail | null>(null);
  const [repere, setRepere] = useState('');
  const [nom, setNom] = useState<(typeof NOMS)[number] | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);
  const [envoi, setEnvoi] = useState<'non' | 'encours' | 'attente' | 'ok'>('non');
  const [erreur, setErreur] = useState<string | null>(null);

  // La cour est proposée automatiquement autour des bâtiments touchés, tant que le livreur ne l'a pas tracée lui-même.
  useEffect(() => { if (genre === 'cour' && !courManuelle) setCour(courProposee(bats)); }, [bats, genre, courManuelle]);

  const fiche: FicheLieu = useMemo(() => nettoyerFiche({ v: 1, genre: genre ?? 'batiment', cour, portail, couleur, batiments: bats }), [genre, cour, portail, couleur, bats]);
  const erreurs = useMemo(() => (genre ? erreursFiche(fiche) : []), [genre, fiche]);
  const toucher = (at: LngLat, contour: LngLat[] | null) => {
    if (outil === 'portail') { setPortail(at); return; }
    if (outil === 'cour') { setCourManuelle(true); setCour((c) => { const pts = c && courManuelle ? c.slice(0, -1) : []; const n = [...pts, at]; return [...n, n[0]!]; }); return; }
    // Bâtiment déjà touché : on ouvre sa fiche ; sinon nouvelle pastille (un seul bâtiment hors « cour »).
    const deja = bats.findIndex((b) => (contour && b.contour && JSON.stringify(b.contour[0]) === JSON.stringify(contour[0])) || Math.hypot((b.at[0] - at[0]) * 110_000, (b.at[1] - at[1]) * 110_000) < 3);
    if (deja >= 0) { setActif(deja); return; }
    setBats((l) => {
      if (genre !== 'cour') return [nouveauBatiment(at, contour, undefined, 1)];
      const n = nouveauBatiment(at, contour, l[l.length - 1], l.length + 1);
      setActif(l.length);
      return [...l, n];
    });
  };
  const maj = (i: number, p: Partial<BatimentLieu>) => setBats((l) => l.map((b, k) => {
    if (p.client && k !== i) return { ...b, client: null }; // le client n'habite que dans un bâtiment
    if (k !== i) return b;
    const n = { ...b, ...p };
    if (n.client && !niveaux(n.etages).includes(n.client.niveau)) n.client = { ...n.client, niveau: niveaux(n.etages).at(-1)! };
    if (n.occupation === 'logements' && !n.apparts) n.apparts = 2;
    return n;
  }));

  async function envoyer() {
    if (!photo || !nom || !genre) return;
    setEnvoi('encours'); setErreur(null);
    try {
      const chemin = await uploadProof(sb, courierId, parcelId, photo, 'lieu-');
      const r = await sb.rpc('fn_releve_lieu', { p_parcel: parcelId, p_photo: chemin, p_label: nom, p_repere: repere.trim() || null, p_fiche: fiche });
      if (r.error) throw new Error(r.error.message);
      setEnvoi('ok');
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      // Pas de réseau : on garde tout et l'envoi repart dès que le téléphone retrouve le réseau (écran ouvert).
      if (!navigator.onLine || /fetch|network|connexion|Failed/i.test(m)) { setEnvoi('attente'); return; }
      setEnvoi('non'); setErreur(m.replace(/^.*?: /, ''));
    }
  }
  useEffect(() => {
    if (envoi !== 'attente') return;
    const repartir = () => void envoyer();
    window.addEventListener('online', repartir);
    const t = setInterval(() => { if (navigator.onLine) void envoyer(); }, 15_000);
    return () => { window.removeEventListener('online', repartir); clearInterval(t); };
  }, [envoi]); // eslint-disable-line react-hooks/exhaustive-deps

  const i = ETAPES.indexOf(etape);
  const titre = (t: string, sous?: string) => (
    <div className="flex flex-col gap-1">
      {i >= 0 && <span className="text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-lime">{etape === 'envoi' ? 'Envoi' : i < 3 ? 'Le lieu' : 'L’entrée'} · {Math.min(i + 1, 4)} sur 4</span>}
      <h2 className="font-display text-[22px] font-semibold leading-tight">{t}</h2>
      {sous && <p className="text-[13.5px] font-semibold leading-snug text-night-muted">{sous}</p>}
    </div>
  );
  const retour = i > 0 ? () => setEtape(ETAPES[i - 1]!) : etape === 'genre' ? () => setEtape('accord') : null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Enregistrer ce lieu" className="fixed inset-0 z-[70] flex flex-col bg-night">
      <div className="flex items-center justify-between px-3.5 pt-[max(12px,env(safe-area-inset-top))]">
        {retour && envoi !== 'ok' ? <button type="button" onClick={retour} aria-label="Étape précédente" className="flex h-11 w-11 items-center justify-center rounded-2xl border border-night-line">{Ico.back()}</button> : <span />}
        {envoi !== 'ok' && <button type="button" onClick={() => onFin('plus_tard')} className="h-11 rounded-2xl px-3 text-[13px] font-bold text-night-muted">Plus tard</button>}
      </div>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 overflow-y-auto px-[18px] pb-[max(18px,env(safe-area-inset-bottom))] pt-2">
        {etape === 'accord' && (<>
          <div className="flex flex-col gap-1"><span className="text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-lime">Colis remis ✓</span><h2 className="font-display text-[24px] font-semibold">Enregistrer ce lieu ?</h2>
            <p className="text-[14px] font-semibold leading-snug text-night-muted">Une minute avec le client. La prochaine fois, n’importe quel livreur Hailand trouvera la porte sans appeler.</p></div>
          <p className="rounded-[18px] border border-night-line bg-night-card px-3.5 py-3 text-[14px] font-bold leading-snug"><span className="mb-1 block text-[12px] text-night-muted">À dire au client</span>« Je peux enregistrer votre entrée ? Je prends une photo du portail et je vous pose quelques questions. »</p>
          <span className="flex-1" />
          <button type="button" onClick={() => setEtape('genre')} className={cta}>Le client accepte · commencer</button>
          <button type="button" onClick={() => onFin('plus_tard')} className={ghost}>Pas maintenant</button>
        </>)}

        {etape === 'genre' && (<>
          {titre('Qu’est-ce que c’est ?', 'Regardez, et demandez au client si vous hésitez.')}
          {([['batiment', 'Un bâtiment seul', 'Maison, immeuble, boutique… donnant sur la rue'], ['cour', 'Une cour (concession)', 'Un mur ou une clôture, un portail, un ou plusieurs bâtiments dedans'], ['immeuble', 'Un grand immeuble', 'Plusieurs étages et beaucoup de logements']] as const).map(([id, t, s]) => (
            <button key={id} type="button" onClick={() => { setGenre(id); setBats((l) => (id === 'cour' ? l : l.slice(0, 1)).map((b) => (id === 'immeuble' ? { ...b, occupation: 'logements', apparts: b.apparts ?? 2 } : b))); }} aria-pressed={genre === id}
              className={`flex flex-col gap-1 rounded-[20px] border bg-night-card px-4 py-3.5 text-left ${genre === id ? 'border-lime shadow-[inset_0_0_0_1px_#c8f25a]' : 'border-night-line'}`}>
              <span className="text-[16px] font-extrabold">{t}</span><span className="text-[13px] font-semibold text-night-muted">{s}</span>
            </button>
          ))}
          <span className="flex-1" />
          <button type="button" disabled={!genre} onClick={() => setEtape('carte')} className={cta}>Suivant</button>
        </>)}

        {etape === 'carte' && genre && (<>
          {titre(genre === 'cour' ? 'Touchez chaque bâtiment de la cour' : 'Touchez le bâtiment',
            genre === 'cour' ? 'Le contour se pose tout seul quand la carte le connaît. La cour (orange) est proposée autour ; le portail est à votre position.' : 'Puis placez la porte d’entrée si elle n’est pas à votre position.')}
          <CarteReleve centre={portail ?? position} bats={bats} cour={genre === 'cour' ? cour : null} portail={portail} actif={actif} onToucher={toucher} />
          <div role="toolbar" aria-label="Outils" className="grid grid-cols-4 gap-2">
            <button type="button" onClick={() => setOutil('batiment')} className={puce(outil === 'batiment')}>Bâtiment</button>
            <button type="button" disabled={genre !== 'cour'} onClick={() => { setOutil('cour'); }} className={`${puce(outil === 'cour')} disabled:opacity-30`}>Cour</button>
            <button type="button" onClick={() => setOutil('portail')} className={puce(outil === 'portail')}>{genre === 'cour' ? 'Portail' : 'Entrée'}</button>
            <button type="button" aria-label="Annuler le dernier" onClick={() => { if (outil === 'cour') { setCourManuelle(false); } else setBats((l) => l.slice(0, -1)); }} className={puce(false)}>↶</button>
          </div>
          {outil === 'cour' && <p className="text-[12.5px] font-semibold text-night-muted">Touchez les coins du mur, un par un. « ↶ » revient à la cour proposée.</p>}
          {outil === 'portail' && <p className="text-[12.5px] font-semibold text-night-muted">Touchez l’endroit exact du portail ou de la porte d’entrée.</p>}
          <button type="button" disabled={!bats.length} onClick={() => { setActif(0); setEtape('fiches'); }} className={cta}>{bats.length ? `${bats.length} bâtiment${bats.length > 1 ? 's' : ''} · Suivant` : 'Touchez un bâtiment'}</button>
        </>)}

        {etape === 'fiches' && bats[actif] && (() => {
          const b = bats[actif]!; const nv = niveaux(b.etages);
          return (<>
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-[21px] font-semibold"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-lime text-[15px] font-extrabold text-ink">{b.n}</span>Bâtiment n° {b.n}</h2>
              {actif > 0 && <button type="button" onClick={() => maj(actif, { ...bats[actif - 1]!, n: b.n, at: b.at, contour: b.contour, client: b.client })} className="h-9 rounded-xl border border-night-line px-3 text-[12.5px] font-extrabold">Comme le n° {actif}</button>}
            </div>
            {bats.length > 1 && <div className="flex gap-1.5">{bats.map((x, k) => <button key={x.n} type="button" onClick={() => setActif(k)} aria-label={`Bâtiment ${x.n}`} className={`h-8 w-8 rounded-full text-[13px] font-extrabold ${k === actif ? 'bg-lime text-ink' : 'border border-night-line'}`}>{x.n}</button>)}</div>}
            <Q titre="À quoi sert-il ?"><div className="flex flex-wrap gap-1.5">{USAGES.map((u) => <button key={u.id} type="button" onClick={() => maj(actif, { usage: u.id })} className={puce(b.usage === u.id)}>{u.nom}</button>)}</div></Q>
            {genre !== 'immeuble' && <Q titre="Qui l’occupe ?"><div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => maj(actif, { occupation: 'famille', apparts: null, parNiveau: null })} className={puce(b.occupation === 'famille')}>{b.usage === 'commerce' || b.usage === 'bureau' ? 'Un seul occupant' : 'Une famille'}</button>
              <button type="button" onClick={() => maj(actif, { occupation: 'logements' })} className={puce(b.occupation === 'logements')}>{b.usage === 'commerce' ? 'Plusieurs boutiques' : 'Logements séparés'}</button></div></Q>}
            <div className="grid grid-cols-2 gap-2">
              <Q titre="Étages (hors RDC)"><Compteur valeur={b.etages} min={0} max={60} onChange={(v) => maj(actif, { etages: v })} /></Q>
              {b.occupation === 'logements' && <Q titre="Appart. par étage"><Compteur valeur={b.apparts ?? 2} min={1} max={50} onChange={(v) => maj(actif, { apparts: v, parNiveau: null })} /></Q>}
            </div>
            {b.occupation === 'logements' && <p className="-mt-1 text-[12.5px] font-semibold text-night-muted">{logements(b)} logement{logements(b) > 1 ? 's' : ''} : {nv.map((x) => niveauTexte(x)).join(', ')}</p>}
            <button type="button" role="switch" aria-checked={!!b.client} onClick={() => maj(actif, { client: b.client ? null : { niveau: nv.length > 1 && b.occupation === 'logements' ? nv[1]! : 'RDC', porte: 'droite' } })}
              className={`flex items-center justify-between rounded-[15px] border px-3.5 py-2.5 text-[14px] font-extrabold ${b.client ? 'border-lime' : 'border-night-line'}`}>
              Le client habite ici <span className={`relative h-6 w-10 rounded-full ${b.client ? 'bg-lime' : 'bg-night-line'}`}><span className={`absolute top-[3px] h-[18px] w-[18px] rounded-full ${b.client ? 'right-[3px] bg-ink' : 'left-[3px] bg-night-muted'}`} /></span>
            </button>
            {b.client && (() => {
              // §110 : au-delà de 3 appartements à son étage, on demande sa porte selon la Règle d'Or (de droite à gauche, face au palier).
              const n = appartsAuNiveau(b, b.client.niveau), parNumero = n > 3;
              const niveau = (x: string) => { const m = appartsAuNiveau(b, x); return { ...b.client!, niveau: x, appt: m > 3 ? Math.min(b.client!.appt ?? 1, m) : null }; };
              return <Q titre={parNumero ? 'Son étage et sa porte (numérotées de droite à gauche, face au palier)' : 'Son étage et sa porte (vue de face)'}><div className="flex flex-wrap gap-1.5">
                {nv.map((x) => <button key={x} type="button" onClick={() => maj(actif, { client: niveau(x) })} className={puce(b.client!.niveau === x)}>{niveauTexte(x).replace(' étage', '')}</button>)}
                <span className="w-2" />
                {parNumero
                  ? Array.from({ length: n }, (_, i) => i + 1).map((k) => <button key={k} type="button" aria-label={`Porte ${numeroPorte(b.client!.niveau, k)}`} onClick={() => maj(actif, { client: { ...b.client!, appt: k, porte: porteDeAppt(k, n) } })} className={puce((b.client!.appt ?? 0) === k)}>{numeroPorte(b.client!.niveau, k)}</button>)
                  : COTES.map((c) => <button key={c.id} type="button" onClick={() => maj(actif, { client: { ...b.client!, porte: c.id, appt: null } })} className={puce(b.client!.porte === c.id)}>{c.nom}</button>)}
              </div></Q>;
            })()}
            <span className="flex-1" />
            {actif < bats.length - 1
              ? <button type="button" onClick={() => setActif(actif + 1)} className={cta}>Bâtiment n° {actif + 2}</button>
              : <button type="button" disabled={erreurs.length > 0} onClick={() => setEtape('entree')} className={cta}>{erreurs[0] ?? 'Suivant : l’entrée'}</button>}
          </>);
        })()}

        {etape === 'entree' && (<>
          {titre(genre === 'cour' ? 'Le portail de la cour' : 'L’entrée')}
          {/* §111 : photo prise dans Flotte (l'application d'appareil photo faisait recharger la page). */}
          <button type="button" onClick={() => setCamera(true)} className={`flex h-36 shrink-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[18px] border-[1.5px] border-dashed text-[13.5px] font-bold ${photo ? 'border-lime' : 'border-night-line text-night-muted'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photoUrl ? <img src={photoUrl} alt="Photo du portail" className="h-full w-full object-cover" /> : <>{Ico.camera(30)}Photographier {genre === 'cour' ? 'le portail' : 'l’entrée'} (obligatoire)<span className="text-[12px] font-semibold">L’appareil photo s’ouvre, pas la galerie</span></>}
          </button>
          {camera && <CameraPhoto titre={genre === 'cour' ? 'Photo du portail' : 'Photo de l’entrée'} onFermer={() => setCamera(false)} onPhoto={(f) => { setCamera(false); setPhoto(f); setPhotoUrl((u) => { if (u) URL.revokeObjectURL(u); return URL.createObjectURL(f); }); }} />}
          <Q titre={`Couleur ${genre === 'cour' ? 'du portail' : 'de la porte'}`}><div role="radiogroup" className="flex flex-wrap gap-2">{COULEURS.map((c) => <button key={c.id} type="button" role="radio" aria-checked={couleur === c.id} aria-label={c.nom} onClick={() => setCouleur(c.id)} className={`h-9 w-9 rounded-[11px] border-2 border-white/15 ${couleur === c.id ? 'outline outline-[3px] outline-offset-2 outline-lime' : ''}`} style={{ background: c.hex }} />)}</div></Q>
          <Q titre="Repère (demandé au client)"><input value={repere} onChange={(e) => setRepere(e.target.value.slice(0, 200))} placeholder="Après la pharmacie, 2ᵉ portail à gauche…" aria-label="Repère" className="h-12 w-full rounded-[15px] border border-night-line bg-night px-3.5 text-[14px] font-semibold outline-none focus:border-lime" /></Q>
          <Q titre="Nom pour le client"><div className="flex gap-1.5">{NOMS.map((n) => <button key={n} type="button" onClick={() => setNom(n)} className={puce(nom === n)}>{n}</button>)}</div></Q>
          <span className="flex-1" />
          <button type="button" disabled={!photo || !nom} onClick={() => setEtape('envoi')} className={cta}>{!photo ? 'Prenez la photo' : !nom ? 'Choisissez le nom' : 'Suivant'}</button>
        </>)}

        {etape === 'envoi' && (<>
          {envoi === 'ok' ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-lime text-ink">{Ico.check(40)}</span>
              <h2 className="font-display text-[24px] font-semibold">Lieu envoyé à HailandMap</h2>
              <p className="text-[14px] font-semibold text-night-muted">Il sera vérifié, puis le client sera prévenu. Merci !</p>
              <button type="button" onClick={() => onFin('ok')} className={cta}>Terminer</button>
            </div>
          ) : (<>
            {titre('Tout est prêt')}
            {genre === 'cour' && <Ligne lettre="C" ambre texte={`Cour${couleur ? ` · portail ${COULEURS.find((c) => c.id === couleur)!.nom.toLowerCase()}` : ''}`} sous={repere || undefined} />}
            {bats.map((b) => <Ligne key={b.n} lettre={String(b.n)} texte={resumeBatiment(b)} sous={b.client ? `Le client : ${clientTexte(b.client)}` : undefined} fort={!!b.client} />)}
            <Ligne lettre="📷" texte={`Photo ${genre === 'cour' ? 'du portail' : 'de l’entrée'} · ${nom}`} />
            {erreur && <p role="alert" className="rounded-2xl bg-[#3a1a1a] px-3.5 py-3 text-[13px] font-bold text-[#ffd9d2]">{erreur}</p>}
            {envoi === 'attente' && <p role="status" className="rounded-2xl bg-[#3a2f12] px-3.5 py-3 text-[13px] font-bold text-amber">Pas de réseau : gardez cet écran ouvert, l’envoi repart tout seul dès que le réseau revient.</p>}
            <span className="flex-1" />
            <p className="text-center text-[12.5px] font-semibold text-night-muted">Vérifié ensuite par HailandMap. Le client sera prévenu quand son adresse sera certifiée.</p>
            <button type="button" disabled={envoi === 'encours' || envoi === 'attente' || erreurs.length > 0} onClick={() => void envoyer()} className={cta}>{envoi === 'encours' ? 'Envoi…' : 'Envoyer à HailandMap'}</button>
          </>)}
        </>)}
      </div>
    </div>
  );
}

function Q({ titre, children }: { titre: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-1.5"><span className="text-[13px] font-bold text-night-muted">{titre}</span>{children}</div>;
}
function Compteur({ valeur, min, max, onChange }: { valeur: number; min: number; max: number; onChange: (v: number) => void }) {
  const b = 'flex h-9 w-9 items-center justify-center rounded-[11px] border border-night-line bg-night text-[19px] font-bold disabled:opacity-30';
  return (
    <div className="flex items-center justify-between rounded-[14px] border border-night-line px-2 py-1.5">
      <button type="button" aria-label="Retirer un" disabled={valeur <= min} onClick={() => onChange(valeur - 1)} className={b}>−</button>
      <span className="font-display text-[20px] font-semibold">{valeur}</span>
      <button type="button" aria-label="Ajouter un" disabled={valeur >= max} onClick={() => onChange(valeur + 1)} className={b}>+</button>
    </div>
  );
}
function Ligne({ lettre, texte, sous, ambre, fort }: { lettre: string; texte: string; sous?: string; ambre?: boolean; fort?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-[15px] border bg-night-card px-3.5 py-2.5 ${fort ? 'border-lime' : 'border-night-line'}`}>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold text-ink ${ambre ? 'bg-[#ffb547]' : 'bg-lime'}`}>{lettre}</span>
      <span className="flex min-w-0 flex-col text-[13.5px] font-bold">{texte}{sous && <span className={`text-[12.5px] ${fort ? 'text-lime' : 'text-night-muted'}`}>{sous}</span>}</span>
    </div>
  );
}

/**
 * Vue du ciel du relevé : satellite Mapbox, bâtiments de la carte (couche invisible) pour reprendre leur contour au toucher,
 * pastilles numérotées, cour en pointillé orange, portail.
 */
function CarteReleve({ centre, bats, cour, portail, actif, onToucher }: {
  centre: LngLat | null; bats: BatimentLieu[]; cour: LngLat[] | null; portail: LngLat | null; actif: number; onToucher: (at: LngLat, contour: LngLat[] | null) => void;
}) {
  const boite = useRef<HTMLDivElement>(null);
  const carte = useRef<import('mapbox-gl').Map | null>(null);
  const mb = useRef<typeof import('mapbox-gl').default | null>(null);
  const reperes = useRef<import('mapbox-gl').Marker[]>([]);
  const toucher = useRef(onToucher); toucher.current = onToucher;
  const [prete, setPrete] = useState(false);
  const vide: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

  useEffect(() => {
    if (!TOKEN || !boite.current) return;
    let annule = false;
    (async () => {
      const m = (await import('mapbox-gl')).default;
      await import('mapbox-gl/dist/mapbox-gl.css');
      if (annule || !boite.current) return;
      m.accessToken = TOKEN; mb.current = m;
      const c = new m.Map({ container: boite.current, style: 'mapbox://styles/mapbox/satellite-streets-v12', center: centre ?? [-13.6773, 9.537], zoom: 19, attributionControl: false, pitchWithRotate: false, dragRotate: false });
      c.addControl(new m.AttributionControl({ compact: true }), 'bottom-left');
      c.on('load', () => {
        c.addSource('rues-hx', { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' });
        c.addLayer({ id: 'cible', type: 'fill', source: 'rues-hx', 'source-layer': 'building', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.04 } });
        c.addLayer({ id: 'cible-bord', type: 'line', source: 'rues-hx', 'source-layer': 'building', paint: { 'line-color': '#ffffff', 'line-width': 0.8, 'line-opacity': 0.35 } });
        c.addSource('releve-cour', { type: 'geojson', data: vide });
        c.addLayer({ id: 'releve-cour', type: 'line', source: 'releve-cour', paint: { 'line-color': '#ffb547', 'line-width': 3, 'line-dasharray': [2, 1.4] } });
        c.addSource('releve-bats', { type: 'geojson', data: vide });
        c.addLayer({ id: 'releve-bats', type: 'fill', source: 'releve-bats', paint: { 'fill-color': '#c8f25a', 'fill-opacity': ['case', ['get', 'actif'], 0.45, 0.28] } });
        c.addLayer({ id: 'releve-bats-bord', type: 'line', source: 'releve-bats', paint: { 'line-color': '#c8f25a', 'line-width': 3 } });
        c.on('click', (e) => {
          const f = c.queryRenderedFeatures(e.point, { layers: ['cible'] })[0];
          const g = f?.geometry;
          const anneau = g?.type === 'Polygon' ? (g.coordinates[0] as LngLat[]) : g?.type === 'MultiPolygon' ? (g.coordinates[0]![0] as LngLat[]) : null;
          toucher.current([e.lngLat.lng, e.lngLat.lat], anneau && anneau.length >= 4 ? anneau : null);
        });
        setPrete(true);
      });
      carte.current = c;
    })().catch(() => undefined);
    return () => { annule = true; carte.current?.remove(); carte.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = carte.current, m = mb.current; if (!c || !m || !prete) return;
    (c.getSource('releve-cour') as import('mapbox-gl').GeoJSONSource).setData(cour && cour.length >= 3 ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: cour } } : vide);
    (c.getSource('releve-bats') as import('mapbox-gl').GeoJSONSource).setData({ type: 'FeatureCollection', features: bats.filter((b) => b.contour).map((b, k) => ({ type: 'Feature', properties: { actif: k === actif }, geometry: { type: 'Polygon', coordinates: [b.contour!] } })) });
    reperes.current.forEach((r) => r.remove());
    const pastille = (texte: string, fond: string, taille = 30) => { const el = document.createElement('div'); el.style.cssText = `width:${taille}px;height:${taille}px;border-radius:50%;background:${fond};color:#12141c;font:800 14px Manrope,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.5);border:2px solid #12141c;pointer-events:none`; el.textContent = texte; return el; };
    reperes.current = [
      ...bats.map((b) => new m.Marker({ element: pastille(String(b.n), '#c8f25a') }).setLngLat(b.at).addTo(c)),
      ...(portail ? [new m.Marker({ element: pastille('⇥', '#ffffff', 26) }).setLngLat(portail).addTo(c)] : []),
    ];
  }, [bats, cour, portail, actif, prete]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!TOKEN) return <p className="rounded-2xl bg-night-card px-4 py-3 text-[13px] font-semibold text-night-muted">Carte indisponible : le lieu ne peut pas être relevé ici.</p>;
  return <div ref={boite} className="h-[46dvh] min-h-[260px] w-full shrink-0 overflow-hidden rounded-[20px] bg-night-card" />;
}
