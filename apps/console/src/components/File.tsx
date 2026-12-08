'use client';
import Link from 'next/link';
import { useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { useConsole } from '@/components/ConsoleShell';
import { cle, duree, echeance, lien, lisible, type Evalue } from '@/lib/file';

const TON = {
  1: { barre: 'bg-danger', texte: 'text-danger-ink', fond: 'bg-danger-soft', mot: 'Urgent' },
  2: { barre: 'bg-warn', texte: 'text-warn-ink', fond: 'bg-warn-soft', mot: 'Attention' },
  3: { barre: 'bg-line', texte: 'text-muted', fond: 'bg-sand', mot: 'Normal' },
} as const;

/**
 * Une ligne de la file « À traiter » (§105.2) : urgence (couleur), quoi, depuis quand et le délai restant (barre), qui s'en occupe.
 * Sur téléphone, les boutons passent sous le texte, en pleine largeur, assez grands pour le pouce.
 */
export function LigneFile({ e, compacte = false }: { e: Evalue; compacte?: boolean }) {
  const { sb, refresh } = useConsole();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');
  const ton = TON[e.priorite];
  const basculer = async () => {
    setEnCours(true); setErreur('');
    const { error } = await sb.rpc(e.moi ? 'fn_console_lacher' : 'fn_console_prendre', { p_cle: cle(e) });
    if (error) setErreur('Action non enregistrée. Réessayez.');
    await refresh(); setEnCours(false);
  };
  return (
    <li className="relative flex flex-col gap-3 border-t border-line-soft py-3.5 pl-5 pr-4 sm:flex-row sm:items-center sm:gap-4 sm:pr-[18px]">
      <span aria-hidden="true" className={`absolute bottom-3 left-0 top-3 w-[3px] rounded-r ${ton.barre}`} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${ton.fond} ${ton.texte}`}>{ton.mot}</span>
          <span className="text-[14.5px] font-semibold">{e.titre}</span>
          {e.montant_gnf != null && e.montant_gnf > 0 && <span className="font-mono text-[13px] text-muted">{formatGnf(e.montant_gnf)}</span>}
        </div>
        <span className="truncate text-[13px] text-muted">{lisible(e.detail)}</span>
        {!compacte && (
          <div className="mt-1 flex items-center gap-2.5">
            <span className="relative h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-sand" aria-hidden="true">
              <span className={`absolute inset-y-0 left-0 rounded-full ${e.enRetard ? 'bg-danger' : e.part > 0.75 ? 'bg-warn' : 'bg-ok'}`} style={{ width: `${Math.max(6, e.part * 100)}%` }} />
            </span>
            <span className={`text-[12.5px] ${e.enRetard ? 'font-semibold text-danger-ink' : 'text-muted'}`}>depuis {duree(e.ecouleMin)} · {echeance(e)}</span>
          </div>
        )}
        {compacte && <span className={`text-[12.5px] ${e.enRetard ? 'font-semibold text-danger-ink' : 'text-muted'}`}>depuis {duree(e.ecouleMin)} · {echeance(e)}</span>}
        {e.pris_par && !e.moi && <span className="text-[12.5px] text-muted sm:hidden"><strong className="font-semibold text-ink">{e.pris_par_nom}</strong> s’en occupe</span>}
        {erreur && <span role="alert" className="text-[12.5px] font-semibold text-danger-ink">{erreur}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {e.pris_par && !e.moi && <span className="mr-1 hidden text-[12.5px] text-muted sm:inline"><strong className="font-semibold text-ink">{e.pris_par_nom}</strong> s’en occupe</span>}
        <button type="button" onClick={basculer} disabled={enCours} aria-pressed={e.moi}
          className={`h-11 flex-1 whitespace-nowrap rounded-[10px] border px-3.5 text-[13.5px] font-semibold disabled:opacity-60 sm:flex-none sm:h-9 ${e.moi ? 'border-lime-ink/30 bg-lime-soft text-lime-ink' : 'border-line bg-card hover:border-faint'}`}>
          {e.moi ? 'Je m’en occupe ✓' : e.pris_par ? 'Reprendre' : 'Je m’en occupe'}
        </button>
        <Link href={lien(e)} className="flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-[10px] bg-ink px-3.5 text-[13.5px] font-semibold text-white sm:h-9 sm:flex-none">{e.regle.action}</Link>
      </div>
    </li>
  );
}

/** Quand la file n'a pas pu être lue : on le dit, on ne prétend jamais qu'il n'y a rien à faire. */
export function FileErreur() {
  return <p role="alert" className="border-t border-line-soft px-[18px] py-4 text-[13.5px] font-semibold text-danger-ink">La file n’a pas pu être lue. Les éléments à traiter ne sont pas affichés ; réessayez dans un instant.</p>;
}
