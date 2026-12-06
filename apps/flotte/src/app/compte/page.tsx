'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Installer, telMasque } from '@hailandx/kit';
import { AppMark, Chargement } from '@hailandx/ui';
import { browserClient, signOutFlotte } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { useMissionAlert } from '@/lib/device';
import { BAS_BARRE } from '@/lib/barre';
import { Ico } from '@/components/Icons';

const VEHICULE: Record<string, string> = { moto: 'Moto', velo: 'Vélo', voiture: 'Voiture', pied: 'À pied' };

/**
 * Mon compte (refonte, lot L2 — `FLOTTE_SPECIFICATIONS.md` §7) : ouvert par l'initiale en haut à droite ; remplace l'ancien menu.
 * Nom, véhicule, numéro, alertes des nouvelles missions, installer l'application, se déconnecter.
 */
export default function Compte() {
  const router = useRouter();
  const session = useSession();
  const sb = browserClient();
  const alerte = useMissionAlert();
  const [c, setC] = useState<{ full_name: string; vehicle: string } | null | undefined>(undefined);
  useEffect(() => {
    if (session === null) { router.replace('/connexion'); return; }
    const uid = session?.user.id; if (!sb || !uid) return;
    void sb.from('couriers').select('full_name,vehicle').eq('user_id', uid).maybeSingle().then(({ data }) => setC((data as { full_name: string; vehicle: string } | null) ?? null));
  }, [session, sb, router]);

  const ligne = 'flex min-h-[60px] w-full items-center gap-3.5 border-b border-night-line py-3 text-left last:border-b-0';
  return (
    <main className={`mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-5 pt-[max(18px,env(safe-area-inset-top))] ${BAS_BARRE}`}>
      <header className="flex items-center gap-3">
        <button type="button" onClick={() => router.back()} aria-label="Retour" className="flex h-12 w-12 items-center justify-center rounded-2xl border border-night-line bg-night-card">{Ico.back()}</button>
        <h1 className="font-display text-[24px] font-semibold tracking-[-0.02em]">Mon compte</h1>
      </header>
      {c === undefined ? <Chargement /> : (
        <>
          <section className="flex items-center gap-3.5 rounded-[22px] border border-night-line bg-night-card p-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-lime font-display text-[24px] font-semibold text-ink">{(c?.full_name ?? '').trim().charAt(0).toUpperCase() || '·'}</span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate font-display text-[19px] font-semibold">{c?.full_name ?? 'Livreur'}</span>
              <span className="text-[13px] font-bold text-night-muted">Livreur Hailand · {VEHICULE[c?.vehicle ?? ''] ?? c?.vehicle ?? ''}</span>
              <span className="text-[13px] font-semibold text-night-muted">{telMasque(session?.user.phone) || ''}</span>
            </span>
          </section>
          <section className="flex flex-col rounded-[22px] border border-night-line bg-night-card px-4">
            <button type="button" onClick={alerte.toggle} aria-pressed={alerte.on} className={ligne}>
              <span className={alerte.on ? 'text-lime' : 'text-night-muted'}>{alerte.on ? Ico.sound(20) : Ico.mute(20)}</span>
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-[15px] font-extrabold">Alertes des nouvelles missions</span><span className="text-[12.5px] font-semibold text-night-muted">Son et vibration en service</span></span>
              <span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${alerte.on ? 'bg-lime text-ink' : 'bg-night-line text-night-muted'}`}>{alerte.on ? 'Activées' : 'Coupées'}</span>
            </button>
            <Installer nom="Hailand Flotte" tone="nuit" render={(ouvrir) => (
              <button type="button" onClick={ouvrir} className={ligne}>
                <AppMark app="flotte" size={28} />
                <span className="flex min-w-0 flex-1 flex-col"><span className="text-[15px] font-extrabold">Installer l’application</span><span className="text-[12.5px] font-semibold text-night-muted">Une icône sur votre écran d’accueil</span></span>
                <span className="text-night-muted">{Ico.chevron(18)}</span>
              </button>
            )} />
          </section>
          <button type="button" onClick={() => void signOutFlotte()} className="flex h-14 items-center justify-center gap-2.5 rounded-[18px] border border-[#5a2a24] bg-[#3a1a1a] text-[15px] font-extrabold text-[#ffb4a8]">{Ico.logout(19)}Se déconnecter</button>
          <p className="text-center text-[12.5px] font-semibold leading-relaxed text-night-muted">Nom ou moyen de transport à corriger : demandez à l’équipe Hailand.</p>
        </>
      )}
    </main>
  );
}
