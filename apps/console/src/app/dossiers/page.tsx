'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { phoneText } from '@/lib/format';

interface Acteur { id: string; nom: string; telephone: string | null; roles: string[] }
const ROLE: Record<string, string> = { client: 'Client', vendeur: 'Vendeur', livreur: 'Livreur', equipe: 'Équipe' };

/** Dossiers (lot C10, `HAILANDX.md` §104.4) : retrouver un client, un vendeur ou un livreur par son numéro, son nom ou sa boutique. */
export default function DossiersPage() {
  const { sb } = useConsole();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Acteur[] | null>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    const t = setTimeout(() => { void sb.rpc('fn_console_acteurs', { p_q: q.trim() }).then(({ data, error }) => { setErreur(Boolean(error)); if (!error) setRes((data as Acteur[]) ?? []); }); }, 300);
    return () => clearTimeout(t);
  }, [sb, q]);
  return (
    <>
      <PageHead title="Dossiers" sub="Tout ce qu’on sait d’un client, d’un vendeur ou d’un livreur" />
      <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder="Numéro, nom ou nom de boutique" aria-label="Rechercher un acteur"
        className="h-12 max-w-[520px] rounded-[14px] border border-line bg-card px-4 text-[15px] font-semibold outline-none focus:border-ink" />
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">La recherche n’a pas abouti.</p>}
      {res && (
        <Panel title={`${res.length} résultat${res.length > 1 ? 's' : ''}`} className="max-w-[720px] overflow-hidden">
          {res.length === 0 && <p className="border-t border-line-soft px-[18px] py-4 text-[14px] font-semibold text-muted">Personne ne correspond.</p>}
          <ul>
            {res.map((a) => (
              <li key={a.id} className="border-t border-line-soft">
                <Link href={`/dossiers/${a.id}`} className="flex flex-wrap items-center gap-3 px-[18px] py-3 hover:bg-sand">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[14.5px] font-semibold">{a.nom}</span>
                    <span className="text-[12.5px] font-semibold text-muted">{a.telephone ? phoneText(a.telephone) : 'sans numéro'}</span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">{a.roles.map((r) => <span key={r} className="rounded-full bg-sand px-2.5 py-1 text-[11.5px] font-semibold">{ROLE[r] ?? r}</span>)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <p className="max-w-[720px] text-[12.5px] font-semibold text-muted">Un dossier montre les adresses (domiciles) : chaque ouverture est notée au journal de la Console.</p>
    </>
  );
}
