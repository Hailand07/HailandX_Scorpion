'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatGnf } from '@hailandx/commerce';
import { HAILANDX_URL } from '@hailandx/kit';
import { btn, Panel, useConsole } from '@/components/ConsoleShell';

type Constat = 'ok' | 'recu_non_enregistre' | 'enregistre_non_recu' | 'montant_different' | 'annule_chez_ccp' | 'inconnu';
interface Ligne { constat: Constat; commande: string | null; montant_ccp: number | null; montant_hx: number | null; frais_ccp: number | null; frais_hx: number | null; moyen: string | null; date: string | null; reference: string | null }
interface Rapport {
  periode: { debut: string | null; fin: string | null }; recu_gnf: number; frais_gnf: number; net_gnf: number; attendu_gnf: number;
  lignes: Ligne[]; autres: { montant: number; date: string | null; description: string | null }[]; anomalies: number;
  operations_lues: number; frais_enregistres: number; verifie_le: string;
}
const CONSTAT: Record<Constat, [string, string, string]> = {
  recu_non_enregistre: ['Reçu, pas enregistré', 'bg-danger-soft text-danger-ink', 'Chap Chap Pay a reçu l’argent mais la commande n’est pas payée chez nous (notification perdue ?). À vérifier avant toute annulation : l’argent du client est bien arrivé.'],
  montant_different: ['Montant différent', 'bg-danger-soft text-danger-ink', 'Le montant reçu n’est pas celui de la commande.'],
  annule_chez_ccp: ['Annulé chez Chap Chap Pay', 'bg-danger-soft text-danger-ink', 'L’opération est annulée chez Chap Chap Pay mais la commande est payée chez nous.'],
  enregistre_non_recu: ['Payé chez nous, absent chez Chap Chap Pay', 'bg-amber-soft text-warn-ink', 'Aucune opération correspondante sur la période lue.'],
  inconnu: ['Opération inconnue', 'bg-amber-soft text-warn-ink', 'Référence HailandX qui ne correspond à aucun paiement.'],
  ok: ['Conforme', 'bg-ok-soft text-ok', ''],
};
const jour = (d: string | null) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—');
const heure = (d: string | null) => (d ? new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

/**
 * Vérification automatique des encaissements Chap Chap Pay (HAILANDX.md §113) : lancée à l'ouverture de la page, refaite à la
 * demande. Le serveur HailandX (seul à détenir les clés) lit les opérations du compte, les compare aux paiements et enregistre
 * les frais réels ; ici, le résultat : reçu, frais, net, attendu, et chaque écart avec ce qu'il faut faire.
 */
export function VerificationCcp() {
  const { sb } = useConsole();
  const [r, setR] = useState<Rapport | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [encours, setEncours] = useState(false);
  const [tout, setTout] = useState(false);
  const verifier = useCallback(async () => {
    setEncours(true); setErreur(null);
    try {
      const token = (await sb.auth.getSession()).data.session?.access_token ?? '';
      const res = await fetch(`${HAILANDX_URL}/api/paiement/rapprochement`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
      const j = (await res.json().catch(() => ({}))) as Rapport & { error?: string };
      if (!res.ok || j.error) setErreur(j.error ?? `Vérification impossible (${res.status}).`); else setR(j);
    } catch { setErreur('Le serveur HailandX ne répond pas. Réessayez.'); }
    setEncours(false);
  }, [sb]);
  useEffect(() => { void verifier(); }, [verifier]);
  const ecarts = (r?.lignes ?? []).filter((l) => l.constat !== 'ok');
  const vues = tout ? r?.lignes ?? [] : ecarts;

  return (
    <Panel title="Chap Chap Pay · vérification automatique" className="overflow-hidden" right={<button type="button" disabled={encours} onClick={() => void verifier()} className={btn.small}>{encours ? 'Vérification…' : 'Vérifier maintenant'}</button>}>
      <div className="flex flex-col gap-3 border-t border-line-soft px-[18px] py-3 text-[13.5px]">
        {erreur && <p role="alert" className="rounded-[10px] bg-danger-soft px-3 py-2 font-semibold text-danger-ink">{erreur}</p>}
        {!r && !erreur && <p className="text-muted">Lecture du compte Chap Chap Pay…</p>}
        {r && (<>
          <p className={`rounded-[10px] px-3 py-2 font-semibold ${r.anomalies ? 'bg-danger-soft text-danger-ink' : 'bg-ok-soft text-ok'}`}>
            {r.anomalies ? `${r.anomalies} écart${r.anomalies > 1 ? 's' : ''} à regarder` : r.lignes.length ? 'Tout concorde : chaque paiement reçu par Chap Chap Pay est enregistré chez nous, au bon montant.' : 'Aucun paiement de commande chez Chap Chap Pay sur la période lue.'}
            <span className="block text-[12.5px] font-normal">{r.operations_lues} opération{r.operations_lues > 1 ? 's' : ''} lue{r.operations_lues > 1 ? 's' : ''}{r.periode.debut ? ` · du ${jour(r.periode.debut)} au ${jour(r.periode.fin)}` : ''} · vérifié {heure(r.verifie_le)}{r.frais_enregistres ? ` · frais réels enregistrés sur ${r.frais_enregistres} paiement${r.frais_enregistres > 1 ? 's' : ''}` : ''}</span>
          </p>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Reçu par Chap Chap Pay', r.recu_gnf], ['Frais prélevés', r.frais_gnf], ['Net', r.net_gnf], ['Attendu chez nous', r.attendu_gnf]].map(([l, v]) => (
              <div key={String(l)} className="rounded-[12px] bg-bg px-3 py-2"><dt className="text-[12.5px] text-muted">{l}</dt><dd className="font-mono text-[17px] font-semibold">{formatGnf(Number(v), false)}</dd></div>
            ))}
          </dl>
          {!!r.lignes.length && (
            <div className="flex items-center gap-2">
              <button type="button" aria-pressed={!tout} onClick={() => setTout(false)} className={`h-8 rounded-full border px-3 text-[12.5px] font-semibold ${!tout ? 'border-ink bg-ink text-white' : 'border-line'}`}>Écarts ({ecarts.length})</button>
              <button type="button" aria-pressed={tout} onClick={() => setTout(true)} className={`h-8 rounded-full border px-3 text-[12.5px] font-semibold ${tout ? 'border-ink bg-ink text-white' : 'border-line'}`}>Tous ({r.lignes.length})</button>
            </div>
          )}
          {!!vues.length && (
            <ul className="flex flex-col divide-y divide-line-soft">
              {vues.map((l, i) => (
                <li key={`${l.commande}-${i}`} className="flex flex-wrap items-start justify-between gap-2 py-2 sm:flex-nowrap">
                  <span className="min-w-0 flex-1">
                    <span className={`mr-2 inline-flex rounded-full px-2 py-0.5 text-[12px] font-semibold ${CONSTAT[l.constat][1]}`}>{CONSTAT[l.constat][0]}</span>
                    <span className="font-mono text-[12.5px]">{l.commande ? `HX-${l.commande.slice(0, 8).toUpperCase()}` : '—'}</span>
                    <span className="block text-[12.5px] text-muted">{heure(l.date)}{l.moyen ? ` · ${l.moyen.replace('_', ' ')}` : ''}{l.reference ? ` · réf. ${l.reference}` : ''}</span>
                    {CONSTAT[l.constat][2] && <span className="block text-[12.5px] text-muted">{CONSTAT[l.constat][2]}</span>}
                  </span>
                  <span className="text-right font-mono text-[13px]">
                    {l.montant_ccp != null && <span className="block">Chap Chap Pay {formatGnf(l.montant_ccp, false)}</span>}
                    {l.montant_hx != null && <span className="block text-muted">HailandX {formatGnf(l.montant_hx, false)}</span>}
                    {l.frais_ccp != null && <span className="block text-[12px] text-muted">frais {formatGnf(l.frais_ccp, false)}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {!!r.autres.length && <p className="text-[12.5px] text-muted">{r.autres.length} autre{r.autres.length > 1 ? 's' : ''} opération{r.autres.length > 1 ? 's' : ''} (règlements vers le compte de Hailand, opérations sans commande HailandX) non rapprochée{r.autres.length > 1 ? 's' : ''} ici : à reporter dans <Link href="/argent/comptes" className="text-info">Comptes</Link>.</p>}
        </>)}
      </div>
    </Panel>
  );
}
