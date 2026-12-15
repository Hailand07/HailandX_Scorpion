/**
 * Fiche produit détaillée, par catégorie (demande du fondateur, 2026-10-22 : « toutes les infos essentielles, comme les meilleures
 * plateformes de vente »). Les caractéristiques sont rangées dans `catalog_products.attributes` (JSON), la description dans
 * `catalog_products.description` ; ce module dit quelles caractéristiques demander pour chaque catégorie, les nettoie avant
 * enregistrement et prépare l'affichage (« En bref », tableau, points forts).
 */

export type FieldKind = 'texte' | 'choix' | 'nombre' | 'oui_non' | 'long';

export interface FicheField {
  key: string;
  label: string;
  kind: FieldKind;
  /** `choix` : valeurs proposées (le vendeur peut aussi écrire autre chose). */
  options?: string[];
  /** `nombre` : unité affichée après la valeur (Go, mAh, ml…). */
  unit?: string;
  placeholder?: string;
  /** Repris dans « En bref », en haut de la fiche. */
  key_fact?: boolean;
  /**
   * Obligatoire pour publier (lot G, `HAILANDX.md` §74) : ce qu'un acheteur doit savoir pour commander sans appeler le vendeur.
   * 1 à 3 champs par catégorie, montrés juste sous le prix ; les autres restent dans « Plus de détails ».
   */
  required?: boolean;
}

export interface CategoryFiche {
  /** Phrase d'aide affichée au vendeur. */
  hint: string;
  fields: FicheField[];
}

const marque: FicheField = { key: 'marque', label: 'Marque', kind: 'texte', placeholder: 'Ex. Samsung, Vlisco, Nivea… (sans marque : laisser vide)', key_fact: true };
const couleur: FicheField = { key: 'couleur', label: 'Couleur', kind: 'texte', placeholder: 'Ex. Bleu nuit' };
const matiere: FicheField = { key: 'matiere', label: 'Matière', kind: 'texte', placeholder: 'Ex. 100 % coton', key_fact: true };
const dimensions: FicheField = { key: 'dimensions', label: 'Dimensions', kind: 'texte', placeholder: 'Ex. 120 × 60 × 75 cm' };
const garantie: FicheField = { key: 'garantie', label: 'Garantie', kind: 'choix', options: ['Sans garantie', '7 jours', '1 mois', '3 mois', '6 mois', '1 an', '2 ans'], key_fact: true };
const contenu: FicheField = { key: 'contenu_boite', label: 'Contenu de la boîte', kind: 'long', placeholder: 'Ex. téléphone, chargeur, câble, coque' };
const origine: FicheField = { key: 'origine', label: 'Origine', kind: 'texte', placeholder: 'Ex. Guinée, Côte d’Ivoire, Chine' };
const entretien: FicheField = { key: 'entretien', label: 'Entretien', kind: 'texte', placeholder: 'Ex. lavage à la main, ne pas sécher au soleil' };
const pour: FicheField = { key: 'pour', label: 'Pour', kind: 'choix', options: ['Femme', 'Homme', 'Enfant', 'Mixte'], key_fact: true };
const age: FicheField = { key: 'age', label: 'Âge conseillé', kind: 'texte', placeholder: 'Ex. 3 à 6 ans', key_fact: true };
const securite: FicheField = { key: 'securite', label: 'Sécurité', kind: 'texte', placeholder: 'Ex. petites pièces : ne convient pas aux moins de 3 ans' };
const poids: FicheField = { key: 'poids', label: 'Poids', kind: 'nombre', unit: 'kg' };
const modele: FicheField = { key: 'modele', label: 'Modèle', kind: 'texte', key_fact: true };
const ingredients: FicheField = { key: 'ingredients', label: 'Ingrédients', kind: 'long' };
const conservation: FicheField = { key: 'conservation', label: 'Conservation', kind: 'texte', placeholder: 'Ex. au frais et au sec, après ouverture 7 jours' };
const allergenes: FicheField = { key: 'allergenes', label: 'Allergènes', kind: 'texte', placeholder: 'Ex. arachide, gluten' };
const precautions: FicheField = { key: 'precautions', label: 'Précautions', kind: 'long' };
/** Le même champ, obligatoire dans cette catégorie. */
const req = (f: FicheField): FicheField => ({ ...f, required: true });
/** Type d'article, obligatoire partout : c'est la première chose qu'un acheteur cherche. */
const type = (label: string, opts: { options?: string[]; placeholder?: string } = {}): FicheField =>
  ({ key: 'type', label, kind: opts.options ? 'choix' : 'texte', ...opts, key_fact: true, required: true });

