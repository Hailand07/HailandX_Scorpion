'use client';
import { useCallback, useEffect, useState } from 'react';
import { formatGnf, payoutMethodLabel } from '@hailandx/commerce';
import { btn, Flash, PageHead, Panel, useAction, useConsole } from '@/components/ConsoleShell';
import { phoneText } from '@/lib/format';
import { totaux, type Solde } from '@/lib/chiffres';

interface Due { kind: 'boutique' | 'livreur'; target_id: string; name: string; phone: string | null; balance_gnf: number; payable_gnf: number; method: string | null; account_number: string | null; holder_name: string | null; usable_from: string | null }
interface Withdraw { id: string; kind: 'boutique' | 'livreur'; target_id: string; name: string; amount_gnf: number; payable_gnf: number; method: string; account_number: string; holder_name: string; created_at: string; prepare_le: string | null; prepare_par: string | null; prepare_par_nom: string | null; prepare_ref: string | null }
interface Versement { id: string; kind: 'boutique' | 'livreur'; target_id: string; nom: string; montant_gnf: number; reference: string | null; statut: 'a_approuver' | 'approuve' | 'refuse' | 'annule'; motif: string | null; meme_personne: boolean; prepare_le: string; prepare_par_nom: string; decide_le: string | null; decide_par_nom: string | null; moyen: string | null; compte: string | null; titulaire: string | null }
interface Refund { buyer_id: string; amount_gnf: number; buyer_phone: string | null }

/**
 * Argent : demandes de retrait des vendeurs (§62 : à envoyer depuis le compte Chap Chap Pay de Hailand, puis « Envoyé »), versements de la semaine aux boutiques et aux livreurs (§48 : disponible 48 h après la remise, sur le moyen de
 * versement de chacun, frais payés par Hailand), remboursements aux acheteurs, soldes globaux. Chaque versement est journalisé.
 */
