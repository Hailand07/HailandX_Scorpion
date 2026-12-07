/**
 * Lot V4 (`HAILANDX.md` §104.5) : relevé de l'argent d'une boutique sur une période, et qualité du service.
 * Commandé ≠ remis ≠ ce que le vendeur reçoit : la commission Hailand est déduite à la remise, l'argent devient disponible 48 h après.
 */
export interface ColisArgent { id: string; status: string; subtotal_gnf: number; created_at: string; ready_at?: string | null; delivered_at?: string | null; cancelled_by?: string | null }
export interface LigneArgent { kind: string; amount_gnf: number; parcel_id: string | null; created_at: string }
export interface Demande { amount_gnf: number; status: string; created_at: string }

export interface Releve { commande: number; remis: number; commission: number; recu: number; reprises: number; verse: number; retraitsDemandes: number }

const oppose = (n: number) => (n === 0 ? 0 : -n);

export function releve(colis: ColisArgent[], lignes: LigneArgent[], demandes: Demande[], depuis: string): Releve {
  const dans = (iso: string | null | undefined) => Boolean(iso && iso >= depuis);
  const remisDansPeriode = colis.filter((c) => c.status === 'remis' && dans(c.delivered_at));
  const recuParColis = new Map(lignes.filter((l) => l.kind === 'reglement_vendeur' && l.parcel_id).map((l) => [l.parcel_id!, l.amount_gnf]));
  const remis = remisDansPeriode.reduce((n, c) => n + c.subtotal_gnf, 0);
  const recu = remisDansPeriode.reduce((n, c) => n + (recuParColis.get(c.id) ?? 0), 0);
  return {
    commande: colis.filter((c) => c.status !== 'annule' && dans(c.created_at)).reduce((n, c) => n + c.subtotal_gnf, 0),
    remis,
    recu,
    commission: remisDansPeriode.filter((c) => recuParColis.has(c.id)).reduce((n, c) => n + c.subtotal_gnf - recuParColis.get(c.id)!, 0),
    reprises: oppose(lignes.filter((l) => dans(l.created_at) && (l.kind === 'annulation_vendeur' || l.kind === 'remboursement_partiel_vendeur')).reduce((n, l) => n + l.amount_gnf, 0)),
    verse: oppose(lignes.filter((l) => dans(l.created_at) && l.kind === 'reversement_vendeur').reduce((n, l) => n + l.amount_gnf, 0)),
    retraitsDemandes: demandes.filter((d) => d.status === 'demande').reduce((n, d) => n + d.amount_gnf, 0),
  };
}

export interface Qualite { recues: number; remises: number; annulees: number; annuleesParVous: number; tauxAnnulation: number | null; preparationMin: number | null; panierMoyen: number | null }

/** Qualité du service sur la période : commandes reçues, remises, annulées (dont par la boutique), délai moyen de préparation, panier moyen. */
export function qualite(colis: ColisArgent[], depuis: string): Qualite {
  const recues = colis.filter((c) => c.created_at >= depuis);
  const annulees = recues.filter((c) => c.status === 'annule');
  const prepares = recues.filter((c) => c.ready_at);
  const delais = prepares.map((c) => (new Date(c.ready_at!).getTime() - new Date(c.created_at).getTime()) / 60_000).filter((m) => m >= 0);
  const valides = recues.filter((c) => c.status !== 'annule');
  return {
    recues: recues.length,
    remises: recues.filter((c) => c.status === 'remis').length,
    annulees: annulees.length,
    annuleesParVous: annulees.filter((c) => c.cancelled_by === 'vendeur').length,
    tauxAnnulation: recues.length ? Math.round((annulees.length / recues.length) * 100) : null,
    preparationMin: delais.length ? Math.round(delais.reduce((a, b) => a + b, 0) / delais.length) : null,
    panierMoyen: valides.length ? Math.round(valides.reduce((n, c) => n + c.subtotal_gnf, 0) / valides.length) : null,
  };
}

/** « 1 h 25 », « 18 min ». */
export const duree = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}` : `${min} min`);