export const FICHES: Record<string, CategoryFiche> = {
  mode: {
    hint: 'Les acheteurs veulent connaître la matière, la coupe et les tailles avant d’acheter.',
    fields: [
      marque,
      type('Type d’article', { options: ['Pagne / wax', 'Robe', 'Ensemble', 'Chemise', 'Pantalon', 'Boubou / tenue traditionnelle', 'Chaussures', 'Sac', 'Accessoire'] }),
      req(pour),
      matiere,
      { key: 'coupe', label: 'Coupe / taille', kind: 'texte', placeholder: 'Ex. taille normalement, prendre une taille au-dessus' },
      { key: 'longueur', label: 'Longueur', kind: 'texte', placeholder: 'Ex. 6 yards, mi-longue' },
      couleur,
      { key: 'entretien', label: 'Entretien', kind: 'texte', placeholder: 'Ex. lavage à la main, ne pas sécher au soleil' },
      origine,
    ],
  },
  beaute: {
    hint: 'Indiquez la contenance, à qui le produit convient et comment l’utiliser.',
    fields: [
      marque,
      type('Type de produit', { options: ['Crème / lait', 'Savon', 'Huile', 'Parfum', 'Maquillage', 'Soin des cheveux', 'Mèches / perruque', 'Ongles'] }),
      { key: 'contenance', label: 'Contenance', kind: 'texte', placeholder: 'Ex. 250 ml, 100 g', key_fact: true, required: true },
      { key: 'convient_a', label: 'Convient à', kind: 'texte', placeholder: 'Ex. peaux sèches, cheveux crépus' },
      { key: 'ingredients', label: 'Ingrédients principaux', kind: 'long', placeholder: 'Ex. beurre de karité, huile de coco' },
      { key: 'utilisation', label: 'Conseils d’utilisation', kind: 'long' },
      { key: 'precautions', label: 'Précautions', kind: 'long', placeholder: 'Ex. usage externe, éviter le contact avec les yeux' },
      origine,
    ],
  },
  telephones: {
    hint: 'Pour un téléphone, la mémoire, l’état de la batterie et ce qu’il y a dans la boîte décident l’achat.',
    fields: [
      req(marque),
      { key: 'modele', label: 'Modèle', kind: 'texte', placeholder: 'Ex. Galaxy A15', key_fact: true, required: true },
      { key: 'stockage', label: 'Stockage', kind: 'nombre', unit: 'Go', key_fact: true, required: true },
      { key: 'memoire', label: 'Mémoire vive (RAM)', kind: 'nombre', unit: 'Go' },
      { key: 'ecran', label: 'Écran', kind: 'nombre', unit: 'pouces' },
      { key: 'batterie', label: 'Batterie', kind: 'nombre', unit: 'mAh' },
      { key: 'photo', label: 'Appareil photo', kind: 'texte', placeholder: 'Ex. 50 Mpx arrière, 13 Mpx avant' },
      { key: 'reseau', label: 'Réseau', kind: 'choix', options: ['3G', '4G', '5G'] },
      { key: 'double_sim', label: 'Double SIM', kind: 'oui_non' },
      couleur,
      garantie,
      contenu,
    ],
  },
  electronique: {
    hint: 'Précisez la puissance, la tension (220 V) et la garantie.',
    fields: [
      marque,
      { key: 'modele', label: 'Modèle', kind: 'texte', key_fact: true },
      { key: 'type', label: 'Type d’appareil', kind: 'texte', placeholder: 'Ex. télévision, ventilateur, enceinte', required: true },
      { key: 'puissance', label: 'Puissance', kind: 'nombre', unit: 'W' },
      { key: 'tension', label: 'Tension', kind: 'choix', options: ['220 V', '110 V', '12 V', 'Batterie / USB'] },
      { key: 'caracteristiques', label: 'Caractéristiques clés', kind: 'long', placeholder: 'Ex. 43 pouces, Full HD, 2 ports HDMI' },
      dimensions,
      couleur,
      req(garantie),
      contenu,
    ],
  },
  maison: {
    hint: 'Les dimensions et la matière évitent les mauvaises surprises à la livraison.',
    fields: [
      type('Type d’article', { placeholder: 'Ex. matelas, marmite, rideau' }),
      marque,
      matiere,
      req(dimensions),
      { key: 'poids', label: 'Poids', kind: 'nombre', unit: 'kg' },
      couleur,
      { key: 'montage', label: 'Montage nécessaire', kind: 'oui_non' },
      { key: 'entretien', label: 'Entretien', kind: 'texte' },
      garantie,
    ],
  },
  alimentation: {
    hint: 'Indiquez le poids net, la conservation et l’origine.',
    fields: [
      type('Produit', { placeholder: 'Ex. riz parfumé, huile de palme, fonio' }),
      marque,
      { key: 'poids_net', label: 'Poids ou volume net', kind: 'texte', placeholder: 'Ex. 25 kg, 5 L', key_fact: true, required: true },
      origine,
      { key: 'ingredients', label: 'Ingrédients', kind: 'long' },
      { key: 'conservation', label: 'Conservation', kind: 'texte', placeholder: 'Ex. au frais et au sec, après ouverture 7 jours' },
      { key: 'allergenes', label: 'Allergènes', kind: 'texte', placeholder: 'Ex. arachide, gluten' },
    ],
  },
  enfants: {
    hint: 'L’âge conseillé et la sécurité comptent beaucoup pour les parents.',
    fields: [
      type('Type d’article', { placeholder: 'Ex. jouet, vêtement, poussette' }),
      req(age),
      marque,
      matiere,
      { key: 'securite', label: 'Sécurité', kind: 'texte', placeholder: 'Ex. petites pièces : ne convient pas aux moins de 3 ans' },
      couleur,
      dimensions,
    ],
  },
  sante: {
    hint: 'Décrivez l’usage et les précautions. Les médicaments sur ordonnance ne sont pas acceptés.',
    fields: [
      type('Type de produit', { placeholder: 'Ex. tensiomètre, masque, complément alimentaire' }),
      marque,
      { key: 'contenance', label: 'Contenance / quantité', kind: 'texte', key_fact: true, required: true },
      { key: 'utilisation', label: 'Utilisation', kind: 'long' },
      { key: 'precautions', label: 'Précautions', kind: 'long' },
      garantie,
    ],
  },
  'auto-moto': {
    hint: 'Pour une pièce, la compatibilité (marque, modèle, année) est essentielle.',
    fields: [
      type('Type de pièce ou d’article', { placeholder: 'Ex. plaquettes de frein, casque, pneu' }),
      marque,
      { key: 'compatible', label: 'Compatible avec', kind: 'long', placeholder: 'Ex. Toyota Corolla 2008–2014, moto TVS 125', key_fact: true, required: true },
      { key: 'reference', label: 'Référence', kind: 'texte' },
      dimensions,
      garantie,
    ],
  },
  // ── Catégories ajoutées le 2026-11-12 (31 au total) : une fiche chacune depuis le lot G (§74) ──────────────────────────────
  'tissus-pagnes': {
    hint: 'Le type de tissu et la longueur décident l’achat : précisez aussi le motif et l’origine.',
    fields: [
      type('Type de tissu', { options: ['Wax', 'Bazin', 'Lépi / teinture', 'Kente', 'Soie', 'Coton', 'Dentelle', 'Voile'] }),
      { key: 'longueur', label: 'Longueur', kind: 'texte', placeholder: 'Ex. 6 yards, 3 m, au mètre', key_fact: true, required: true },
      marque, matiere, { ...couleur, label: 'Couleur / motif', placeholder: 'Ex. bleu et or, motif fleurs' }, origine, entretien,
    ],
  },
  chaussures: {
    hint: 'Les pointures disponibles et la matière évitent les retours.',
    fields: [
      type('Type de chaussures', { options: ['Sandales', 'Babouches', 'Escarpins', 'Baskets', 'Chaussures de ville', 'Bottes', 'Tongs', 'Chaussures d’enfant'] }),
      req(pour),
      { key: 'pointures', label: 'Pointures', kind: 'texte', placeholder: 'Ex. 38 à 43 (précisez dans les variantes)', key_fact: true, required: true },
      marque, matiere, couleur, { key: 'coupe', label: 'Taille', kind: 'texte', placeholder: 'Ex. taille normalement, prendre une pointure au-dessus' }, entretien,
    ],
  },
  'sacs-accessoires': {
    hint: 'La taille et la matière comptent : une photo à côté d’un objet connu aide beaucoup.',
    fields: [type('Type d’article', { options: ['Sac à main', 'Sac à dos', 'Valise', 'Portefeuille', 'Ceinture', 'Lunettes', 'Foulard', 'Casquette / chapeau'] }), marque, matiere, dimensions, couleur, pour, garantie],
  },
  'bijoux-montres': {
    hint: 'Dites la matière exacte (or, argent, plaqué, fantaisie) : c’est la première question des acheteurs.',
    fields: [
      type('Type de bijou', { options: ['Collier', 'Bracelet', 'Bague', 'Boucles d’oreilles', 'Parure', 'Montre', 'Chaîne de cheville'] }),
      { key: 'matiere', label: 'Matière', kind: 'choix', options: ['Or 18 carats', 'Or 14 carats', 'Argent 925', 'Plaqué or', 'Acier inoxydable', 'Fantaisie', 'Perles'], key_fact: true, required: true },
      marque, pour, { key: 'taille', label: 'Taille / longueur', kind: 'texte', placeholder: 'Ex. bague taille 54, chaîne 45 cm' }, couleur, garantie,
    ],
  },
  'meches-perruques': {
    hint: 'Naturels ou synthétiques, longueur et couleur : les clientes comparent d’abord ces trois points.',
    fields: [
      type('Type', { options: ['Mèches', 'Perruque', 'Tissage', 'Closure / frontal', 'Postiche', 'Tresses'] }),
      { key: 'cheveux', label: 'Cheveux', kind: 'choix', options: ['Naturels (humains)', 'Synthétiques', 'Mélange'], key_fact: true, required: true },
      { key: 'longueur', label: 'Longueur', kind: 'nombre', unit: 'pouces', key_fact: true },
      { key: 'texture', label: 'Texture', kind: 'choix', options: ['Lisse', 'Ondulée', 'Bouclée', 'Crépue'] },
      couleur, marque, { key: 'quantite', label: 'Quantité', kind: 'texte', placeholder: 'Ex. 3 paquets, 1 perruque' }, entretien,
    ],
  },
  parfums: {
    hint: 'Le type de parfum et la contenance d’abord ; décrivez l’odeur avec des mots simples.',
    fields: [
      type('Type', { options: ['Eau de parfum', 'Eau de toilette', 'Huile parfumée', 'Encens / thiouraye', 'Brume / déodorant', 'Coffret'] }),
      { key: 'contenance', label: 'Contenance', kind: 'texte', placeholder: 'Ex. 100 ml, 50 g', key_fact: true, required: true },
      marque, pour, { key: 'notes', label: 'Odeur', kind: 'long', placeholder: 'Ex. boisé et vanillé, tient toute la journée' }, origine,
    ],
  },
  informatique: {
    hint: 'Processeur, mémoire, stockage et état de la batterie : les acheteurs comparent ces chiffres.',
    fields: [
      type('Type d’appareil', { options: ['Ordinateur portable', 'Ordinateur de bureau', 'Tablette', 'Imprimante', 'Écran', 'Clé USB / disque', 'Clavier / souris', 'Réseau / routeur', 'Accessoire'] }),
      marque, modele,
      { key: 'processeur', label: 'Processeur', kind: 'texte', placeholder: 'Ex. Intel Core i5 (10e génération)' },
      { key: 'memoire', label: 'Mémoire vive (RAM)', kind: 'nombre', unit: 'Go' },
      { key: 'stockage', label: 'Stockage', kind: 'nombre', unit: 'Go', key_fact: true },
      { key: 'ecran', label: 'Écran', kind: 'nombre', unit: 'pouces' },
      { key: 'systeme', label: 'Système', kind: 'choix', options: ['Windows 11', 'Windows 10', 'macOS', 'Android', 'Linux', 'Sans système'] },
      { key: 'batterie', label: 'État de la batterie', kind: 'texte', placeholder: 'Ex. tient 4 h' },
      req(garantie), contenu,
    ],
  },
  electromenager: {
    hint: 'Puissance, capacité et tension (220 V) : et dites ce que couvre la garantie.',
    fields: [
      type('Type d’appareil', { options: ['Réfrigérateur / congélateur', 'Climatiseur', 'Ventilateur', 'Machine à laver', 'Cuisinière / four', 'Mixeur / blender', 'Fer à repasser', 'Télévision', 'Groupe électrogène'] }),
      marque, modele,
      { key: 'capacite', label: 'Capacité', kind: 'texte', placeholder: 'Ex. 200 L, 7 kg, 12 000 BTU', key_fact: true },
      { key: 'puissance', label: 'Puissance', kind: 'nombre', unit: 'W' },
      { key: 'tension', label: 'Tension', kind: 'choix', options: ['220 V', '110 V', '12 V', 'Solaire', 'Batterie'] },
      { key: 'consommation', label: 'Consommation', kind: 'texte', placeholder: 'Ex. économique, classe A+' },
      dimensions, req(garantie), contenu,
    ],
  },
  'meubles-deco': {
    hint: 'Les dimensions exactes évitent qu’un meuble ne passe pas la porte.',
    fields: [type('Type d’article', { placeholder: 'Ex. canapé, lit 2 places, armoire, tableau' }), matiere, req(dimensions), couleur, poids, { key: 'montage', label: 'Montage nécessaire', kind: 'oui_non' }, entretien, origine],
  },
  cuisine: {
    hint: 'Matière, taille et nombre de pièces : précisez si c’est compatible gaz ou charbon.',
    fields: [
      type('Type d’article', { placeholder: 'Ex. marmite, service de table, thermos' }),
      matiere,
      { key: 'taille', label: 'Taille / contenance', kind: 'texte', placeholder: 'Ex. 30 cm, 5 L', key_fact: true },
      { key: 'pieces', label: 'Nombre de pièces', kind: 'nombre', unit: 'pièces' },
      marque, { key: 'compatible', label: 'Compatible avec', kind: 'texte', placeholder: 'Ex. gaz, charbon, induction, micro-ondes' }, entretien,
    ],
  },
  bebe: {
    hint: 'L’âge, la sécurité et la matière rassurent les parents.',
    fields: [type('Type d’article', { placeholder: 'Ex. poussette, biberon, couches, porte-bébé' }), req(age), marque, matiere, securite, { key: 'quantite', label: 'Quantité', kind: 'texte', placeholder: 'Ex. paquet de 40' }, dimensions, poids],
  },
  jouets: {
    hint: 'L’âge conseillé et la sécurité d’abord ; dites s’il faut des piles.',
    fields: [type('Type de jouet', { placeholder: 'Ex. poupée, voiture télécommandée, jeu de société' }), req(age), { key: 'piles', label: 'Piles nécessaires', kind: 'oui_non' }, marque, matiere, securite, dimensions],
  },
  sport: {
    hint: 'Taille, matière et niveau (débutant, confirmé) aident l’acheteur à choisir.',
    fields: [type('Type d’article', { placeholder: 'Ex. ballon, maillot, haltères, vélo' }), { key: 'taille', label: 'Taille', kind: 'texte', placeholder: 'Ex. taille 5, M, 10 kg' }, pour, marque, matiere, dimensions, couleur],
  },
  fournitures: {
    hint: 'Pour un livre : titre, auteur et niveau ; pour des fournitures : la quantité du lot.',
    fields: [
      type('Type d’article', { options: ['Livre', 'Manuel scolaire', 'Cahier', 'Stylo / crayon', 'Cartable', 'Calculatrice', 'Fournitures de bureau'] }),
      { key: 'auteur', label: 'Titre et auteur', kind: 'texte', placeholder: 'Ex. L’Enfant noir, Camara Laye' },
      { key: 'niveau', label: 'Niveau / classe', kind: 'texte', placeholder: 'Ex. 6e, terminale, université' },
      { key: 'langue', label: 'Langue', kind: 'choix', options: ['Français', 'Anglais', 'Arabe', 'Pular', 'Soussou', 'Malinké'] },
      { key: 'quantite', label: 'Quantité', kind: 'texte', placeholder: 'Ex. lot de 10 cahiers' }, marque,
    ],
  },
  bricolage: {
    hint: 'Précisez la taille ou la puissance de l’outil et la garantie.',
    fields: [type('Type d’article', { placeholder: 'Ex. perceuse, cadenas, câble électrique, robinet' }), marque, { key: 'taille', label: 'Taille / calibre', kind: 'texte', placeholder: 'Ex. 2,5 mm², 1/2 pouce, 50 m' }, { key: 'puissance', label: 'Puissance', kind: 'nombre', unit: 'W' }, matiere, garantie],
  },
  materiaux: {
    hint: 'Le conditionnement (sac, barre, paquet) et la quantité minimale évitent les malentendus.',
    fields: [
      type('Matériau', { options: ['Ciment', 'Fer à béton', 'Tôle', 'Carreaux', 'Peinture', 'Bois', 'Sable / gravier', 'Plomberie', 'Électricité'] }),
      { key: 'conditionnement', label: 'Conditionnement', kind: 'texte', placeholder: 'Ex. sac de 50 kg, barre de 12 m, pot de 20 L', key_fact: true, required: true },
      marque, { key: 'calibre', label: 'Dimensions / calibre', kind: 'texte', placeholder: 'Ex. fer de 10, tôle 0,30 mm, carreau 60 × 60' },
      { key: 'quantite_min', label: 'Quantité minimale', kind: 'texte', placeholder: 'Ex. 10 sacs' }, origine,
    ],
  },
  agriculture: {
    hint: 'Dites l’usage, le conditionnement et les précautions (engrais, traitements).',
    fields: [
      type('Type de produit', { placeholder: 'Ex. semences de maïs, engrais NPK, poussins, arrosoir' }),
      { key: 'conditionnement', label: 'Conditionnement', kind: 'texte', placeholder: 'Ex. sac de 25 kg, carton de 50 poussins', key_fact: true, required: true },
      { key: 'utilisation', label: 'Utilisation', kind: 'long' }, marque, origine, precautions,
    ],
  },
  boissons: {
    hint: 'Le volume, le conditionnement et la conservation : précisez « frais » si la boisson est livrée froide.',
    fields: [
      type('Boisson', { placeholder: 'Ex. jus de bissap, eau minérale, gingembre' }),
      { key: 'contenance', label: 'Volume / conditionnement', kind: 'texte', placeholder: 'Ex. 1,5 L, pack de 6 × 33 cl', key_fact: true, required: true },
      marque, ingredients, conservation, origine,
    ],
  },
  restauration: {
    hint: 'La portion, les ingrédients et le délai de préparation : un plat se mange le jour même.',
    fields: [
      type('Plat', { placeholder: 'Ex. riz gras, poulet braisé, plateau de 4 personnes' }),
      { key: 'portion', label: 'Portion', kind: 'texte', placeholder: 'Ex. 1 personne, 4 personnes', key_fact: true, required: true },
      ingredients, allergenes, { key: 'preparation', label: 'Délai de préparation', kind: 'texte', placeholder: 'Ex. 45 min' }, { ...conservation, placeholder: 'Ex. à consommer le jour même' },
    ],
  },
  animaux: {
    hint: 'Pour un animal : âge, poids et santé (vaccins) ; pour un accessoire : la taille de l’animal.',
    fields: [
      type('Type', { placeholder: 'Ex. mouton, poules pondeuses, croquettes, cage' }),
      { key: 'race', label: 'Race / variété', kind: 'texte' }, age, poids,
      { key: 'sante', label: 'Santé', kind: 'long', placeholder: 'Ex. vacciné, déparasité le 10/11' }, origine,
    ],
  },
  artisanat: {
    hint: 'Racontez qui l’a fait et comment : c’est ce qui fait la valeur d’un objet artisanal.',
    fields: [
      type('Type d’objet', { placeholder: 'Ex. panier tressé, statuette, tapis, poterie' }),
      req(matiere), dimensions, { key: 'fait_main', label: 'Fait main', kind: 'oui_non' }, { ...origine, label: 'Origine / artisan', placeholder: 'Ex. Labé, coopérative de femmes' }, couleur, entretien,
    ],
  },
  autres: {
    hint: 'Décrivez l’essentiel : marque, matière, dimensions.',
    fields: [marque, type('Type d’article', { placeholder: 'Ex. lampe torche, cadenas, parapluie' }), matiere, dimensions, couleur, garantie],
  },
};

