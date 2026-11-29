'use client';
import { useCallback, useEffect, useState } from 'react';
import { ago } from '@hailandx/commerce';
import { relancerSms } from '@hailandx/kit';
import { btn, PageHead, Panel, useConsole } from '@/components/ConsoleShell';

interface Sms { id: string; kind: string; to_phone: string; body: string; status: string; attempts: number; error: string | null; created_at: string; sent_at: string | null }
const KIND: Record<string, string> = { en_route: 'Colis en route (code)', proche: 'Livreur à 10 min', attente: 'Livreur devant la porte', vendeur: 'Vendeur : commande confirmée' };
const STATUS: Record<string, [string, string]> = {
  a_envoyer: ['En attente', 'bg-sand'], envoi: ['Envoi…', 'bg-sand'], envoye: ['Envoyé', 'bg-ok-soft text-ok'], simule: ['Simulé (essai)', 'bg-blue-soft text-blue-ink'],
  echec: ['Échec, nouvel essai', 'bg-amber-soft text-[#7a5500]'], abandonne: ['Abandonné', 'bg-[#fde8e4] text-[#a3321f]'],
};

/**
 * SMS de livraison (HAILANDX.md §72) : ce que la base a mis en file et ce qui est parti. « Simulé » = aucun fournisseur configuré
 * (variables Twilio absentes dans Vercel) : le texte est prêt, rien n'a été envoyé.
 */
export default function SmsPage() {
  const { sb } = useConsole();
  const [list, setList] = useState<Sms[] | null>(null);
  const load = useCallback(async () => {
    const { data } = await sb.from('sms_outbox').select('id,kind,to_phone,body,status,attempts,error,created_at,sent_at').order('created_at', { ascending: false }).limit(60);
    setList((data as Sms[] | null) ?? []);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <PageHead title="SMS de livraison" right={<button type="button" onClick={() => { relancerSms(true); setTimeout(() => void load(), 2500); }} className={btn.line}>Envoyer ceux en attente</button>} />
      <p className="text-[13.5px] font-semibold text-muted">Le client reçoit son code de remise quand le colis part, puis « le livreur arrive dans 10 min » ; le vendeur est prévenu quand la commande est confirmée. « Simulé » : aucun fournisseur de SMS n’est encore branché.</p>
      {list?.length === 0 && <p className="rounded-[22px] border border-line-soft bg-card px-5 py-5 text-[14px] font-semibold text-muted">Aucun SMS pour l’instant.</p>}
      {list && list.length > 0 && (
        <Panel label="SMS de livraison" className="overflow-hidden">
          <ul>
            {list.map((m, i) => { const [label, tone] = STATUS[m.status] ?? [m.status, 'bg-sand']; return (
              <li key={m.id} className={`flex flex-col gap-1 px-[18px] py-3 ${i ? 'border-t border-[#f0ede6]' : ''}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13.5px] font-extrabold">{KIND[m.kind] ?? m.kind} · {m.to_phone}</span>
                  <span className="flex items-center gap-2 text-[12px] font-bold text-muted"><span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${tone}`}>{label}</span>{ago(m.created_at)}</span>
                </div>
                <p className="text-[13px] font-semibold text-muted">{m.body}</p>
                {m.error && <p className="text-[12px] font-bold text-[#a3321f]">{m.error}</p>}
              </li>
            ); })}
          </ul>
        </Panel>
      )}
    </>
  );
}
