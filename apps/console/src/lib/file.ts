/**
 * File unique « À traiter » (refonte §105.2) : chaque élément reçoit une urgence (1 urgent, 2 attention, 3 normal) et un délai.
 * Un élément en retard sur son délai monte d'un cran. Ordre : urgence, puis retard le plus grand, puis le plus ancien.
 */
export type Sorte = 'confirmation' | 'colis_bloque' | 'incident' | 'litige' | 'avis_signale' | 'certification' | 'livreur_candidat'
  | 'especes' | 'retrait_a_preparer' | 'retrait_a_approuver' | 'versement_a_approuver' | 'rapprochement';
export type Famille = 'colis' | 'litiges' | 'argent' | 'reseau';

export interface Element {
  sorte: Sorte; id: string; depuis: string; titre: string; detail: string; montant_gnf: number | null;
  pris_par: string | null; pris_par_nom: string | null; pris_le: string | null; moi: boolean;
}

interface Regle { delaiMin: number; gravite: 1 | 2 | 3; famille: Famille; href: string; action: string }
const H = 60;
export const REGLES: Record<Sorte, Regle> = {
  confirmation: { delaiMin: 30, gravite: 1, famille: 'colis', href: '/confirmations', action: 'Appeler' },
  colis_bloque: { delaiMin: 45, gravite: 1, famille: 'colis', href: '/carte', action: 'Trouver un livreur' },
  incident: { delaiMin: H, gravite: 1, famille: 'colis', href: '/incidents', action: 'Décider' },
  litige: { delaiMin: 24 * H, gravite: 2, famille: 'litiges', href: '/litiges', action: 'Trancher' },
  avis_signale: { delaiMin: 48 * H, gravite: 3, famille: 'litiges', href: '/litiges', action: 'Examiner' },
  certification: { delaiMin: 48 * H, gravite: 3, famille: 'reseau', href: '/certifications', action: 'Vérifier' },
  livreur_candidat: { delaiMin: 48 * H, gravite: 3, famille: 'reseau', href: '/livreurs', action: 'Examiner' },
  especes: { delaiMin: 24 * H, gravite: 2, famille: 'argent', href: '/livreurs', action: 'Récupérer' },
  retrait_a_preparer: { delaiMin: 24 * H, gravite: 2, famille: 'argent', href: '/argent/payer', action: 'Préparer' },
  retrait_a_approuver: { delaiMin: 24 * H, gravite: 2, famille: 'argent', href: '/argent/payer', action: 'Approuver' },
  versement_a_approuver: { delaiMin: 24 * H, gravite: 2, famille: 'argent', href: '/argent/payer', action: 'Approuver' },
  rapprochement: { delaiMin: 72 * H, gravite: 3, famille: 'argent', href: '/argent/rapprochements', action: 'Expliquer' },
};
export const FAMILLES: { id: Famille; label: string }[] = [
  { id: 'colis', label: 'Commandes et colis' }, { id: 'litiges', label: 'Litiges et avis' },
  { id: 'argent', label: 'Argent' }, { id: 'reseau', label: 'Boutiques et livreurs' },
];

export interface Evalue extends Element { priorite: 1 | 2 | 3; ecouleMin: number; delaiMin: number; part: number; enRetard: boolean; regle: Regle }

export function evaluer(e: Element, maintenant = Date.now()): Evalue {
  const regle = REGLES[e.sorte] ?? { delaiMin: 24 * H, gravite: 3 as const, famille: 'reseau' as const, href: '/', action: 'Ouvrir' };
  const ecouleMin = Math.max(0, Math.round((maintenant - new Date(e.depuis).getTime()) / 60_000));
  const enRetard = ecouleMin > regle.delaiMin;
  const priorite = (enRetard ? Math.max(1, regle.gravite - 1) : regle.gravite) as 1 | 2 | 3;
  return { ...e, priorite, ecouleMin, delaiMin: regle.delaiMin, part: Math.min(1, ecouleMin / regle.delaiMin), enRetard, regle };
}

export function trier(liste: Element[], maintenant = Date.now()): Evalue[] {
  return liste.map((e) => evaluer(e, maintenant)).sort((a, b) =>
    a.priorite - b.priorite || (b.ecouleMin - b.delaiMin) - (a.ecouleMin - a.delaiMin) || a.depuis.localeCompare(b.depuis));
}

/** Durée lisible : « 12 min », « 2 h 05 », « 3 j ». */
export function duree(min: number): string {
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) { const h = Math.floor(min / 60); const m = min % 60; return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`; }
  return `${Math.floor(min / (24 * 60))} j`;
}

/** Ce que dit la ligne sur le délai : « en retard de 1 h 10 » ou « reste 20 min ». */
export function echeance(e: Evalue): string {
  return e.enRetard ? `en retard de ${duree(e.ecouleMin - e.delaiMin)}` : `reste ${duree(e.delaiMin - e.ecouleMin)}`;
}

/** Phrase-réponse en tête : ce qui compte, sans poser de question. */
export function resume(file: Evalue[]): string {
  if (file.length === 0) return 'Rien n’attend l’équipe : tout est à jour.';
  const urgents = file.filter((e) => e.priorite === 1).length;
  const retard = file.filter((e) => e.enRetard).length;
  const libres = file.filter((e) => !e.pris_par).length;
  const morceaux = [`${file.length} élément${file.length > 1 ? 's' : ''} à traiter`];
  if (urgents) morceaux.push(`${urgents} urgent${urgents > 1 ? 's' : ''}`);
  if (retard) morceaux.push(`${retard} en retard`);
  morceaux.push(libres ? `${libres} sans personne` : 'tous pris en charge');
  return `${morceaux.join(' · ')}.`;
}

const MOTS: Record<string, string> = { orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', especes: 'espèces', carte: 'carte' };
/** Rend lisible un détail venu de la base : moyens de paiement en clair, codes « article_abime » en mots. */
export function lisible(t: string): string {
  return t.replace(/[a-z]+(?:_[a-z]+)+/g, (m) => MOTS[m] ?? m.replace(/_/g, ' ')).replace(/ · $/, '');
}

/** Où mène le bouton d'action : la fiche du colis quand l'élément est un colis, sinon la page qui traite cette sorte. */
export const lien = (e: Pick<Element, 'sorte' | 'id'>) => (e.sorte === 'colis_bloque' || e.sorte === 'incident' ? `/colis/${e.id}` : REGLES[e.sorte]?.href ?? '/');

export const cle = (e: Pick<Element, 'sorte' | 'id'>) => `${e.sorte}:${e.id}`;