/** Fiche de la catégorie (catégorie inconnue ou absente : « Autres »). */
export const ficheOf = (categoryId: string | null | undefined): CategoryFiche => FICHES[categoryId ?? ''] ?? FICHES.autres!;

/** Champs principaux de la catégorie encore vides (lot G, §74). Depuis §119 ils ne bloquent plus la publication : `required` veut dire « montré en premier ». */
export function missingRequired(categoryId: string | null | undefined, attributes: unknown): FicheField[] {
  const v = readAttributes(attributes).values;
  return ficheOf(categoryId).fields.filter((f) => f.required && !(v[f.key] ?? '').trim());
}

/** Limites (les mêmes sont vérifiées par la base : HAILANDX.md §33). */
export const FICHE_LIMITS = { description: 4000, value: 300, longValue: 1000, points: 5, point: 120 } as const;

export interface ProductDetails {
  /** Valeurs des caractéristiques, par clé de la fiche. */
  values: Record<string, string>;
  /** Points forts (3 à 5 phrases courtes). */
  points: string[];
}

const clip = (s: unknown, n: number): string => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : typeof s === 'number' && Number.isFinite(s) ? String(s) : '');
const clipLong = (s: unknown, n: number): string => (typeof s === 'string' ? s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n) : '');

/**
 * Nettoie ce que le vendeur a saisi avant de l'enregistrer dans `attributes` : seules les clés de la fiche de la catégorie,
 * valeurs coupées à la bonne longueur, champs vides retirés, « oui / non » normalisés, au plus 5 points forts.
 */
