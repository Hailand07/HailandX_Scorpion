import { formatGnf } from '@hailandx/commerce';

/**
 * Espèces en main (lot F, §73 ; composant commun depuis la refonte, lot L2) : jauge vers le plafond (réglé par l'équipe).
 * À 80 % : prévenir ; plafond atteint : plus de mission payable à la livraison avant d'avoir reversé l'argent à Hailand.
 */
export function JaugeEspeces({ balance, limit, compact = false }: { balance: number; limit: number; compact?: boolean }) {
  const ratio = limit > 0 ? Math.min(balance / limit, 1) : 1;
  const full = balance >= limit;
  const tone = full ? 'bg-[#ff8a75]' : ratio >= 0.8 ? 'bg-amber' : 'bg-lime';
  return (
    <div className="flex flex-col gap-2 rounded-[18px] border border-night-line bg-night px-3.5 py-3">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-[12.5px] font-bold text-night-muted">Espèces à reverser à Hailand</span>
        <span className="text-[13.5px] font-extrabold tabular-nums">{formatGnf(balance)}<span className="font-bold text-night-muted"> / {formatGnf(limit)}</span></span>
      </span>
      <span className="h-2 overflow-hidden rounded-full bg-night-line" role="progressbar" aria-label="Espèces en main par rapport au plafond" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={balance}>
        <span className={`block h-2 rounded-full ${tone}`} style={{ width: `${Math.round(ratio * 100)}%` }} />
      </span>
      {full ? <span className="text-[12.5px] font-bold leading-snug text-[#ffb4a8]">Plafond atteint : reversez vos espèces à l’équipe Hailand pour recevoir à nouveau des missions payables à la livraison.</span>
        : ratio >= 0.8 ? <span className="text-[12.5px] font-bold leading-snug text-amber">Encore {formatGnf(limit - balance)} avant le plafond : pensez à reverser vos espèces.</span>
        : !compact && balance === 0 ? <span className="text-[12.5px] font-semibold text-night-muted">Rien à reverser.</span> : null}
    </div>
  );
}
