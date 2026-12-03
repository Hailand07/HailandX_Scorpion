'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ago } from '@hailandx/commerce';
import { relancerSms } from '@hailandx/kit';
import { HAILANDX_URL } from '@hailandx/kit/src/links';
import { btn, PageHead, Panel, useConsole } from '@/components/ConsoleShell';
import { compter, enLigne, groupeOf, maskCode, maskPhone, SMS_KIND, type Groupe } from '@/lib/smsConsole';
import { AlertPhones } from '@/components/AlertPhones';

interface Sms { id: string; kind: string; to_phone: string; body: string; status: string; attempts: number; error: string | null; created_at: string; sent_at: string | null; delivered_at?: string | null }
interface Etat { mode?: string; secours?: boolean; telephones?: { nom: string; vu: string | null }[]; remise?: boolean; erreur?: string }

const STATUS: Record<string, [string, string]> = {
  a_envoyer: ['En attente', 'bg-sand'], envoi: ['Envoi…', 'bg-sand'], envoye: ['Envoyé', 'bg-blue-soft text-blue-ink'], remis: ['Remis au téléphone', 'bg-ok-soft text-ok'],
  simule: ['Simulé (essai)', 'bg-sand text-muted'], echec: ['Échec, nouvel essai', 'bg-amber-soft text-[#7a5500]'], abandonne: ['Abandonné', 'bg-[#fde8e4] text-[#a3321f]'],
};
const FILTRES: { id: 'tous' | Groupe; label: string }[] = [
  { id: 'tous', label: 'Tous' }, { id: 'echec', label: 'Échecs' }, { id: 'attente', label: 'En attente' }, { id: 'envoye', label: 'Envoyés' }, { id: 'remis', label: 'Remis' },
];

/**
 * SMS (HAILANDX.md §72, §75, §76) : état du téléphone passerelle, chiffres des dernières 24 h, liste filtrable (numéros et codes
 * de remise masqués), relance d'un SMS en échec, et outils (SMS d'essai, confirmations de remise).
 */
