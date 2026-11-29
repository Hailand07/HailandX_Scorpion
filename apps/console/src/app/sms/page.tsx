'use client';
import { useCallback, useEffect, useState } from 'react';
import { ago } from '@hailandx/commerce';
import { relancerSms } from '@hailandx/kit';
import { HAILANDX_URL } from '@hailandx/kit/src/links';
import { btn, PageHead, Panel, useConsole } from '@/components/ConsoleShell';

interface Sms { id: string; kind: string; to_phone: string; body: string; status: string; attempts: number; error: string | null; created_at: string; sent_at: string | null }
const KIND: Record<string, string> = { en_route: 'Colis en route (code)', proche: 'Livreur à 10 min', attente: 'Livreur devant la porte', vendeur: 'Vendeur : commande confirmée' };
const STATUS: Record<string, [string, string]> = {
  a_envoyer: ['En attente', 'bg-sand'], envoi: ['Envoi…', 'bg-sand'], envoye: ['Envoyé', 'bg-ok-soft text-ok'], simule: ['Simulé (essai)', 'bg-blue-soft text-blue-ink'],
  echec: ['Échec, nouvel essai', 'bg-amber-soft text-[#7a5500]'], abandonne: ['Abandonné', 'bg-[#fde8e4] text-[#a3321f]'],
  remis: ['Remis au téléphone', 'bg-ok-soft text-ok'],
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
  // Fournisseur utilisé (§75) : passerelle Android du fondateur, Twilio, ou essai (rien n'est envoyé).
  const [mode, setMode] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const envoyer = async () => {
    try { const r = await fetch(`${HAILANDX_URL}/api/sms/envoyer`, { method: 'POST' }); const j = (await r.json()) as { mode?: string; sent?: number; failed?: number }; setMode(j.mode ?? null); setInfo(`${j.sent ?? 0} envoyé(s), ${j.failed ?? 0} en échec.`); }
    catch { setInfo('Serveur HailandX injoignable.'); }
    setTimeout(() => void load(), 1500);
  };
  useEffect(() => { void fetch(`${HAILANDX_URL}/api/sms/envoyer`, { method: 'POST' }).then((r) => r.json()).then((j: { mode?: string }) => setMode(j.mode ?? null)).catch(() => undefined); }, []);
  const [essai, setEssai] = useState('');
  const tester = async () => {
    setInfo('Envoi de l’essai…');
    const token = (await sb.auth.getSession()).data.session?.access_token;
    try {
      const r = await fetch(`${HAILANDX_URL}/api/sms/essai`, { method: 'POST', headers: { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ to: essai }) });
      const j = (await r.json()) as { ok?: boolean; via?: string; error?: string; mode?: string };
      if (j.mode) setMode(j.mode);
      setInfo(j.ok ? `Essai accepté par ${j.via === 'passerelle' ? 'le téléphone Android' : 'Twilio'} : le SMS doit arriver dans la minute.` : `Échec : ${j.error ?? 'inconnu'}`);
    } catch { setInfo('Serveur HailandX injoignable.'); }
  };
  const brancher = async () => {
    setInfo(null);
    const token = (await sb.auth.getSession()).data.session?.access_token;
    try {
      const r = await fetch(`${HAILANDX_URL}/api/sms/passerelle/inscrire`, { method: 'POST', headers: { Authorization: `Bearer ${token ?? ''}` } });
      const j = (await r.json()) as { ok?: boolean; error?: string; added?: string[] };
      setInfo(j.ok ? (j.added?.length ? 'Confirmations de remise branchées : la Console affichera « Remis au téléphone ».' : 'Déjà branchées.') : j.error ?? 'Échec.');
    } catch { setInfo('Serveur HailandX injoignable.'); }
  };
  return (
    <>
      <PageHead title="SMS de livraison" right={<button type="button" onClick={() => { relancerSms(true); void envoyer(); }} className={btn.line}>Envoyer ceux en attente</button>} />
      <div className="flex flex-wrap items-center gap-2 rounded-[18px] border border-line-soft bg-card px-4 py-3">
        <span className="text-[13.5px] font-extrabold">Fournisseur : {mode === 'passerelle' ? 'téléphone Android Hailand (puce guinéenne)' : mode === 'twilio' ? 'Twilio' : mode === 'essai' ? 'aucun (essai : rien n’est envoyé)' : '…'}</span>
        {mode === 'passerelle' && <button type="button" onClick={() => void brancher()} className={btn.line}>Brancher les confirmations de remise</button>}
        <span className="flex w-full flex-wrap items-center gap-2">
          <input value={essai} onChange={(e) => setEssai(e.target.value)} inputMode="tel" placeholder="Votre numéro, ex. 620 00 00 00" aria-label="Numéro pour le SMS d’essai" className="h-10 min-w-0 flex-1 rounded-xl border border-line px-3 text-[14px] font-semibold outline-none focus:border-blue" />
          <button type="button" disabled={essai.replace(/\D/g, '').length < 9} onClick={() => void tester()} className={btn.line}>Envoyer un SMS d’essai</button>
        </span>
        {info && <span className="w-full text-[12.5px] font-semibold text-muted">{info}</span>}
      </div>
      <p className="text-[13.5px] font-semibold text-muted">Le client reçoit son code de remise quand le colis part, puis « le livreur arrive dans 10 min » ; le vendeur est prévenu quand la commande est confirmée. « Simulé » : aucun fournisseur de SMS n’est encore branché. « Remis au téléphone » : la passerelle a confirmé l’arrivée du SMS.</p>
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