export default function MoneyPage() {
  const { sb } = useConsole();
  const { busy, msg, run } = useAction();
  const [owed, setOwed] = useState<Due[] | null>(null);
  const [ref, setRef] = useState('');
  const [refunds, setRefunds] = useState<Refund[] | null>(null);
  const [withdraws, setWithdraws] = useState<Withdraw[] | null>(null);
  const [reason, setReason] = useState('');
  const [totals, setTotals] = useState<ReturnType<typeof totaux> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [versements, setVersements] = useState<Versement[] | null>(null);
  const [finance, setFinance] = useState(false);

  const load = useCallback(async () => {
    const [led, payouts, due, wd, vs, fi] = await Promise.all([
      // Lot C2 : soldes calculés par la base (avant : 20 000 lignes au plus, additionnées dans le navigateur).
      sb.rpc('fn_console_soldes'),
      sb.rpc('fn_payouts_due'),
      sb.rpc('fn_refunds_due'),
      sb.rpc('fn_withdraw_requests'),
      // Lot C8 : versements préparés par l'équipe, approuvés par le rôle finance.
      sb.rpc('fn_versements_liste'),
      sb.rpc('fn_is_finance'),
    ]);
    // Lot C2 : une lecture ratée est signalée et garde les derniers chiffres (jamais affichée comme « rien à verser »).
    const ratees = [[led, 'soldes'], [payouts, 'versements'], [due, 'remboursements'], [wd, 'demandes de retrait'], [vs, 'versements à approuver']].filter(([r]) => (r as { error: unknown }).error).map(([, n]) => n);
    setErreur(ratees.length ? `Lecture impossible : ${ratees.join(', ')}. Les montants concernés ne sont pas à jour.` : null);
    if (!vs.error) setVersements((vs.data as Versement[]) ?? []);
    setFinance(fi.data === true);
    if (!wd.error) setWithdraws((wd.data as Withdraw[]) ?? []);
    if (!payouts.error) setOwed((payouts.data as Due[]) ?? []);
    if (!due.error) setRefunds((due.data as Refund[]) ?? []);
    if (!led.error) setTotals(totaux((led.data as Solde[]) ?? []));
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const after = async () => { setConfirm(null); setRef(''); setReason(''); await load(); };
  const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const aApprouver = (versements ?? []).filter((v) => v.statut === 'a_approuver');
  const traites = (versements ?? []).filter((v) => v.statut !== 'a_approuver').slice(0, 20);
  const owedTotal = (owed ?? []).reduce((n, o) => n + o.balance_gnf, 0);
  const readyTotal = (owed ?? []).reduce((n, o) => n + o.payable_gnf, 0);
  const refundTotal = (refunds ?? []).reduce((n, r) => n + r.amount_gnf, 0);

  return (
    <>
      <PageHead title="Argent" sub="Grand livre Hailand" />
      <section aria-label="Soldes" className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <Tile label="Gagné par Hailand (cumul)" value={totals ? formatGnf(totals.net) : '…'} sub={totals ? `Commission ${formatGnf(totals.commission, false)} · livraison ${formatGnf(totals.margeLivraison, false)} · frais de paiement ${formatGnf(totals.fraisPaiement, false)}${totals.autres ? ` · autres ${formatGnf(totals.autres, false)}` : ''}` : ''} />
        <Tile label="En séquestre" value={totals ? formatGnf(totals.sequestre) : '…'} sub="Payé, pas encore livré" />
        <Tile label="Espèces chez les livreurs" value={totals ? formatGnf(totals.especesLivreurs) : '…'} sub="Encaissées, pas encore reversées" />
        <Tile label="À verser (boutiques, livreurs)" value={owed ? formatGnf(owedTotal) : '…'} sub={owed ? `dont ${formatGnf(readyTotal)} disponibles` : ''} />
        <Tile label="À rembourser" value={refunds ? formatGnf(refundTotal) : '…'} sub={refunds ? `${refunds.length} acheteur${refunds.length > 1 ? 's' : ''}` : ''} />
      </section>
      {erreur && <p role="alert" className="rounded-2xl bg-[#fbeae5] px-4 py-3 text-[13.5px] font-bold text-[#a3321f]">{erreur} <button type="button" onClick={() => void load()} className="underline">Réessayer</button></p>}
      <Flash msg={msg} />
      {/* §62 : les vendeurs retirent quand ils veulent (dès 10 000 GNF). L'équipe envoie l'argent, puis marque « Envoyé ». */}
      <Panel title={`Demandes de retrait${withdraws && withdraws.length ? ` · ${withdraws.length}` : ''}`} className="overflow-hidden">
        {withdraws?.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Aucune demande en attente.</p>}
        <ul>
          {withdraws?.map((w) => {
            const key = `w${w.id}`;
            const trop = w.amount_gnf > w.payable_gnf;
            return (
              <li key={w.id} className="flex flex-col gap-2 border-t border-[#f0ede6] px-[18px] py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[14.5px] font-extrabold">{formatGnf(w.amount_gnf)} · {w.name} <span className="text-[11.5px] font-bold text-muted">· {w.kind}</span></span>
                    <span className="text-[12.5px] font-semibold text-muted">{payoutMethodLabel(w.method)} {w.method === 'banque' ? w.account_number : phoneText(w.account_number)} · {w.holder_name} · demandé le {when(w.created_at)}</span>
                    {w.prepare_le && <span className="text-[12.5px] font-bold text-[#7a5500]">Envoi préparé par {w.prepare_par_nom} le {when(w.prepare_le)}{w.prepare_ref ? ` · réf. ${w.prepare_ref}` : ''} — attend l’approbation du rôle finance</span>}
                    {trop && <span className="text-[12px] font-bold text-[#a3321f]">Le disponible n’est plus que de {formatGnf(w.payable_gnf)} (litige ou versement entre-temps) : refusez la demande.</span>}
                  </span>
                  {confirm !== key && confirm !== `x${w.id}` && (
                    <span className="flex gap-2">
                      {/* Lot C8 bis : l'équipe prépare l'envoi, le rôle finance l'approuve une fois l'argent envoyé. */}
                      {!trop && !w.prepare_le && <button type="button" onClick={() => { setConfirm(key); setRef(''); }} className={`${btn.small} bg-ink text-white`}>Préparer l’envoi</button>}
                      {!trop && w.prepare_le && finance && <button type="button" onClick={() => { setConfirm(key); setRef(w.prepare_ref ?? ''); }} className={`${btn.small} bg-ink text-white`}>Approuver</button>}
                      {w.prepare_le && <button type="button" disabled={busy} onClick={() => run(sb.rpc('fn_withdraw_preparation_retirer', { p_request: w.id }), 'Préparation retirée.', after)} className={btn.small}>Retirer la préparation</button>}
                      <button type="button" onClick={() => { setConfirm(`x${w.id}`); setReason(''); }} className={btn.small}>Refuser</button>
                    </span>
                  )}
                </div>
                {confirm === key && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Référence de l’envoi Chap Chap Pay / Orange Money (facultatif)" aria-label="Référence de l’envoi" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line px-3 text-[13px] font-semibold outline-none focus:border-blue" />
                    {w.prepare_le
                      ? <button type="button" disabled={busy} onClick={() => run(sb.rpc('fn_withdraw_approuver', { p_request: w.id, p_ref: ref }), `Retrait de ${formatGnf(w.amount_gnf)} pour « ${w.name} » approuvé et enregistré ; le demandeur est prévenu.`, after)} className={`${btn.small} bg-ink text-white`}>Approuver {formatGnf(w.amount_gnf)} (envoi fait)</button>
                      : <button type="button" disabled={busy} onClick={() => run(sb.rpc('fn_withdraw_preparer', { p_request: w.id, p_ref: ref }), `Envoi de ${formatGnf(w.amount_gnf)} pour « ${w.name} » préparé : il attend l’approbation du rôle finance.`, after)} className={`${btn.small} bg-ink text-white`}>Préparer l’envoi de {formatGnf(w.amount_gnf)}</button>}
                    <button type="button" onClick={() => setConfirm(null)} className={btn.small}>Annuler</button>
                  </div>
                )}
                {confirm === `x${w.id}` && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif (montré au vendeur)" aria-label="Motif du refus" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line px-3 text-[13px] font-semibold outline-none focus:border-blue" />
                    <button type="button" disabled={busy || reason.trim().length < 3} onClick={() => run(sb.rpc('fn_withdraw_refuse', { p_request: w.id, p_reason: reason }), 'Demande refusée ; le vendeur est prévenu.', after)} className={`${btn.small} bg-[#a3321f] text-white`}>Refuser la demande</button>
                    <button type="button" onClick={() => setConfirm(null)} className={btn.small}>Annuler</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel title={`Versements à approuver${aApprouver.length ? ` · ${aApprouver.length}` : ''}`} className="overflow-hidden">
        <p className="border-t border-[#f0ede6] px-[18px] py-3 text-[12.5px] font-semibold text-muted">Un membre de l’équipe prépare le versement, le rôle finance (le fondateur et son associé) l’approuve après l’envoi réel. Au début, la même personne peut faire les deux : c’est permis, mais signalé dans Contrôle.</p>
        {versements && aApprouver.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Aucun versement en attente.</p>}
        <ul>
          {aApprouver.map((v) => (
            <li key={v.id} className="flex flex-col gap-2 border-t border-[#f0ede6] px-[18px] py-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14.5px] font-extrabold">{formatGnf(v.montant_gnf)} · {v.nom} <span className="text-[11.5px] font-bold text-muted">· {v.kind}</span></span>
                  <span className="text-[12.5px] font-semibold text-muted">{v.moyen ? `${payoutMethodLabel(v.moyen)} ${v.moyen === 'banque' ? v.compte : phoneText(v.compte ?? '')} · ${v.titulaire} · ` : ''}préparé par {v.prepare_par_nom} le {when(v.prepare_le)}</span>
                </span>
                {confirm !== `a${v.id}` && confirm !== `n${v.id}` && (
                  <span className="flex gap-2">
                    {finance && <button type="button" onClick={() => { setConfirm(`a${v.id}`); setRef(v.reference ?? ''); }} className={`${btn.small} bg-ink text-white`}>Approuver</button>}
                    {finance && <button type="button" onClick={() => { setConfirm(`n${v.id}`); setReason(''); }} className={btn.small}>Refuser</button>}
                    <button type="button" disabled={busy} onClick={() => run(sb.rpc('fn_versement_annuler', { p_id: v.id }), 'Versement retiré.', after)} className={btn.small}>Retirer</button>
                  </span>
                )}
              </div>
              {confirm === `a${v.id}` && (
                <div className="flex flex-wrap items-center gap-2">
                  <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Référence de l’envoi (facultatif)" aria-label="Référence de l’envoi" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line px-3 text-[13px] font-semibold outline-none focus:border-blue" />
                  <button type="button" disabled={busy} onClick={() => run(sb.rpc('fn_versement_decider', { p_id: v.id, p_approuver: true, p_ref: ref }), `Versement de ${formatGnf(v.montant_gnf)} à « ${v.nom} » approuvé et enregistré ; le destinataire est prévenu.`, after)} className={`${btn.small} bg-ink text-white`}>Approuver {formatGnf(v.montant_gnf)} (envoi fait)</button>
                  <button type="button" onClick={() => setConfirm(null)} className={btn.small}>Annuler</button>
                </div>
              )}
              {confirm === `n${v.id}` && (
                <div className="flex flex-wrap items-center gap-2">
                  <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif du refus" aria-label="Motif du refus" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line px-3 text-[13px] font-semibold outline-none focus:border-blue" />
                  <button type="button" disabled={busy || reason.trim().length < 3} onClick={() => run(sb.rpc('fn_versement_decider', { p_id: v.id, p_approuver: false, p_motif: reason }), 'Versement refusé.', after)} className={`${btn.small} bg-[#a3321f] text-white`}>Refuser le versement</button>
                  <button type="button" onClick={() => setConfirm(null)} className={btn.small}>Annuler</button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {traites.length > 0 && (
          <details className="border-t border-[#f0ede6] px-[18px] py-3">
            <summary className="cursor-pointer text-[13px] font-extrabold">Derniers versements traités ({traites.length})</summary>
            <ul className="mt-2 flex flex-col gap-1.5">
              {traites.map((v) => (
                <li key={v.id} className="text-[12.5px] font-semibold text-muted">
                  <span className="font-extrabold text-ink">{formatGnf(v.montant_gnf)} · {v.nom}</span> · {v.statut === 'approuve' ? 'approuvé' : v.statut === 'refuse' ? `refusé (${v.motif})` : 'retiré'} par {v.decide_par_nom ?? 'l’équipe'}{v.decide_le ? ` le ${when(v.decide_le)}` : ''} · préparé par {v.prepare_par_nom}{v.meme_personne && <span className="ml-1 rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-extrabold text-[#7a5500]">même personne</span>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </Panel>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Versements de la semaine" className="overflow-hidden">
          {owed?.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Rien à verser.</p>}
          <ul>
            {owed?.map((o) => {
              const key = `${o.kind}${o.target_id}`;
              const later = o.usable_from && new Date(o.usable_from).getTime() > Date.now();
              const enAttente = versements?.some((v) => v.statut === 'a_approuver' && v.target_id === o.target_id && v.kind === o.kind);
              const blocked = enAttente ? 'en attente d’approbation' : !o.method ? 'pas de moyen de versement' : later ? `moyen modifié : utilisable le ${new Date(o.usable_from!).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : o.payable_gnf <= 0 ? 'rien de disponible (48 h)' : null;
              return (
                <li key={key} className="flex flex-col gap-2 border-t border-[#f0ede6] px-[18px] py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[14.5px] font-extrabold">{o.name} <span className="text-[11.5px] font-bold text-muted">· {o.kind}</span></span>
                      <span className="text-[12.5px] font-semibold text-muted">{formatGnf(o.payable_gnf)} disponibles sur {formatGnf(o.balance_gnf)}{o.method ? ` · ${payoutMethodLabel(o.method)} ${o.method === 'banque' ? o.account_number : phoneText(o.account_number ?? '')} · ${o.holder_name}` : ''}</span>
                    </span>
                    {blocked ? <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[11.5px] font-extrabold text-[#7a5500]">{blocked}</span>
                      : confirm !== key && <button type="button" onClick={() => { setConfirm(key); setRef(''); }} className={btn.small}>Préparer le versement</button>}
                  </div>
                  {confirm === key && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Référence de l’envoi (facultatif)" aria-label="Référence de l’envoi" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line px-3 text-[13px] font-semibold outline-none focus:border-blue" />
                      <button type="button" disabled={busy} onClick={() => run(sb.rpc('fn_versement_preparer', { p_kind: o.kind, p_target: o.target_id, p_montant: o.payable_gnf, p_ref: ref }), `Versement de ${formatGnf(o.payable_gnf)} à « ${o.name} » préparé : il attend l’approbation du rôle finance.`, after)} className={`${btn.small} bg-ink text-white`}>Préparer {formatGnf(o.payable_gnf)}</button>
                      <button type="button" onClick={() => setConfirm(null)} className={btn.small}>Annuler</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Remboursements à effectuer" className="overflow-hidden">
          {refunds?.length === 0 && <p className="border-t border-[#f0ede6] px-[18px] py-4 text-[14px] font-semibold text-muted">Aucun remboursement en attente.</p>}
          <ul>
            {refunds?.map((r) => (
              <li key={r.buyer_id} className="flex flex-wrap items-center gap-3 border-t border-[#f0ede6] px-[18px] py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[14.5px] font-extrabold">{r.buyer_phone ? <a href={`tel:+${r.buyer_phone.replace(/\D/g, '')}`} className="hover:text-blue">{phoneText(r.buyer_phone)}</a> : 'Acheteur'}</span>
                  <span className="text-[12.5px] font-semibold text-muted">{formatGnf(r.amount_gnf)}</span>
                </span>
                {confirm === `r${r.buyer_id}` ? (
                  <span className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => run(sb.rpc('fn_refund_paid', { p_buyer: r.buyer_id, p_amount: r.amount_gnf }), `Remboursement de ${formatGnf(r.amount_gnf)} enregistré.`, after)} className={`${btn.small} bg-ink text-white`}>Confirmer le remboursement</button>
                    <button type="button" onClick={() => setConfirm(null)} className={btn.small}>Annuler</button>
                  </span>
                ) : <button type="button" onClick={() => setConfirm(`r${r.buyer_id}`)} className={btn.small}>Remboursé</button>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <p className="text-[12.5px] font-semibold text-muted">« Approuver » (versements et retraits) et « Remboursé » enregistrent un envoi déjà fait (Orange Money, MTN, Kulu… frais à la charge de Hailand) : la console ne déplace pas d’argent elle-même. Rappel automatique chaque lundi matin.</p>
    </>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-[20px] border border-line-soft bg-card px-[18px] py-4">
      <span className="text-[12.5px] font-bold text-muted">{label}</span>
      <span className="font-display text-[20px] font-semibold lg:text-[22px]">{value}</span>
      {sub && <span className="text-[12px] font-bold text-muted">{sub}</span>}
    </div>
  );
}