export function cleanAttributes(categoryId: string | null | undefined, raw: { values?: Record<string, unknown>; points?: unknown[] }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of ficheOf(categoryId).fields) {
    const v = raw.values?.[f.key];
    let s = f.kind === 'long' ? clipLong(v, FICHE_LIMITS.longValue) : clip(v, FICHE_LIMITS.value);
    if (f.kind === 'oui_non') s = /^(oui|true|1)$/i.test(s) ? 'oui' : /^(non|false|0)$/i.test(s) ? 'non' : '';
    if (f.kind === 'nombre') s = s.replace(',', '.').replace(/[^\d.]/g, '').replace(/^\./, '');
    if (s) out[f.key] = s;
  }
  const points = (raw.points ?? []).map((p) => clip(p, FICHE_LIMITS.point)).filter(Boolean).slice(0, FICHE_LIMITS.points);
  if (points.length) out.points_forts = points;
  return out;
}

/** Relit `attributes` pour le formulaire du vendeur. */
export function readAttributes(attributes: unknown): ProductDetails {
  const a = (attributes && typeof attributes === 'object' ? attributes : {}) as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(a)) if (k !== 'points_forts' && (typeof v === 'string' || typeof v === 'number')) values[k] = String(v);
  const points = Array.isArray(a.points_forts) ? a.points_forts.filter((p): p is string => typeof p === 'string') : [];
  return { values, points };
}

