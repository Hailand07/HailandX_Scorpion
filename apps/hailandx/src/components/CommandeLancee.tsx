'use client';
import { Animation } from '@hailandx/ui';

/** Livreur en route (animation en boucle, recadrée sur le dessin) au-dessus de la carte de suivi (§68). */
export function LivreurEnRoute({ retire }: { retire: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-bg px-3 py-2">
      <Animation src="/animations/livreur.json" loop viewBox="500 200 1060 740" className="h-[72px] w-[103px] shrink-0" />
      <p className="text-[13px] font-extrabold leading-snug">{retire ? 'Votre colis est en route vers vous.' : 'Un livreur de la Flotte va chercher votre colis.'}</p>
    </div>
  );
}
