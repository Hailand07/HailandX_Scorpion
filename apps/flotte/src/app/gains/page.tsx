'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatGnf } from '@hailandx/commerce';
import { Chargement } from '@hailandx/ui';
import { browserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { WARN } from '@/components/Frame';
import { EnTete } from '@/components/BarreBas';
import { BAS_BARRE } from '@/lib/barre';
import { CourierPayout } from '@/components/CourierPayout';
import { etatDe, TEXTES } from '@/lib/erreurs';
import { debutChargement, debutPeriode, natureDe, PERIODES, phraseResume, resumer, SORTES_GAIN, type LigneGain, type Periode } from '@/lib/gains';

interface Cash { cash_balance_gnf: number; cash_limit_gnf: number; full_name: string }
interface Reversement { id: number | string; amount_gnf: number; created_at: string }

const CLE_PERIODE = 'flotte.gains.periode';
const jour = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const heure = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

/**
 * Onglet « Gains » (refonte, lot L6 — `FLOTTE_SPECIFICATIONS.md` §5) : « Combien ai-je gagné, et combien dois-je à Hailand ? »
 * Gains par période (aujourd'hui, semaine depuis lundi, mois depuis le 1er) lus dans `ledger_entries` (déplacements payés
 * d'une annulation tardive et retours compris), puis deux blocs séparés : « Mon argent » et « Argent de Hailand », puis l'historique.
 */
export default function Gains() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const uid = session?.user.id;
  const [periode, setPeriode] = useState<Periode>('jour');
  const [lignes, setLignes] = useState<LigneGain[] | null>(null);
  const [cash, setCash] = useState<Cash | null>(null);
  const [reversements, setReversements] = useState<Reversement[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const prenom = cash?.full_name.split(/\s+/)[0] ?? null;

  useEffect(() => { try { const p = localStorage.getItem(CLE_PERIODE); if (p === 'jour' || p === 'semaine' || p === 'mois') setPeriode(p); } catch { /* stockage indisponible */ } }, []);
  function choisir(p: Periode) { setPeriode(p); try { localStorage.setItem(CLE_PERIODE, p); } catch { /* stockage indisponible */ } }

  const load = useCallback(async () => {
    if (!sb || !uid) return;
    const depuis = debutChargement().toISOString();
    const [g, c, r] = await Promise.all([
      sb.from('ledger_entries').select('id,kind,amount_gnf,created_at,parcels(status,distance_km,shops(name))')
        .eq('account', 'courier').eq('account_id', uid).in('kind', [...SORTES_GAIN]).gte('created_at', depuis)
        .order('created_at', { ascending: false }).limit(1000),
      sb.from('couriers').select('cash_balance_gnf,cash_limit_gnf,full_name').eq('user_id', uid).maybeSingle(),
      // Reversements d'espèces enregistrés par l'équipe (§103.22) : affichés seulement si la base autorise le livreur à les lire.
      sb.from('ledger_entries').select('id,amount_gnf,created_at').eq('account', 'courier_cash').eq('account_id', uid).eq('kind', 'especes_reversees')
        .order('created_at', { ascending: false }).limit(10),
    ]);
    // En cas d'erreur, on garde les dernières valeurs affichées.
    if (!g.error) setLignes((g.data as unknown as LigneGain[] | null) ?? []);
    if (!c.error) setCash((c.data as Cash | null) ?? null);
    if (!r.error) setReversements((r.data as Reversement[] | null) ?? []);
    const e = g.error ?? c.error;
    setErreur(e ? (etatDe(e) === 'hors_ligne' ? TEXTES.hors_ligne : TEXTES.erreur_missions) : null);
  }, [sb, uid]);
  useEffect(() => { if (session === null) router.replace('/connexion'); else void load(); }, [session, load, router]);

  const resume = useMemo(() => resumer(lignes ?? [], debutPeriode(periode)), [lignes, periode]);
  const groupes = useMemo(() => {
    const m = new Map<string, LigneGain[]>();
    for (const l of resume.lignes) { const k = jour(new Date(l.created_at)); m.set(k, [...(m.get(k) ?? []), l]); }
    return [...m.entries()];
  }, [resume]);
  const part = cash && cash.cash_limit_gnf > 0 ? Math.min(1, cash.cash_balance_gnf / cash.cash_limit_gnf) : 0;
  const plafondAtteint = !!cash && cash.cash_balance_gnf >= cash.cash_limit_gnf;

  return (
    <main className={`mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-5 pt-[max(18px,env(safe-area-inset-top))] ${BAS_BARRE}`}>
      <EnTete titre="Gains" prenom={prenom} />

      <div role="tablist" aria-label="Période" className="grid grid-cols-3 gap-1 rounded-2xl bg-night-card p-1">
        {PERIODES.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={periode === p.id} onClick={() => choisir(p.id)}
            className={`h-10 rounded-xl text-[13.5px] font-extrabold ${periode === p.id ? 'bg-lime text-ink' : 'text-night-muted'}`}>{p.label}</button>
        ))}
      </div>
      <section aria-label="Gains de la période" className="flex flex-col gap-1 px-1">
        {lignes === null ? <Chargement texte="Chargement des gains" /> : (
          <>
            <span className="font-display text-[40px] font-semibold leading-none tracking-[-0.02em] text-lime">{formatGnf(resume.total)}</span>
            <span className="text-[13.5px] font-bold text-night-muted">{phraseResume(resume)}</span>
          </>
        )}
      </section>
      {erreur && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-[#3a2f12] px-4 py-3 text-[13px] font-bold text-amber">
          <span>{erreur}</span>
          <button type="button" onClick={() => void load()} className="h-9 shrink-0 rounded-xl border border-amber/40 px-3 text-[12.5px] font-extrabold">Réessayer</button>
        </div>
      )}

      <h2 className="mt-2 text-[12.5px] font-extrabold tracking-[0.06em] text-night-muted">MON ARGENT</h2>
      <CourierPayout />

      <h2 className="mt-2 text-[12.5px] font-extrabold tracking-[0.06em] text-night-muted">ARGENT DE HAILAND</h2>
      <section id="especes" aria-label="Argent de Hailand" className="flex flex-col gap-2.5 rounded-[20px] border border-night-line bg-night-card p-4">
        <span className="text-[12.5px] font-bold text-night-muted">Espèces à reverser</span>
        <span className="font-display text-[26px] font-semibold">{cash ? formatGnf(cash.cash_balance_gnf) : '…'}</span>
        {cash && (
          <span className="flex flex-col gap-1.5">
            <span className="flex justify-between text-[12px] font-bold text-night-muted"><span>Plafond</span><span>{formatGnf(cash.cash_limit_gnf)}</span></span>
            <span className="h-2 overflow-hidden rounded-full bg-night" role="progressbar" aria-label="Espèces par rapport au plafond" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}>
              <span className={`block h-full rounded-full ${part >= 1 ? 'bg-[#ff8a75]' : part >= 0.8 ? 'bg-amber' : 'bg-lime'}`} style={{ width: `${Math.max(part * 100, part > 0 ? 3 : 0)}%` }} />
            </span>
          </span>
        )}
        <span className="text-[12px] font-semibold text-night-muted">Ces espèces appartiennent à Hailand : votre part est déjà déduite. Au-delà du plafond, plus de mission payable à la livraison avant le reversement.</span>
        {plafondAtteint && <p className={WARN}>Plafond atteint : reversez vos espèces à l’équipe Hailand.</p>}
        {reversements.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-night-line pt-2.5">
            <span className="text-[12.5px] font-extrabold">Reversements effectués</span>
            {reversements.map((r) => (
              <span key={r.id} className="flex justify-between text-[13px] font-semibold"><span className="text-night-muted first-letter:uppercase">{jour(new Date(r.created_at))}</span><span>{formatGnf(Math.abs(r.amount_gnf))}</span></span>
            ))}
          </div>
        )}
      </section>

      <h2 className="mt-2 text-[12.5px] font-extrabold tracking-[0.06em] text-night-muted">HISTORIQUE</h2>
      {lignes !== null && resume.lignes.length === 0 && (
        <p className="rounded-[18px] border border-dashed border-night-line px-4 py-5 text-center text-[14px] font-semibold text-night-muted">
          {lignes.length === 0 && periode === 'mois' ? 'Votre première livraison apparaîtra ici.' : 'Aucun gain sur cette période.'}
        </p>
      )}
      {groupes.map(([j, liste]) => (
        <section key={j} aria-label={j} className="flex flex-col gap-2">
          <h3 className="text-[12.5px] font-extrabold text-night-muted first-letter:uppercase">{j}</h3>
          {liste.map((l) => {
            const n = natureDe(l), d = new Date(l.created_at), shop = l.parcels?.shops?.name;
            const titre = n === 'livraison' ? shop ?? 'Livraison' : n === 'deplacement' ? 'Déplacement payé' : 'Retour de produit';
            const detail = [heure(d), n === 'livraison' && l.parcels?.distance_km ? `${Number(l.parcels.distance_km).toLocaleString('fr-FR')} km` : null, n === 'deplacement' ? (shop ? `${shop} · commande annulée` : 'commande annulée') : null].filter(Boolean).join(' · ');
            return (
              <div key={l.id} className="flex items-center justify-between gap-3 rounded-[18px] border border-night-line bg-night-card px-4 py-3">
                <span className="flex min-w-0 flex-col"><span className="truncate text-[14.5px] font-extrabold">{titre}</span><span className="truncate text-[12px] font-semibold text-night-muted">{detail}</span></span>
                <span className="shrink-0 font-display text-[15px] font-semibold text-lime">+ {formatGnf(l.amount_gnf)}</span>
              </div>
            );
          })}
        </section>
      ))}
    </main>
  );
}
