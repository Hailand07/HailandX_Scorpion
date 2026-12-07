import { ago, type ParcelStatus } from '@hailandx/commerce';

/** Numéro court d'une commande, lu au téléphone et imprimé sur l'étiquette : « HX-2041 ». */
export const orderCode = (id: string) => `HX-${id.slice(0, 4).toUpperCase()}`;

/** Statut d'un colis tel que le vendeur le lit : classes de couleur + mot court. */
export function statusPill(s: ParcelStatus, createdAt: string): [string, string] {
  switch (s) {
    case 'attente_vendeur': return ['bg-lime text-ink', `à préparer · ${ago(createdAt)}`];
    case 'remis': return ['bg-ok-soft text-ok', 'remis'];
    case 'annule': return ['bg-sand text-muted', 'annulé'];
    case 'litige': return ['bg-[#fde8e4] text-[#a3321f]', 'litige'];
    case 'retire': return ['bg-blue-soft text-blue-ink', 'en route vers le client'];
    case 'accepte': return ['bg-lime text-ink', 'livreur en route vers vous'];
    default: return ['bg-blue-soft text-blue-ink', 'prêt · attend un livreur'];
  }
}

/** Libellé du paiement d'une commande. */
export function payLabel(method: string | undefined, status: string | undefined): { text: string; paid: boolean } {
  if (method === 'hailandpay') return { text: 'Payé (test)', paid: true }; // anciennes commandes de test (HailandPay retiré, §63)
  if (method !== 'orange_money') return { text: 'Espèces à la remise', paid: false };
  return status === 'en_attente' ? { text: 'Paiement en ligne · en attente', paid: false } : { text: 'Payé en ligne', paid: true };
}

/**
 * Lot V2 (`HAILANDX.md` §104.5) : ce que le vendeur doit faire d'une commande, en une phrase.
 * Une commande « en attente du vendeur » peut encore être bloquée : Hailand appelle le client, ou le paiement en ligne n'est pas arrivé.
 */
export interface CommandeVendeur { status: ParcelStatus; created_at: string; orders?: { payment_method?: string; payment_status?: string; confirmation?: string | null } | null }
export type Blocage = 'a_confirmer' | 'paiement' | null;
export type Etape = 'a_preparer' | 'bloquee' | 'attend_livreur' | 'livreur_en_route' | 'retiree' | 'autre';

export function blocage(p: CommandeVendeur): Blocage {
  if (p.status !== 'attente_vendeur') return null;
  if (p.orders?.confirmation === 'a_confirmer') return 'a_confirmer';
  if (p.orders?.payment_method === 'orange_money' && p.orders.payment_status === 'en_attente') return 'paiement';
  return null;
}

export function etape(p: CommandeVendeur): Etape {
  switch (p.status) {
    case 'attente_vendeur': return blocage(p) ? 'bloquee' : 'a_preparer';
    case 'prepare': case 'mission_proposee': return 'attend_livreur';
    case 'accepte': return 'livreur_en_route';
    case 'retire': return 'retiree';
    default: return 'autre';
  }
}

/** Ordre d'urgence : d'abord ce qui est à préparer (le plus ancien en premier), puis ce qui attend le livreur, puis le bloqué, puis le reste (le plus récent en premier). */
const RANG: Record<Etape, number> = { a_preparer: 0, livreur_en_route: 1, attend_livreur: 2, bloquee: 3, retiree: 4, autre: 5 };
export function parUrgence<T extends CommandeVendeur>(liste: T[]): T[] {
  return [...liste].sort((a, b) => {
    const r = RANG[etape(a)] - RANG[etape(b)];
    if (r) return r;
    return RANG[etape(a)] <= 3 ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at);
  });
}

/** Suivi d'une commande en 8 étapes (plan de ChatGPT) : chaque étape est faite, en cours ou à venir. */
export interface EtapeSuivi { cle: string; texte: string; fait: boolean; at?: string; note?: string }
export function suivi(d: { status: ParcelStatus; payment_method?: string; payment_status?: string; confirmation?: string | null; events: { kind: string; at: string }[] }): EtapeSuivi[] {
  const ev = new Map(d.events.map((e) => [e.kind, e.at]));
  const especes = d.payment_method !== 'orange_money';
  const paye = especes || d.payment_status !== 'en_attente';
  const autorisee = paye && d.confirmation !== 'a_confirmer';
  const apres = (k: string) => Boolean(ev.get(k)) || (k === 'prepare' && ['prepare', 'mission_proposee', 'accepte', 'retire', 'remis', 'litige'].includes(d.status));
  return [
    { cle: 'cree', texte: 'Commande reçue', fait: true, at: ev.get('cree') },
    { cle: 'paiement', texte: especes ? 'Paiement : espèces à la remise' : 'Paiement en ligne confirmé', fait: paye, note: especes ? 'Le livreur encaisse à la porte' : paye ? undefined : 'En attente du paiement du client' },
    { cle: 'autorisee', texte: 'Préparation autorisée', fait: autorisee, note: d.confirmation === 'a_confirmer' ? 'Hailand appelle le client pour confirmer' : undefined },
    { cle: 'prepare', texte: 'Colis prêt — QR affiché', fait: apres('prepare'), at: ev.get('prepare') },
    { cle: 'propose', texte: 'Mission proposée aux livreurs', fait: apres('propose') || apres('accepte'), at: ev.get('propose') },
    { cle: 'accepte', texte: 'Livreur Hailand en route vers vous', fait: apres('accepte'), at: ev.get('accepte') },
    { cle: 'retire', texte: 'Colis retiré par le livreur', fait: apres('retire'), at: ev.get('retire') },
    { cle: 'remis', texte: 'Remis au client contre son code', fait: apres('remis'), at: ev.get('remis') },
  ];
}