/** Valeur affichée : unité ajoutée aux nombres, « Oui » / « Non » en toutes lettres. */
function display(f: FicheField, v: string): string {
  if (f.kind === 'oui_non') return v === 'oui' ? 'Oui' : 'Non';
  if (f.kind === 'nombre' && f.unit) return `${v.replace('.', ',')} ${f.unit}`;
  return v;
}

export interface SpecRow { key: string; label: string; value: string; keyFact: boolean; long: boolean }

/** Tableau des caractéristiques, dans l'ordre de la fiche de la catégorie (champs remplis seulement). */
export function specRows(categoryId: string | null | undefined, attributes: unknown): SpecRow[] {
  const { values } = readAttributes(attributes);
  return ficheOf(categoryId).fields.filter((f) => values[f.key]).map((f) => ({ key: f.key, label: f.label, value: display(f, values[f.key]!), keyFact: Boolean(f.key_fact), long: f.kind === 'long' }));
}

/** « En bref » : jusqu'à 4 caractéristiques principales, en libellé + valeur courte. */
export const keyFacts = (categoryId: string | null | undefined, attributes: unknown): SpecRow[] =>
  specRows(categoryId, attributes).filter((r) => r.keyFact && !r.long && r.key !== 'marque').slice(0, 4);

/** Marque, si renseignée. */
export const brandOf = (attributes: unknown): string | null => readAttributes(attributes).values.marque ?? null;

