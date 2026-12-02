import Link from 'next/link';
import { Icon } from '@hailandx/kit';

/** Les trois étapes d'une commande (§88, demande du fondateur : l'adresse a de nouveau sa propre page). */
const STEPS = ['Panier', 'Livraison', 'Paiement'] as const;

/**
 * En-tête d'une étape de commande (demande du fondateur, 2026-11-30, §78) : retour, « Étape 2 sur 3 » lisible, le nom de l'étape
 * en très gros, et une barre épaisse par étape. Compris d'un coup d'œil, même sans savoir bien lire.
 */
export function OrderSteps({ current, back, backLabel }: { current: 1 | 2 | 3; back: string; backLabel: string }) {
  return (
    <header className="sticky top-0 z-20 flex flex-col gap-3 bg-bg/95 px-5 pb-4 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur">
      <div className="flex items-center gap-2">
        <Link href={back} aria-label={backLabel} className="-ml-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card shadow-[0_1px_4px_rgba(18,20,28,0.08)]"><Icon name="back" size={22} stroke={2.4} /></Link>
        <span className="ml-1 text-[15px] font-extrabold text-muted">Étape {current} sur {STEPS.length}</span>
      </div>
      <h1 className="font-display text-[30px] font-semibold leading-none tracking-tight">{STEPS[current - 1]}</h1>
      <ol aria-label="Étapes de la commande" className="grid grid-cols-3 gap-2">
        {STEPS.map((s, i) => <li key={s} aria-current={i + 1 === current ? 'step' : undefined} className={`h-2.5 rounded-full ${i + 1 <= current ? 'bg-blue' : 'bg-line'}`}><span className="sr-only">{i + 1}. {s}</span></li>)}
      </ol>
    </header>
  );
}
