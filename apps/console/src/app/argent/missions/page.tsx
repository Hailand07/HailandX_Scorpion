'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ETATS_REGLEMENT, formatGnf, type EtatReglement, type Part } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { chargerReglements, type LigneReglement } from '@/lib/reglements';

/**
 * Argent → Par mission (HAILANDX.md §112, demande du fondateur du 2026-12-13) : pour chaque colis remis, qui doit recevoir combien —
 * vendeur, livreur, Hailand (commission + marge de livraison) — et, pour les espèces, ce que le livreur doit reverser ; chaque part
 * « réglée », « en partie » ou « à régler ». Les versements faits (Argent → À payer) et les espèces reversées (Livreurs → Espèces) sont
 * répartis sur les missions, la plus ancienne d'abord. Un paiement fait hors de la Console n'est pas connu : enregistrez-le ici.
 */
type Filtre = 'ouvert' | 'regle' | 'tout';
const PASTILLE: Record<EtatReglement, string> = {
  regle: 'bg-ok-soft text-ok', partiel: 'bg-amber-soft text-warn-ink', a_regler: 'bg-danger-soft text-danger-ink', sans_objet: 'bg-[#f1f2f4] text-muted',
};
const quand = (d: string | null) => (d ? new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

function Etat({ e, petit = false }: { e: EtatReglement; petit?: boolean }) {
  return <span className={`inline-flex items-center rounded-full px-2 ${petit ? 'py-0 text-[11.5px]' : 'py-0.5 text-[12px]'} font-semibold ${PASTILLE[e]}`}>{ETATS_REGLEMENT[e]}</span>;
}
/** Une part : montant, état, et ce qu'il reste quand c'est en partie. */
function Montant({ p, note }: { p: Part; note?: string }) {
  if (p.etat === 'sans_objet') return <span className="text-muted">—</span>;
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className="font-mono text-[13.5px]">{formatGnf(p.montant, false)}</span>
      <Etat e={p.etat} petit />
      {p.etat === 'partiel' && <span className="text-[11.5px] text-muted">reste {formatGnf(p.reste, false)}</span>}
      {note && <span className="text-[11.5px] text-muted">{note}</span>}
    </span>
  );
}

