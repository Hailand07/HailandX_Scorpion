'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { alertes, variation, type Direction } from '@/lib/direction';
import { objectif, verdict } from '@/lib/synthese';
import { usePeriode } from '@/components/Periode';

type Quoi = 'revenus' | 'depenses' | 'commandes' | 'livraisons' | 'clients';
interface Ligne { at: string; libelle: string; montant_gnf: number; ref: string }
const TITRE_DETAIL: Record<Quoi, string> = { revenus: 'Ce que Hailand a généré (grand livre)', depenses: 'Dépenses et investissements', commandes: 'Commandes de la période', livraisons: 'Livraisons de la période (part du livreur)', clients: 'Clients actifs' };
const KIND: Record<string, string> = { commission: 'Commission', marge_livraison: 'Marge de livraison', frais_paiement: 'Frais de paiement', frais_paiement_ajustement: 'Frais de paiement (ajustement)', frais_paiement_annulation: 'Frais retenus à l’acheteur', annulation_commission: 'Commission annulée', remboursement_partiel_commission: 'Commission remboursée', indemnite_livreur: 'Indemnité livreur', frais_retour: 'Frais de retour' };

/**
 * Pilotage → Synthèse (refonte §105.5) : la page répond — phrase-verdict, résultat (généré − dépensé), objectif de rentabilité,
 * situation, points d'attention, chiffres par commande et par client. Avant : « Direction » et ses 5 questions affichées telles quelles.
 * Direction (lot C4, `HAILANDX.md` §104.4) : les 5 questions — combien Hailand a généré, dépensé, doit, possède, gagne-t-elle ou
 * perd-elle — puis les 12 indicateurs (ECONOMIE_HAILAND.md E9), comparés à la période précédente. Chaque chiffre s'ouvre sur les
 * opérations qui le composent. Lu dans la base (fn_console_direction, fn_console_detail) : rien n'est estimé dans le navigateur.
 */