/** Taux de complétude de la fiche (0–100), montré au vendeur pour l'encourager à tout remplir. */
export function ficheCompleteness(categoryId: string | null | undefined, description: string | null | undefined, attributes: unknown, photoCount: number): number {
  const { values, points } = readAttributes(attributes);
  const fields = ficheOf(categoryId).fields;
  const filled = fields.filter((f) => values[f.key]).length;
  const parts = [Math.min(1, photoCount / 3), (description ?? '').trim().length >= 80 ? 1 : (description ?? '').trim().length / 80, Math.min(1, points.length / 3), fields.length ? filled / fields.length : 1];
  const weights = [0.25, 0.25, 0.15, 0.35];
  return Math.round(parts.reduce((n, p, i) => n + p * weights[i]!, 0) * 100);
}

/** Filtres d'une catégorie (HAILANDX.md §35) : marque, prix minimum et maximum (GNF), état. */
export interface CatalogFilters { marque?: string; min?: number; max?: number; etat?: 'neuf' | 'occasion' }

/** Lit les filtres depuis l'adresse (`?marque=&min=&max=&etat=`) ; ignore ce qui n'est pas valable. */
export function parseFilters(q: { marque?: string; min?: string; max?: string; etat?: string }): CatalogFilters {
  const num = (v?: string) => { const n = Number((v ?? '').replace(/[^\d]/g, '')); return v && Number.isFinite(n) && n > 0 ? n : undefined; };
  const f: CatalogFilters = {};
  if (q.marque?.trim()) f.marque = q.marque.trim().slice(0, FICHE_LIMITS.value);
  const min = num(q.min), max = num(q.max);
  if (min !== undefined) f.min = min;
  if (max !== undefined) f.max = max;
  if (f.min !== undefined && f.max !== undefined && f.min > f.max) [f.min, f.max] = [f.max, f.min];
  if (q.etat === 'neuf' || q.etat === 'occasion') f.etat = q.etat;
  return f;
}

/** Le produit passe-t-il les filtres ? (marque comparée sans tenir compte des majuscules ; « neuf » par défaut). */
export function matchesFilters(p: { priceGnf: number; condition?: 'neuf' | 'occasion'; attributes?: unknown }, f: CatalogFilters): boolean {
  if (f.marque && (brandOf(p.attributes) ?? '').toLowerCase() !== f.marque.toLowerCase()) return false;
  if (f.min !== undefined && p.priceGnf < f.min) return false;
  if (f.max !== undefined && p.priceGnf > f.max) return false;
  if (f.etat && (p.condition ?? 'neuf') !== f.etat) return false;
  return true;
}

/** Marques présentes dans une liste de produits, par nombre de produits puis par ordre alphabétique. */
export function brandsOf(list: { attributes?: unknown }[]): string[] {
  const n = new Map<string, number>();
  for (const p of list) { const b = brandOf(p.attributes); if (b) n.set(b, (n.get(b) ?? 0) + 1); }
  return [...n.keys()].sort((a, b) => n.get(b)! - n.get(a)! || a.localeCompare(b, 'fr'));
}
