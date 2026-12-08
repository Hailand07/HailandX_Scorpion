'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { ClientFiche } from '@/components/ClientFiche';
import { Chiffre, Tableau } from '@/components/Periode';
import { phoneText } from '@/lib/format';
import { Notes } from '@/components/Notes';
import { SORTE, type Dossier } from '@/lib/dossier';

const g = (n: number | string | null | undefined) => formatGnf(Number(n ?? 0), false);
const jour = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const ROLE: Record<string, string> = { client: 'Client', vendeur: 'Vendeur', livreur: 'Livreur', equipe: 'Équipe Hailand' };
const ONGLETS = [['tout', 'Vue d’ensemble'], ['commandes', 'Commandes'], ['argent', 'Argent'], ['missions', 'Missions'], ['litiges', 'Litiges et incidents'], ['journal', 'Journal']] as const;

/** Dossier d'un acteur (lot C10, `HAILANDX.md` §104.4) : identité, adresses, commandes, boutiques, missions, argent, litiges, avis, incidents, trajets, journal. */
export default function DossierPage() {
  const { sb } = useConsole();
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Dossier | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number][0]>('tout');
  useEffect(() => { void sb.rpc('fn_console_dossier', { p_user: id }).then(({ data, error }) => { if (error) setErreur(error.message.replace(/^console : /, '')); else setD(data as Dossier); }); }, [sb, id]);
  if (erreur) return <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Dossier illisible : {erreur}. <Link href="/dossiers" className="underline">Retour</Link></p>;
  if (!d) return <section className="h-60 animate-pulse rounded-[16px] bg-card" />;
  const i = d.identite; const l = d.livreur; const c = d.client;
  const voir = (o: string) => onglet === 'tout' || onglet === o;
  return (
    <>
      <PageHead title={i.nom} sub={`${i.telephone ? phoneText(i.telephone) : 'sans numéro'} · inscrit le ${jour(i.inscrit_le)} · dossier ouvert ${d.consultations} fois (journal)`} />
      <div className="flex flex-wrap gap-2">{i.roles.map((r) => <span key={r} className="rounded-full bg-ink px-3 py-1 text-[12px] font-semibold text-white">{ROLE[r] ?? r}</span>)}<Link href="/dossiers" className="ml-auto text-[13px] font-bold underline">Autre dossier</Link></div>
      <div role="tablist" aria-label="Parties du dossier" className="flex flex-wrap gap-2">
        {ONGLETS.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)} className={`h-9 rounded-full px-3.5 text-[13px] font-semibold ${onglet === k ? 'bg-ink text-white' : 'border border-line bg-card'}`}>{t}</button>)}
      </div>
      {onglet === 'tout' && (
        <section aria-label="Résumé" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Chiffre l="Commandes passées" v={String(c.commandes)} sub={`${c.colis_remis} colis remis · ${c.colis_annules} annulés · ${g(c.montant_gnf)} GNF`} />
          <Chiffre l="Boutiques" v={String(d.boutiques.length)} sub={d.boutiques.map((b) => b.nom).join(', ') || '—'} />
          <Chiffre l="Missions de livraison" v={l ? String(l.missions_remises) : '—'} sub={l ? `${l.distance_km} km · gains ${g(l.gains_gnf)} GNF` : 'N’est pas livreur'} />
          <Chiffre l="Litiges et incidents" v={String(d.litiges.length + d.incidents.length)} sub={`${d.litiges.length} litige${d.litiges.length > 1 ? 's' : ''} · ${d.incidents.length} incident${d.incidents.length > 1 ? 's' : ''}`} rouge={d.litiges.length + d.incidents.length > 2} />
        </section>
      )}
      {voir('commandes') && (
        <Panel title="Adresses (domiciles et points déclarés)" className="overflow-hidden">
          <Tableau entetes={['Adresse', 'Quartier', 'Code Hailand', 'Certification', 'Coordonnées', 'Déclarée le']} vide="Aucune adresse déclarée."
            lignes={d.adresses.map((a) => [[a.libelle, a.repere].filter(Boolean).join(' · ') || 'Sans libellé', a.quartier ?? '—', a.code ?? '—', a.certification ?? a.statut ?? '—',
              a.lat != null ? <a key="m" href={`https://www.google.com/maps?q=${a.lat},${a.lng}`} target="_blank" rel="noreferrer" className="underline">{Number(a.lat).toFixed(5)}, {Number(a.lng).toFixed(5)}</a> : '—', jour(a.le)])} />
        </Panel>
      )}
      {i.roles.includes('client') && voir('commandes') && <div className="max-w-[520px]"><ClientFiche userId={i.id} /></div>}
      {voir('commandes') && (
        <Panel title="Commandes (50 dernières)" className="overflow-hidden">
          <Tableau entetes={['Commande', 'Date', 'Boutiques et colis', 'Paiement', 'Total']} vide="Aucune commande."
            lignes={c.dernieres.map((o) => [`HX-${o.id.slice(0, 4).toUpperCase()}`, jour(o.le), (o.colis ?? []).map((p) => `${p.boutique} (${p.statut})`).join(', '), o.paiement, g(o.total_gnf)])} />
        </Panel>
      )}
      {d.boutiques.length > 0 && voir('commandes') && (
        <Panel title="Boutiques" className="overflow-hidden">
          <Tableau entetes={['Boutique', 'Statut', 'Colis', 'Ventes remises', 'Annulés par la boutique', 'Note', 'Solde à verser']} vide=""
            lignes={d.boutiques.map((b) => [`${b.nom}${b.proprietaire ? '' : ' (employé)'}`, b.statut, b.colis, g(b.ventes_remises_gnf), b.annules_par_boutique, b.note ? `${String(b.note).replace('.', ',')} / 5 (${b.avis})` : '—', g(b.solde_gnf)])} />
        </Panel>
      )}
      {l && voir('missions') && (
        <>
          <section aria-label="Livreur" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Chiffre l="Statut" v={l.statut} sub={`${l.vehicule ?? '—'} · ${l.disponible ? 'en service' : 'hors service'}`} />
            <Chiffre l="Espèces en main" v={g(l.especes_en_main_gnf)} sub={`Plafond ${g(l.plafond_especes_gnf)}`} rouge={Number(l.especes_en_main_gnf) > Number(l.plafond_especes_gnf)} />
            <Chiffre l="Dernière position" v={l.vu_le ? jour(l.vu_le) : '—'} sub={l.lat != null ? `${Number(l.lat).toFixed(4)}, ${Number(l.lng).toFixed(4)}` : 'Jamais vu'} />
            <Chiffre l="Trajets enregistrés" v={`${l.jours_trajets.length} jour${l.jours_trajets.length > 1 ? 's' : ''}`} sub={`${l.chemins_collectes} chemin${l.chemins_collectes > 1 ? 's' : ''} du dernier kilomètre`} />
          </section>
          <Panel title="Missions (50 dernières)" className="overflow-hidden">
            <Tableau entetes={['Colis', 'Date', 'Boutique', 'Statut', 'Distance', 'Frais de livraison']} vide="Aucune mission."
              lignes={l.missions.map((m) => [`HX-${m.id.slice(0, 4).toUpperCase()}`, jour(m.le), m.boutique, m.incident ? `${m.statut} · ${m.incident}` : m.statut, m.distance_km != null ? `${m.distance_km} km` : '—', g(m.delivery_fee_gnf)])} />
          </Panel>
          {l.jours_trajets.length > 0 && (
            <Panel title="Jours de trajets">
              <div className="flex flex-wrap gap-2 px-[18px] pb-[18px]">
                {l.jours_trajets.map((t) => <Link key={t.jour} href={`/trajets?livreur=${i.id}&jour=${t.jour}`} className="rounded-full border border-line bg-card px-3 py-1.5 text-[12.5px] font-bold hover:border-blue">{jour(t.jour)} · {t.points} points</Link>)}
              </div>
            </Panel>
          )}
        </>
      )}
      {voir('argent') && (
        <>
          <section aria-label="Soldes" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {d.argent.soldes.length === 0 && <Chiffre l="Grand livre" v="Aucune écriture" />}
            {d.argent.soldes.map((s) => <Chiffre key={s.compte} l={COMPTE[s.compte] ?? s.compte} v={`${g(s.solde_gnf)} GNF`} sub={`${s.ecritures} écriture${s.ecritures > 1 ? 's' : ''}`} />)}
          </section>
          <Panel title="Écritures du grand livre (100 dernières)" className="overflow-hidden">
            <Tableau entetes={['Opération', 'Date', 'Compte', 'Colis', 'Montant']} vide="Aucune écriture."
              lignes={d.argent.ecritures.map((e) => [SORTE[e.sorte] ?? e.sorte, jour(e.le), COMPTE[e.compte] ?? e.compte, e.colis ?? '—', <Signe key="m" n={e.montant_gnf} />])} />
          </Panel>
          <Panel title="Versements reçus" className="overflow-hidden">
            <Tableau entetes={['Date', 'Moyen', 'Référence', 'Montant']} vide="Aucun versement."
              lignes={d.argent.versements.map((v) => [jour(v.le), v.moyen, v.reference ?? '—', g(v.montant_gnf)])} />
          </Panel>
        </>
      )}
      {voir('litiges') && (
        <>
          <Panel title="Litiges" className="overflow-hidden">
            <Tableau entetes={['Motif', 'Date', 'Boutique', 'Rôle', 'Statut', 'Remboursé']} vide="Aucun litige."
              lignes={d.litiges.map((x) => [x.motif, jour(x.le), x.boutique, x.role, x.decision ?? x.statut, x.rembourse_gnf ? g(x.rembourse_gnf) : '—'])} />
          </Panel>
          <Panel title="Incidents à la porte" className="overflow-hidden">
            <Tableau entetes={['Incident', 'Date', 'Colis', 'Boutique', 'Rôle']} vide="Aucun incident."
              lignes={d.incidents.map((x) => [`${x.sorte}${x.note ? ` · ${x.note}` : ''}`, jour(x.le), x.colis, x.boutique, x.role])} />
          </Panel>
          <Panel title="Avis donnés" className="overflow-hidden">
            <Tableau entetes={['Boutique', 'Date', 'Note', 'Commentaire']} vide="Aucun avis."
              lignes={d.avis_donnes.map((x) => [x.boutique, jour(x.le), `${x.note} / 5${x.masque ? ' (masqué)' : ''}`, x.commentaire ?? '—'])} />
          </Panel>
        </>
      )}
      {voir('journal') && (
        <Panel title="Journal de l’équipe sur cet acteur" className="overflow-hidden">
          <Tableau entetes={['Action', 'Date', 'Par', 'Motif']} vide="Aucune action de l’équipe."
            lignes={d.journal.map((j) => [j.action.replace(/_/g, ' '), jour(j.le), j.qui, j.motif ?? '—'])} />
        </Panel>
      )}
      {(onglet === 'tout' || onglet === 'journal') && <Notes cible={`personne:${id}`} />}
    </>
  );
}

const COMPTE: Record<string, string> = { buyer: 'Client (à rembourser)', shop: 'Boutique (à verser)', courier: 'Gains du livreur', courier_cash: 'Espèces du livreur' };
function Signe({ n }: { n: number }): ReactNode {
  return <span className={n < 0 ? 'text-danger-ink' : 'text-[#1f6b3a]'}>{n > 0 ? '+' : ''}{g(n)}</span>;
}
