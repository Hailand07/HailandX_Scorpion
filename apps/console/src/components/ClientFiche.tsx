'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@hailandx/kit';
import { btn, useAction, useConsole } from '@/components/ConsoleShell';

/**
 * Fiche d'un client pour l'équipe (HAILANDX.md §95) : son historique (commandes, litiges, refus et absences à la porte sur 90 jours),
 * le badge « À surveiller » et son paiement à la livraison (automatique, autorisé ou coupé à la main, inscrit au journal).
 */
export interface Fiche {
  id: string; nom: string; phone: string | null; depuis: string;
  commandes: number; remises: number; incidents: number; litiges: number; pour: number; contre: number; fenetre_jours: number;
  a_surveiller: boolean; regle: 'auto' | 'autorise' | 'coupe'; motif_equipe: string | null;
  especes: { autorise: boolean; raison: 'equipe' | 'incidents' | 'litiges' | 'nouveau' | null; max_gnf: number | null };
}
const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n).replace(/ /g, ' ');
const tel = (p: string | null) => (p ? `+${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6, 8)} ${p.slice(8, 10)} ${p.slice(10)}`.trim() : '—');
const RAISON: Record<string, string> = {
  equipe: 'Réglé à la main par l’équipe.',
  incidents: 'Colis refusés ou absent à la porte : seuil atteint.',
  litiges: 'Litiges tranchés contre lui : seuil atteint.',
  nouveau: 'Nouveau client : plafond pour sa première commande.',
};

export function ClientFiche({ userId, phone, onLoaded }: { userId?: string; phone?: string; onLoaded?: (f: Fiche | null) => void }) {
  const { sb } = useConsole();
  const { busy, run } = useAction();
  const [f, setF] = useState<Fiche | null | undefined>(undefined);
  const [motif, setMotif] = useState('');
  const load = useCallback(async () => {
    const { data } = await sb.rpc('fn_console_client', { p_user: userId ?? null, p_phone: phone ?? null });
    setF((data as Fiche | null) ?? null); onLoaded?.((data as Fiche | null) ?? null);
  }, [sb, userId, phone, onLoaded]);
  useEffect(() => { void load(); }, [load]);
  if (f === undefined) return <section className="h-40 animate-pulse rounded-[22px] bg-card" />;
  if (f === null) return <p className="rounded-[22px] border border-line-soft bg-card px-5 py-5 text-[14px] font-semibold text-muted">Aucun client avec ce numéro.</p>;
  const ligne = (k: string, v: string, alerte = false) => (
    <div className="flex items-center justify-between gap-3 py-2 text-[13.5px] font-semibold"><span className="text-muted">{k}</span><span className={`font-extrabold ${alerte ? 'text-[#a3321f]' : ''}`}>{v}</span></div>
  );
  const regler = (regle: 'auto' | 'autorise' | 'coupe') => run(sb.rpc('fn_console_especes', { p_user: f.id, p_regle: regle, p_motif: motif.trim() || null }),
    regle === 'auto' ? 'Règle automatique rétablie.' : regle === 'autorise' ? 'Paiement à la livraison autorisé pour ce client.' : 'Paiement à la livraison coupé pour ce client.', async () => { setMotif(''); await load(); });
  const e = f.especes;
  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col rounded-[22px] border border-line-soft bg-card p-5">
        <div className="flex items-center justify-between gap-2 pb-2">
          <span className="font-display text-[17px] font-semibold">Le client</span>
          {f.a_surveiller && <span className="flex items-center gap-1 rounded-full bg-[#fde8e4] px-2.5 py-1 text-[12px] font-extrabold text-[#a3321f]"><Icon name="alert" size={13} stroke={2.4} />À surveiller</span>}
        </div>
        <span className="text-[14px] font-extrabold">{f.nom || 'Sans nom'}</span>
        <Link href={`/dossiers/${f.id}`} className="pb-1 text-[12.5px] font-extrabold text-blue underline">Ouvrir le dossier complet</Link>
        <span className="pb-2 text-[12.5px] font-bold text-muted">{tel(f.phone)} · client depuis {new Date(f.depuis).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</span>
        <div className="divide-y divide-[#f0ede6]">
          {ligne('Commandes', `${f.commandes} (${f.remises} remises)`)}
          {ligne('Litiges ouverts', `${f.litiges} en ${f.fenetre_jours} jours`, f.litiges >= 3)}
          {ligne('Tranchés pour lui', String(f.pour))}
          {ligne('Tranchés contre lui', `${f.contre} en ${f.fenetre_jours} jours`, f.contre >= 2)}
          {ligne('Refusés ou absent à la porte', `${f.incidents} en ${f.fenetre_jours} jours`, f.incidents >= 2)}
        </div>
      </section>
      <section className="flex flex-col gap-2 rounded-[22px] border border-line-soft bg-card p-5">
        <span className="text-[14px] font-extrabold">Paiement à la livraison</span>
        <span className={`flex items-center gap-2 text-[13.5px] font-extrabold ${e.autorise ? 'text-ok' : 'text-[#a3321f]'}`}>
          <span className={`h-2.5 w-2.5 rounded-full ${e.autorise ? 'bg-ok' : 'bg-[#a3321f]'}`} />
          {e.autorise ? (e.max_gnf ? `Permis jusqu’à ${fmt(e.max_gnf)} GNF` : 'Permis') : f.regle === 'coupe' ? 'Coupé par l’équipe' : 'Coupé automatiquement'}
        </span>
        {e.raison && <span className="text-[12.5px] font-semibold text-muted">{RAISON[e.raison]}{f.motif_equipe ? ` « ${f.motif_equipe} »` : ''}</span>}
        <input value={motif} onChange={(x) => setMotif(x.target.value)} maxLength={300} placeholder="Motif (gardé au journal)" aria-label="Motif" className="h-10 rounded-[12px] border border-line px-3 text-[13.5px] font-semibold outline-none focus:border-blue" />
        <div className="flex flex-wrap gap-2">
          {f.regle !== 'autorise' && !(e.autorise && f.regle === 'auto') && <button type="button" disabled={busy} onClick={() => void regler('autorise')} className={btn.small}>Rétablir pour ce client</button>}
          {f.regle === 'auto' && e.autorise && <button type="button" disabled={busy} onClick={() => void regler('autorise')} className={btn.small}>Autoriser sans plafond</button>}
          {f.regle !== 'coupe' && <button type="button" disabled={busy} onClick={() => void regler('coupe')} className={`${btn.small} text-[#a3321f]`}>Couper</button>}
          {f.regle !== 'auto' && <button type="button" disabled={busy} onClick={() => void regler('auto')} className={btn.small}>Règle automatique</button>}
        </div>
      </section>
    </div>
  );
}
