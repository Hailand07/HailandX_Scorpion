'use client';
import Link from 'next/link';
import { PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { nomTache, resumeSante, services } from '@/lib/sante';

const PASTILLE = { ok: 'bg-ok', attention: 'bg-warn', panne: 'bg-danger' } as const;
const MOT = { ok: 'OK', attention: 'À surveiller', panne: 'En panne' } as const;
const quand = (iso: string | null) => (iso ? new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'jamais');

/**
 * Administration → Santé du système (refonte §105.6) : téléphone SMS, file des SMS, paiement en ligne, tâches automatiques,
 * résumé du soir — chacun en vert, orange ou rouge avec une phrase — et les anomalies repérées par la base (fn_console_sante).
 * Relu toutes les minutes avec le reste de la Console.
 */
export default function SystemePage() {
  const { sante, refresh } = useConsole();
  const liste = sante ? services(sante) : [];
  return (
    <>
      <PageHead title="Santé du système" sub={sante ? resumeSante(liste, sante.anomalies.length) : 'Lecture de l’état du système…'}
        right={<button type="button" onClick={() => void refresh()} className="h-10 rounded-[10px] border border-line bg-card px-3.5 text-[13.5px] font-semibold hover:border-faint">Relire maintenant</button>} />
      {!sante && <p className="rounded-[12px] bg-sand px-4 py-3 text-[13.5px] text-muted">Si cette page reste vide, la fonction de santé n’est pas encore installée dans la base, ou la lecture a échoué.</p>}
      {sante && (
        <>
          <section aria-label="Services" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {liste.map((x) => (
              <div key={x.cle} className={`flex flex-col gap-1.5 rounded-[16px] border bg-card px-4 py-3.5 ${x.etat === 'panne' ? 'border-danger/40' : 'border-line-soft'}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[14.5px] font-semibold">{x.nom}</span>
                  <span className={`flex items-center gap-1.5 text-[12.5px] font-semibold ${x.etat === 'panne' ? 'text-danger-ink' : x.etat === 'attention' ? 'text-warn-ink' : 'text-ok'}`}>
                    <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${PASTILLE[x.etat]}`} />{MOT[x.etat]}
                  </span>
                </span>
                <span className="text-[13px] leading-snug text-muted">{x.texte}</span>
              </div>
            ))}
          </section>
          <Panel title={`Anomalies repérées${sante.anomalies.length ? ` · ${sante.anomalies.length}` : ''}`} className="overflow-hidden">
            {sante.anomalies.length === 0 && <p className="border-t border-line-soft px-[18px] py-4 text-[13.5px] text-muted">Aucune. Règles vérifiées : colis en livraison depuis plus de 3 h, livreur avec un colis mais sans position depuis 30 min, 2 codes de remise faux en 7 jours, boutique qui annule 3 colis en 7 jours, numéro client avec 3 commandes annulées en 7 jours.</p>}
            <ul>
              {sante.anomalies.map((a) => (
                <li key={`${a.regle}:${a.id}`} className="border-t border-line-soft">
                  <Link href={a.lien} className="flex items-center gap-3 px-[18px] py-3 hover:bg-[#fafaf8]">
                    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-warn" />
                    <span className="flex-1 text-[13.5px]">{a.texte}</span>
                    <span aria-hidden="true" className="text-faint">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          {sante.taches && (
            <Panel title="Tâches automatiques" className="overflow-hidden">
              <ul>
                {sante.taches.map((t) => (
                  <li key={t.nom} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line-soft px-[18px] py-2.5 text-[13.5px]">
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${!t.statut ? 'bg-line' : t.statut === 'succeeded' ? 'bg-ok' : 'bg-danger'}`} />
                    <span className="flex-1">{nomTache(t.nom)}</span>
                    <span className="text-[12.5px] text-muted">dernier passage : {quand(t.fin)}{t.statut && t.statut !== 'succeeded' ? ' · échec' : ''}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
    </>
  );
}
