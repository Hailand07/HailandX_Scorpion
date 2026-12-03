/** Console → SMS (HAILANDX.md §76) : affichage sans exposer ce qui ne sert pas à l'équipe. */

/** Sortes de SMS, dans l'ordre du parcours. */
export const SMS_KIND: Record<string, { label: string; pour: string }> = {
  commande: { label: 'Commande reçue (espèces)', pour: 'Client' },
  vendeur: { label: 'Nouvelle commande confirmée', pour: 'Vendeur' },
  en_route: { label: 'Colis en route + code', pour: 'Client' },
  proche: { label: 'Livreur à 10 min', pour: 'Client' },
  attente: { label: 'Livreur devant la porte', pour: 'Client' },
  annule: { label: 'Colis annulé', pour: 'Client' },
  adresse: { label: 'Adresse enregistrée', pour: 'Client' },
  connexion: { label: 'Nouvelle connexion', pour: 'Compte' },
  plafond: { label: 'Plafond d’espèces atteint', pour: 'Livreur' },
  versement: { label: 'Versement envoyé', pour: 'Vendeur ou livreur' },
  alerte_confirmation: { label: 'Commande à confirmer depuis 15 min', pour: 'Équipe' },
  alerte_bloque: { label: 'Colis prêt sans livreur', pour: 'Équipe' },
  alerte_litige: { label: 'Litige ouvert', pour: 'Équipe' },
  alerte_abime: { label: 'Colis abîmé', pour: 'Équipe' },
  alerte_retrait: { label: 'Demande de retrait', pour: 'Équipe' },
  alerte_especes: { label: 'Livreur au plafond d’espèces', pour: 'Équipe' },
  alerte_passerelle: { label: 'Téléphone SMS', pour: 'Équipe' },
  resume: { label: 'Bilan du soir', pour: 'Équipe' },
};

export type Groupe = 'remis' | 'envoye' | 'attente' | 'echec' | 'simule';
/** Statut de la file → groupe affiché (et filtre). */
export function groupeOf(status: string): Groupe {
  if (status === 'remis') return 'remis';
  if (status === 'envoye') return 'envoye';
  if (status === 'echec' || status === 'abandonne') return 'echec';
  if (status === 'simule') return 'simule';
  return 'attente';
}

/** « +224 6•• •• 63 42 » : assez pour reconnaître un client au téléphone, pas pour le recopier. */
export function maskPhone(e164: string): string {
  const d = e164.replace(/\D/g, '');
  if (d.startsWith('224') && d.length === 12) return `+224 ${d[3]}•• •• ${d.slice(8, 10)} ${d.slice(10)}`;
  return d.length > 4 ? `+${'•'.repeat(d.length - 4)}${d.slice(-4)}` : '•••';
}

/** Le code de remise ne doit être lu que par le client : masqué dans la Console. */
export const maskCode = (body: string) => body.replace(/(Code de remise : |Code : )\d{4}/g, '$1••••');

export interface Compte { total: number; remis: number; envoye: number; attente: number; echec: number; simule: number; tauxRemise: number | null }
/** Comptes sur une liste ; taux de remise = remis / (remis + envoyés + échecs), null sans envoi. */
export function compter(statuses: string[]): Compte {
  const c = { total: statuses.length, remis: 0, envoye: 0, attente: 0, echec: 0, simule: 0 };
  for (const s of statuses) c[groupeOf(s)]++;
  const base = c.remis + c.envoye + c.echec;
  return { ...c, tauxRemise: base ? Math.round((c.remis / base) * 100) : null };
}

/** Téléphone passerelle : en ligne s'il a été vu il y a moins de 10 min. */
export function enLigne(vu: string | null, now = Date.now()): boolean {
  return !!vu && now - Date.parse(vu) < 10 * 60_000;
}
