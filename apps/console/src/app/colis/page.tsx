'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { ETAPES, INCIDENT, parEtape, resumeColis, type ColisEvalue, type Direct, type EtapeId } from '@/lib/colis';
import { duree } from '@/lib/file';

const TON = { ok: 'bg-ok', attention: 'bg-warn', retard: 'bg-danger' } as const;

/**
 * Colis en direct (§105.3) : chaque colis en cours, rangé par étape, avec le temps passé dans l'étape et une barre de délai.
 * Ordinateur : 5 colonnes côte à côte. Téléphone : une étape à la fois, choisie en haut. Actualisé toutes les 30 secondes.
 */
export default function ColisDirectPage() {
  const { sb } = useConsole();
  const [d, setD] = useState<Direct | null>(null);
  const [erreur, setErreur] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [choix, setChoix] = useState<EtapeId | null>(null);

  const lire = useCallback(async () => {
    const { data, error } = await sb.rpc('fn_console_colis_direct');
    setErreur(Boolean(error)); if (!error) setD(data as Direct); setMaintenant(Date.now());
  }, [sb]);
  useEffect(() => { void lire(); const t = setInterval(lire, 30_000); return () => clearInterval(t); }, [lire]);

  const colonnes = useMemo(() => parEtape(d?.colis ?? [], maintenant), [d, maintenant]);
  // Téléphone : par défaut, l'étape qui a un colis en retard, sinon la première non vide.
  const parDefaut = ETAPES.find((e) => colonnes[e.id].some((c) => c.ton === 'retard'))?.id ?? ETAPES.find((e) => colonnes[e.id].length)?.id ?? 'vendeur';
  const active = choix ?? parDefaut;

  return (
    <>
      <PageHead title="Colis en direct" sub={d ? resumeColis(d, maintenant) : erreur ? 'Les colis n’ont pas pu être lus.' : 'Lecture des colis…'}
        right={<span className="flex items-center gap-2 text-[12.5px] text-muted"><span className="h-2 w-2 animate-pulse rounded-full bg-ok" aria-hidden="true" />actualisé toutes les 30 s</span>} />
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Les colis n’ont pas pu être lus. Ce qui est affiché n’est peut-être plus à jour ; nouvel essai dans 30 secondes.</p>}

      {/* Téléphone : choix de l'étape */}
      <div role="tablist" aria-label="Étapes" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        {ETAPES.map((e) => {
          const n = colonnes[e.id].length; const retard = colonnes[e.id].some((c) => c.ton === 'retard'); const on = active === e.id;
          return (
            <button key={e.id} type="button" role="tab" aria-selected={on} onClick={() => setChoix(e.id)}
              className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13.5px] ${on ? 'border-ink bg-ink font-semibold text-white' : 'border-line bg-card'}`}>
              {e.label}<span className={`min-w-[20px] rounded-full px-1.5 text-center font-mono text-[12px] ${retard ? 'bg-danger text-white' : on ? 'text-lime' : 'text-muted'}`}>{n}</span>
            </button>
          );
        })}
      </div>
      <div className="lg:hidden">
        <Colonne etape={ETAPES.find((e) => e.id === active)!} liste={colonnes[active]} />
      </div>

      {/* Ordinateur : les 5 étapes côte à côte */}
      <div className="hidden gap-3 lg:grid lg:grid-cols-5">
        {ETAPES.map((e) => <Colonne key={e.id} etape={e} liste={colonnes[e.id]} />)}
      </div>
    </>
  );
}

function Colonne({ etape, liste }: { etape: (typeof ETAPES)[number]; liste: ColisEvalue[] }) {
  const retard = liste.filter((c) => c.ton === 'retard').length;
  return (
    <Panel label={etape.label} className="flex min-h-[160px] flex-col overflow-hidden">
      <div className="flex items-baseline justify-between gap-2 px-4 pb-2.5 pt-3.5">
        <div className="flex min-w-0 flex-col">
          <h2 className="truncate text-[14.5px] font-semibold">{etape.label}</h2>
          <span className="truncate text-[12px] text-muted">{etape.aide}</span>
          <span className="text-[11.5px] text-faint">normal : moins de {duree(etape.delaiMin)}</span>
        </div>
        <span className={`font-mono text-[18px] font-semibold ${retard ? 'text-danger' : ''}`}>{liste.length}</span>
      </div>
      {liste.length === 0 && <p className="border-t border-line-soft px-4 py-4 text-[13px] text-faint">Aucun colis à cette étape.</p>}
      <ul className="flex flex-col">
        {liste.map((c) => (
          <li key={c.id} className="border-t border-line-soft">
            <Link href={`/colis/${c.id}`} className="flex flex-col gap-1.5 px-4 py-3 hover:bg-[#fafaf8]">
              <span className="flex items-center justify-between gap-2">
                <span className="font-mono text-[12.5px] font-semibold tracking-[0.04em]">{c.code}</span>
                <span className="font-mono text-[12px] text-muted">{formatGnf(c.montant_gnf, false)}</span>
              </span>
              <span className="truncate text-[13.5px] font-semibold">{c.boutique}<span className="font-normal text-muted"> → {c.quartier ?? 'adresse à préciser'}</span></span>
              {(c.livreur || c.incident) && <span className="truncate text-[12.5px] text-muted">{c.incident ? <strong className="font-semibold text-danger-ink">{INCIDENT[c.incident] ?? c.incident}</strong> : null}{c.incident && c.livreur ? ' · ' : ''}{c.livreur}</span>}
              <span className="flex items-center gap-2">
                <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-sand" aria-hidden="true">
                  <span className={`absolute inset-y-0 left-0 rounded-full ${TON[c.ton]}`} style={{ width: `${Math.min(100, Math.max(6, c.part * 100))}%` }} />
                </span>
                <span className={`shrink-0 text-[12px] ${c.ton === 'retard' ? 'font-semibold text-danger-ink' : 'text-muted'}`}>{duree(c.ecouleMin)}{c.ton === 'retard' ? ' · en retard' : ''}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
