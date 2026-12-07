'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatGnf } from '@hailandx/commerce';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { alertes, periode, variation, type Choix, type Direction } from '@/lib/direction';

type Quoi = 'revenus' | 'depenses' | 'commandes' | 'livraisons' | 'clients';
interface Ligne { at: string; libelle: string; montant_gnf: number; ref: string }
const TITRE_DETAIL: Record<Quoi, string> = { revenus: 'Ce que Hailand a généré (grand livre)', depenses: 'Dépenses et investissements', commandes: 'Commandes de la période', livraisons: 'Livraisons de la période (part du livreur)', clients: 'Clients actifs' };
const KIND: Record<string, string> = { commission: 'Commission', marge_livraison: 'Marge de livraison', frais_paiement: 'Frais de paiement', frais_paiement_ajustement: 'Frais de paiement (ajustement)', frais_paiement_annulation: 'Frais retenus à l’acheteur', annulation_commission: 'Commission annulée', remboursement_partiel_commission: 'Commission remboursée', indemnite_livreur: 'Indemnité livreur', frais_retour: 'Frais de retour' };
const champ = 'h-10 rounded-[12px] border border-line bg-card px-3 text-[13.5px] font-semibold outline-none focus:border-blue';

/**
 * Direction (lot C4, `HAILANDX.md` §104.4) : les 5 questions — combien Hailand a généré, dépensé, doit, possède, gagne-t-elle ou
 * perd-elle — puis les 12 indicateurs (ECONOMIE_HAILAND.md E9), comparés à la période précédente. Chaque chiffre s'ouvre sur les
 * opérations qui le composent. Lu dans la base (fn_console_direction, fn_console_detail) : rien n'est estimé dans le navigateur.
 */
