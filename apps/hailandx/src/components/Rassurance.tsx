/**
 * Trois garanties lisibles d'un coup d'œil sous le prix (flux client cible, §68) : chacune mène au détail
 * « Livraison, paiement et retours » plus bas sur la fiche. Pas de paragraphe ici : trois icônes, trois mots.
 */
const ITEMS = [
  {
    titre: 'Paiement protégé',
    texte: 'Argent bloqué jusqu’à la remise',
    icon: <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z M9 12l2 2 4-4" />,
  },
  {
    titre: 'Annulation gratuite',
    texte: 'Tant qu’aucun livreur n’est parti',
    icon: <path d="M4 12a8 8 0 1 0 2.4-5.7 M4 4v4h4 M12 8v4l3 2" />,
  },
  {
    titre: 'Équipe vérifiée',
    texte: 'Boutique et livreurs certifiés',
    icon: <path d="M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0z M4 21c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5 M17.5 4.5l1.5 1.5 3-3" />,
  },
];

export function Rassurance() {
  return (
    <a href="#garanties" aria-label="Nos garanties : voir le détail" className="mx-[18px] grid grid-cols-3 gap-1.5 rounded-2xl bg-bg p-2">
      {ITEMS.map((x) => (
        <span key={x.titre} className="flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-center">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="text-ok" aria-hidden="true">{x.icon}</svg>
          <span className="text-[12px] font-extrabold leading-tight">{x.titre}</span>
          <span className="text-[10.5px] font-semibold leading-tight text-muted">{x.texte}</span>
        </span>
      ))}
    </a>
  );
}
