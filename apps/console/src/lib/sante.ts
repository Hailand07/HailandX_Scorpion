/**
 * Santé du système (refonte §105.6) : l'état des services dont dépend Hailand, dit en clair.
 * Chaque service : ok (vert), attention (orange) ou panne (rouge), avec une phrase. Plus les anomalies repérées par la base.
 */
export interface Sante {
  sms: { passerelle_hors_ligne_depuis: string | null; en_attente: number; plus_ancien_en_attente: string | null; partis_24h: number; echecs_24h: number; dernier_parti: string | null };
  paiement: { mode: string | null; dernier_paiement_en_ligne: string | null };
  resume_du_soir: string | null;
  taches: { nom: string; statut: string | null; fin: string | null }[] | null;
  anomalies: { regle: string; id: string; texte: string; lien: string }[];
}
export type Etat = 'ok' | 'attention' | 'panne';
export interface Service { cle: string; nom: string; etat: Etat; texte: string }

const minutes = (iso: string, maintenant: number) => Math.round((maintenant - Date.parse(iso)) / 60_000);
const duree = (min: number) => (min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} j`);
const TACHE: Record<string, string> = {
  'hailandx-sms-minute': 'Envoi des SMS', 'hailandx-sms-veille': 'Surveillance du téléphone SMS', 'hailandx-sms-bilan': 'Résumé du soir (20 h)',
  'hailandx-commandes-impayees': 'Commandes impayées expirées', 'hailandx-versements-hebdo': 'Rappel des versements du lundi',
};
export const nomTache = (n: string) => TACHE[n] ?? n;
const PAIEMENT: Record<string, string> = { simulation: 'simulation', chapchappay_test: 'Chap Chap Pay (test)', chapchappay: 'Chap Chap Pay', djomy_test: 'Djomy (test)', djomy: 'Djomy' };

export function services(s: Sante, maintenant = Date.now()): Service[] {
  const r: Service[] = [];
  const hors = s.sms.passerelle_hors_ligne_depuis;
  r.push(hors
    ? { cle: 'passerelle', nom: 'Téléphone SMS', etat: 'panne', texte: `Hors ligne depuis ${duree(minutes(hors, maintenant))} : les SMS attendent. Vérifiez le téléphone (batterie, réseau, application).` }
    : { cle: 'passerelle', nom: 'Téléphone SMS', etat: 'ok', texte: 'En ligne.' });
  const vieux = s.sms.plus_ancien_en_attente ? minutes(s.sms.plus_ancien_en_attente, maintenant) : 0;
  r.push({ cle: 'sms', nom: 'SMS', etat: vieux > 15 || s.sms.echecs_24h > 3 ? 'attention' : 'ok',
    texte: `${s.sms.partis_24h} partis en 24 h${s.sms.echecs_24h ? `, ${s.sms.echecs_24h} en échec` : ''}${s.sms.en_attente ? ` · ${s.sms.en_attente} en attente${vieux > 15 ? ` depuis ${duree(vieux)}` : ''}` : ' · aucun en attente'}.` });
  const mode = s.paiement.mode ?? 'simulation';
  r.push({ cle: 'paiement', nom: 'Paiement en ligne', etat: mode === 'simulation' || mode.endsWith('_test') ? 'attention' : 'ok',
    texte: `${PAIEMENT[mode] ?? mode}${mode === 'simulation' || mode.endsWith('_test') ? ' : aucun argent réel n’est encaissé' : ''}${s.paiement.dernier_paiement_en_ligne ? ` · dernier paiement il y a ${duree(minutes(s.paiement.dernier_paiement_en_ligne, maintenant))}` : ' · aucun paiement en ligne encore'}.` });
  if (s.taches) {
    const ko = s.taches.filter((t) => t.statut && t.statut !== 'succeeded');
    const jamais = s.taches.filter((t) => !t.fin);
    r.push({ cle: 'taches', nom: 'Tâches automatiques', etat: ko.length ? 'panne' : jamais.length ? 'attention' : 'ok',
      texte: ko.length ? `En échec : ${ko.map((t) => nomTache(t.nom)).join(', ')}.` : jamais.length ? `Pas encore exécutée : ${jamais.map((t) => nomTache(t.nom)).join(', ')}.` : `${s.taches.length} tâches, toutes réussies à leur dernier passage.` });
  } else r.push({ cle: 'taches', nom: 'Tâches automatiques', etat: 'attention', texte: 'État illisible.' });
  r.push({ cle: 'resume', nom: 'Résumé du soir par SMS', etat: s.resume_du_soir === '0' ? 'attention' : 'ok', texte: s.resume_du_soir === '0' ? 'Désactivé (Paramètres).' : 'Envoyé à l’équipe chaque soir à 20 h.' });
  return r;
}

/** Phrase-réponse : tout va bien, ou ce qui ne va pas. */
export function resumeSante(liste: Service[], anomalies: number): string {
  const pannes = liste.filter((x) => x.etat === 'panne');
  const attention = liste.filter((x) => x.etat === 'attention');
  if (!pannes.length && !attention.length && !anomalies) return 'Tout fonctionne. Aucune anomalie repérée.';
  const m: string[] = [];
  if (pannes.length) m.push(`en panne : ${pannes.map((x) => x.nom.toLowerCase()).join(', ')}`);
  if (attention.length) m.push(`à surveiller : ${attention.map((x) => x.nom.toLowerCase()).join(', ')}`);
  if (anomalies) m.push(`${anomalies} anomalie${anomalies > 1 ? 's' : ''} repérée${anomalies > 1 ? 's' : ''}`);
  const t = m.join(' · ');
  return `${t[0]!.toUpperCase()}${t.slice(1)}.`;
}

/** Le pire état, pour le point de couleur de l'en-tête. */
export const pire = (liste: Service[]): Etat => (liste.some((x) => x.etat === 'panne') ? 'panne' : liste.some((x) => x.etat === 'attention') ? 'attention' : 'ok');