export default function SmsPage() {
  const { sb } = useConsole();
  const [list, setList] = useState<Sms[] | null>(null);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [filtre, setFiltre] = useState<'tous' | Groupe>('tous');
  const [sorte, setSorte] = useState('toutes');
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [essai, setEssai] = useState('');
  const [busy, setBusy] = useState(false);

  const token = useCallback(async () => (await sb.auth.getSession()).data.session?.access_token ?? '', [sb]);
  const appel = useCallback(async (path: string, body?: unknown) => {
    const r = await fetch(`${HAILANDX_URL}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return (await r.json().catch(() => ({}))) as Record<string, unknown>;
  }, [token]);

  const load = useCallback(async () => {
    // delivered_at lu à part : la page reste utilisable si la colonne manque (§56).
    const { data } = await sb.from('sms_outbox').select('id,kind,to_phone,body,status,attempts,error,created_at,sent_at').order('created_at', { ascending: false }).limit(200);
    const rows = (data as Sms[] | null) ?? [];
    const d = await sb.from('sms_outbox').select('id,delivered_at').not('delivered_at', 'is', null).limit(200);
    const remis = new Map(((d.data as { id: string; delivered_at: string }[] | null) ?? []).map((x) => [x.id, x.delivered_at]));
    setList(rows.map((r) => ({ ...r, delivered_at: remis.get(r.id) ?? null })));
  }, [sb]);
  const loadEtat = useCallback(async () => { try { setEtat((await appel('/api/sms/etat')) as Etat); } catch { setEtat({ erreur: 'Serveur HailandX injoignable' }); } }, [appel]);
  useEffect(() => { void load(); void loadEtat(); const t = setInterval(() => void load(), 30_000); return () => clearInterval(t); }, [load, loadEtat]);

  const jour = useMemo(() => (list ?? []).filter((m) => Date.now() - Date.parse(m.created_at) < 24 * 3600_000), [list]);
  const c = compter(jour.map((m) => m.status));
  const visibles = (list ?? []).filter((m) => (filtre === 'tous' || groupeOf(m.status) === filtre) && (sorte === 'toutes' || m.kind === sorte));

  const run = async (fn: () => Promise<void>) => { setBusy(true); setInfo(null); try { await fn(); } catch { setInfo('Serveur HailandX injoignable.'); } setBusy(false); };
  const envoyer = () => run(async () => { relancerSms(true); const j = await appel('/api/sms/envoyer'); setInfo(`${j.sent ?? 0} envoyé(s), ${j.failed ?? 0} en échec.`); setTimeout(() => void load(), 1500); });
  const tester = () => run(async () => { const j = await appel('/api/sms/essai', { to: essai }); setInfo(j.ok ? `Essai accepté par ${j.via === 'passerelle' ? 'le téléphone Android' : 'Twilio'} : il doit arriver dans la minute.` : `Échec : ${String(j.error ?? 'inconnu')}`); });
  const brancher = () => run(async () => { const j = await appel('/api/sms/passerelle/inscrire'); setInfo(j.ok ? 'Confirmations de remise branchées.' : String(j.error ?? 'Échec.')); void loadEtat(); });
  const relancer = (id: string) => run(async () => {
    const { error } = await sb.rpc('fn_console_sms_retry', { p_id: id });
    if (error) { setInfo(/fn_console_sms_retry/.test(error.message) ? 'Relance pas encore disponible (migration à appliquer).' : error.message.replace(/^.*?:\s*/, '')); return; }
    relancerSms(true); await appel('/api/sms/envoyer'); setInfo('SMS relancé.'); await load();
  });

  const tel = etat?.telephones?.[0];
  const enligne = tel ? enLigne(tel.vu) : false;
  const tuiles: { label: string; value: string; tone?: string }[] = [
    { label: 'Remis', value: String(c.remis), tone: 'text-ok' },
    { label: 'Envoyés, remise non confirmée', value: String(c.envoye) },
    { label: 'En attente', value: String(c.attente) },
    { label: 'Échecs', value: String(c.echec), tone: c.echec ? 'text-[#a3321f]' : undefined },
    { label: 'Taux de remise', value: c.tauxRemise === null ? '—' : `${c.tauxRemise} %` },
  ];

  return (
    <>
      <PageHead title="SMS" sub="Clients, vendeurs, livreurs et alertes de l’équipe" right={<button type="button" disabled={busy} onClick={() => void envoyer()} className={btn.dark}>Envoyer ceux en attente</button>} />

      {/* État du fournisseur : le téléphone passerelle doit rester en ligne. */}
      <Panel label="Fournisseur de SMS" className="flex flex-col gap-3 px-[18px] py-4">
        {!etat ? <p className="text-[13.5px] font-semibold text-muted">Vérification du fournisseur…</p>
          : etat.mode === 'passerelle' ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className={`h-3 w-3 shrink-0 rounded-full ${etat.erreur ? 'bg-[#a3321f]' : enligne ? 'bg-ok' : 'bg-[#e0a100]'}`} aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] font-extrabold">Téléphone Android Hailand · puce guinéenne</span>
                <span className="text-[13px] font-semibold text-muted">
                  {etat.erreur ? etat.erreur : tel ? `${tel.nom} · ${enligne ? 'en ligne' : 'hors ligne'} · vu ${tel.vu ? ago(tel.vu) : 'jamais'}` : 'Aucun téléphone relié'}
                  {etat.secours ? ' · Twilio en secours' : ''}
                </span>
              </span>
              <span className={`rounded-full px-3 py-1.5 text-[12.5px] font-extrabold ${etat.remise ? 'bg-ok-soft text-ok' : 'bg-amber-soft text-[#7a5500]'}`}>{etat.remise ? 'Confirmations de remise branchées' : 'Confirmations de remise à brancher'}</span>
            </div>
          ) : (
            <p className="text-[14px] font-extrabold">{etat.mode === 'twilio' ? 'Fournisseur : Twilio' : etat.erreur ?? 'Aucun fournisseur : les SMS sont seulement simulés'}</p>
          )}
        {etat?.mode === 'passerelle' && !etat.erreur && tel && !enligne && (
          <p role="alert" className="rounded-[14px] bg-amber-soft px-3.5 py-2.5 text-[13px] font-bold leading-snug text-[#6b5317]">Le téléphone ne répond plus : vérifiez qu’il est allumé, branché, avec internet, et que l’application tourne. Les SMS attendent et partiront à son retour (24 h au plus).</p>
        )}
        {info && <p role="status" className="text-[13px] font-semibold text-muted">{info}</p>}
      </Panel>

      {/* Dernières 24 h. */}
      <section aria-label="Dernières 24 heures" className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
        {tuiles.map((t) => (
          <div key={t.label} className="flex flex-col gap-1 rounded-[18px] border border-line-soft bg-card px-4 py-3">
            <span className={`font-display text-[24px] font-semibold leading-none ${t.tone ?? ''}`}>{t.value}</span>
            <span className="text-[12px] font-bold leading-tight text-muted">{t.label}</span>
          </div>
        ))}
      </section>
      <p className="-mt-1 text-[12px] font-semibold text-muted">Dernières 24 h. « Remis » : le téléphone du destinataire a confirmé la réception.</p>

      {/* Liste filtrable. */}
      <Panel label="SMS envoyés" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#f0ede6] px-[18px] py-3">
          {FILTRES.map((f) => (
            <button key={f.id} type="button" aria-pressed={filtre === f.id} onClick={() => setFiltre(f.id)} className={`h-9 rounded-full px-3.5 text-[13px] font-extrabold ${filtre === f.id ? 'bg-ink text-white' : 'border border-line'}`}>{f.label}</button>
          ))}
          <select value={sorte} onChange={(e) => setSorte(e.target.value)} aria-label="Sorte de SMS" className="ml-auto h-9 rounded-full border border-line bg-card px-3 text-[13px] font-bold">
            <option value="toutes">Toutes les sortes</option>
            {Object.entries(SMS_KIND).map(([k, v]) => <option key={k} value={k}>{v.pour} · {v.label}</option>)}
          </select>
        </div>
        {list === null ? <p className="px-[18px] py-5 text-[14px] font-semibold text-muted">Chargement…</p>
          : visibles.length === 0 ? <p className="px-[18px] py-5 text-[14px] font-semibold text-muted">{list.length ? 'Aucun SMS pour ce filtre.' : 'Aucun SMS pour l’instant : ils apparaîtront ici à la première commande.'}</p>
          : (
            <ul>
              {visibles.map((m, i) => {
                const [label, tone] = STATUS[m.status] ?? [m.status, 'bg-sand'];
                const k = SMS_KIND[m.kind];
                const open = ouvert === m.id;
                return (
                  <li key={m.id} className={`flex flex-col gap-1.5 px-[18px] py-3 ${i ? 'border-t border-[#f0ede6]' : ''}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button type="button" onClick={() => setOuvert(open ? null : m.id)} aria-expanded={open} className="flex min-w-0 flex-col text-left">
                        <span className="text-[13.5px] font-extrabold">{k ? `${k.pour} · ${k.label}` : m.kind}</span>
                        <span className="text-[12.5px] font-semibold tabular-nums text-muted">{maskPhone(m.to_phone)} · {ago(m.created_at)}{m.delivered_at ? ` · remis ${ago(m.delivered_at)}` : ''}{m.attempts > 1 ? ` · ${m.attempts} essais` : ''}</span>
                      </button>
                      <span className="flex items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${tone}`}>{label}</span>
                        {groupeOf(m.status) === 'echec' && <button type="button" disabled={busy} onClick={() => void relancer(m.id)} className={btn.small}>Relancer</button>}
                      </span>
                    </div>
                    {m.error && <p className="text-[12px] font-bold text-[#a3321f]">{m.error}</p>}
                    {open && <p className="rounded-[12px] bg-bg px-3 py-2 text-[13px] font-medium leading-snug">{maskCode(m.body)}</p>}
                  </li>
                );
              })}
            </ul>
          )}
      </Panel>

      <AlertPhones />

      {/* Outils. */}
      <details className="group rounded-[22px] border border-line-soft bg-card">
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-[18px] text-[14px] font-extrabold">Outils<span aria-hidden="true" className="text-muted transition-transform group-open:rotate-180">⌄</span></summary>
        <div className="flex flex-col gap-3 border-t border-[#f0ede6] px-[18px] py-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-extrabold">SMS d’essai</span>
            <span className="text-[12px] font-semibold text-muted">Vers un autre numéro que celui de la puce du téléphone passerelle.</span>
            <span className="flex flex-wrap gap-2">
              <input value={essai} onChange={(e) => setEssai(e.target.value)} inputMode="tel" placeholder="Ex. 620 00 00 00" aria-label="Numéro pour le SMS d’essai" className="h-11 min-w-0 flex-1 rounded-[14px] border border-line px-3 text-[14px] font-semibold outline-none focus:border-blue" />
              <button type="button" disabled={busy || essai.replace(/\D/g, '').length < 9} onClick={() => void tester()} className={btn.line}>Envoyer l’essai</button>
            </span>
          </div>
          {etat?.mode === 'passerelle' && !etat.remise && <button type="button" disabled={busy} onClick={() => void brancher()} className={`${btn.line} self-start`}>Brancher les confirmations de remise</button>}
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-extrabold">Quand part chaque SMS</span>
            <ul className="flex flex-col gap-0.5 text-[12.5px] font-semibold leading-snug text-muted">
              <li>Client · commande reçue : commande payable en espèces, avec le lien du suivi.</li>
              <li>Vendeur · nouvelle commande : après l’appel de confirmation.</li>
              <li>Client · colis en route : au retrait, avec le code de remise (masqué ici).</li>
              <li>Client · livreur à 10 min, puis devant la porte (client absent).</li>
              <li>Client · colis annulé : par la boutique ou l’équipe, avec le motif.</li>
              <li>Client · adresse enregistrée : quand HailandMap approuve le relevé du livreur, avec le lien de « Mes adresses ».</li>
              <li>Livreur · plafond d’espèces atteint ; vendeur et livreur · versement envoyé.</li>
              <li>Vendeur, livreur, équipe · nouvelle connexion : quand leur compte s’ouvre sur un téléphone jamais vu (pas le tout premier).</li>
              <li>Équipe · alertes (voir « Numéros qui reçoivent les alertes ») et bilan du soir à 20 h.</li>
            </ul>
          </div>
        </div>
      </details>
    </>
  );
}
