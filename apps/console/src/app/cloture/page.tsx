'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { btn, Flash, PageHead, Panel, useAction, useConsole } from '@/components/ConsoleShell';
import { aujourdhui, type Chiffres } from '@/lib/chiffres';
import { evaluerColis, type Direct } from '@/lib/colis';
import type { JournalEntry } from '@/lib/format';
import { pire, services } from '@/lib/sante';

interface Point { cle: string; ok: boolean; titre: string; texte: string; href: string }
const jourIso = () => new Date().toISOString().slice(0, 10);

/**
 * Aujourd'hui → Clôture de la journée (refonte §105.6) : avant de partir, ce qui reste ouvert (colis en cours, urgences, espèces chez
 * les livreurs, paiements, santé du système), le bilan du jour, puis « Clôturer la journée » — inscrit au journal avec ce bilan et une note.
 */
export default function CloturePage() {
  const { sb, overview: o, file, sante, role } = useConsole();
  const { busy, msg, run } = useAction();
  const [colis, setColis] = useState<Direct | null>(null);
  const [jour, setJour] = useState<Chiffres | null>(null);
  const [especes, setEspeces] = useState<number | null>(null);
  const [faite, setFaite] = useState<JournalEntry | null | undefined>(undefined);
  const [note, setNote] = useState('');

  const lire = useCallback(async () => {
    const { debut, fin } = aujourdhui();
    const [a, b, c, j] = await Promise.all([
      sb.rpc('fn_console_colis_direct'), sb.rpc('fn_console_chiffres', { p_debut: debut, p_fin: fin }), sb.rpc('fn_console_tresorerie'), sb.rpc('fn_console_journal', { p_limit: 40 }),
    ]);
    if (!a.error) setColis(a.data as Direct);
    if (!b.error) setJour(b.data as Chiffres);
    if (!c.error) setEspeces(Number((c.data as { a_recevoir_livreurs_gnf: number }).a_recevoir_livreurs_gnf) || 0);
    if (!j.error) setFaite(((j.data as JournalEntry[]) ?? []).find((e) => e.action === 'journee_cloturee' && e.target_id === jourIso()) ?? null);
  }, [sb]);
  useEffect(() => { void lire(); }, [lire]);

  const enCours = colis?.colis.length ?? 0;
  const enRetard = colis ? colis.colis.map((c) => evaluerColis(c)).filter((c) => c.ton === 'retard').length : 0;
  const urgents = (file ?? []).filter((e) => e.priorite === 1).length;
  const argent = (file ?? []).filter((e) => e.regle.famille === 'argent' && e.sorte !== 'especes').length;
  const etat = sante ? pire(services(sante)) : null;
  const points: Point[] = [
    { cle: 'colis', ok: enCours === 0, titre: 'Colis', texte: colis ? (enCours ? `${enCours} colis encore en cours${enRetard ? `, dont ${enRetard} en retard` : ''}.` : 'Aucun colis en cours.') : '…', href: '/colis' },
    { cle: 'urgent', ok: urgents === 0, titre: 'Urgences', texte: file ? (urgents ? `${urgents} élément${urgents > 1 ? 's' : ''} urgent${urgents > 1 ? 's' : ''} dans la file.` : `Aucune urgence${file.length ? ` (${file.length} élément${file.length > 1 ? 's' : ''} non urgent${file.length > 1 ? 's' : ''} pour demain)` : ''}.`) : '…', href: '/a-traiter' },
    { cle: 'especes', ok: !especes, titre: 'Espèces chez les livreurs', texte: especes === null ? '…' : especes ? `${formatGnf(especes)} encore chez les livreurs : à récupérer avant ce soir si possible.` : 'Tout est reversé.', href: '/livreurs' },
    { cle: 'argent', ok: argent === 0, titre: 'Paiements', texte: argent ? `${argent} retrait${argent > 1 ? 's' : ''} ou versement${argent > 1 ? 's' : ''} en attente.` : 'Aucun paiement en attente.', href: '/argent/payer' },
    { cle: 'systeme', ok: etat !== 'panne' && !(sante?.anomalies.length), titre: 'Système', texte: !sante ? '…' : etat === 'panne' ? 'Un service est en panne.' : sante.anomalies.length ? `${sante.anomalies.length} anomalie${sante.anomalies.length > 1 ? 's' : ''} repérée${sante.anomalies.length > 1 ? 's' : ''}.` : 'Tout fonctionne.', href: '/systeme' },
  ];
  const ouverts = points.filter((p) => !p.ok).length;
  const bilan = { colis_en_cours: enCours, colis_en_retard: enRetard, urgences: urgents, a_traiter: file?.length ?? null, especes_livreurs_gnf: especes, paiements_en_attente: argent,
    commandes: o?.orders_today ?? null, colis_remis: jour?.colis_remis ?? null, gagne_gnf: jour?.net_hailand_gnf ?? null };

  return (
    <>
      <PageHead title="Clôture de la journée" sub={faite ? `Journée clôturée à ${new Date(faite.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} par ${faite.actor_name}.` : ouverts ? `${ouverts} point${ouverts > 1 ? 's' : ''} encore ouvert${ouverts > 1 ? 's' : ''} avant de clôturer.` : 'Tout est en ordre : la journée peut être clôturée.'} />
      <Flash msg={msg} />
      <section aria-label="Bilan du jour" className={`grid gap-3 ${role === 'fondateur' ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <Mini l="Commandes" v={o ? String(o.orders_today) : '…'} />
        <Mini l="Colis remis" v={jour ? String(jour.colis_remis) : '…'} />
        {role === 'fondateur' && <Mini l="Gagné par Hailand" v={jour ? formatGnf(jour.net_hailand_gnf, false) : '…'} />}
      </section>
      <Panel title="Avant de partir" className="overflow-hidden">
        <ul>
          {points.map((p) => (
            <li key={p.cle} className="border-t border-line-soft">
              <Link href={p.href} className="flex items-center gap-3 px-[18px] py-3 hover:bg-[#fafaf8]">
                <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${p.ok ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn-ink'}`}>{p.ok ? '✓' : '!'}</span>
                <span className="flex min-w-0 flex-1 flex-col"><span className="text-[14px] font-semibold">{p.titre}</span><span className="text-[13px] text-muted">{p.texte}</span></span>
                <span aria-hidden="true" className="text-faint">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
      {faite === null && (
        <Panel title="Clôturer">
          <form className="flex flex-col gap-3 border-t border-line-soft px-[18px] py-4" onSubmit={async (e) => { e.preventDefault(); await run(sb.rpc('fn_console_cloturer', { p_bilan: bilan, p_note: note }), 'Journée clôturée. Le bilan est inscrit au journal.', async () => { setNote(''); await lire(); }); }}>
            <label className="flex flex-col gap-1.5 text-[13px] text-muted">Note pour demain (facultatif)
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} placeholder="Ex. rappeler la boutique Kadi Wax à 9 h pour le colis 3F9A2C." className="rounded-[10px] border border-line bg-card px-3 py-2.5 text-[14px] text-ink outline-none focus:border-ink" />
            </label>
            <p className="text-[12.5px] text-muted">{ouverts ? 'Vous pouvez clôturer même avec des points ouverts : ils sont notés dans le bilan et restent dans la file pour demain.' : 'Le bilan du jour est inscrit au journal.'} Une seule clôture par jour.</p>
            <button type="submit" disabled={busy} className={`${btn.dark} self-start`}>Clôturer la journée</button>
          </form>
        </Panel>
      )}
      {faite && faite.motif && <p className="rounded-[12px] bg-sand px-4 py-3 text-[13.5px]"><span className="text-muted">Note laissée : </span>{faite.motif}</p>}
    </>
  );
}

function Mini({ l, v }: { l: string; v: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-[16px] border border-line-soft bg-card px-4 py-3">
      <span className="truncate text-[12.5px] font-medium text-muted">{l}</span>
      <span className="truncate font-mono text-[18px] font-semibold">{v}</span>
    </div>
  );
}
