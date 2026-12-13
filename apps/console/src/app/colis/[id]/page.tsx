'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { btn, Flash, PageHead, Panel, useAction, useConsole } from '@/components/ConsoleShell';
import { ETAPE_HISTORIQUE, INCIDENT, STATUT } from '@/lib/colis';
import { duree, lisible } from '@/lib/file';
import { phoneText } from '@/lib/format';
import { Notes } from '@/components/Notes';
import { ETATS_REGLEMENT, type Part } from '@hailandx/commerce';
import { chargerReglements, type LigneReglement } from '@/lib/reglements';

interface Personne { id: string | null; nom: string; telephone: string | null }
interface Fiche {
  id: string; code: string; status: string; cree_le: string; remis_le: string | null; montant_gnf: number; livraison_gnf: number; especes_gnf: number | null;
  distance_km: number | null; paiement: string | null; paiement_statut: string | null;
  annulation: { motif: string | null; par: string | null } | null; incident: { sorte: string; note: string | null; le: string } | null;
  boutique: { id: string; nom: string; telephone: string | null; proprietaire: string }; client: Personne;
  livreur: (Personne & { vehicule: string | null }) | null;
  adresse: { code: string | null; quartier: string | null; commune: string | null; repere: string | null };
  articles: { nom: string; variante: string | null; quantite: number; prix_gnf: number }[];
  etapes: { sorte: string; le: string; par: string; photo: boolean }[];
  litige: { id: string; motif: string | null; statut: string; le: string } | null;
}
const heure = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const minutes = (a: string, b: string) => Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60_000));
const PAIEMENT: Record<string, string> = { livraison: 'À la livraison (espèces)', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', carte: 'Carte' };

/**
 * Fiche d'un colis (§105.3) : où il en est, son historique étape par étape avec le temps de chaque étape, les 3 personnes
 * (boutique, client, livreur) avec leur numéro et leur dossier, l'adresse, l'argent. Action : annuler (motif obligatoire).
 */
export default function FicheColisPage() {
  const { sb } = useConsole();
  const { id } = useParams<{ id: string }>();
  const { busy, msg, run } = useAction();
  const [f, setF] = useState<Fiche | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annuler, setAnnuler] = useState<string | null>(null);
  // §112 : règlement de ce colis (part de chacun, réglée ou pas), calculé comme dans Argent → Par mission.
  const [reglement, setReglement] = useState<LigneReglement | null | 'erreur'>(null);
  useEffect(() => { void chargerReglements(sb).then((r) => setReglement('erreur' in r ? 'erreur' : r.lignes.find((l) => l.id === id) ?? null)); }, [sb, id]);
  const lire = useCallback(async () => {
    const { data, error } = await sb.rpc('fn_console_colis_fiche', { p_id: id });
    if (error) setErreur(/introuvable/.test(error.message) ? 'ce colis n’existe pas' : 'la lecture a échoué, réessayez'); else { setErreur(null); setF(data as Fiche); }
  }, [sb, id]);
  useEffect(() => { void lire(); }, [lire]);

  if (erreur) return <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Fiche illisible : {erreur}. <Link href="/colis" className="underline">Retour aux colis</Link></p>;
  if (!f) return <section className="h-60 animate-pulse rounded-[16px] bg-card" />;
  const fini = ['remis', 'annule'].includes(f.status);
  const dernier = f.etapes[f.etapes.length - 1];
  const sub = `${STATUT[f.status] ?? f.status}${!fini && dernier ? ` depuis ${duree(minutes(dernier.le, new Date().toISOString()))}` : ''} · ${f.boutique.nom} → ${f.adresse.quartier ?? 'adresse à préciser'}`;

  return (
    <>
      <nav aria-label="Fil d’Ariane" className="-mb-2 text-[13px] text-muted"><Link href="/colis" className="hover:text-ink">Colis en direct</Link> / <span className="font-mono">{f.code}</span></nav>
      <PageHead title={`Colis ${f.code}`} sub={sub} right={!fini && annuler === null ? <button type="button" onClick={() => setAnnuler('')} className={btn.danger}>Annuler le colis</button> : undefined} />
      <Flash msg={msg} />
      {f.annulation && <Bandeau ton="gris">Annulé{f.annulation.par ? ` par ${f.annulation.par === 'equipe' ? 'l’équipe' : f.annulation.par}` : ''}{f.annulation.motif ? ` : « ${f.annulation.motif} »` : ''}.</Bandeau>}
      {f.incident && <Bandeau ton="rouge">{INCIDENT[f.incident.sorte] ?? lisible(f.incident.sorte)} le {heure(f.incident.le)}{f.incident.note ? ` : « ${f.incident.note} »` : ''}. <Link href="/incidents" className="underline">Décider</Link></Bandeau>}
      {f.litige && <Bandeau ton={f.litige.statut === 'ouvert' ? 'rouge' : 'gris'}>Litige {f.litige.statut === 'ouvert' ? 'ouvert' : 'clos'} le {heure(f.litige.le)}{f.litige.motif ? ` : ${lisible(f.litige.motif)}` : ''}. <Link href="/litiges" className="underline">Voir le litige</Link></Bandeau>}
      {annuler !== null && (
        <Panel title="Annuler ce colis" className="border-danger/40">
          <form className="flex flex-col gap-3 border-t border-line-soft px-[18px] py-4" onSubmit={async (e) => {
            e.preventDefault(); if (annuler.trim().length < 3) return;
            if (await run(sb.rpc('fn_parcel_cancel', { p_parcel: f.id, p_reason: annuler.trim(), p_restock: true }), 'Colis annulé. Le client, la boutique et le livreur sont prévenus.', lire)) setAnnuler(null);
          }}>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium text-muted">Motif (visible par le client et la boutique)
              <input autoFocus value={annuler} onChange={(e) => setAnnuler(e.target.value)} maxLength={300} placeholder="Ex. client injoignable après 3 appels" className="h-11 rounded-[10px] border border-line bg-card px-3 text-[14.5px] text-ink outline-none focus:border-ink" />
            </label>
            <p className="text-[12.5px] text-muted">Les règles habituelles s’appliquent selon l’étape : stock remis en vente, frais du livreur s’il s’était déplacé, remboursement si le client a payé.</p>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || annuler.trim().length < 3} className={btn.danger}>Confirmer l’annulation</button>
              <button type="button" onClick={() => setAnnuler(null)} className={btn.line}>Garder le colis</button>
            </div>
          </form>
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-4">
          <Panel title="Historique">
            <ol className="flex flex-col px-[18px] pb-4">
              {f.etapes.map((e, i) => {
                const suivante = f.etapes[i + 1];
                const actuelle = !suivante && !fini;
                return (
                  <li key={`${e.sorte}-${i}`} className="relative flex gap-3 pb-4 pl-1 last:pb-0">
                    {suivante && <span aria-hidden="true" className="absolute bottom-0 left-[9px] top-5 w-px bg-line" />}
                    <span aria-hidden="true" className={`relative mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 ${actuelle ? 'border-ink bg-lime' : e.sorte === 'annule' || e.sorte === 'litige' || e.sorte === 'code_faux' ? 'border-danger bg-card' : 'border-ink bg-ink'}`} />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[14px] font-semibold">{ETAPE_HISTORIQUE[e.sorte] ?? lisible(e.sorte)}{e.photo ? <span className="font-normal text-muted"> · photo</span> : null}</span>
                      <span className="text-[12.5px] text-muted">{heure(e.le)} · {e.par}{suivante ? ` · ${duree(minutes(e.le, suivante.le))} avant l’étape suivante` : actuelle ? ` · depuis ${duree(minutes(e.le, new Date().toISOString()))}` : ''}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
            {f.remis_le && <p className="border-t border-line-soft px-[18px] py-3 text-[13px] text-muted">De la commande à la remise : <strong className="font-semibold text-ink">{duree(minutes(f.cree_le, f.remis_le))}</strong></p>}
          </Panel>
          <Panel title={`Articles · ${f.articles.reduce((s, a) => s + a.quantite, 0)}`}>
            <ul className="px-[18px] pb-2">
              {f.articles.map((a, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 border-t border-line-soft py-2.5 text-[14px]">
                  <span className="min-w-0">{a.nom}{a.variante ? <span className="text-muted"> · {a.variante}</span> : null}{a.quantite > 1 ? <span className="text-muted"> × {a.quantite}</span> : null}</span>
                  <span className="shrink-0 font-mono text-[13px]">{formatGnf(a.prix_gnf * a.quantite, false)}</span>
                </li>
              ))}
            </ul>
          </Panel>
          <Notes cible={`colis:${f.id}`} />
        </div>
        <div className="flex flex-col gap-4">
          <Panel title="Personnes">
            <Personne role="Boutique" nom={f.boutique.nom} tel={f.boutique.telephone} dossier={`/dossiers/${f.boutique.proprietaire}`} />
            <Personne role="Client" nom={f.client.nom} tel={f.client.telephone} dossier={f.client.id ? `/dossiers/${f.client.id}` : null} />
            {f.livreur ? <Personne role={`Livreur${f.livreur.vehicule ? ` · ${f.livreur.vehicule}` : ''}`} nom={f.livreur.nom} tel={f.livreur.telephone} dossier={`/dossiers/${f.livreur.id}`} />
              : <p className="border-t border-line-soft px-[18px] py-3 text-[13px] text-muted">Pas encore de livreur.</p>}
          </Panel>
          <Panel title="Adresse">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line-soft px-[18px] py-3 text-[13.5px]">
              <dt className="text-muted">Code</dt><dd className="font-mono">{f.adresse.code ?? '—'}</dd>
              <dt className="text-muted">Quartier</dt><dd>{[f.adresse.quartier, f.adresse.commune].filter(Boolean).join(', ') || '—'}</dd>
              {f.adresse.repere && <><dt className="text-muted">Repère</dt><dd>{f.adresse.repere}</dd></>}
              {f.distance_km != null && <><dt className="text-muted">Distance</dt><dd>{Number(f.distance_km).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km</dd></>}
            </dl>
          </Panel>
          <Panel title="Argent">
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 border-t border-line-soft px-[18px] py-3 text-[13.5px]">
              <dt className="text-muted">Articles</dt><dd className="text-right font-mono">{formatGnf(f.montant_gnf, false)}</dd>
              <dt className="text-muted">Livraison</dt><dd className="text-right font-mono">{formatGnf(f.livraison_gnf, false)}</dd>
              {f.especes_gnf ? <><dt className="text-muted">Espèces à encaisser</dt><dd className="text-right font-mono">{formatGnf(f.especes_gnf, false)}</dd></> : null}
              <dt className="text-muted">Paiement</dt><dd className="text-right">{PAIEMENT[f.paiement ?? ''] ?? lisible(f.paiement ?? '—')}{f.paiement_statut ? <span className="text-muted"> · {lisible(f.paiement_statut)}</span> : null}</dd>
            </dl>
            {f.status === 'remis' && (
              <div className="border-t border-line-soft px-[18px] py-3 text-[13.5px]">
                <p className="mb-1.5 flex items-center justify-between font-semibold">Règlement <Link href="/argent/missions" className="text-[12.5px] font-semibold text-info">Toutes les missions</Link></p>
                {reglement === 'erreur' ? <p className="text-danger-ink">Lecture du grand livre impossible.</p>
                  : !reglement ? <p className="text-muted">Lecture…</p>
                  : <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
                      <LigneP l="Vendeur" p={reglement.vendeur} />
                      <LigneP l={reglement.livreur.garde > 0 ? 'Livreur (gardé sur les espèces)' : 'Livreur'} p={reglement.livreur} />
                      <LigneP l={`Hailand (commission ${formatGnf(reglement.hailand.commission, false)}${reglement.hailand.marge ? `, livraison ${formatGnf(reglement.hailand.marge, false)}` : ''})`} p={reglement.hailand} />
                      {reglement.a_reverser && <LigneP l="Espèces à reverser par le livreur" p={reglement.a_reverser} />}
                    </dl>}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

/** Une part du règlement : montant, réglée ou non, et ce qu'il reste. */
function LigneP({ l, p }: { l: string; p: Part }) {
  const ton = p.etat === 'regle' ? 'text-ok' : p.etat === 'partiel' ? 'text-warn-ink' : p.etat === 'a_regler' ? 'text-danger-ink' : 'text-muted';
  return <><dt className="text-muted">{l}</dt><dd className="text-right"><span className="font-mono">{formatGnf(p.montant, false)}</span> <span className={`text-[12px] font-semibold ${ton}`}>{ETATS_REGLEMENT[p.etat]}{p.etat === 'partiel' ? ` · reste ${formatGnf(p.reste, false)}` : ''}</span></dd></>;
}

function Personne({ role, nom, tel, dossier }: { role: string; nom: string; tel: string | null; dossier: string | null }) {
  return (
    <div className="flex items-center gap-3 border-t border-line-soft px-[18px] py-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-[12px] text-muted">{role}</span>
        <span className="truncate text-[14.5px] font-semibold">{nom}</span>
        {tel && <span className="select-all text-[13px] text-muted">{phoneText(tel)}</span>}
      </div>
      {dossier && <Link href={dossier} className={btn.small}>Dossier</Link>}
    </div>
  );
}

function Bandeau({ ton, children }: { ton: 'rouge' | 'gris'; children: ReactNode }) {
  return <p role={ton === 'rouge' ? 'alert' : undefined} className={`rounded-[12px] px-4 py-3 text-[13.5px] font-semibold ${ton === 'rouge' ? 'bg-danger-soft text-danger-ink' : 'bg-sand text-muted'}`}>{children}</p>;
}
