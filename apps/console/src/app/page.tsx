'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { FileErreur, LigneFile } from '@/components/File';
import { journalText, roleText, type JournalEntry } from '@/lib/format';
import { aujourdhui, type Chiffres } from '@/lib/chiffres';
import { resume } from '@/lib/file';

const VISITE = 'cx.derniere_visite';
const lireVisite = () => { try { return localStorage.getItem(VISITE); } catch { return null; } };
const heure = (d: string) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const quand = (d: string) => new Date(d).toDateString() === new Date().toDateString() ? heure(d) : new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

/**
 * Aujourd'hui (§105.2) : la réponse d'abord. Les chiffres du jour (chacun ouvre son détail), ce qu'il faut faire maintenant
 * (le haut de la file « À traiter »), et ce qui a changé depuis la dernière visite de cette personne sur cet appareil.
 */
export default function AujourdhuiPage() {
  const { sb, overview: o, file, fileErreur, sante, role } = useConsole();
  const fondateur = role === 'fondateur';
  const soir = new Date().getHours() >= 17;
  const [log, setLog] = useState<JournalEntry[] | null>(null);
  const [logErreur, setLogErreur] = useState(false);
  const [jour, setJour] = useState<Chiffres | null>(null);
  const [jourErreur, setJourErreur] = useState(false);
  const [visite, setVisite] = useState<string | null>(null);

  // La dernière visite est lue une fois à l'arrivée, puis remplacée par maintenant (la prochaine fois, « depuis » = aujourd'hui).
  useEffect(() => {
    setVisite(lireVisite());
    const t = setTimeout(() => { try { localStorage.setItem(VISITE, new Date().toISOString()); } catch { /* stockage indisponible */ } }, 4000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { void sb.rpc('fn_console_journal', { p_limit: 12 }).then(({ data, error }) => { setLogErreur(Boolean(error)); if (!error) setLog((data as JournalEntry[]) ?? []); }); }, [sb, o]);
  useEffect(() => {
    const { debut, fin } = aujourdhui();
    void sb.rpc('fn_console_chiffres', { p_debut: debut, p_fin: fin }).then(({ data, error }) => { setJourErreur(Boolean(error)); if (!error) setJour(data as Chiffres); });
  }, [sb, o]);

  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const nouveaux = log && visite ? log.filter((e) => e.created_at > visite) : [];
  const haut = (file ?? []).slice(0, 6);

  return (
    <>
      <PageHead title="Aujourd’hui" sub={`${date[0]!.toUpperCase()}${date.slice(1)} · ${file ? resume(file) : fileErreur ? 'la file n’a pas pu être lue' : '…'}`} />
      {jourErreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Les chiffres d’argent du jour n’ont pas pu être lus : les montants ci-dessous ne sont pas à jour.</p>}
      {soir && <Link href="/cloture" className="order-1 flex items-center justify-between gap-3 rounded-[12px] border border-line-soft bg-card px-4 py-3 text-[13.5px] hover:border-faint md:order-none"><span><strong className="font-semibold">Fin de journée.</strong> <span className="text-muted">Vérifiez ce qui reste ouvert et clôturez la journée.</span></span><span aria-hidden="true" className="text-faint">→</span></Link>}
      <section aria-label="Chiffres du jour" className="order-2 grid grid-cols-2 gap-3 md:order-none md:grid-cols-3 xl:grid-cols-5">
        <Tuile href="/commerce" label="Commandes" value={o ? String(o.orders_today) : '…'} sub={o ? `${o.shops_open} boutique${o.shops_open > 1 ? 's' : ''} ouverte${o.shops_open > 1 ? 's' : ''}` : ''} />
        {fondateur && <Tuile href="/commerce" label="Commandé" value={jour ? formatGnf(jour.commande_gnf) : '…'} sub={jour ? `${jour.colis_remis} colis remis · ${formatGnf(jour.remis_gnf, false)}` : ''} />}
        {fondateur && <Tuile href="/direction" label="Gagné par Hailand" value={jour ? formatGnf(jour.net_hailand_gnf) : '…'} sub="commission + livraison − frais" />}
        {!fondateur && <Tuile href="/colis" label="Colis remis" value={jour ? String(jour.colis_remis) : '…'} sub="aujourd’hui" />}
        <Tuile href="/carte" label="Livreurs en service" value={o ? `${o.couriers_online} / ${o.couriers_valid}` : '…'} sub="vus dans le dernier quart d’heure" />
        <Tuile href="/colis" label="Colis bloqués" value={o ? String(o.parcels_stuck) : '…'} sub={o?.parcels_stuck ? 'prêts depuis plus de 45 min' : 'aucun colis n’attend'} alerte={Boolean(o?.parcels_stuck)} large />
      </section>
      <div className="order-1 grid gap-4 md:order-none xl:grid-cols-[1.55fr_1fr]">
        <Panel title="À faire maintenant" className="overflow-hidden"
          right={file && file.length > 0 ? <Link href="/a-traiter" className="text-[13.5px] font-semibold text-info">Toute la file · {file.length}</Link> : undefined}>
          {fileErreur && <FileErreur />}
          {file && file.length === 0 && <p className="border-t border-line-soft px-[18px] py-5 text-[14px] text-muted">Rien n’attend l’équipe : tout est à jour.</p>}
          <ul>{haut.map((e) => <LigneFile key={`${e.sorte}:${e.id}`} e={e} compacte />)}</ul>
          {file && file.length > haut.length && <Link href="/a-traiter" className="block border-t border-line-soft px-[18px] py-3 text-[13.5px] font-semibold text-info">Voir les {file.length - haut.length} autres</Link>}
        </Panel>
        <Panel title={visite ? `Depuis votre visite de ${quand(visite)}` : 'Dernières actions'} right={<Link href="/journal" className="text-[13.5px] font-semibold text-info">Journal</Link>}>
          {logErreur && <p role="alert" className="border-t border-line-soft px-[18px] py-3 text-[13px] font-semibold text-danger-ink">Le journal n’a pas pu être lu.</p>}
          {log && visite && <p className="border-t border-line-soft px-[18px] py-2.5 text-[13px] text-muted">{nouveaux.length ? `${nouveaux.length} action${nouveaux.length > 1 ? 's' : ''} nouvelle${nouveaux.length > 1 ? 's' : ''}.` : 'Rien de nouveau depuis.'}</p>}
          <ul className="px-[18px] pb-3">
            {log && log.length === 0 && <li className="border-t border-line-soft py-3 text-[13px] text-muted">Aucune action enregistrée pour l’instant.</li>}
            {(log ?? []).slice(0, 8).map((e) => {
              const nouveau = Boolean(visite && e.created_at > visite);
              return (
                <li key={e.id} className="flex gap-2.5 border-t border-line-soft py-2.5 text-[13px] leading-snug">
                  <span className="w-[46px] shrink-0 font-mono text-[12px] text-muted">{quand(e.created_at)}</span>
                  {nouveau && <span aria-label="nouveau" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-info" />}
                  <span className={nouveau ? 'font-semibold' : ''}>{journalText(e)}<span className="font-normal text-muted"> · {e.actor_name}{e.actor_role ? ` (${roleText(e.actor_role)})` : ''}</span></span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
      {sante && sante.anomalies.length > 0 && (
        <Panel title={`Anomalies repérées · ${sante.anomalies.length}`} className="order-1 overflow-hidden md:order-none" right={<Link href="/systeme" className="text-[13.5px] font-semibold text-info">Santé du système</Link>}>
          <ul>
            {sante.anomalies.slice(0, 5).map((a) => (
              <li key={`${a.regle}:${a.id}`} className="border-t border-line-soft">
                <Link href={a.lien} className="flex items-center gap-3 px-[18px] py-2.5 text-[13.5px] hover:bg-[#fafaf8]"><span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-warn" /><span className="flex-1">{a.texte}</span><span aria-hidden="true" className="text-faint">→</span></Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

function Tuile({ href, label, value, sub, alerte, large }: { href: string; label: string; value: string; sub: string; alerte?: boolean; large?: boolean }) {
  return (
    <Link href={href} className={`group flex min-w-0 flex-col gap-1 rounded-[16px] ${large ? 'col-span-2 md:col-span-1' : ''} border bg-card px-4 py-3.5 transition-colors hover:border-faint ${alerte ? 'border-danger/40' : 'border-line-soft'}`}>
      <span className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-muted">{label}<span aria-hidden="true" className="text-faint opacity-0 transition-opacity group-hover:opacity-100">→</span></span>
      <span className={`truncate font-mono text-[20px] font-semibold tracking-[-0.02em] lg:text-[23px] ${alerte ? 'text-danger' : ''}`}>{value}</span>
      <span className="truncate text-[12px] text-muted">{sub}</span>
    </Link>
  );
}
