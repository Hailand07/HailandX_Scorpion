/**
 * Deux garanties sous le prix (demande du fondateur, 2026-11-30, §78) : deux icônes, deux mots, rien d'autre.
 * Le détail (protection du paiement, annulation, retour) est expliqué à l'étape Paiement, juste avant de commander.
 */
const ITEMS = [
  { titre: 'Paiement protégé', icon: <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z M9 12l2 2 4-4" /> },
  { titre: 'Équipe vérifiée', icon: <path d="M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0z M4 21c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5 M17.5 4.5l1.5 1.5 3-3" /> },
];

export function Rassurance() {
  return (
    <div aria-label="Nos garanties" className="mx-[18px] grid grid-cols-2 gap-2">
      {ITEMS.map((x) => (
        <span key={x.titre} className="flex items-center justify-center gap-2 rounded-2xl bg-ok-soft px-3 py-3">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ok" aria-hidden="true">{x.icon}</svg>
          <span className="text-[14px] font-extrabold leading-tight">{x.titre}</span>
        </span>
      ))}
    </div>
  );
}