export default function ReglementsMissionsPage() {
  const { sb } = useConsole();
  const [lignes, setLignes] = useState<LigneReglement[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<Filtre>('ouvert');
  const [cherche, setCherche] = useState('');
  const lire = useCallback(async () => {
    const r = await chargerReglements(sb);
    if ('erreur' in r) setErreur(r.erreur); else { setErreur(null); setLignes(r.lignes); }
  }, [sb]);
  useEffect(() => { void lire(); }, [lire]);

  const totaux = useMemo(() => {
    const l = lignes ?? [];
    const s = (f: (x: LigneReglement) => number) => l.reduce((n, x) => n + f(x), 0);
    return {
      especes: s((x) => x.a_reverser?.reste ?? 0), vendeurs: s((x) => x.vendeur.reste), livreurs: s((x) => x.livreur.reste),
      hailandRecu: s((x) => x.hailand.regle), hailandAttendu: s((x) => x.hailand.reste),
      ouvertes: l.filter((x) => x.etat === 'a_regler' || x.etat === 'partiel').length,
    };
  }, [lignes]);
  const vues = useMemo(() => {
    const q = cherche.trim().toLowerCase();
    return (lignes ?? []).filter((x) => (filtre === 'tout' || (filtre === 'regle' ? x.etat === 'regle' || x.etat === 'sans_objet' : x.etat === 'a_regler' || x.etat === 'partiel'))
      && (!q || [x.code, x.boutique, x.nom_livreur ?? '', x.moyen].some((t) => t.toLowerCase().includes(q))));
  }, [lignes, filtre, cherche]);

  return (
    <>
      <PageHead title="Règlement par mission" sub="Pour chaque colis remis : la part de chacun, et si elle est réglée" />
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">{erreur}</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Espèces à reverser', totaux.especes, 'par les livreurs à Hailand'],
          ['À verser aux vendeurs', totaux.vendeurs, 'parts vendeur non versées'],
          ['À verser aux livreurs', totaux.livreurs, 'paiements en ligne surtout'],
          ['Part de Hailand', totaux.hailandRecu, `reçue · ${formatGnf(totaux.hailandAttendu, false)} encore attendus`],
        ].map(([l, v, sub]) => (
          <Panel key={String(l)} className="px-[18px] py-4"><p className="text-[13px] text-muted">{l}</p><p className="mt-1 font-mono text-[22px] font-semibold">{lignes ? formatGnf(Number(v), false) : '…'}</p><p className="text-[12.5px] text-muted">{sub}</p></Panel>
        ))}
      </div>
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-[18px] py-3">
          {([['ouvert', `À régler${lignes ? ` (${totaux.ouvertes})` : ''}`], ['regle', 'Réglées'], ['tout', 'Toutes']] as [Filtre, string][]).map(([f, l]) => (
            <button key={f} type="button" aria-pressed={filtre === f} onClick={() => setFiltre(f)} className={`h-9 rounded-full border px-3.5 text-[13px] font-semibold ${filtre === f ? 'border-ink bg-ink text-white' : 'border-line bg-card'}`}>{l}</button>
          ))}
          <input value={cherche} onChange={(e) => setCherche(e.target.value)} placeholder="Colis, boutique, livreur…" aria-label="Chercher" className="ml-auto h-9 w-full rounded-[9px] border border-line bg-card px-3 text-[13.5px] sm:w-64" />
        </div>
        {!lignes && !erreur && <p className="px-[18px] py-6 text-[14px] text-muted">Lecture du grand livre…</p>}
        {lignes && !vues.length && <p className="px-[18px] py-6 text-[14px] text-muted">{filtre === 'ouvert' ? 'Toutes les missions sont réglées.' : 'Aucune mission.'}</p>}
        {/* Téléphone : une carte par mission (le tableau ferait défiler de côté et cacherait les parts). */}
        {!!vues.length && (
          <ul className="flex flex-col md:hidden">
            {vues.map((x) => (
              <li key={x.id} className="flex flex-col gap-2 border-b border-line-soft px-[18px] py-3 last:border-0">
                <div className="flex items-start justify-between gap-3">
                  <span><Link href={`/colis/${x.id}`} className="font-mono font-semibold text-info">{x.code}</Link><span className="block text-[12.5px] text-muted">{x.boutique} · {x.nom_livreur ?? '—'}</span><span className="block text-[12px] text-muted">remis {quand(x.remis_le)} · {x.moyen} · {formatGnf(x.paye_client, false)}</span></span>
                  <Etat e={x.etat} />
                </div>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-[13px]">
                  {([['Vendeur', x.vendeur, null], ['Livreur', x.livreur, x.livreur.garde > 0 ? 'gardé sur les espèces' : null], ['Hailand', x.hailand, null], ...(x.a_reverser ? [['Espèces à reverser', x.a_reverser, null]] : [])] as [string, Part, string | null][]).map(([l, p, n]) => (
                    <div key={l} className="contents"><dt className="text-muted">{l}{n ? <span className="block text-[11.5px]">{n}</span> : null}</dt><dd className="flex items-center justify-end gap-2"><span className="font-mono">{formatGnf(p.montant, false)}</span><Etat e={p.etat} petit /></dd></div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        )}
        {!!vues.length && (
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[920px] text-[13.5px]">
              <thead className="text-left text-[12px] text-muted">
                <tr className="border-b border-line-soft">
                  <th className="px-[18px] py-2 font-semibold">Colis</th><th className="px-2 py-2 font-semibold">Boutique · livreur</th><th className="px-2 py-2 font-semibold">Paiement</th>
                  <th className="px-2 py-2 text-right font-semibold">Client a payé</th><th className="px-2 py-2 text-right font-semibold">Vendeur</th><th className="px-2 py-2 text-right font-semibold">Livreur</th>
                  <th className="px-2 py-2 text-right font-semibold">Hailand</th><th className="px-2 py-2 text-right font-semibold">Espèces à reverser</th><th className="px-[18px] py-2 text-right font-semibold">Mission</th>
                </tr>
              </thead>
              <tbody>
                {vues.map((x) => (
                  <tr key={x.id} className="border-b border-line-soft align-top last:border-0">
                    <td className="px-[18px] py-3"><Link href={`/colis/${x.id}`} className="font-mono font-semibold text-info">{x.code}</Link><span className="block text-[12px] text-muted">remis {quand(x.remis_le)}</span></td>
                    <td className="px-2 py-3"><span className="block">{x.boutique}</span><span className="block text-[12.5px] text-muted">{x.nom_livreur ?? '—'}</span></td>
                    <td className="px-2 py-3">{x.moyen}</td>
                    <td className="px-2 py-3 text-right font-mono">{formatGnf(x.paye_client, false)}</td>
                    <td className="px-2 py-3 text-right"><Montant p={x.vendeur} /></td>
                    <td className="px-2 py-3 text-right"><Montant p={x.livreur} note={x.livreur.garde > 0 ? 'gardé sur les espèces' : undefined} /></td>
                    <td className="px-2 py-3 text-right"><Montant p={x.hailand} note={`commission ${formatGnf(x.hailand.commission, false)}${x.hailand.marge ? ` · livraison ${formatGnf(x.hailand.marge, false)}` : ''}`} /></td>
                    <td className="px-2 py-3 text-right">{x.a_reverser ? <Montant p={x.a_reverser} /> : <span className="text-muted">en ligne</span>}</td>
                    <td className="px-[18px] py-3 text-right"><Etat e={x.etat} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <p className="text-[13px] leading-relaxed text-muted">
        Comment c’est compté : à la remise, la base écrit la part de chacun. Un versement enregistré dans <Link href="/argent/payer" className="text-info">À payer</Link> ou des espèces reçues d’un livreur (<Link href="/livreurs" className="text-info">Livreurs → Espèces</Link>) règlent ses missions de la plus ancienne à la plus récente.
        Pour les espèces, la part de Hailand est reçue quand le livreur reverse. Un paiement fait directement par Chap Chap Pay ou en main propre <b>sans l’enregistrer dans la Console</b> reste « à régler » ici.
      </p>
    </>
  );
}
