/** Administration et contrôle (lot C8, `HAILANDX.md` §104.4). Heure de Conakry = UTC. */

/** Les `n` derniers mois (le mois en cours d'abord), bornes ISO [début, fin[ et libellé « décembre 2026 ». */
export function moisPrecedents(maintenant: Date, n: number): { debut: string; fin: string; libelle: string }[] {
  const a = maintenant.getUTCFullYear(); const m = maintenant.getUTCMonth();
  return Array.from({ length: n }, (_, i) => {
    const debut = new Date(Date.UTC(a, m - i, 1)); const fin = new Date(Date.UTC(a, m - i + 1, 1));
    return { debut: debut.toISOString(), fin: fin.toISOString(), libelle: debut.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }) };
  });
}