export default function DirectionPage() {
  const { sb } = useConsole();
  const [choix, setChoix] = useState<Choix>('mois');
  const [du, setDu] = useState(''); const [au, setAu] = useState('');
  const p = periode(choix, new Date(), du || undefined, au || undefined);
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

  return (
    <>
      <PageHead title="Direction" sub={`${p.libelle} · comparé à ${p.comparaison}`} />
      <div role="tablist" aria-label="Période" className="flex flex-wrap items-center gap-2">
        {([['jour', 'Aujourd’hui'], ['semaine', 'Cette semaine'], ['mois', 'Ce mois'], ['annee', 'Cette année'], ['perso', 'Période…']] as const).map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={choix === id} onClick={() => setChoix(id)} className={`h-10 rounded-full px-4 text-[13.5px] font-extrabold ${choix === id ? 'bg-ink text-white' : 'border border-line bg-card'}`}>{l}</button>
        ))}
        {choix === 'perso' && <><input type="date" value={du} onChange={(e) => setDu(e.target.value)} aria-label="Du" className={champ} /><input type="date" value={au} onChange={(e) => setAu(e.target.value)} aria-label="Au" className={champ} /></>}
      </div>
      {erreur && <p role="alert" className="rounded-2xl bg-[#fbeae5] px-4 py-3 text-[13.5px] font-bold text-[#a3321f]">Les chiffres n’ont pas pu être lus. <button type="button" onClick={() => void load()} className="underline">Réessayer</button></p>}

      <section aria-label="Les 5 questions" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Question n={1} q="Combien Hailand a-t-elle généré ?" v={d ? formatGnf(d.genere_gnf) : '…'} sub={d ? `Commission ${formatGnf(d.commission_gnf, false)} · livraison ${formatGnf(d.marge_livraison_gnf, false)}` : ''} delta={v('genere_gnf')} onClick={() => void ouvrir('revenus')} actif={detail?.quoi === 'revenus'} />
        <Question n={2} q="Combien a-t-elle dépensé ?" v={d ? formatGnf(d.depense_gnf) : '…'} sub={d ? `Fixes ${formatGnf(d.charges_fixes_gnf, false)} · variables ${formatGnf(d.charges_variables_gnf, false)} · usure ${formatGnf(d.usure_gnf, false)} · frais de paiement ${formatGnf(d.frais_paiement_gnf, false)}` : ''} delta={v('depense_gnf')} inverse onClick={() => void ouvrir('depenses')} actif={detail?.quoi === 'depenses'} />
        <Question n={3} q="Combien doit-elle aux autres ?" v={t ? formatGnf(t.autres_total_gnf) : '…'} sub={t ? `Vendeurs ${formatGnf(t.autres.vendeurs_gnf ?? 0, false)} · livreurs ${formatGnf(t.autres.livreurs_gnf ?? 0, false)} · clients ${formatGnf(t.autres.clients_gnf ?? 0, false)} · séquestre ${formatGnf(t.autres.sequestre_gnf ?? 0, false)}` : ''} href="/argent" />
        <Question n={4} q="Combien possède-t-elle réellement ?" v={t ? formatGnf(t.libre_gnf) : '…'} sub={t ? `Argent libre · trésorerie ${formatGnf(t.tresorerie_gnf, false)} − argent des autres` : ''} rouge={Boolean(t && t.libre_gnf < 0)} href="/comptabilite" />
        <Question n={5} q="Gagne-t-elle ou perd-elle ?" v={d ? `${gagne ? 'Gagne' : 'Perd'} ${formatGnf(Math.abs(d.resultat_gnf))}` : '…'} sub={d ? 'Résultat = généré − dépensé' : ''} delta={v('resultat_gnf')} rouge={gagne === false} vert={gagne === true && Boolean(d?.resultat_gnf)} />
      </section>

      {liste.length > 0 && (
        <Panel title="Alertes" className="overflow-hidden">
          <ul>{liste.map((a) => <li key={a.texte} className="flex items-start gap-2.5 border-t border-[#f0ede6] px-[18px] py-2.5 text-[13.5px] font-bold"><span aria-hidden="true" className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${a.niveau === 'rouge' ? 'bg-[#c2410c]' : 'bg-[#e0a100]'}`} />{a.texte}</li>)}</ul>
        </Panel>
      )}

      <section aria-label="Indicateurs" className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
        <Indic l="Chiffre d’affaires" v={d ? formatGnf(d.genere_gnf) : '…'} delta={v('genere_gnf')} onClick={() => void ouvrir('revenus')} />
        <Indic l="Dépenses" v={d ? formatGnf(d.depense_gnf) : '…'} delta={v('depense_gnf')} inverse onClick={() => void ouvrir('depenses')} />
        <Indic l="Résultat net" v={d ? formatGnf(d.resultat_gnf) : '…'} delta={v('resultat_gnf')} />
        <Indic l="Trésorerie" v={t ? formatGnf(t.tresorerie_gnf) : '…'} href="/comptabilite" />
        <Indic l="À recevoir" sub="espèces chez les livreurs" v={t ? formatGnf(t.a_recevoir_livreurs_gnf) : '…'} href="/livreurs" />
        <Indic l="Dettes" sub="argent des autres" v={t ? formatGnf(t.autres_total_gnf) : '…'} href="/argent" />
        <Indic l="Volume des ventes" sub={d ? `${d.colis} colis commandés` : ''} v={d ? formatGnf(d.gmv_gnf) : '…'} delta={v('gmv_gnf')} onClick={() => void ouvrir('commandes')} />
        <Indic l="Marge par commande" sub="par colis remis" v={d?.marge_par_colis_gnf != null ? formatGnf(d.marge_par_colis_gnf) : '—'} />
        <Indic l="Coût d’une livraison" sub="part du livreur, en moyenne" v={d?.cout_livraison_gnf != null ? formatGnf(d.cout_livraison_gnf) : '—'} onClick={() => void ouvrir('livraisons')} />
        <Indic l="Coût d’un client (CAC)" sub={d ? `${d.nouveaux_clients} nouveau${d.nouveaux_clients > 1 ? 'x' : ''} · marketing ${formatGnf(d.marketing_gnf, false)}` : ''} v={d?.cac_gnf != null ? formatGnf(d.cac_gnf) : '—'} />
        <Indic l="Clients actifs" sub="ont commandé sur la période" v={d ? String(d.clients_actifs) : '…'} delta={v('clients_actifs')} onClick={() => void ouvrir('clients')} />
        <Indic l="Seuil de rentabilité" sub={d?.seuil_colis_mois != null ? `${Math.ceil(d.seuil_colis_mois / 30)} par jour` : 'marge par commande à rendre positive'} v={d?.seuil_colis_mois != null ? `${d.seuil_colis_mois} colis / mois` : '—'} />
      </section>
      <p className="text-[12.5px] font-semibold leading-snug text-muted">Le volume des ventes (ce que les clients achètent) n’est pas le chiffre d’affaires de Hailand. La marge par commande = (généré − frais de paiement − charges variables) ÷ colis remis. Le seuil = charges fixes du mois ÷ marge par commande. Touchez un chiffre pour voir les opérations qui le composent.</p>

      {detail && (
        <Panel title={TITRE_DETAIL[detail.quoi]} right={<button type="button" onClick={() => setDetail(null)} className="text-[13px] font-extrabold text-blue">Fermer</button>} className="overflow-hidden">
          {detail.lignes === null && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[13.5px] font-semibold text-muted">Chargement…</p>}
          {detail.lignes?.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[13.5px] font-semibold text-muted">Aucune opération sur la période.</p>}
          <ul>
            {detail.lignes?.map((l, i) => (
              <li key={i} className="flex items-center gap-3 border-t border-[#f0ede6] px-[18px] py-2">
                <span className="w-[92px] shrink-0 text-[12.5px] font-bold text-muted">{new Date(l.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold">{KIND[l.libelle] ?? l.libelle}{l.ref ? <span className="text-muted"> · {l.ref}</span> : null}</span>
                <span className={`shrink-0 font-display text-[14px] font-semibold ${l.montant_gnf < 0 ? 'text-[#a3321f]' : ''}`}>{formatGnf(l.montant_gnf)}</span>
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
  return <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-extrabold ${bon ? 'bg-ok-soft text-ok' : 'bg-[#fbeae5] text-[#a3321f]'}`}>{delta > 0 ? '+' : ''}{delta} %</span>;
}

function Question({ n, q, v, sub, delta = null, inverse, rouge, vert, onClick, actif, href }: { n: number; q: string; v: string; sub: string; delta?: number | null; inverse?: boolean; rouge?: boolean; vert?: boolean; onClick?: () => void; actif?: boolean; href?: string }) {
  const corps = (
    <>
      <span className="flex items-center justify-between gap-2"><span className="text-[12.5px] font-extrabold text-muted">{n}. {q}</span><Delta delta={delta} inverse={inverse} /></span>
      <span className={`font-display text-[21px] font-semibold leading-tight ${rouge ? 'text-[#a3321f]' : vert ? 'text-ok' : ''}`}>{v}</span>
      <span className="text-[12px] font-bold leading-snug text-muted">{sub}</span>
    </>
  );
  const cls = `flex flex-col gap-1.5 rounded-[20px] border bg-card px-[18px] py-4 text-left ${actif ? 'border-blue' : 'border-line-soft'} ${onClick || href ? 'hover:bg-[#faf9f5]' : ''}`;
  if (href) return <Link href={href} className={cls}>{corps}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{corps}</button>;
  return <div className={cls}>{corps}</div>;
}

function Indic({ l, v, sub, delta = null, inverse, onClick, href }: { l: string; v: string; sub?: string; delta?: number | null; inverse?: boolean; onClick?: () => void; href?: string }) {
  const corps = (
    <>
      <span className="flex items-center justify-between gap-1.5"><span className="text-[12px] font-bold text-muted">{l}</span><Delta delta={delta} inverse={inverse} /></span>
      <span className="font-display text-[17px] font-semibold">{v}</span>
      {sub && <span className="text-[11.5px] font-semibold leading-snug text-muted">{sub}</span>}
    </>
  );
  const cls = 'flex flex-col gap-1 rounded-[18px] border border-line-soft bg-card px-4 py-3 text-left hover:bg-[#faf9f5]';
  if (href) return <Link href={href} className={cls}>{corps}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{corps}</button>;
  return <div className={cls.replace(' hover:bg-[#faf9f5]', '')}>{corps}</div>;
}
