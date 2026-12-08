'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { CarteConsole } from '@/components/CarteConsole';
import { Chiffre, Tableau } from '@/components/Periode';
import { COULEUR, couchesTrajet, type Trajet } from '@/lib/carte';

const heure = (iso: string | number | null) => (iso == null ? '—' : new Date(typeof iso === 'number' ? iso * 1000 : iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }));
const duree = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`);
const aujourdhui = () => new Date().toISOString().slice(0, 10);

export default function TrajetsPage() { return <Suspense><Trajets /></Suspense>; }

/** Historique des trajets (lot C12, `HAILANDX.md` §104.4) : un livreur, un jour — le trajet rejoué et toutes ses missions. */
function Trajets() {
  const { sb } = useConsole();
  const params = useSearchParams();
  const [livreurs, setLivreurs] = useState<{ user_id: string; full_name: string }[]>([]);
  const [livreur, setLivreur] = useState(params.get('livreur') ?? '');
  const [jour, setJour] = useState(params.get('jour') ?? aujourdhui());
  const [t, setT] = useState<Trajet | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [curseur, setCurseur] = useState<number | null>(null);
  const [mission, setMission] = useState<string | null>(null);
  useEffect(() => { void sb.from('couriers').select('user_id,full_name').order('full_name').then(({ data }) => setLivreurs((data as { user_id: string; full_name: string }[]) ?? [])); }, [sb]);
  useEffect(() => {
    if (!livreur) { setT(null); return; }
    setT(null); setCurseur(null); setMission(null);
    void sb.rpc('fn_console_trajet', { p_courier: livreur, p_jour: jour }).then(({ data, error }) => { setErreur(error ? error.message.replace(/^console : /, '') : null); if (!error) setT(data as Trajet); });
  }, [sb, livreur, jour]);
  const debut = t?.points[0]?.[2] ?? null; const fin = t?.points[t.points.length - 1]?.[2] ?? null;
  const { points, traces } = useMemo(() => couchesTrajet(t, curseur, mission), [t, curseur, mission]);
  const champ = 'h-10 rounded-[12px] border border-line bg-card px-3 text-[13.5px] font-semibold outline-none focus:border-ink';
  const r = t?.resume;
  return (
    <>
      <PageHead title="Historique des trajets" sub="Choisir un livreur et un jour : son trajet rejoué et toutes ses missions (consultation notée au journal)" />
      <div className="flex flex-wrap items-center gap-2">
        <select value={livreur} onChange={(e) => setLivreur(e.target.value)} aria-label="Livreur" className={champ}>
          <option value="">Choisir un livreur…</option>
          {livreurs.map((l) => <option key={l.user_id} value={l.user_id}>{l.full_name}</option>)}
        </select>
        <input type="date" value={jour} max={aujourdhui()} onChange={(e) => e.target.value && setJour(e.target.value)} aria-label="Jour" className={champ} />
        {t && t.jours.length > 0 && <span className="text-[12.5px] font-semibold text-muted">Jours enregistrés :</span>}
        {t?.jours.slice(0, 8).map((j) => <button key={j} type="button" onClick={() => setJour(j)} className={`h-8 rounded-full px-3 text-[12px] font-semibold ${j === jour ? 'bg-ink text-white' : 'border border-line bg-card'}`}>{new Date(`${j}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</button>)}
      </div>
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">{erreur}</p>}
      {!livreur && <p className="rounded-[16px] border border-line-soft bg-card px-5 py-5 text-[14px] font-semibold text-muted">Choisissez un livreur (par exemple « le livreur X lundi dernier »).</p>}
      {t && r && (
        <>
          <section aria-label="Résumé" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Chiffre l="En service" v={r.debut ? `${heure(r.debut)} → ${heure(r.fin)}` : 'Aucun trajet'} sub={`${r.points} points GPS`} />
            <Chiffre l="Distance parcourue" v={`${String(r.distance_km).replace('.', ',')} km`} sub="Sauts de plus de 2 km (perte de signal) ignorés" />
            <Chiffre l="En mission / libre" v={`${duree(r.en_mission_min)} / ${duree(r.libre_min)}`} sub="Hors trous de plus de 10 min" />
            <Chiffre l="Missions" v={String(t.missions.length)} sub={`${t.missions.filter((m) => m.statut === 'remis').length} remise${t.missions.filter((m) => m.statut === 'remis').length > 1 ? 's' : ''} · ${formatGnf(t.missions.reduce((n, m) => n + (m.frais_gnf ?? 0), 0), false)} GNF de livraison`} />
          </section>
          <div className="flex flex-wrap gap-3 text-[12px] font-bold text-muted">
            {[[COULEUR.trajet, 'en mission'], [COULEUR.libre, 'libre'], [COULEUR.retrait, 'retrait'], [COULEUR.depot, 'dépôt']].map(([k, x]) => <span key={x} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: k }} />{x}</span>)}
          </div>
          <CarteConsole points={points} traces={traces} cadrer={`${livreur}${jour}${mission ?? ''}${t.points.length}`} className="h-[56vh] min-h-[380px]" />
          {debut != null && fin != null && fin > debut && (
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="rejeu" className="text-[13px] font-semibold">Rejouer</label>
              <input id="rejeu" type="range" min={debut} max={fin} step={30} value={curseur ?? fin} onChange={(e) => setCurseur(Number(e.target.value))} className="min-w-0 flex-1" />
              <span className="w-14 text-[13px] font-semibold">{heure(curseur ?? fin)}</span>
              {curseur != null && <button type="button" onClick={() => setCurseur(null)} className="text-[12.5px] font-bold underline">Tout le trajet</button>}
            </div>
          )}
          <Panel title="Missions de la journée" className="overflow-hidden">
            <Tableau entetes={['Colis', 'Boutique', 'Acceptée', 'Retirée', 'Remise', 'Statut', 'Frais', '']} vide="Aucune mission ce jour-là."
              lignes={t.missions.map((m) => [m.code, m.boutique, heure(m.accepte_le), heure(m.retire_le), heure(m.remis_le), m.incident ? `${m.statut} · ${m.incident}` : m.statut, formatGnf(m.frais_gnf ?? 0, false),
                <button key="v" type="button" onClick={() => setMission(mission === m.id ? null : m.id)} className="font-semibold text-blue underline">{mission === m.id ? 'Toutes' : 'Voir'}</button>])} />
          </Panel>
          <Link href={`/dossiers/${livreur}`} className="text-[13px] font-semibold text-blue underline">Dossier du livreur</Link>
        </>
      )}
    </>
  );
}
