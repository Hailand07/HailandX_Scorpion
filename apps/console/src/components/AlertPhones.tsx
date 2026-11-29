'use client';
import { useCallback, useEffect, useState } from 'react';
import { btn, Panel, useConsole } from '@/components/ConsoleShell';

interface Phone { id: string; phone: string; label: string; active: boolean }
const errText = (m: string) => (/fn_console_alert_phone|team_alert_phones/.test(m) ? 'Pas encore disponible (migration à appliquer).' : m.replace(/^.*?:\s*/, ''));
const lisible = (p: string) => p.replace(/^\+224(\d{3})(\d{2})(\d{2})(\d{2})$/, '+224 $1 $2 $3 $4');

/**
 * Console → SMS → « Numéros qui reçoivent les alertes » (HAILANDX.md §77) : le numéro spécial du fondateur et ceux des admins.
 * Chaque numéro actif reçoit chaque alerte de l'équipe. Le fondateur ajoute, coupe et retire ; les opérateurs voient la liste.
 */
export function AlertPhones() {
  const { sb, role } = useConsole();
  const fondateur = role === 'fondateur';
  const [list, setList] = useState<Phone[] | null>(null);
  const [phone, setPhone] = useState('');
  const [label, setLabel] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await sb.from('team_alert_phones').select('id,phone,label,active').order('created_at');
    if (error) { setMsg(errText(error.message)); setList([]); return; }
    setList((data as Phone[] | null) ?? []);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    setBusy(true); setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (error) { setMsg(errText(error.message)); return; }
    setMsg(ok); await load();
  };
  const ajouter = () => act(() => sb.rpc('fn_console_alert_phone_add', { p_phone: phone, p_label: label }), 'Numéro ajouté : il recevra les prochaines alertes.').then(() => { setPhone(''); setLabel(''); });

  return (
    <Panel title="Numéros qui reçoivent les alertes" className="flex flex-col gap-3 pb-4">
      <p className="-mt-1 px-[18px] text-[13px] font-semibold leading-snug text-muted">Chaque numéro actif reçoit toutes les alertes de l’équipe : commande à confirmer depuis 15 min, colis sans livreur, litige, colis abîmé, demande de retrait, livreur au plafond d’espèces, téléphone SMS hors ligne, bilan du soir à 20 h. Si l’un manque un message, les autres le voient.</p>
      {list === null ? <p className="px-[18px] text-[13.5px] font-semibold text-muted">Chargement…</p>
        : list.length === 0 ? <p className="mx-[18px] rounded-[14px] bg-amber-soft px-3.5 py-2.5 text-[13px] font-bold text-[#6b5317]">Aucun numéro : les alertes n’arrivent que dans la Console. Ajoutez au moins le numéro spécial du fondateur.</p>
        : (
          <ul className="flex flex-col">
            {list.map((p, i) => (
              <li key={p.id} className={`flex flex-wrap items-center justify-between gap-2 px-[18px] py-2.5 ${i ? 'border-t border-[#f0ede6]' : ''}`}>
                <span className="flex min-w-0 flex-col"><span className={`text-[14px] font-extrabold ${p.active ? '' : 'text-muted line-through'}`}>{p.label}</span><span className="text-[12.5px] font-semibold tabular-nums text-muted">{lisible(p.phone)}{p.active ? '' : ' · coupé'}</span></span>
                {fondateur && (
                  <span className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => void act(() => sb.rpc('fn_console_alert_phone_set', { p_id: p.id, p_active: !p.active }), p.active ? 'Alertes coupées pour ce numéro.' : 'Alertes réactivées.')} className={btn.small}>{p.active ? 'Couper' : 'Réactiver'}</button>
                    <button type="button" disabled={busy} onClick={() => void act(() => sb.rpc('fn_console_alert_phone_remove', { p_id: p.id }), 'Numéro retiré.')} className={`${btn.small} text-[#a3321f]`}>Retirer</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      {fondateur ? (
        <div className="flex flex-wrap gap-2 px-[18px]">
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="Nom (ex. Fondateur, Admin Awa)" aria-label="Nom" className="h-11 min-w-[160px] flex-1 rounded-[14px] border border-line px-3 text-[14px] font-semibold outline-none focus:border-blue" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="Numéro (ex. 620 00 00 00)" aria-label="Numéro" className="h-11 min-w-[160px] flex-1 rounded-[14px] border border-line px-3 text-[14px] font-semibold outline-none focus:border-blue" />
          <button type="button" disabled={busy || !label.trim() || phone.replace(/\D/g, '').length < 9} onClick={() => void ajouter()} className={btn.dark}>Ajouter</button>
        </div>
      ) : <p className="px-[18px] text-[12.5px] font-semibold text-muted">Seul le fondateur modifie cette liste.</p>}
      {msg && <p role="status" className="px-[18px] text-[13px] font-semibold text-muted">{msg}</p>}
    </Panel>
  );
}
