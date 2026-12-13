/**
 * Architecture de la Console en 7 espaces (refonte §105, validée par le fondateur le 2026-12-08).
 * Chaque page existante appartient à UN espace ; ses onglets s'affichent en haut de la page. Rien n'est supprimé.
 */
export type IconeEspace = 'jour' | 'traiter' | 'operations' | 'commerce' | 'argent' | 'pilotage' | 'admin';
export interface Onglet { href: string; label: string; motsCles?: string }
export interface Espace { id: string; label: string; icone: IconeEspace; href: string; onglets: Onglet[]; enBas?: boolean }

export const ESPACES: Espace[] = [
  { id: 'jour', label: 'Aujourd’hui', icone: 'jour', href: '/', onglets: [
    { href: '/', label: 'Aujourd’hui', motsCles: 'accueil tableau de bord vue ensemble' },
    { href: '/notifications', label: 'Notifications', motsCles: 'alertes messages' },
    { href: '/cloture', label: 'Clôture de la journée', motsCles: 'clôture fin de journée bilan soir fermer la journée' },
  ] },
  { id: 'traiter', label: 'À traiter', icone: 'traiter', href: '/a-traiter', onglets: [
    { href: '/a-traiter', label: 'Toute la file', motsCles: 'file priorité urgent retard je m’en occupe prise en charge' },
    { href: '/confirmations', label: 'Commandes à confirmer', motsCles: 'appel confirmation nouvelle commande' },
    { href: '/litiges', label: 'Litiges et avis', motsCles: 'litige plainte avis signalement question' },
    { href: '/incidents', label: 'Incidents de livraison', motsCles: 'absent refus porte incident' },
    { href: '/certifications', label: 'Certifications', motsCles: 'certifier boutique vendeur ouverture pièces' },
  ] },
  { id: 'operations', label: 'Opérations', icone: 'operations', href: '/colis', onglets: [
    { href: '/colis', label: 'Colis en direct', motsCles: 'colis direct étape retard livraison en cours bloqué fiche suivi' },
    { href: '/carte', label: 'Carte en direct', motsCles: 'carte livreurs position direct domiciles' },
    { href: '/livreurs', label: 'Livreurs', motsCles: 'livreur flotte valider suspendre espèces plafond' },
    { href: '/trajets', label: 'Trajets', motsCles: 'historique trajet parcours gps rejouer' },
    { href: '/sms', label: 'SMS', motsCles: 'sms passerelle message envoi' },
  ] },
  { id: 'commerce', label: 'Commerce', icone: 'commerce', href: '/boutiques', onglets: [
    { href: '/boutiques', label: 'Boutiques', motsCles: 'boutique vendeur suspendre' },
    { href: '/clients', label: 'Clients', motsCles: 'client acheteur paiement livraison surveiller' },
    { href: '/dossiers', label: 'Dossiers', motsCles: 'dossier fiche personne recherche' },
    { href: '/garanties', label: 'Garanties', motsCles: 'garantie retour catégorie produit' },
  ] },
  { id: 'argent', label: 'Argent', icone: 'argent', href: '/argent', onglets: [
    { href: '/argent', label: 'Position', motsCles: 'argent position trésorerie libre réserve argent des autres séquestre dettes' },
    { href: '/argent/payer', label: 'À payer', motsCles: 'versement retrait remboursement approuver payer envoyer' },
    { href: '/argent/missions', label: 'Par mission', motsCles: 'règlement mission colis part vendeur livreur hailand commission espèces reverser réglé chap chap pay' },
    { href: '/argent/comptes', label: 'Comptes', motsCles: 'comptes caisse orange money banque mouvement virement trésorerie' },
    { href: '/argent/depenses', label: 'Dépenses', motsCles: 'dépense charge fixe variable investissement fournisseur' },
    { href: '/argent/rapprochements', label: 'Rapprochements', motsCles: 'rapprochement relevé prestataire écart chap chap pay djomy' },
  ] },
  { id: 'pilotage', label: 'Pilotage', icone: 'pilotage', href: '/direction', onglets: [
    { href: '/direction', label: 'Synthèse', motsCles: 'direction synthèse résultat indicateurs gagné perd dépensé seuil objectif rentabilité' },
    { href: '/commerce', label: 'Ventes', motsCles: 'ventes boutiques produits catégories commission' },
    { href: '/logistique', label: 'Livraison', motsCles: 'logistique livraison quartier rentabilité livreurs' },
    { href: '/croissance', label: 'Clients et marketing', motsCles: 'croissance marketing cac ltv sources' },
    { href: '/previsions', label: 'Prévisions', motsCles: 'prévision simulation seuil rentabilité budget' },
  ] },
  { id: 'admin', label: 'Administration', icone: 'admin', href: '/controle', enBas: true, onglets: [
    { href: '/controle', label: 'Contrôle et rapports', motsCles: 'contrôle rapports mensuels audit' },
    { href: '/systeme', label: 'Santé du système', motsCles: 'santé système panne sms passerelle paiement tâches anomalies' },
    { href: '/equipe', label: 'Équipe et accès', motsCles: 'équipe comptes opérateur rôle accès' },
    { href: '/parametres', label: 'Paramètres', motsCles: 'paramètres réglages commission livraison' },
    { href: '/journal', label: 'Journal', motsCles: 'journal historique actions' },
  ] },
];

const correspond = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));

/** Anciennes adresses gardées pour les favoris : elles renvoient vers la nouvelle page. */
export const ALIAS: Record<string, string> = { '/comptabilite': '/argent/comptes' };

/** Espace et onglet de la page affichée (le plus long préfixe gagne). */
export function situer(chemin: string): { espace: Espace | null; onglet: Onglet | null } {
  const path = ALIAS[chemin] ?? chemin;
  let meilleur: { espace: Espace; onglet: Onglet } | null = null;
  for (const e of ESPACES) for (const o of e.onglets) {
    if (correspond(path, o.href) && (!meilleur || o.href.length > meilleur.onglet.href.length)) meilleur = { espace: e, onglet: o };
  }
  return meilleur ?? { espace: null, onglet: null };
}

/** Toutes les pages, pour la recherche (Ctrl K). */
export const PAGES = ESPACES.flatMap((e) => e.onglets.map((o) => ({ ...o, espace: e.label })));

/** Recherche de pages : chaque mot tapé doit se trouver dans le libellé, l'espace ou les mots-clés (accents ignorés). */
export function chercherPages(q: string) {
  const sans = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const mots = sans(q).split(/\s+/).filter(Boolean);
  if (!mots.length) return [];
  return PAGES.filter((p) => { const t = sans(`${p.label} ${p.espace} ${p.motsCles ?? ''}`); return mots.every((m) => t.includes(m)); });
}
