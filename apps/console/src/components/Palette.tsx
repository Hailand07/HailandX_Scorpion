'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { chercherPages, ESPACES } from '@/lib/espaces';
import { phoneText } from '@/lib/format';

interface Acteur { id: string; nom: string; telephone: string | null; roles: string[] }
interface Resultat { cle: string; groupe: string; titre: string; detail: string; href: string }
const ROLE: Record<string, string> = { client: 'client', vendeur: 'vendeur', livreur: 'livreur', equipe: 'équipe' };

/**
 * Recherche partout (§105) : Ctrl K (ou ⌘K, ou « / ») depuis n'importe quelle page. Une page de la Console, une personne
 * (numéro, nom, nom de boutique) — un clavier suffit : ↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer.
 */
export function Palette({ sb, ouverte, fermer }: { sb: SupabaseClient; ouverte: boolean; fermer: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [acteurs, setActeurs] = useState<Acteur[]>([]);
  const [lecture, setLecture] = useState<'repos' | 'cours' | 'erreur'>('repos');
  const [i, setI] = useState(0);
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => { if (ouverte) { setQ(''); setActeurs([]); setI(0); setTimeout(() => champ.current?.focus(), 10); } }, [ouverte]);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setActeurs([]); setLecture('repos'); return; }
    setLecture('cours');
    const minuteur = setTimeout(() => {
      void sb.rpc('fn_console_acteurs', { p_q: t }).then(({ data, error }) => {
        if (error) { setLecture('erreur'); return; }
        setActeurs((data as Acteur[]) ?? []); setLecture('repos');
      });
    }, 220);
    return () => clearTimeout(minuteur);
  }, [q, sb]);

  const resultats: Resultat[] = useMemo(() => {
    const t = q.trim();
    const pages = t ? chercherPages(t).slice(0, 6) : ESPACES.map((e) => ({ href: e.href, label: e.label, espace: 'Aller à' }));
    return [
      ...pages.map((p) => ({ cle: `p${p.href}`, groupe: t ? 'Pages' : 'Aller à', titre: p.label, detail: t ? p.espace : '', href: p.href })),
      ...acteurs.map((a) => ({ cle: `a${a.id}`, groupe: 'Personnes et boutiques', titre: a.nom, detail: [a.roles.map((r) => ROLE[r] ?? r).join(', '), a.telephone ? phoneText(a.telephone) : ''].filter(Boolean).join(' · '), href: `/dossiers/${a.id}` })),
    ];
  }, [q, acteurs]);
  useEffect(() => { setI(0); }, [resultats.length]);

  const ouvrir = useCallback((r: Resultat | undefined) => { if (!r) return; fermer(); router.push(r.href); }, [fermer, router]);
  if (!ouverte) return null;
  const clavier = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, resultats.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); ouvrir(resultats[i]); }
    else if (e.key === 'Escape') { e.preventDefault(); fermer(); }
  };
  let groupe = '';
  return (
    <div className="cx-voile fixed inset-0 z-50 flex items-start justify-center bg-[rgba(20,22,29,.45)] px-3 pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <div role="dialog" aria-modal="true" aria-label="Rechercher" className="cx-palette w-full max-w-[680px] overflow-hidden rounded-[18px] bg-card shadow-[0_24px_60px_rgba(20,22,29,.28)]" onKeyDown={clavier}>
        <div className="flex items-center gap-3 border-b border-line-soft px-5 py-4">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <label className="flex flex-1"><span className="sr-only">Rechercher</span>
            <input ref={champ} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Une page, un nom, un numéro, une boutique…" role="combobox" aria-expanded="true" aria-controls="cx-resultats"
              aria-activedescendant={resultats[i] ? `cx-r-${i}` : undefined} className="flex-1 bg-transparent text-[18px] outline-none placeholder:text-faint" />
          </label>
          <kbd className="rounded-md border border-line px-1.5 py-0.5 font-mono text-[12px] text-muted">Échap</kbd>
        </div>
        <ul id="cx-resultats" role="listbox" aria-label="Résultats" className="max-h-[56vh] overflow-y-auto p-2">
          {resultats.map((r, k) => {
            const titre = r.groupe !== groupe ? r.groupe : null; groupe = r.groupe;
            return (
              <li key={r.cle} role="presentation">
                {titre && <span className="block px-3 pb-1.5 pt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-faint">{titre}</span>}
                <button type="button" id={`cx-r-${k}`} role="option" aria-selected={k === i} onMouseMove={() => setI(k)} onClick={() => ouvrir(r)}
                  className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left ${k === i ? 'bg-lime-soft' : ''}`}>
                  <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-[14.5px] font-semibold">{r.titre}</span>{r.detail && <span className="truncate text-[12.5px] text-muted">{r.detail}</span>}</span>
                  {k === i && <kbd aria-hidden="true" className="font-mono text-[12px] text-lime-ink">↵</kbd>}
                </button>
              </li>
            );
          })}
          {q.trim().length >= 2 && lecture === 'cours' && <li className="px-3 py-2.5 text-[13px] text-muted">Recherche des personnes…</li>}
          {lecture === 'erreur' && <li role="alert" className="px-3 py-2.5 text-[13px] font-semibold text-danger-ink">La recherche des personnes n’a pas abouti. Réessayez.</li>}
          {q.trim().length >= 2 && lecture === 'repos' && resultats.length === 0 && <li className="px-3 py-2.5 text-[13.5px] text-muted">Rien ne correspond à « {q.trim()} ».</li>}
        </ul>
        <div className="flex flex-wrap gap-4 border-t border-line-soft bg-[#fafaf8] px-5 py-3 text-[12.5px] text-muted">
          <span><kbd className="font-mono">↑ ↓</kbd> choisir</span><span><kbd className="font-mono">↵</kbd> ouvrir</span><span className="ml-auto">Ctrl K partout dans la Console</span>
        </div>
      </div>
    </div>
  );
}
