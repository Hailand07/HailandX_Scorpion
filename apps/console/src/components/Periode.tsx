'use client';
import { useState, type ReactNode } from 'react';
import { periode, type Choix, type Periode } from '@/lib/direction';

const champ = 'h-10 rounded-[12px] border border-line bg-card px-3 text-[13.5px] font-semibold outline-none focus:border-ink';

/** Période commune aux pages de pilotage (Direction et pôles, lots C4 à C7) : jour, semaine, mois, année ou dates au choix. */
export function usePeriode(initiale: Choix = 'mois') {
  const [choix, setChoix] = useState<Choix>(initiale);
  const [du, setDu] = useState(''); const [au, setAu] = useState('');
  const p: Periode = periode(choix, new Date(), du || undefined, au || undefined);
  const selecteur = (
    <div role="tablist" aria-label="Période" className="flex flex-wrap items-center gap-2">
      {([['jour', 'Aujourd’hui'], ['semaine', 'Cette semaine'], ['mois', 'Ce mois'], ['annee', 'Cette année'], ['perso', 'Période…']] as const).map(([id, l]) => (
        <button key={id} type="button" role="tab" aria-selected={choix === id} onClick={() => setChoix(id)} className={`h-10 rounded-full px-4 text-[13.5px] font-semibold ${choix === id ? 'bg-ink text-white' : 'border border-line bg-card'}`}>{l}</button>
      ))}
      {choix === 'perso' && <><input type="date" value={du} onChange={(e) => setDu(e.target.value)} aria-label="Du" className={champ} /><input type="date" value={au} onChange={(e) => setAu(e.target.value)} aria-label="Au" className={champ} /></>}
    </div>
  );
  return { p, selecteur };
}

/** Petite tuile de chiffre. */
export function Chiffre({ l, v, sub, rouge }: { l: string; v: string; sub?: string; rouge?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 rounded-[16px] border bg-card px-4 py-3.5 ${rouge ? 'border-danger/40' : 'border-line-soft'}`}>
      <span className="text-[12.5px] font-medium text-muted">{l}</span>
      <span className={`font-mono text-[18px] font-semibold tracking-[-0.02em] ${rouge ? 'text-danger' : ''}`}>{v}</span>
      {sub && <span className="text-[12px] leading-snug text-muted">{sub}</span>}
    </div>
  );
}

/** Tableau simple, défilant horizontalement sur petit écran. */
export function Tableau({ entetes, lignes, vide }: { entetes: string[]; lignes: ReactNode[][]; vide: string }) {
  if (lignes.length === 0) return <p className="border-t border-line-soft px-[18px] py-4 text-[13.5px] font-semibold text-muted">{vide}</p>;
  return (
    <div className="overflow-x-auto border-t border-line-soft">
      {/* Largeur minimale selon le nombre de colonnes : un petit tableau tient sans défiler, un grand défile dans son cadre. */}
      <table className="w-full text-left text-[13px]" style={{ minWidth: entetes.length * 105 }}>
        <thead><tr className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-muted">{entetes.map((e, i) => <th key={e} className={`px-[18px] py-2.5 ${i ? 'text-right' : ''}`}>{e}</th>)}</tr></thead>
        <tbody>{lignes.map((l, i) => <tr key={i} className="border-t border-line-soft">{l.map((c, j) => <td key={j} className={`px-[18px] py-2.5 ${j ? 'whitespace-nowrap text-right' : 'font-medium'}`}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
