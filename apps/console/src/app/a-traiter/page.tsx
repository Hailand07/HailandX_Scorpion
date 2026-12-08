'use client';
import { useMemo, useState } from 'react';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { FileErreur, LigneFile } from '@/components/File';
import { FAMILLES, resume, type Famille } from '@/lib/file';

type Filtre = 'tout' | 'urgent' | 'libres' | 'miens';
const FILTRES: { id: Filtre; label: string }[] = [
  { id: 'tout', label: 'Tout' }, { id: 'urgent', label: 'Urgent' }, { id: 'libres', label: 'Sans personne' }, { id: 'miens', label: 'Les miens' },
];

/** À traiter (§105.2) : une seule file, triée par urgence et délai, pour tout ce qui attend l'équipe. */
export default function ATraiterPage() {
  const { file, fileErreur } = useConsole();
  const [filtre, setFiltre] = useState<Filtre>('tout');
  const [famille, setFamille] = useState<Famille | null>(null);
  const liste = useMemo(() => (file ?? []).filter((e) =>
    (filtre === 'tout' || (filtre === 'urgent' && e.priorite === 1) || (filtre === 'libres' && !e.pris_par) || (filtre === 'miens' && e.moi))
    && (!famille || e.regle.famille === famille)), [file, filtre, famille]);
  const compte = (f: Filtre) => (file ?? []).filter((e) => f === 'tout' || (f === 'urgent' && e.priorite === 1) || (f === 'libres' && !e.pris_par) || (f === 'miens' && e.moi)).length;

  return (
    <>
      <PageHead title="À traiter" sub={file ? resume(file) : fileErreur ? 'La file n’a pas pu être lue.' : 'Lecture de la file…'} />
      <div className="flex flex-col gap-3">
        <div role="group" aria-label="Filtrer la file" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {FILTRES.map((f) => (
            <button key={f.id} type="button" onClick={() => setFiltre(f.id)} aria-pressed={filtre === f.id}
              className={`h-9 shrink-0 rounded-full border px-3.5 text-[13.5px] ${filtre === f.id ? 'border-ink bg-ink font-semibold text-white' : 'border-line bg-card'}`}>
              {f.label}{file && <span className={`ml-1.5 font-mono text-[12px] ${filtre === f.id ? 'text-lime' : 'text-muted'}`}>{compte(f.id)}</span>}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Par sujet" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {FAMILLES.map((f) => (
            <button key={f.id} type="button" onClick={() => setFamille(famille === f.id ? null : f.id)} aria-pressed={famille === f.id}
              className={`h-8 shrink-0 rounded-full px-3 text-[13px] ${famille === f.id ? 'bg-lime-soft font-semibold text-lime-ink' : 'text-muted hover:bg-card'}`}>{f.label}</button>
          ))}
        </div>
      </div>
      <Panel label="File à traiter" className="overflow-hidden">
        {fileErreur && <FileErreur />}
        {file && liste.length === 0 && (
          <p className="px-[18px] py-6 text-[14px] text-muted">{file.length === 0 ? 'Rien n’attend l’équipe : tout est à jour.' : 'Rien dans ce filtre. Les autres éléments restent dans « Tout ».'}</p>
        )}
        <ul className="-mt-px">{liste.map((e) => <LigneFile key={`${e.sorte}:${e.id}`} e={e} />)}</ul>
      </Panel>
    </>
  );
}