export default function DirectionPage() {
  const { sb } = useConsole();
  const { p, selecteur } = usePeriode('mois');
  const [d, setD] = useState<Direction | null>(null);
  const [avant, setAvant] = useState<Direction | null>(null);
  const [ecarts, setEcarts] = useState(0);
  const [erreur, setErreur] = useState(false);
  const [detail, setDetail] = useState<{ quoi: Quoi; lignes: Ligne[] | null } | null>(null);

  const load = useCallback(async () => {
    const [a, b, e] = await Promise.all([
      sb.rpc('fn_console_direction', { p_debut: p.debut, p_fin: p.fin }),
      sb.rpc('fn_console_direction', { p_debut: p.avantDebut, p_fin: p.avantFin }),
      sb.from('rapprochements').select('id', { count: 'exact', head: true }).eq('statut', 'ecart_a_traiter'),
    ]);
    setErreur(Boolean(a.error));
    if (!a.error) setD(a.data as Direction);
    if (!b.error) setAvant(b.data as Direction);
    setEcarts(e.count ?? 0);
  }, [sb, p.debut, p.fin, p.avantDebut, p.avantFin]);
  useEffect(() => { void load(); setDetail(null); }, [load]);

  async function ouvrir(quoi: Quoi) {
    if (detail?.quoi === quoi) return setDetail(null);
    setDetail({ quoi, lignes: null });
    const { data } = await sb.rpc('fn_console_detail', { p_quoi: quoi, p_debut: p.debut, p_fin: p.fin });
    setDetail({ quoi, lignes: (data as Ligne[]) ?? [] });
  }

  const v = (k: keyof Direction) => (d && avant ? variation(Number(d[k] ?? 0), Number(avant[k] ?? 0)) : null);
  const t = d?.tresorerie;
  const gagne = d ? d.resultat_gnf >= 0 : null;
  const liste = d ? alertes(d, ecarts) : [];
  const obj = d ? objectif(d, p) : null;

  return (
    <>
      <PageHead title="Synthèse" sub={d ? verdict(d, avant, p) : erreur ? 'Les chiffres n’ont pas pu être lus.' : `${p.libelle} · lecture des chiffres…`} />
      {selecteur}
      {erreur && <p role="alert" className="rounded-[12px] bg-danger-soft px-4 py-3 text-[13.5px] font-semibold text-danger-ink">Les chiffres n’ont pas pu être lus. <button type="button" onClick={() => void load()} className="underline">Réessayer</button></p>}

      {/* Le résultat d'abord : généré − dépensé = résultat. Généré et dépensé s'ouvrent sur leurs opérations. */}
      <Panel label="Résultat de la période">
        <div className="grid gap-4 px-[18px] py-4 md:grid-cols-[1.1fr_auto_1fr_auto_1fr] md:items-center">
          <Bloc l="Généré" v={d ? formatGnf(d.genere_gnf) : '…'} sub={d ? `commission ${formatGnf(d.commission_gnf, false)} · livraison ${formatGnf(d.marge_livraison_gnf, false)}` : ''} delta={v('genere_gnf')} onClick={() => void ouvrir('revenus')} actif={detail?.quoi === 'revenus'} />
          <span aria-hidden="true" className="hidden text-[22px] text-faint md:block">−</span>
          <Bloc l="Dépensé" v={d ? formatGnf(d.depense_gnf) : '…'} sub={d ? `fixes ${formatGnf(d.charges_fixes_gnf, false)} · variables ${formatGnf(d.charges_variables_gnf, false)} · usure ${formatGnf(d.usure_gnf, false)} · frais ${formatGnf(d.frais_paiement_gnf, false)}` : ''} delta={v('depense_gnf')} inverse onClick={() => void ouvrir('depenses')} actif={detail?.quoi === 'depenses'} />
          <span aria-hidden="true" className="hidden text-[22px] text-faint md:block">=</span>
          <div className={`flex flex-col gap-1 rounded-[12px] px-4 py-3 ${gagne === false ? 'bg-danger-soft' : gagne ? 'bg-ok-soft' : 'bg-sand'}`}>
            <span className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-muted">Résultat<Delta delta={v('resultat_gnf')} /></span>
            <span className={`font-mono text-[24px] font-semibold tracking-[-0.02em] ${gagne === false ? 'text-danger-ink' : gagne ? 'text-ok' : ''}`}>{d ? `${d.resultat_gnf < 0 ? '−' : '+'} ${formatGnf(Math.abs(d.resultat_gnf))}` : '…'}</span>
            <span className="text-[12px] text-muted">{d ? (gagne ? 'Hailand gagne de l’argent' : 'Hailand perd de l’argent') : ''}</span>
          </div>
        </div>
      </Panel>

      {/* Objectif : la rentabilité, en colis remis par jour. */}
      {d && (
        <Panel label="Objectif de rentabilité">
          <div className="flex flex-col gap-2.5 px-[18px] py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[14.5px] font-semibold">Objectif : couvrir les charges fixes</span>
              <span className="text-[13px] text-muted">{obj ? <>Rythme : <strong className="font-mono font-semibold text-ink">{obj.parJour.toLocaleString('fr-FR')}</strong> colis remis par jour · il en faut {obj.cible}</> : d.marge_par_colis_gnf != null && d.marge_par_colis_gnf <= 0 ? 'La marge par commande doit d’abord devenir positive' : 'Saisissez les charges fixes pour calculer le seuil'}</span>
            </div>
            {obj && (
              <span className="relative h-2.5 w-full overflow-hidden rounded-full bg-sand" aria-hidden="true">
                <span className={`absolute inset-y-0 left-0 rounded-full ${obj.part >= 1 ? 'bg-ok' : obj.part >= 0.6 ? 'bg-warn' : 'bg-danger'}`} style={{ width: `${Math.min(100, Math.max(3, obj.part * 100))}%` }} />
              </span>
            )}
            {obj && <span className="text-[12.5px] text-muted">{obj.part >= 1 ? `À ce rythme, les colis remis couvrent les charges fixes du mois (${formatGnf(d.charges_fixes_mois_gnf)}). Le résultat ci-dessus compte déjà toutes les dépenses enregistrées.` : `À ce rythme, les charges fixes ne sont pas couvertes : il manque ${Math.max(0, Math.ceil((obj.cible - obj.parJour) * 10) / 10).toLocaleString('fr-FR')} colis par jour. Marge par commande : ${formatGnf(d.marge_par_colis_gnf ?? 0)} ; charges fixes : ${formatGnf(d.charges_fixes_mois_gnf)} par mois.`}</span>}
          </div>
        </Panel>
      )}

      <section aria-label="Situation" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indic l="Argent libre" sub="trésorerie − argent des autres" v={t ? formatGnf(t.libre_gnf) : '…'} href="/argent" rouge={Boolean(t && t.libre_gnf < 0)} />
        <Indic l="Argent des autres" sub="vendeurs, livreurs, clients, séquestre" v={t ? formatGnf(t.autres_total_gnf) : '…'} href="/argent" />
        <Indic l="À recevoir" sub="espèces chez les livreurs" v={t ? formatGnf(t.a_recevoir_livreurs_gnf) : '…'} href="/livreurs" />
      </section>

      {liste.length > 0 && (
        <Panel title="Points d’attention" className="overflow-hidden">
          <ul>{liste.map((a) => <li key={a.texte} className="flex items-start gap-2.5 border-t border-line-soft px-[18px] py-2.5 text-[13.5px]"><span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${a.niveau === 'rouge' ? 'bg-danger' : 'bg-warn'}`} />{a.texte}</li>)}</ul>
        </Panel>
      )}

      <Panel title="Par commande et par client">
        <div className="grid grid-cols-2 gap-px border-t border-line-soft bg-line-soft lg:grid-cols-3 xl:grid-cols-6">
          <Cellule l="Volume des ventes" v={d ? formatGnf(d.gmv_gnf) : '…'} sub={d ? `${d.colis} colis commandés` : ''} delta={v('gmv_gnf')} onClick={() => void ouvrir('commandes')} />
          <Cellule l="Colis remis" v={d ? String(d.colis_remis) : '…'} sub={d ? `${d.colis_annules} annulé${d.colis_annules > 1 ? 's' : ''}` : ''} delta={v('colis_remis')} />
          <Cellule l="Marge par commande" v={d?.marge_par_colis_gnf != null ? formatGnf(d.marge_par_colis_gnf) : '—'} sub="par colis remis" rouge={d?.marge_par_colis_gnf != null && d.marge_par_colis_gnf <= 0} />
          <Cellule l="Coût d’une livraison" v={d?.cout_livraison_gnf != null ? formatGnf(d.cout_livraison_gnf) : '—'} sub="part du livreur" onClick={() => void ouvrir('livraisons')} />
          <Cellule l="Clients actifs" v={d ? String(d.clients_actifs) : '…'} sub={d ? `${d.nouveaux_clients} nouveau${d.nouveaux_clients > 1 ? 'x' : ''}` : ''} delta={v('clients_actifs')} onClick={() => void ouvrir('clients')} />
          <Cellule l="Coût d’un client" v={d?.cac_gnf != null ? formatGnf(d.cac_gnf) : '—'} sub={d ? `marketing ${formatGnf(d.marketing_gnf, false)}` : ''} />
        </div>
        <p className="border-t border-line-soft px-[18px] py-3 text-[12px] leading-snug text-muted">Le volume des ventes (ce que les clients achètent) n’est pas ce que gagne Hailand. Marge par commande = (généré − frais de paiement − charges variables) ÷ colis remis. Seuil = charges fixes du mois ÷ marge par commande. Touchez un chiffre pour voir les opérations qui le composent.</p>
      </Panel>

      {detail && (
        <Panel title={TITRE_DETAIL[detail.quoi]} right={<button type="button" onClick={() => setDetail(null)} className="text-[13px] font-semibold text-info">Fermer</button>} className="overflow-hidden">
          {detail.lignes === null && <p className="border-t border-line-soft px-[18px] py-4 text-[13.5px] text-muted">Chargement…</p>}
          {detail.lignes?.length === 0 && <p className="border-t border-line-soft px-[18px] py-4 text-[13.5px] text-muted">Aucune opération sur la période.</p>}
          <ul>
            {detail.lignes?.map((l, i) => (
              <li key={i} className="flex items-center gap-3 border-t border-line-soft px-[18px] py-2">
                <span className="w-[70px] shrink-0 font-mono text-[12px] text-muted">{new Date(l.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                <span className="min-w-0 flex-1 truncate text-[13.5px]">{KIND[l.libelle] ?? l.libelle}{l.ref ? <span className="text-muted"> · {l.ref}</span> : null}</span>
                <span className={`shrink-0 font-mono text-[13.5px] font-semibold ${l.montant_gnf < 0 ? 'text-danger-ink' : ''}`}>{formatGnf(l.montant_gnf, false)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

function Delta({ delta, inverse }: { delta: number | null; inverse?: boolean }) {
  if (delta === null) return null;
  const bon = inverse ? delta <= 0 : delta >= 0;
  return <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${bon ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger-ink'}`}>{delta > 0 ? '+' : ''}{delta} %</span>;
}

function Bloc({ l, v, sub, delta, inverse, onClick, actif }: { l: string; v: string; sub: string; delta: number | null; inverse?: boolean; onClick: () => void; actif: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={actif} className={`flex min-w-0 flex-col gap-1 rounded-[12px] px-3 py-2 text-left hover:bg-[#fafaf8] ${actif ? 'ring-2 ring-ink' : ''}`}>
      <span className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-muted">{l}<Delta delta={delta} inverse={inverse} /></span>
      <span className="font-mono text-[20px] font-semibold tracking-[-0.02em]">{v}</span>
      <span className="text-[12px] leading-snug text-muted">{sub}</span>
    </button>
  );
}

function Indic({ l, v, sub, href, rouge }: { l: string; v: string; sub: string; href: string; rouge?: boolean }) {
  return (
    <Link href={href} className={`group flex min-w-0 flex-col gap-1 rounded-[16px] border bg-card px-4 py-3.5 hover:border-faint ${rouge ? 'border-danger/40' : 'border-line-soft'}`}>
      <span className="flex items-center justify-between text-[12.5px] font-medium text-muted">{l}<span aria-hidden="true" className="text-faint opacity-0 group-hover:opacity-100">→</span></span>
      <span className={`truncate font-mono text-[19px] font-semibold tracking-[-0.02em] ${rouge ? 'text-danger' : ''}`}>{v}</span>
      <span className="truncate text-[12px] text-muted">{sub}</span>
    </Link>
  );
}

function Cellule({ l, v, sub, delta = null, onClick, rouge }: { l: string; v: string; sub: string; delta?: number | null; onClick?: () => void; rouge?: boolean }) {
  const corps = (
    <>
      <span className="flex items-center justify-between gap-1.5 text-[12px] font-medium text-muted">{l}<Delta delta={delta} /></span>
      <span className={`truncate font-mono text-[16px] font-semibold ${rouge ? 'text-danger' : ''}`}>{v}</span>
      <span className="truncate text-[11.5px] text-muted">{sub}</span>
    </>
  );
  const cls = 'flex min-w-0 flex-col gap-1 bg-card px-4 py-3 text-left';
  return onClick ? <button type="button" onClick={onClick} className={`${cls} hover:bg-[#fafaf8]`}>{corps}</button> : <div className={cls}>{corps}</div>;
}
