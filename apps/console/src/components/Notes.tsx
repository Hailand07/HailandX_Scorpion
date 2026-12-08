'use client';
import { useCallback, useEffect, useState } from 'react';
import { Panel, useConsole } from '@/components/ConsoleShell';

interface Note { id: number; texte: string; le: string; auteur: string }
const quand = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * Notes internes de l'équipe sur une fiche (refonte §105.6) : « client prévenu », « boutique rappelée à 9 h »… Jamais visibles des clients,
 * vendeurs ni livreurs ; elles ne s'effacent pas (trace). Cible : « colis:<id> », « personne:<id> » ou « boutique:<id> ».
 */
export function Notes({ cible }: { cible: string }) {
  const { sb } = useConsole();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState<'repos' | 'cours' | 'echec'>('repos');
  const lire = useCallback(async () => {
    const { data, error } = await sb.rpc('fn_console_notes', { p_cible: cible });
    setErreur(Boolean(error)); if (!error) setNotes((data as Note[]) ?? []);
  }, [sb, cible]);
  useEffect(() => { void lire(); }, [lire]);
  return (
    <Panel title={`Notes internes${notes?.length ? ` · ${notes.length}` : ''}`} className="overflow-hidden">
      <form className="flex flex-col gap-2 border-t border-line-soft px-[18px] py-3" onSubmit={async (e) => {
        e.preventDefault(); if (texte.trim().length < 2) return;
        setEnvoi('cours');
        const { error } = await sb.rpc('fn_console_note_ajouter', { p_cible: cible, p_texte: texte });
        if (error) { setEnvoi('echec'); return; }
        setTexte(''); setEnvoi('repos'); await lire();
      }}>
        <label className="sr-only" htmlFor={`note-${cible}`}>Ajouter une note</label>
        <textarea id={`note-${cible}`} value={texte} onChange={(e) => setTexte(e.target.value)} rows={2} maxLength={1000} placeholder="Une note pour l’équipe (invisible du client, du vendeur et du livreur)"
          className="rounded-[10px] border border-line bg-card px-3 py-2 text-[14px] outline-none focus:border-ink" />
        <div className="flex items-center gap-3">
          <button type="submit" disabled={envoi === 'cours' || texte.trim().length < 2} className="h-9 rounded-[9px] bg-ink px-3.5 text-[13px] font-semibold text-white disabled:opacity-50">Ajouter la note</button>
          {envoi === 'echec' && <span role="alert" className="text-[12.5px] font-semibold text-danger-ink">Note non enregistrée. Réessayez.</span>}
        </div>
      </form>
      {erreur && <p role="alert" className="border-t border-line-soft px-[18px] py-3 text-[13px] font-semibold text-danger-ink">Les notes n’ont pas pu être lues.</p>}
      <ul>
        {(notes ?? []).map((n) => (
          <li key={n.id} className="flex flex-col gap-0.5 border-t border-line-soft px-[18px] py-2.5">
            <span className="whitespace-pre-line text-[13.5px]">{n.texte}</span>
            <span className="text-[12px] text-muted">{n.auteur} · {quand(n.le)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
