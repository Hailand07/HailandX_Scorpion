'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { CarteConsole } from '@/components/CarteConsole';
import { batimentsCarte, COULEUR, couchesCarte, perdu, type CarteDirect, type Couches, type Domicile } from '@/lib/carte';

const STATUT: Record<string, string> = { attente_vendeur: 'attend la boutique', prepare: 'prêt', mission_proposee: 'proposé aux livreurs', accepte: 'livreur en route vers la boutique', retire: 'en route vers le client' };
const depuis = (iso: string | null) => { if (!iso) return 'jamais vu'; const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : `il y a ${Math.round(m / 60)} h`; };

/** Carte en direct (lot C11, `HAILANDX.md` §104.4) : livreurs, missions, boutiques et, sur demande, domiciles des clients. Actualisée toutes les 20 s. */
export default function CartePage() {
  const { sb } = useConsole();
  const [c, setC] = useState<CarteDirect | null>(null);
  const [erreur, setErreur] = useState(false);
  const [dom, setDom] = useState<Domicile[] | null>(null);
  const [voir, setVoir] = useState<Couches>({ livreurs: true, missions: true, boutiques: true, domiciles: false });
  const [seul, setSeul] = useState<string | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [cadre, setCadre] = useState('debut');
  const lire = useCallback(async () => { const { data, error } = await sb.rpc('fn_console_carte'); setErreur(Boolean(error)); if (!error) setC(data as CarteDirect); }, [sb]);
  useEffect(() => { void lire(); const t = setInterval(() => { if (document.visibilityState === 'visible') void lire(); }, 20_000); return () => clearInterval(t); }, [lire]);
  useEffect(() => { if (c && cadre === 'debut') setCadre('pret'); }, [c, cadre]);
  const domiciles = async () => {
    if (voir.domiciles) { setVoir({ ...voir, domiciles: false }); return; }
    // Chaque affichage des domiciles est noté au journal de la Console (fn_console_carte_domiciles).
    const { data, error } = await sb.rpc('fn_console_carte_domiciles'); if (error) { setErreur(true); return; }
    setDom(data as Domicile[]); setVoir({ ...voir, domiciles: true });
  };
  const { points, traces } = useMemo(() => couchesCarte(c, dom, voir, seul), [c, dom, voir, seul]);
  // §107 : bâtiments de retrait, de dépôt et des boutiques en 3D ; le colis ou la boutique choisis portent leur étiquette.
  const batiments = useMemo(() => batimentsCarte(c, voir, seul, choisi), [c, voir, seul, choisi]);
  const [type, id] = choisi ? [choisi.slice(0, 1), choisi.slice(2)] : ['', ''];
  const livreur = type === 'l' ? c?.livreurs.find((x) => x.id === id) : null;
  const mission = type === 'm' ? c?.missions.find((x) => x.id === id) : null;
  const boutique = type === 'b' ? c?.boutiques.find((x) => x.id === id) : null;
  const domicile = type === 'd' ? dom?.find((x) => x.adresse === id) : null;
  const enService = c?.livreurs.filter((l) => !perdu(l.vu_le)) ?? [];
  const bouton = (on: boolean) => `h-9 rounded-full px-3.5 text-[13px] font-semibold ${on ? 'bg-ink text-white' : 'border border-line bg-card'}`;
  return (
    <>
      <PageHead title="Carte en direct" sub={c ? `${enService.length} livreur${enService.length > 1 ? 's' : ''} visibles · ${c.missions.length} colis en cours · ${c.boutiques.length} boutiques · actualisée toutes les 20 s` : 'Chargement…'} />
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">La carte n’a pas pu être actualisée. <button type="button" onClick={() => void lire()} className="underline">Réessayer</button></p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setVoir({ ...voir, livreurs: !voir.livreurs })} className={bouton(voir.livreurs)}>Livreurs</button>
        <button type="button" onClick={() => setVoir({ ...voir, missions: !voir.missions })} className={bouton(voir.missions)}>Missions</button>
        <button type="button" onClick={() => setVoir({ ...voir, boutiques: !voir.boutiques })} className={bouton(voir.boutiques)}>Boutiques</button>
        <button type="button" onClick={() => void domiciles()} className={bouton(voir.domiciles)}>Domiciles des clients</button>
        <select value={seul ?? ''} onChange={(e) => { setSeul(e.target.value || null); setCadre(String(Date.now())); }} aria-label="Un seul livreur" className="h-9 rounded-full border border-line bg-card px-3 text-[13px] font-bold">
          <option value="">Tous les livreurs</option>
          {c?.livreurs.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
        </select>
        <button type="button" onClick={() => setCadre(String(Date.now()))} className="h-9 rounded-full border border-line bg-card px-3.5 text-[13px] font-semibold">Tout voir</button>
      </div>
      <div className="flex flex-wrap gap-3 text-[12px] font-bold text-muted">
        {[[COULEUR.enMission, 'livreur en mission'], [COULEUR.disponible, 'livreur libre'], [COULEUR.perdu, 'pas de position depuis 10 min'], [COULEUR.boutique, 'boutique'], [COULEUR.depot, 'dépôt d’un colis'], [COULEUR.domicile, 'domicile']].map(([k, t]) => <span key={t} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: k }} />{t}</span>)}
        <span>· pointillé : retrait → dépôt</span>
      </div>
      {voir.domiciles && <p className="text-[12.5px] font-semibold text-muted">{dom?.length ?? 0} domiciles affichés — cet affichage est noté au journal de la Console.</p>}
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <CarteConsole points={points} traces={traces} batiments={batiments} onChoix={setChoisi} cadrer={cadre} className="h-[62vh] min-h-[420px]" />
        <Panel title={choisi ? 'Détail' : 'Touchez un point'} className="overflow-hidden">
          <div className="flex flex-col gap-2 px-[18px] pb-[18px] text-[13.5px] font-semibold">
            {!choisi && <span className="text-muted">Livreur, boutique, colis ou domicile : le détail s’affiche ici, avec un lien vers le dossier.</span>}
            {livreur && <>
              <span className="text-[15px] font-semibold">{livreur.nom}</span>
              <span className="text-muted">{livreur.vehicule ?? '—'} · {livreur.disponible ? 'en service' : 'hors service'} · position {depuis(livreur.vu_le)}</span>
              <span>{livreur.mission ? `Mission HX-${livreur.mission.id.slice(0, 4).toUpperCase()} : ${STATUT[livreur.mission.statut] ?? livreur.mission.statut}` : 'Aucune mission en cours'}</span>
              <span>Espèces en main : {formatGnf(livreur.especes_gnf)}</span>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link href={`/dossiers/${livreur.id}`} className="font-semibold text-blue underline">Dossier</Link>
                <Link href={`/trajets?livreur=${livreur.id}`} className="font-semibold text-blue underline">Trajets du jour</Link>
                <button type="button" onClick={() => { setSeul(livreur.id); setCadre(String(Date.now())); }} className="font-semibold text-blue underline">Ne voir que lui</button>
              </div>
            </>}
            {mission && <>
              <span className="text-[15px] font-semibold">Colis HX-{mission.id.slice(0, 4).toUpperCase()}</span>
              <span>{mission.boutique} · {STATUT[mission.statut] ?? mission.statut}</span>
              <span className="text-muted">Créé {depuis(mission.cree_le)}{mission.livreur ? ` · ${c?.livreurs.find((l) => l.id === mission.livreur)?.nom ?? 'livreur'}` : ' · sans livreur'}</span>
              {mission.livreur && <Link href={`/dossiers/${mission.livreur}`} className="font-semibold text-blue underline">Dossier du livreur</Link>}
            </>}
            {boutique && <>
              <span className="text-[15px] font-semibold">{boutique.nom}</span>
              <span className="text-muted">Boutique · {boutique.statut}</span>
              <Link href={`/dossiers/${boutique.vendeur}`} className="font-semibold text-blue underline">Dossier du vendeur</Link>
            </>}
            {domicile && <>
              <span className="text-[15px] font-semibold">{domicile.nom}</span>
              <span className="text-muted">{domicile.quartier ?? 'Quartier inconnu'} · {domicile.commandes} commande{domicile.commandes > 1 ? 's' : ''} livrée{domicile.commandes > 1 ? 's' : ''} ici</span>
              <Link href={`/dossiers/${domicile.client}`} className="font-semibold text-blue underline">Dossier du client</Link>
            </>}
          </div>
        </Panel>
      </div>
    </>
  );
}
