'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { FileErreur, LigneFile } from '@/components/File';
import { totaux, type Solde } from '@/lib/chiffres';
import { PRESTATAIRES, TYPES_COMPTE } from '@/lib/comptabilite';
import { parts, phrasePosition, type Tresorerie } from '@/lib/position';

const PAYER = ['retrait_a_preparer', 'retrait_a_approuver', 'versement_a_approuver'];
// Nuances d'encre pour l'argent des autres (il n'est pas à Hailand : neutre), citron pour l'argent libre, rouge s'il manque.
const NUANCES = ['#14161d', '#3b3e48', '#5f626c', '#868993', '#aeb0b7'];

/**
 * Argent → Position (refonte §105.4) : la réponse d'abord (combien Hailand détient, combien appartient aux autres, combien est libre,
 * combien de mois de charges cela couvre), une barre partagée en parts, les chiffres qui ouvrent leur détail, les décisions d'argent
 * en attente (tirées de la file « À traiter ») et les comptes.
 */
export default function PositionPage() {
  const { sb, file, fileErreur } = useConsole();
  const [t, setT] = useState<Tresorerie | null>(null);
  const [gagne, setGagne] = useState<ReturnType<typeof totaux> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const lire = useCallback(async () => {
    const [a, b] = await Promise.all([sb.rpc('fn_console_tresorerie'), sb.rpc('fn_console_soldes')]);
    const ratees = [[a, 'trésorerie'], [b, 'grand livre']].filter(([r]) => (r as { error: unknown }).error).map(([, n]) => n);
    setErreur(ratees.length ? `Lecture impossible : ${ratees.join(', ')}. Les montants concernés ne sont pas à jour.` : null);
    if (!a.error) setT(a.data as Tresorerie);
    if (!b.error) setGagne(totaux((b.data as Solde[]) ?? []));
  }, [sb]);
  useEffect(() => { void lire(); }, [lire]);

  const decisions = (file ?? []).filter((e) => e.regle.famille === 'argent');
  const aPayer = decisions.filter((e) => PAYER.includes(e.sorte));
  const aPayerGnf = aPayer.reduce((n, e) => n + (e.montant_gnf ?? 0), 0);
  const ps = t ? parts(t) : [];
  const totalBarre = ps.reduce((n, p) => n + p.montant, 0);
  let nuance = 0;
  const couleur = ps.map((p) => (p.ton === 'libre' ? 'var(--color-lime)' : p.ton === 'manque' ? 'var(--color-danger)' : NUANCES[nuance++ % NUANCES.length]!));

  return (
    <>
      <PageHead title="Position" sub={t ? phrasePosition(t) : erreur ? 'La trésorerie n’a pas pu être lue.' : 'Lecture de la trésorerie…'} />
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">{erreur} <button type="button" onClick={() => void lire()} className="underline">Réessayer</button></p>}

      {t && (
        <Panel label="Répartition de la trésorerie">
          <div className="flex flex-col gap-4 px-[18px] py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[13px] text-muted">Trésorerie réelle (somme des comptes)</span>
              <span className="font-mono text-[22px] font-semibold tracking-[-0.02em]">{formatGnf(t.tresorerie_gnf)}</span>
            </div>
            {totalBarre > 0 ? (
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-sand" role="img" aria-label={ps.map((p) => `${p.label} ${formatGnf(p.montant)}`).join(', ')}>
                {ps.map((p, i) => <span key={p.cle} style={{ width: `${(p.montant / totalBarre) * 100}%`, background: couleur[i] }} className="h-full border-r-2 border-card last:border-r-0" />)}
              </div>
            ) : <p className="text-[13px] text-muted">Aucun solde saisi. Ajoutez les comptes de Hailand dans Argent → Comptes.</p>}
            <ul className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {ps.map((p, i) => (
                <li key={p.cle} className="flex items-center gap-2.5 text-[13.5px]">
                  <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: couleur[i] }} />
                  <span className={`flex-1 ${p.ton === 'autres' ? 'text-muted' : 'font-semibold'} ${p.ton === 'manque' ? 'text-danger-ink' : ''}`}>{p.label}</span>
                  <span className={`font-mono text-[13px] ${p.ton !== 'autres' ? 'font-semibold' : ''}`}>{formatGnf(p.montant, false)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      )}

      <section aria-label="Chiffres" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tuile href="/direction" label="Gagné par Hailand (cumul)" value={gagne ? formatGnf(gagne.net) : '…'} sub={gagne ? `commission ${formatGnf(gagne.commission, false)} · livraison ${formatGnf(gagne.margeLivraison, false)}` : ''} />
        <Tuile href="/livreurs" label="Espèces à recevoir des livreurs" value={t ? formatGnf(t.a_recevoir_livreurs_gnf) : '…'} sub="encaissées, pas encore reversées" />
        <Tuile href="/argent/payer" label="À payer" value={file ? formatGnf(aPayerGnf) : '…'} sub={file ? (aPayer.length ? `${aPayer.length} paiement${aPayer.length > 1 ? 's' : ''} en attente` : 'rien en attente') : ''} alerte={aPayer.some((e) => e.enRetard)} />
        <Tuile href="/argent/depenses" label="Dépenses de ce mois" value={t ? formatGnf(t.depenses_mois_gnf) : '…'} sub={t ? `charges fixes : ${formatGnf(t.charges_fixes_mois_gnf, false)} / mois` : ''} />
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Décisions d’argent en attente" className="overflow-hidden" right={decisions.length ? <Link href="/argent/payer" className="text-[13.5px] font-semibold text-info">À payer</Link> : undefined}>
          {fileErreur && <FileErreur />}
          {file && decisions.length === 0 && <p className="border-t border-line-soft px-[18px] py-5 text-[14px] text-muted">Aucune décision d’argent en attente.</p>}
          <ul>{decisions.slice(0, 6).map((e) => <LigneFile key={`${e.sorte}:${e.id}`} e={e} compacte />)}</ul>
        </Panel>
        <Panel title="Comptes de Hailand" className="overflow-hidden" right={<Link href="/argent/comptes" className="text-[13.5px] font-semibold text-info">Mouvements</Link>}>
          {t && t.comptes.length === 0 && <p className="border-t border-line-soft px-[18px] py-5 text-[14px] text-muted">Aucun compte saisi.</p>}
          <ul>
            {(t?.comptes ?? []).filter((c) => c.actif).map((c) => (
              <li key={c.id} className="flex items-center gap-3 border-t border-line-soft px-[18px] py-3">
                <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-[14px] font-semibold">{c.nom}</span><span className="text-[12.5px] text-muted">{TYPES_COMPTE[c.type] ?? c.type}{c.prestataire ? ` · ${PRESTATAIRES[c.prestataire]}` : ''}</span></span>
                <span className={`font-mono text-[14px] font-semibold ${c.solde_gnf < 0 ? 'text-danger' : ''}`}>{formatGnf(c.solde_gnf, false)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

function Tuile({ href, label, value, sub, alerte }: { href: string; label: string; value: string; sub: string; alerte?: boolean }) {
  return (
    <Link href={href} className={`group flex min-w-0 flex-col gap-1 rounded-[16px] border bg-card px-4 py-3.5 transition-colors hover:border-faint ${alerte ? 'border-danger/40' : 'border-line-soft'}`}>
      <span className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-muted">{label}<span aria-hidden="true" className="text-faint opacity-0 transition-opacity group-hover:opacity-100">→</span></span>
      <span className={`truncate font-mono text-[19px] font-semibold tracking-[-0.02em] lg:text-[22px] ${alerte ? 'text-danger' : ''}`}>{value}</span>
      <span className="truncate text-[12px] text-muted">{sub}</span>
    </Link>
  );
}
