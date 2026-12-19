# HAILANDX.md — HailandX, Flotte Hailand et Scorpion (Hailand07/HailandX_Scorpion)

> Fiche du projet HailandX. À lire avec [`ECOSYSTEME_HAILAND.md`](./ECOSYSTEME_HAILAND.md) (vision, base partagée, règles) et [`CLAUDE.md`](./CLAUDE.md) (règles de travail).
> **État (2026-10-12) : maquettes validées par le fondateur ; phase 1 (fondations) commencée — squelette du dépôt, paquets partagés et migration SQL de commerce **appliquée à la production le 2026-10-13 après tests en local, NON appliquée**. Aucune table de commerce n'existe en base (§14).**
> Légende : ✅ constaté · 📄 demandé ou décidé par le fondateur · ⚠️ à vérifier · 💡 proposé (pas encore décidé).

## Guide de lecture

| Vous devez… | Lisez |
|---|---|
| Comprendre HailandX en 2 minutes | §1 |
| Savoir exactement ce que le fondateur a demandé | §2 |
| Voir ce qui est proposé en plus ou autrement, et pourquoi | §3 |
| Suivre un parcours (acheteur, lien social, vendeur, livreur, équipe) | §4 |
| Savoir où vit la flotte et ce qu'est Scorpion | §5, §6 |
| Coder | §7 (architecture), §8 (données), §9 (design), §10 (plan) |
| Trancher | §11 |

---

## 1. HailandX en une phrase

**La place du marché guinéenne où chaque vendeur et chaque acheteur a une adresse vérifiée, et où chaque commande est livrée à la bonne porte par la Flotte Hailand.**

Quatre piliers, qui ensemble font la différence avec les autres applications de vente du pays :

| Pilier | Ce que c'est | Pourquoi c'est unique |
|---|---|---|
| **Vitrine partout, achat dans HailandX** | On voit les produits partout (TikTok, Facebook, WhatsApp) grâce à des liens ; on achète dans HailandX. Modèle **Shopify** : chaque vendeur a sa propre boutique en ligne et ses liens, qu'il diffuse sur ses réseaux ; HailandX est la plateforme qui encaisse et livre. | Le vendeur garde ses réseaux ; HailandX devient sa caisse et sa logistique. |
| **La rue commerçante** | Un fil global où chaque boutique expose des échantillons, comme les étals devant les boutiques d'une rue ; on entre dans une boutique pour tout voir. | On découvre des vendeurs, pas seulement des produits. |
| **Flotte Hailand** | Toute commande devient une mission de livraison, avec un code QR remis au retrait et un contrôle à la remise. | Fiabilité et traçabilité de bout en bout ; avis impossibles à truquer. |
| **Scorpion** (adressage numérique) | La fonction de localisation de NavigationX, commune à tout l'écosystème : vendeur certifié niveau 3, acheteur au minimum niveau 1. | Plus jamais « vous êtes où exactement ? ». |

---

## 2. Ce que le fondateur a demandé 📄 (2026-10-12, résumé fidèle)

### 2.1 L'application HailandX = une vitrine globale
- Parcourir et faire défiler les produits comme sur une application de vente classique (type Amazon) : en général, par catégorie ou selon une recherche.
- Le fil montre des **échantillons** : pour chaque vendeur, **un échantillon par catégorie**.
- Chaque produit est rattaché à son vendeur ; on peut **entrer dans la boutique** du vendeur (tous ses produits) ou **rester dans la vue globale** (« la rue avec les étals »).
- **Plusieurs vendeurs peuvent vendre le même produit** : l'acheteur les compare. Ce qui départage : confiance, crédibilité, qualité, prix, expérience, note. **Les vendeurs les mieux notés et qui remplissent le plus de critères sont les plus mis en avant.**
- Toutes les fonctions de base : commander, panier, description et détails des produits, etc.

### 2.2 La vitrine d'accès rapide depuis les réseaux sociaux
- Le vendeur fait la publicité d'un ou plusieurs produits (vidéo TikTok, Facebook, statut WhatsApp) et met un **lien** (dans la description) qui mène à la vitrine pour voir le détail et **payer directement**.
- **Lien vers un produit** (celui de la publicité) ou **vers quelques produits** : le ou les produits ciblés sont mis en avant, mais **tous les autres produits du vendeur restent visibles**.
- **Lien vers la boutique** entière.

### 2.3 La Flotte Hailand
- **Tout le flux des commandes passe par la flotte.** Chaque commande est envoyée à un livreur sous forme de **mission** (lieu de retrait, destination, détails), qu'il choisit d'accepter.
- Pour éviter les conflits : un **code unique de livraison**, idéalement un **QR**.
  - **Au retrait**, le livreur scanne le code : l'acheteur est prévenu que sa commande est en route.
  - **À l'arrivée**, l'acheteur scanne le code pour confirmer la réception et, en paiement numérique, **débloquer la transaction**.

### 2.4 L'adressage numérique : « Scorpion »
- La fonction mère du projet : vendeurs et acheteurs définissent leur emplacement avec le système déjà mis en place dans NavigationX.
- **Le vendeur doit obligatoirement être au niveau 3** (emplacement certifié par Hailand).
- **L'acheteur doit au minimum être au niveau 1**, que ce soit depuis la vitrine d'un lien social ou dans l'application, pour que la livraison soit possible.
- La récupération et l'identification de l'emplacement sont **les mêmes que dans NavigationX**, pour tout l'écosystème. **Cette fonction s'appelle désormais « Scorpion ».**

### 2.5 Question ouverte
- La flotte doit-elle avoir **sa propre application** ou être **intégrée à NavigationX** ? → réponse proposée au §5.

### 2.6 Exigence de qualité
- Application **très esthétique, épurée, très fluide et simple d'utilisation**, même si elle est complexe à l'intérieur ; **remarquable et démarquable, digne d'une très grande entreprise**.

---

## 3. Ce que je propose de préciser, d'améliorer ou d'ajouter 💡

Chaque point garde l'intention du fondateur ; il précise la règle ou corrige un risque.

### 3.1 Une fiche produit, plusieurs offres (« le même produit chez plusieurs vendeurs »)
- **Problème** : si chaque vendeur crée sa propre fiche pour le même produit (ex. un modèle de téléphone), le fil se remplit de doublons et la comparaison est impossible.
- **Proposition** : séparer **le produit** (fiche commune : nom, photos de référence, caractéristiques) et **l'offre** (prix, stock, état, délai, photos réelles du vendeur). Sur la fiche produit : « **Proposé par 4 vendeurs** », l'offre recommandée en tête (meilleur équilibre confiance / prix / délai de livraison), les autres en dessous, triables.
- **Mise en place progressive** :
  - au départ, à la création, le vendeur choisit une fiche existante ou en crée une nouvelle (recherche par nom) ;
  - l'équipe fusionne les doublons ;
  - plus tard, regroupement assisté (noms et photos proches).
- Pour les produits uniques (vêtement fait main, plat cuisiné), la fiche n'a qu'une offre : rien ne change pour le vendeur.

### 3.2 Le fil « la rue commerçante » : la règle des échantillons
> ⚠️ **Remplacée le 2026-10-22 par décision du fondateur (§34)** : tous les produits sont en ligne, rangés par catégorie (comme Amazon) ; les règles de classement ci-dessous (diversité, découverte, proximité, confiance) restent appliquées à l'ordre des produits.
- **Règle de base** (ancienne, celle du fondateur jusqu'au 2026-10-22) : pour chaque vendeur, **un échantillon par catégorie**. L'échantillon est le meilleur produit de la catégorie (ventes, avis, nouveauté) et **tourne** régulièrement pour que le fil vive.
- **Ajouts proposés** :
  - **diversité** : jamais deux échantillons du même vendeur à la suite ; on alterne les catégories dans le fil général ;
  - **découverte** : un nouveau vendeur reçoit une mise en avant temporaire. Sinon, les anciens prennent toute la place et personne ne peut démarrer ;
  - **proximité** : « livrable en ~40 min » en avant. On peut le calculer car **tous les vendeurs sont localisés au niveau 3** — c'est un argument que personne d'autre n'a ;
  - **personnalisation** plus tard (catégories consultées, boutiques suivies).
- **Classement** : pertinence × **indice de confiance** (§3.3) × fraîcheur × proximité, avec la règle de diversité.

### 3.3 L'indice de confiance Hailand (ce qui décide de la mise en avant)
- **Avis vérifiés par la flotte** : seule une personne dont la commande a été **remise et confirmée par le contrôle de livraison** peut noter. Les faux avis deviennent impossibles : c'est un argument fort, à afficher (« Avis vérifiés Hailand »).
- **Composition proposée** (à ajuster avec les données réelles) :
  - avis vérifiés (note et nombre) : 35 % ;
  - fiabilité (commandes préparées à temps, remises sans litige, annulations) : 30 % ;
  - expérience (ancienneté, nombre de ventes) : 15 % ;
  - qualité de la boutique (photos réelles, descriptions complètes, réponses rapides) : 10 % ;
  - prix par rapport aux autres offres du même produit : 10 %.
- **Affichage** : pas un chiffre obscur, mais des **badges** compréhensibles. Par exemple : « Vendeur certifié Hailand » (tous, puisque niveau 3), « Top vendeur », « Prépare en moins de 30 min », « 98 % de livraisons réussies ».
- **Transparence pour le vendeur** : son tableau de bord explique comment monter.

### 3.4 Les liens partagés (réseaux sociaux)
- **Trois liens**, tous courts et lisibles (domaine à choisir, ex. `hx.gn`) :
  - produit `…/p/<code>` : le produit en grand, puis « Autres produits de la boutique » ;
  - sélection `…/s/<code>` : 2 à 10 produits choisis pour une publicité, puis le reste de la boutique ;
  - boutique `…/b/<nom-boutique>`.
- **Aperçu riche** dans WhatsApp, Facebook et TikTok (photo, nom, prix, nom de la boutique) : indispensable pour qu'on clique. Cela exige des pages **rendues côté serveur** (§7).
- **Sans application et sans compte** jusqu'au paiement : on regarde, on remplit son panier, et on ne donne son téléphone et son adresse qu'au moment de commander.
- **Suivi de la source** : chaque lien porte sa provenance (TikTok, WhatsApp, Facebook…). Le vendeur voit « 12 ventes viennent de TikTok cette semaine », ce qui l'incite à partager.
- **Génération en un geste** dans l'espace vendeur : « Partager ce produit » → choix du réseau → lien prêt, avec image et texte.
- ⚠️ **Constat du 2026-10-12** : un lien ouvert depuis WhatsApp s'ouvre dans le navigateur intégré de WhatsApp, où **la localisation ne fonctionne pas**. La commande doit donc toujours pouvoir aboutir **sans géolocalisation** (§3.7).

### 3.5 Les codes QR de la flotte : un code par colis, deux preuves
- **Précision** : un code **par colis** (ce qu'un vendeur remet pour une commande), pas par produit. Un panier de 3 produits du même vendeur = 1 colis = 1 code.
- **Au retrait**, le livreur scanne le **QR du colis**, affiché sur le téléphone du vendeur et, idéalement, imprimé et collé sur le colis.
  - Effet : statut « en route » et notification à l'acheteur.
  - Proposé : une **photo du colis** prise au retrait, en cas de litige.
- **À la remise** : ce qui doit prouver la remise, c'est quelque chose que **seul l'acheteur possède**. Si l'acheteur se contente de scanner le QR collé sur le colis, quelqu'un pourrait le faire à sa place à partir d'une photo. Proposition :
  - l'acheteur scanne le QR du colis **depuis son compte**. Le serveur vérifie que c'est bien l'acheteur de cette commande, que le colis a été retiré, et que le livreur est à proximité de l'adresse ;
  - **repli** si l'acheteur n'a pas de données ou pas de caméra : il donne au livreur un **code de remise à 4 chiffres**, reçu par SMS ou affiché dans son suivi. Le livreur le saisit ;
  - l'un ou l'autre confirme la remise, **libère le paiement** (s'il est numérique) et **ouvre l'avis vérifié**.
- Les codes sont **signés par le serveur** (impossibles à fabriquer), à usage unique, et chaque scan est **journalisé** (qui, quand, où).

### 3.6 Le paiement
- **Au lancement** : paiement **à la livraison** et Orange Money (décision du 2026-10-05).
- **Paiement numérique « bloqué jusqu'à la remise »** (séquestre) : l'argent est payé à la commande, gardé, puis versé au vendeur moins la commission quand la remise est confirmée.
  - C'est la promesse forte de la flotte.
  - ⚠️ Détenir l'argent des clients pour le compte des vendeurs peut demander un **agrément** (BCRG) ou un **partenaire de paiement agréé**. À vérifier avant de coder. En attendant : paiement à la livraison, ou Orange Money versé directement au vendeur.
- **Paiement à la livraison = argent liquide chez le livreur** : il faut une **réconciliation quotidienne**. Le livreur reverse au vendeur ou à Hailand, par Orange Money par exemple. Un **plafond d'argent en main** ou une **caution** par livreur limite le risque. C'est une des parties les plus délicates de l'exploitation.

### 3.7 Scorpion dans un lien social (WhatsApp)
- Dans le navigateur intégré de WhatsApp, le GPS est bloqué. Pour ne pas perdre la vente, à l'étape « Où livrer ? » on propose :
  1. **J'ai déjà une adresse Hailand** : connexion par téléphone, puis l'adresse est retrouvée ;
  2. **Me localiser** (Scorpion complet) : fonctionne dans Safari ou Chrome. Dans WhatsApp, on affiche l'avertissement « ouvrir dans Safari » déjà en place dans NavigationX ;
  3. **Toucher ma maison sur la carte** (vue satellite, comme l'étape « montrer mon bâtiment » de Scorpion) : niveau 1 ou 2 selon le bâtiment touché, avec un repère écrit obligatoire.
- L'adresse créée est une **déclaration** (même table que NavigationX). Elle apparaît donc aussi dans NavigationX (même compte).

### 3.8 Vendeur au niveau 3 sans bloquer l'élan
- Le niveau 3 exige le passage d'un agent : c'est long. Pour ne pas perdre les vendeurs inscrits avant le lancement :
  - le vendeur **crée et remplit sa boutique tout de suite**. Son emplacement est saisi avec Scorpion (niveau 1 ou 2) ;
  - une **demande de certification « vendeur » prioritaire** part automatiquement vers HailandMap (Revue → Demandes) ;
  - la boutique est **visible « bientôt disponible »** (on peut la suivre) ; **la vente s'ouvre à la certification**.
- Ainsi la règle « vendeur = niveau 3 » est respectée **pour vendre**, sans frein pour préparer.

### 3.9 Panier avec plusieurs vendeurs
- Un panier peut contenir des produits de plusieurs boutiques. À la validation, il devient **une commande** avec **un colis par vendeur**. Chaque colis = une mission, avec son code et ses **frais de livraison calculés selon la distance** (les deux adresses sont connues). Les frais sont affichés **avant** de payer.

### 3.10 Autres fonctions proposées (par priorité)
| Priorité | Fonction | Pourquoi |
|---|---|---|
| Lancement | **Suivi de commande en direct** (étapes, livreur sur la carte, heure estimée) | Ce qui rassure le plus l'acheteur ; vitrine de la flotte |
| Lancement | **Variantes et stock** (taille, couleur ; rupture automatique) | Indispensable pour vêtements et chaussures |
| Lancement | **Contacter le vendeur sur WhatsApp** depuis la fiche (message pré-rempli avec le produit) | Habitude locale ; la conversation reste sur WhatsApp, la vente sur HailandX |
| Lancement | **Notifications** (commande, retrait, remise) par SMS ou WhatsApp, et dans l'application | Sans notification, pas de confiance |
| Lancement | **Mode données légères** (images compressées, chargement progressif) | Forfaits limités, réseaux lents |
| Peu après | **Suivre une boutique** et **favoris** | Fidélisation |
| Peu après | **Litiges** (colis abîmé, non conforme) avec photos du retrait | Indispensable dès qu'il y a de l'argent en jeu |
| Peu après | **Avis avec photo** | Crédibilité |
| Plus tard | **Codes promo, ventes flash** | Animation commerciale |
| Plus tard | **Mise en avant payante** (clairement signalée « sponsorisé ») | Revenu, sans tromper le classement |
| Plus tard | **Retrait en boutique** (sans livreur) | Option moins chère pour l'acheteur proche |
| Plus tard | **Langues locales** (pular, malinké, soussou) et lecture vocale | Accès au plus grand nombre |

---

## 4. Les parcours 💡

### 4.1 Acheteur, dans l'application
1. **Accueil** : recherche en haut, catégories en bandeau, fil « la rue » (échantillons, badges, délai de livraison).
2. **Fiche produit** :
   - photos en grand, prix, offre recommandée, « Proposé par N vendeurs » ;
   - badges du vendeur, avis vérifiés, délai estimé ;
   - boutons « Ajouter au panier » et « Acheter ».
3. **Boutique** : en-tête (nom, badges, note, quartier, « Suivre »), produits par catégorie, recherche dans la boutique.
4. **Panier**, regroupé par vendeur avec les frais de livraison de chacun.
5. **Commande** :
   - téléphone vérifié par code ;
   - adresse : Scorpion, ou adresse Hailand existante ;
   - paiement : à la livraison ou Orange Money ;
   - récapitulatif, puis « Commander ».
6. **Suivi** : préparation → retrait (scan) → en route (carte) → remise (scan ou code) → avis.

### 4.2 Acheteur, depuis un lien social (TikTok, Facebook, WhatsApp)
1. Il touche le lien. La page s'ouvre **sans installation**, avec le produit de la publicité en grand et l'aperçu riche déjà vu dans le réseau.
2. En dessous : « Autres produits de la boutique ». En haut : un accès discret à HailandX (« Voir d'autres vendeurs »).
3. « Acheter » → **même commande que dans l'application** (§4.1, étape 5), avec la localisation adaptée au navigateur (§3.7).
4. Après la commande : proposition d'**installer HailandX** (application installable depuis le navigateur) pour suivre sa commande, sans obligation.

### 4.3 Vendeur
1. **Inscription** : téléphone, puis Scorpion pour l'emplacement, puis nom de boutique, catégorie, photo.
2. **Certification** : la demande prioritaire part vers HailandMap. En attendant, la boutique est « bientôt disponible » (§3.8).
3. **Produits** :
   - photos (prise directe, recadrage automatique) ;
   - choix ou création de la fiche commune (§3.1) ;
   - prix, variantes, stock.
4. **Partager** : lien produit, sélection ou boutique, prêt pour TikTok, Facebook ou WhatsApp.
5. **Commandes** : nouvelle commande (alerte) → « Accepter » et préparer → le QR du colis s'affiche pour le livreur → suivi jusqu'à la remise.
6. **Tableau de bord** : ventes, sources des ventes, indice de confiance et comment le faire monter, argent à recevoir.

### 4.4 Livreur (Flotte Hailand)
1. **Inscription** : téléphone, pièce d'identité, moyen de transport, photo, puis **validation par l'équipe**.
2. **Disponible / indisponible** (un interrupteur).
3. **Missions proposées** à proximité : retrait, destination, distance, **gain affiché avant d'accepter**. Le premier qui accepte l'obtient ; la mission est verrouillée pour les autres.
4. **Guidage jusqu'au retrait** (Hailand-Code du vendeur) → **scan du QR du colis** (+ photo).
5. **Guidage jusqu'à la porte** de l'acheteur. Le guidage jusqu'au portail est celui de NavigationX. Si l'acheteur n'est qu'au niveau 1, le cercle d'incertitude et les repères écrits sont affichés.
6. **Remise** : l'acheteur scanne, ou bien le livreur saisit le code de remise. En paiement à la livraison : encaissement, puis le montant à reverser s'ajoute à son solde.
7. **Gains et reversements** du jour.

### 4.5 Équipe Hailand (administration)
- Valider les livreurs, certifier les vendeurs (dans HailandMap), traiter les litiges, retirer les produits interdits, fusionner les fiches produits, suivre les reversements d'argent liquide.
- 💡 Une **console d'administration** réservée aux administrateurs (table `agents`, rôle `admin`), dans HailandX, pour tout ce qui est commerce et flotte. La certification des lieux reste dans HailandMap.

---

## 5. Où mettre la flotte ? 💡 — recommandation

| Option | Pour | Contre |
|---|---|---|
| **A. Intégrée à NavigationX** (« mode livreur ») | Réutilise directement le guidage et Scorpion ; une seule application à installer | Mélange deux publics (résidents et professionnels), complique NavigationX, et le livreur a besoin d'outils de travail (missions, scan, argent, gains) qui n'ont rien à faire chez un résident |
| **B. Application séparée « Hailand Flotte »**, dans le même dépôt que HailandX | Outil de travail simple et rapide, centré sur les missions ; partage le code de HailandX (commandes, QR) et de Scorpion ; s'installe depuis le navigateur | Une application de plus à faire connaître (mais seulement aux livreurs, recrutés un par un) |
| **C. Application native** (Android) | Position en arrière-plan, notifications fiables | Coût et délai élevés ; prématuré |

**Recommandation : B, puis C plus tard si nécessaire.**
- La flotte est un **outil professionnel** : elle mérite sa propre application, épurée et rapide.
- Elle vit dans le **même dépôt** que HailandX, car tout son travail est fait de commandes.
- Elle **réutilise** Scorpion et le moteur de guidage de NavigationX : pas de duplication.
- NavigationX garde son rôle grand public. Plus tard, NavigationX pourra afficher au résident « votre colis arrive », puisque le compte est unique.
- Si le suivi en arrière-plan devient indispensable (navigateur fermé), on passera à une application Android native pour les livreurs seulement.

---

## 6. Scorpion : la fonction commune de l'écosystème 📄💡

- **Définition** : récupération de la position par mesures GPS multiples, identification du bâtiment sur la vue satellite (bâtiment certifié Hailand, contour OSM, le plus proche), confirmation visuelle ou désignation au doigt, puis niveau 1, 2 ou 3. Rattachement officiel dans un bâtiment certifié.
- **Où est le code aujourd'hui** ✅ : dans NavigationX (`src/lib/gpsAcquisition.ts`, `buildingDetection.ts`, `ownBuilding.ts`, `certifiedBuildings.ts`, `osmDetection.ts`, `geoDiagnostic.ts`, `src/components/registration/…`) ; la base enregistre le résultat dans `declarations`.
- **Proposition** :
  - extraire Scorpion en **module partagé** (`packages/scorpion` dans ce dépôt), utilisé par HailandX, la Flotte et, à terme, NavigationX ;
  - **une seule source de vérité** pour les adresses des personnes : `declarations` ;
  - une adresse créée dans HailandX est la même que dans NavigationX.
- **Partage avec NavigationX** (à décider, §11) : soit publier le module comme paquet (GitHub Packages), soit regrouper NavigationX dans ce dépôt plus tard. En attendant, NavigationX garde son code. Les tests de Scorpion vérifient que les deux copies ne divergent pas.

---

## 7. Architecture proposée 💡

- **Un dépôt, plusieurs applications** (monorepo) :
  - `apps/hailandx` : place du marché, espace vendeur, console d'administration ;
  - `apps/flotte` : application des livreurs ;
  - `packages/scorpion` : localisation et adresse ;
  - `packages/ui` : système de design commun ;
  - `packages/commerce` : types, prix, statuts, règles partagées.
- **Next.js pour `apps/hailandx`** (et non Vite comme NavigationX).
  - Les liens partagés doivent montrer un **aperçu riche** dans WhatsApp, TikTok et Facebook. Or ces réseaux ne lisent pas les pages construites dans le navigateur : il faut des pages **rendues par le serveur**.
  - Le rendu serveur donne aussi un **premier affichage très rapide** sur un téléphone d'entrée de gamme en 3G.
  - C'est toujours React et Tailwind : le savoir-faire des autres applications se réutilise.
- **Flotte** : Next.js ou Vite, application installable (PWA), caméra pour le scan.
- **Base** : la **même base Supabase**. HailandX est **propriétaire de ses tables** (§8) et **lit** `buildings`, `declarations`, `building_units` sans jamais les modifier (contrat §6.2 de `ECOSYSTEME_HAILAND.md`).
- **Comptes** : `auth.users` partagé (compte unique), connexion par téléphone.
  - ⚠️ Il faut un **vrai fournisseur de SMS** : aujourd'hui, seuls des codes de test configurés fonctionnent.
- **Images** : stockage Supabase (aucun espace de stockage n'existe encore), avec redimensionnement et compression à la volée.
- **Logique sensible côté serveur** : codes QR signés, changements de statut, calcul des frais, indice de confiance, paiements. Elle vit dans des fonctions de la base ou des fonctions serveur, **jamais dans le navigateur**.
- **Hébergement** : Vercel (comme les autres applications).

---

## 7 bis. Connexion par téléphone : fournisseur de SMS ✅ comparé le 2026-10-12 (⚠️ prix à confirmer par devis)

Constat : aujourd'hui, seuls les **codes de test** configurés dans Supabase fonctionnent (administrateurs). Des vendeurs et acheteurs réels ont besoin de **vrais SMS**.

**Options techniques dans Supabase**
- **Fournisseurs intégrés** : Twilio, MessageBird, Vonage, TextLocal (communautaire) — [documentation](https://supabase.com/docs/guides/auth/phone-login).
- **Hook « Send SMS »** : Supabase appelle une fonction à nous pour envoyer le code, ce qui permet d'utiliser **n'importe quel fournisseur régional**, un autre canal comme **WhatsApp**, ou un **repli** si le premier échoue — [documentation](https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook). Disponible sur les offres Free et Pro (annoncé en bêta sur la page des fonctionnalités).

**Prix indicatifs pour la Guinée** (relevés sur les sites des fournisseurs ; devises et dates variables, **à confirmer par devis**) :
| Fournisseur | Prix indiqué | Remarque |
|---|---|---|
| [Orange (API SMS Guinée)](https://developer.orange.com/apis/sms-gn/pricing) | forfaits ≈ 100 à 200 GNF par SMS | opérateur direct ; page ancienne (≈ 2 ans) ; achat limité à 100 000 GNF par jour et par carte SIM ; envoie depuis le réseau Orange |
| [Ikoddi](https://ikoddi.com/) | dès **12 FCFA** par SMS | couvre les codes de vérification en Guinée ; plateforme régionale (SMS, WhatsApp) |
| [Edoking](https://www.edoking.com/guinee.html) | 15 à 20 FCFA par SMS (envois en masse) | ne mentionne pas explicitement les codes de vérification |
| [SendSMSGate](https://www.sendsmsgate.com/fr/sms-gateway/gn/guinea/) | Orange 0,062 · MTN 0,027 · Telecel 0,012 (devise non précisée) | prix par opérateur |
| [Unimatrix](https://www.unimtx.com/sms/gn) | 0,1745 USD par message | prix unique Orange et MTN |
| [SMSBOX](https://www.smsbox.net/fr/tarifs-envoi-sms-gn) | tarifs publiés | à consulter |
| Twilio, Africa's Talking, Infobip | **non trouvés** | à demander sur leurs grilles officielles |

**Lecture** : de ≈ 12 FCFA à ≈ 0,17 USD le SMS selon le fournisseur ; à 15 000 connexions par mois, de quelques milliers à plusieurs centaines de milliers de GNF, **négligeable face à l'abonnement boutique (10 000 GNF par mois)**. La qualité d'acheminement (arrivée du code chez Orange, MTN, Telecel) compte plus que le prix.

**Recommandation** 💡
1. Brancher un **fournisseur régional** par le **hook « Send SMS »** (candidats : Ikoddi, Orange API, un agrégateur), avec **WhatsApp en repli** (canal très utilisé en Guinée) et un second fournisseur en secours.
2. Demander des **devis** à 2 ou 3 fournisseurs en indiquant : volume attendu, codes de vérification uniquement, Orange + MTN + Telecel, identifiant d'expéditeur « Hailand ».
3. Garder les **codes de test** pour les administrateurs, mais jamais pour le public ; limiter le nombre de codes par numéro et par heure (protection contre les abus et les coûts).
4. Décision attendue du fondateur : choix du fournisseur après devis (phase 1, avant d'ouvrir l'inscription publique).

---

## 8. Données : schéma proposé 💡 (noms provisoires, **rien n'est créé**)

| Table | Rôle |
|---|---|
| `shops` | Boutique : nom, lien court, catégorie, photo, **déclaration ou bâtiment du vendeur** (niveau 3 requis pour vendre), statut (en préparation, ouverte, suspendue) |
| `shop_members` | Qui gère la boutique (propriétaire, employés) |
| `catalog_products` | Fiche produit commune (§3.1) : nom, catégorie, caractéristiques, photos de référence |
| `offers` | Offre d'un vendeur sur une fiche : prix, état, photos réelles, actif |
| `offer_variants` | Variantes (taille, couleur) et stock |
| `categories` | Arbre des catégories |
| `share_links` | Liens courts (produit, sélection, boutique), source, compteurs |
| `carts`, `cart_items` | Panier (y compris pour un visiteur sans compte) |
| `orders` | Commande de l'acheteur : adresse de livraison (déclaration), téléphone, total, paiement |
| `parcels` | **Colis** : un par vendeur et par commande ; QR signé, code de remise, statut |
| `order_items` | Lignes de commande (offre, variante, quantité, prix au moment de l'achat) |
| `couriers` | Livreurs : identité vérifiée, véhicule, statut, solde d'argent liquide |
| `deliveries` ✅ (existe déjà) | Mission : à relier à `parcels` (colonne à ajouter), livreur, trajets, statuts |
| `delivery_events` | Journal des scans et des étapes (qui, quand, où, photo) |
| `payments`, `payouts`, `cash_settlements` | Paiements, reversements aux vendeurs, réconciliation de l'argent liquide |
| `reviews` | Avis, **seulement après une remise confirmée** |
| `shop_scores` | Indice de confiance calculé (§3.3) et badges |
| `disputes` | Litiges |

**Règles de sécurité** (RLS) :
- vitrine publique ;
- un vendeur ne voit que ses commandes et ses colis ;
- un livreur ne voit que les missions proposées ou les siennes ;
- l'adresse précise et le téléphone de l'acheteur ne sont visibles que du livreur de la mission, et seulement pendant la mission ;
- les changements de statut passent par des fonctions qui vérifient les droits.

Ce schéma sera livré en **migration SQL relue, appliquée seulement après accord explicite du fondateur** (la base n'a aucune sauvegarde).

---

## 9. Design : les principes 💡

- **Le produit d'abord** : grandes photos, beaucoup d'espace, une seule couleur d'action, une typographie nette. Rien qui ne serve pas à choisir ou à acheter.
- **Cinq onglets** en bas : Accueil, Rechercher, Panier, Commandes, Profil (l'espace vendeur se trouve dans Profil).
- **Fluidité** :
  - squelettes de chargement plutôt que des écrans vides ;
  - transitions courtes ;
  - images progressives ;
  - le panier et le suivi gardés hors connexion ;
  - objectif : premier affichage en moins de 2 s en 3G.
- **Confiance visible** : badges, avis vérifiés, délai estimé, prix de livraison connu avant de payer.
- **Cohérence Hailand** : même famille visuelle que NavigationX (couleurs, icônes, ton), pour qu'on reconnaisse l'écosystème.
- **Accessible** : textes lisibles au soleil, gros boutons, mode sombre.
- **Méthode** :
  - maquettes haute fidélité **validées par le fondateur avant de coder**, comme pour NavigationX v5 ;
  - puis tests de bout en bout sur écran de téléphone, comme pour HailandMap.

---

## 10. Plan de travail 💡

Chaque phase se termine par une **validation du fondateur** avant la suivante.

| Phase | Contenu | Livrables | Condition |
|---|---|---|---|
| **0. Cadrage et design** | Ce document ; maquettes des écrans clés : accueil, fiche produit avec offres, boutique, page de lien social, commande avec Scorpion, suivi, espace vendeur, mission livreur et scan | Maquettes validées, décisions du §11 tranchées | — |
| **1. Fondations** | Monorepo, système de design, connexion par téléphone (fournisseur SMS), extraction de Scorpion, migration des tables du §8, stockage des images | Application vide mais déployée, connexion réelle, tests | **Accord** pour la migration ; choix du fournisseur SMS |
| **2. Vendeur** | Inscription, Scorpion, demande de certification prioritaire (HailandMap), boutique, produits, fiches communes, variantes, liens partagés avec aperçu riche | Un vendeur réel crée sa boutique et partage un lien sur WhatsApp | Phase 1 |
| **3. Acheteur** | Fil « la rue », recherche, catégories, boutique, fiche produit et offres, panier multi-vendeurs, commande (paiement à la livraison), suivi | Une vraie commande de bout en bout (sans livreur réel) | Phase 2 |
| **4. Flotte** | Application livreur, validation par l'équipe, missions, QR et code de remise, guidage, encaissement et réconciliation | Une vraie livraison dans la zone pilote | Phase 3 ; 3 à 5 livreurs recrutés |
| **5. Confiance** | Avis vérifiés, indice de confiance, badges, classement du fil, litiges, console d'administration | Classement du fil réglé sur les données réelles | Phase 4 |
| **6. Paiement numérique** | Orange Money, puis paiement bloqué jusqu'à la remise | Paiement en ligne réel | ⚠️ Contrat marchand et cadre légal |
| **7. Croissance** | Abonnement boutique, mise en avant payante, promotions, langues locales, API Hailand pour d'autres plateformes | — | — |

**Pilote** (lien avec la stratégie du §17 d'`ECOSYSTEME_HAILAND.md`) :
- une **zone dense**, 10 à 20 vendeurs, 3 à 5 livreurs, avant toute ouverture large ;
- mesure clé : **% de commandes remises sans appel téléphonique** et délai moyen.

---

## 11. Décisions du fondateur ✅ (2026-10-12)

| # | Sujet | Décision |
|---|---|---|
| 1 | Nom et domaine | **Laissé à Claude** → application **HailandX**, application des livreurs **Hailand Flotte**, localisation **Scorpion** ; liens courts proposés **`hx.gn/p/…`** (produit), **`hx.gn/s/…`** (sélection), **`hx.gn/b/…`** (boutique). ⚠️ Disponibilité de `hx.gn` à vérifier ; repli : `hailandx.com`. |
| 2 | Fiche produit commune + offres (§3.1) | **D'accord** |
| 3 | Remise : scan par l'acheteur, repli par code à 4 chiffres (§3.5) | **D'accord** |
| 4 | Vendeur : boutique préparée avant la certification, vente ouverte au niveau 3 (§3.8) | **D'accord** |
| 5 | Flotte = application séparée dans ce dépôt (§5) | **D'accord** |
| 6 | Next.js pour HailandX (§7) | **D'accord** |
| 7 | Fournisseur de SMS : comparaison des options et des coûts | **D'accord** (à faire avant la phase 1) |
| 8 | Paiement bloqué jusqu'à la remise : se renseigner (Orange Guinée, BCRG, partenaire agréé) | À faire avant la phase 6 |
| 9 | Zone pilote, premiers vendeurs et livreurs | **Plus tard** |
| 10 | Partage de Scorpion avec NavigationX (§6) | À trancher en phase 1 |

**Demande du fondateur (2026-10-12)** : voir **toute l'architecture, les interfaces, le flux et le design** dans des artefacts qu'il peut consulter, modifier et valider **avant toute exécution**.

### 11.1 Phase 0 — maquettes à valider 📄 (2026-10-12)
Canevas « HailandX — Maquettes » : https://claude.ai/artifact/FdwUuRZqPT8h3jubhEEo7S (privé ; le fondateur peut le partager depuis le menu « Partager »). Contenu :
- **Acheteur, application** (7 écrans) : 1 Accueil « la rue commerçante » (adresse de livraison, recherche, catégories, boutiques à proximité, échantillons avec badge et délai) · 2 Recherche (filtres, résultats « proposé par N vendeurs ») · 3 Fiche produit et offres (offre recommandée, badges, avis vérifiés par la Flotte) · 4 Boutique (indicateurs de confiance, Suivre, WhatsApp, rayons) · 5 Panier (un colis par vendeur, frais de livraison par colis) · 6 Commande (adresse Scorpion niveau 3, téléphone vérifié, paiement à la livraison ou Orange Money bloqué) · 7 Suivi (carte, étapes, scan du QR ou code de remise à 4 chiffres).
- **Acheteur, depuis un lien social** (2 écrans) : 8 page d'un lien TikTok/WhatsApp (avertissement « ouvrir dans Safari », produit mis en avant, reste de la boutique, « Acheter maintenant ») · 9 « Où livrer ? » avec Scorpion (adresse Hailand existante, me localiser, toucher ma maison sur la carte).
- **Vendeur** (3 écrans) : 10 tableau de bord (état de certification — réglage « en attente / certifié », colis à préparer, ventes, indice de confiance, sources des ventes) · 11 ajouter un produit (rejoindre une fiche existante ou en créer une, prix, stock, variantes) · 12 colis à préparer (QR du colis, étiquette, liens à partager).
- **Flotte** (2 écrans, thème sombre) : 13 missions (disponibilité, gains, espèces à reverser, missions avec niveau d'adresse) · 14 retrait et remise (réglage « retrait / remise » : viseur QR et photo ; code de remise à 4 chiffres et montant à encaisser).
- **Pages** : A Architecture (applications, modules partagés, serveur, base) · B Flux d'une commande (8 étapes, règles de la Flotte) · C Système de design (couleurs, polices, composants, principes, nom et liens).
- **Identité visuelle proposée** : même famille que NavigationX (Sora pour les titres et les prix, encre `#12141C`, fond `#F6F4EF`, bleu Hailand `#3346F0`), texte en Manrope, accent citron `#C8F25A` réservé aux moments forts et à la Flotte (fond nuit `#0F1424`).
- Les produits, prix, boutiques et délais affichés sont **des exemples** ; les photos sont des emplacements.
- **Prochaine étape** : le fondateur commente ou modifie le canevas ; Claude reprend les commentaires, puis passe à la phase 1 après validation.

---

## 12. Risques principaux
- **Argent liquide** chez les livreurs (perte, retard de reversement) → plafond, caution, réconciliation quotidienne.
- **Fraude à la livraison** (faux scan, colis échangé) → codes signés, contrôle de proximité, photos, journal.
- **Navigateur intégré de WhatsApp** (GPS bloqué) → commande sans géolocalisation (§3.7).
- **SMS** : coût et fiabilité ; sans eux, ni connexion ni notifications.
- **Cadre légal** du paiement en ligne et de la détention de fonds.
- **Lenteur de la certification niveau 3** des vendeurs → préparation avant certification, campagnes par quartier (§17 de l'écosystème).
- **Qualité des fiches** (doublons, photos volées) → modération et fusion par l'équipe.

---

## 20. Écran d'ouverture, navigation et parcours vendeur (retour du fondateur après test en ligne)

Constat du fondateur : pas d'interface d'ouverture soignée, et aucun moyen visible de créer une boutique ou d'ajouter des produits. Cause (✅ constaté) : la page `/vendeur` existait mais **aucun lien ne menait vers elle** depuis l'accueil.

- **Écran d'ouverture** (`WelcomeScreen`, affiché à la première visite par `WelcomeGate`, mémorisé dans le navigateur ; toujours accessible sur `/bienvenue`) : thème nuit, halos bleu et citron, trois promesses (vendeurs certifiés, livré à la porte, payé à la remise) et trois actions : *Explorer la rue*, *Ouvrir ma boutique*, *Je veux livrer* (lien vers Flotte).
- **Barre de navigation du bas** (`BottomNav`) : Accueil, Chercher, **Vendre** (mise en avant), Commandes. Masquée sur la fiche produit, la commande, la connexion, l'écran d'ouverture et la console équipe.
- **Accueil** : bandeau « Vous vendez ? Ouvrez votre boutique » ; quand seules des boutiques d'exemple existent, un encart l'explique et propose d'ouvrir la première boutique.
- **`/vendeur`** : avant connexion, présentation et **4 étapes** (se connecter, créer la boutique, ajouter les produits, faire certifier l'adresse) ; l'étape en cours est surlignée pendant la préparation. Sans adresse enregistrée, un lien renvoie vers NavigationX.
- Adresses des autres applications : `NEXT_PUBLIC_FLOTTE_URL` et `NEXT_PUBLIC_NAVIGATIONX_URL` (facultatives, valeurs par défaut dans `src/lib/links.ts`).
- 💡 À faire plus tard : héberger les polices soi-même, ajouter une vraie page « Mon compte », illustrations propres à HailandX.

## 21. Audit des maquettes validées et du plan (2026-10-13) — état après les blocs 1 à 6

Comparaison écran par écran avec le canevas du §11.1 et avec le plan du §10. ✅ fait et testé · 🟡 fait en partie · ❌ pas fait. Mis à jour après la reprise des écarts (blocs 1 à 6, §22).

| Écran / fonction demandée | État | Détail |
|---|---|---|
| 1 Accueil « la rue » | ✅ | Échantillon par boutique et catégorie, badges, délais, adresse de livraison en en-tête, **boutiques triées par distance** (§23) |
| 2 Recherche | ✅ | « Proposé par N vendeurs », **filtres** (catégorie, prix, délai, confiance élevée) et **tri** |
| 3 Fiche produit, offres classées, avis vérifiés | ✅ | **Variantes** (taille, couleur) choisies sur la fiche |
| 4 Boutique | ✅ | Indice, avis, **Suivre**, **WhatsApp**, **rayons** |
| 5 Panier (un colis par vendeur) | ✅ | La variante choisie est rappelée |
| 6 Commande | ✅ | **« Où livrer ? »** : adresse créée dans HailandX (position GPS moyennée par Scorpion, repère ajustable sur la carte) ; niveau 1 ; niveau 3 via NavigationX |
| 7 Suivi | ✅ | Étapes, code à 4 chiffres, scan du QR, **carte de suivi** (boutique, adresse, livreur après retrait) |
| 8 Page d'un lien social | ✅ | Lien suivi, source mémorisée, aperçu riche, **avertissement « ouvrir dans Safari / Chrome »** |
| 9 « Où livrer ? » avec Scorpion | ✅ | Position, carte, **détection du bâtiment** (certifié Hailand → niveau 3 vérifié par la base ; contour OSM → niveau 2 ; sinon zone) avec confirmation de l'utilisateur (§24) |
| 10 Tableau de bord vendeur | ✅ | Statut, commandes, solde, produits, liens, **ventes par jour et par source** |
| 11 Ajouter un produit | ✅ | Fiche existante ou nouvelle, **variantes avec stock par variante**, rayon |
| 12 Colis à préparer | ✅ | QR du colis, **étiquette imprimable (A6)**, liens |
| 13 Flotte : missions, gains, espèces | ✅ | **Guidage dans l'application** : itinéraire sur la carte, distance, durée, consigne suivante (§23) |
| 14 Flotte : retrait et remise | ✅ | **Photo de remise exigée** (stockage privé, preuve visible de l'acheteur, du vendeur et de l'équipe) (§24) |
| Écran d'ouverture, navigation, parcours vendeur | ✅ | §20 |
| Connexion par téléphone | 🟡 | Numéros de test seulement : **fournisseur de SMS réel** ❌ (décision du fondateur) |
| Paiement Orange Money réel | ❌ | Séquestre et comptabilité ✅ (simulation) ; contrat marchand requis (§19) |
| Notifications | 🟡 | **Centre de notifications dans l'application** ✅ (§23) ; envoi **SMS / WhatsApp / notification hors application** ❌ : fournisseur à choisir |
| Phase 7 : abonnement, mise en avant payante, promotions, langues locales, API | ❌ | Prévue après le pilote |

Autres ❌ : domaine `hx.gn`, polices hébergées par nous, notifications hors application (push navigateur hors page ouverte, SMS, WhatsApp), écrans d'enregistrement complets de NavigationX (`ownBuilding`, création d'un nouveau bâtiment) non repris dans HailandX.

## 22. Reprise des écarts (blocs 1 à 6, 2026-10-13) ✅ code, base et tests ; ⚠️ parcours en ligne à essayer par le fondateur

- **Bloc 1, « Où livrer ? »** (`/adresse`, `AddressPicker`, `lib/address.ts`) : « Me localiser » recueille plusieurs mesures GPS pendant 15 s au plus et en tire une position et une précision (`summarize` / `shouldStop` de Scorpion, mêmes règles que NavigationX) ; on ajuste le repère en touchant la carte (Mapbox satellite) ou en le faisant glisser ; nom (Domicile, Travail, Autre), étage, porte, repère. Insertion dans `declarations` au **niveau 1** ; le code Hailand et la chaîne administrative sont attribués par le serveur ; vérifié par un essai annulé sur la base (code `GN-CKY-…` attribué). La commande renvoie vers `/adresse?next=/commande`. Variable publique `NEXT_PUBLIC_MAPBOX_TOKEN` (jeton public déjà utilisé par NavigationX) posée dans Vercel, jamais dans le dépôt. Navigateur intégré à WhatsApp : l'avertissement s'affiche et la carte permet de poser le repère à la main.
- **Bloc 2, boutique** (migration `2026-10-16_hailandx_boutique.sql`, appliquée) : table `shop_sections` (rayons) et `offers.section_id` (le rayon doit appartenir à la même boutique) ; table `shop_follows` écrite par `fn_follow_shop` (abonnés comptés par `fn_shop_followers`, lisible par les visiteurs) ; format du numéro WhatsApp contrôlé. Interface : bouton **Suivre**, bouton **WhatsApp** (`wa.me`), rayons filtrables sur la boutique, gestion des rayons et du numéro dans l'espace vendeur, « Boutiques suivies » dans Commandes. 10 tests SQL.
- **Bloc 3, recherche** : filtres catégorie, prix min et max, délai, vendeurs à confiance élevée (indice 70 et plus), tri (confiance, prix, délai). ⚠️ Le filtre « certifié » des maquettes n'a pas de sens tant que toute boutique ouverte est certifiée au niveau 3 : il est remplacé par « confiance élevée ». Le délai affiché est désormais une estimation (préparation habituelle de la boutique + ≈ 20 min, arrondie à 5 min) au lieu d'un 40 min fixe.
- **Bloc 4, liens sociaux** : `InAppBrowserNotice` détecte le navigateur intégré (WhatsApp, TikTok, Facebook…) sur la boutique, le produit, le panier, la commande et l'adresse ; consignes iPhone / Android et bouton « Copier le lien ». Testé avec les agents utilisateurs WhatsApp et Safari.
- **Bloc 5, variantes** (migration `2026-10-16_hailandx_variantes.sql`, appliquée) : plusieurs variantes par offre avec stock chacune, un libellé par offre (insensible à la casse), `order_items.variant_label` (le libellé acheté est figé dans la commande). Interface : éditeur de variantes (ajout, retrait, stock) chez le vendeur, sélecteur sur la fiche produit (une variante épuisée est grisée), rappel dans le panier, les commandes et l'étiquette. Une variante déjà commandée ne se supprime pas (mettre le stock à 0). 5 tests SQL.
- **Bloc 6, suivi et ventes** (migration `2026-10-16_hailandx_suivi_ventes.sql`, appliquée) : `fn_parcel_tracking` (réservée à l'acheteur de la commande ; la position du livreur n'apparaît que colis retiré et si elle date de moins de 10 min), `fn_shop_sales` et `fn_shop_sources` (réservées aux membres de la boutique et à l'équipe). Interface : **carte de suivi** dans la commande, **étiquette imprimable** (`/vendeur/commandes/etiquette?colis=…`), page **Mes ventes** (`/vendeur/ventes` : 7, 30 ou 90 jours, histogramme, meilleures sources), **adresse de livraison en en-tête** de l'accueil. 6 tests SQL.
- **Vérifié** : `npm test` (voir §13), lint, build ; essais navigateur du sélecteur d'adresse (position simulée, ajustement sur la carte), des variantes, de l'avertissement et des filtres. ⚠️ Non rejoué en ligne avec un vrai compte : création d'adresse, suivre une boutique, variantes, étiquette, ventes (pas de code de connexion de test disponible dans cette session) — à essayer par le fondateur.

## 23. Compléments au plan (2026-10-13) ✅ code, base et tests ; ⚠️ parcours en ligne à essayer par le fondateur

Migration `2026-10-17_hailandx_complements.sql` (**appliquée**, 11 tests SQL) et interface :
- **Certification prioritaire** : `fn_request_priority_certification(boutique)` (membre de la boutique, adresse à elle, pas déjà de niveau 3) met la demande de certification de l'adresse à « demandée » et inscrit une ligne dans `certification_priorities` (table séparée : on ne peut pas s'accorder la priorité soi-même). HailandMap (Revue → Demandes, `loadDeclarations` + `DemandesPanel`) lit cette table (agents seulement) : les demandes prioritaires passent en tête avec le badge « PRIORITAIRE · boutique … ». Côté vendeur : bouton « Demander la certification en priorité » dans l'espace vendeur ; l'état de la demande y est rappelé.
- **Favoris** : table `product_favorites` écrite par `fn_toggle_favorite` ; cœur sur la fiche produit ; page `/favoris` (meilleur prix actuel de chaque produit).
- **Modération des avis** : `reviews.hidden` ; le vendeur signale (`fn_report_review`, une fois par avis) depuis `/vendeur/avis` ; l'équipe masque ou maintient (`fn_moderate_review`, console `/admin`, section « Avis signalés ») ; un avis masqué disparaît de la lecture publique (le vendeur et l'auteur le voient encore) et **sort de l'indice de confiance** (`fn_refresh_shop_score` ne compte que les avis non masqués).
- **Messages de litige** : table `dispute_messages` écrite par `fn_dispute_post` (acheteur, vendeur, livreur du colis, équipe ; fermé aux autres, et fermé aux parties une fois le litige tranché). Fil de discussion (`DisputeThread`) dans le suivi de l'acheteur, dans les commandes du vendeur et dans la console équipe.
- **Notifications** : table `notifications` alimentée par des déclencheurs (nouvelle commande, colis accepté / retiré / remis / annulé, avis reçu, litige ouvert / message / tranché, avis signalé ou jugé) ; cloche avec compteur (accueil, compte), page `/notifications` (tout marquer lu) et **alertes du navigateur tant que la page est ouverte**. ⚠️ Pas d'envoi hors application : une notification **push** hors page ouverte demande une clé VAPID et un service worker (non faits), **SMS / WhatsApp** demandent le fournisseur (§7 bis).
- **Compte** : nouvelle page `/compte` (commandes, favoris, adresses, notifications, espace vendeur, déconnexion) ; l'onglet « Commandes » de la barre du bas devient « Compte ».
- **Guidage dans Flotte** : `GuideMap` calcule l'itinéraire (Mapbox Directions) du livreur vers la boutique puis vers l'acheteur, l'affiche sur la carte avec distance, durée, consigne suivante et liste des étapes, recalculé quand le livreur se déplace de plus de 100 m ; le lien vers l'application de cartes reste en secours. Variable publique `NEXT_PUBLIC_MAPBOX_TOKEN` posée sur le projet Vercel de Flotte.
- **Boutiques proches** : `fn_shops_nearby(lat, lng)` (distance arrondie à 0,1 km, jamais les coordonnées ; ouverte aux visiteurs) ; « La rue » trie les boutiques par distance depuis l'adresse enregistrée, ou depuis la position du téléphone (bouton « Boutiques autour de moi »).
- **Vérifié** : `npm test` : 155 vérifications (dont 11 nouvelles), lint, builds HailandX et Flotte ; pages ouvertes sans erreur dans un navigateur. Deux erreurs trouvées par les tests puis corrigées (variable `id` ambiguë dans deux fonctions). ⚠️ Non rejoué en ligne avec un vrai compte.

## 24. Détection du bâtiment et photo de remise (2026-10-13) ✅ code, base et tests ; ⚠️ parcours en ligne à essayer

- **Détection du bâtiment dans « Où livrer ? »** : `packages/scorpion` reçoit `osmDetection` (contours OSM lus sur la carte), `certifiedBuildings` (bâtiments certifiés autour d'un point) et `addressDecision` (proposition faite à l'utilisateur), repris de NavigationX sans changer la logique de `detectBuilding` / `detectAtTap`. Après « Me localiser » ou une touche sur la carte, l'écran cherche le bâtiment (certifié Hailand d'abord, sinon contour OSM, sinon zone), le dessine et demande **« C'est le vôtre ? »**. Rien n'est enregistré sans confirmation. Enregistrement : contour OSM confirmé → `osm_polygon_id` + `osm_polygon_geom`, `detected_level` 2 ; bâtiment certifié confirmé → `certified_building_id` envoyé, **la base vérifie** (certifié, actif, validé, à moins de max(100 m, précision) du GPS) et rattache (`link_method = 'resident'`) : niveau 3 ; sinon niveau 1. Le niveau effectif lu en base est affiché après l'enregistrement et dans la liste des adresses. La position GPS mesurée reste dans `gps_point`, le repère posé dans `anchor_point`. Le rattachement automatique par la base (position dans un bâtiment certifié) continue de s'appliquer.
- **Limites** : ⚠️ la lecture des contours OSM et des bâtiments certifiés n'a pu être essayée que sur des polygones simulés (tests unitaires, 10 nouveaux) : le bac à sable n'atteint ni les tuiles Mapbox ni la base depuis un navigateur ; seul le repli « zone, niveau 1 » a été vu dans un navigateur. À essayer sur place par le fondateur (avec une adresse certifiée, par exemple celle d'une boutique). Les écrans d'enregistrement de **nouveaux** bâtiments restent dans NavigationX / HailandMap. NavigationX garde sa propre copie de ces modules : ⚠️ toute correction se fait des deux côtés.
- **Photo de remise exigée** (migrations `2026-10-18_hailandx_preuves.sql` et `…_preuves_stockage.sql`, appliquées ; 6 tests SQL) : `fn_parcel_handover_proof(colis, méthode, valeur, photo)` remplace l'appel direct de `fn_parcel_handover` (retiré aux comptes connectés). **Par code (livreur)** : la photo est obligatoire et son chemin doit être `<livreur>/<colis>/<fichier>` ; sans elle, la remise est refusée **et le code n'est pas consommé**. **Par scan (acheteur)** : sans photo (l'acheteur confirme lui-même). La photo est rattachée à l'événement « remis » (`delivery_events.photo_path`). Stockage privé `hx-preuves` (3 Mo, JPEG / PNG / WebP) : écriture par le livreur du colis, colis retiré, dans son dossier ; lecture par le livreur, l'acheteur, le vendeur et l'équipe (liens temporaires de 10 min). Flotte : appareil photo (`capture`), aperçu, photo réduite à 1280 px, bouton « Confirmer la remise » inactif tant que la photo manque. HailandX : « Preuve de remise » dans le suivi de l'acheteur, les commandes du vendeur et chaque litige de la console équipe.
- ✅ **Retrait de l'ancienne fonction appliqué en production (2026-10-13)** après le déploiement du nouveau code (PR #17, déploiements HailandX et Flotte prêts) : `fn_parcel_handover(uuid, text, text)` n'est plus exécutable par les comptes connectés ni par les visiteurs (vérifié dans la base) ; seule `fn_parcel_handover_proof` l'est. La remise par code sans photo est donc impossible, y compris par appel direct à l'API.

## 25. Parcours vendeur recentré et suppression de compte (2026-10-13) ✅ code et tests ; ⚠️ fonction de suppression à exécuter par le fondateur

Retour du fondateur après avoir essayé la création de boutique avec son numéro : (1) on pouvait déjà ajouter des produits pendant la création de la boutique, il ne le veut pas ; (2) impossible de recommencer de zéro avec un numéro déjà inscrit : il faut une suppression de compte.

- **Parcours vendeur** (`/vendeur`) en quatre étapes : 1. compte et **identification du bâtiment** (NavigationX, ou « Où livrer ? ») ; 2. **création de la boutique** (nom, catégorie, phrase ; logo et WhatsApp facultatifs) ; 3. **certification** de la boutique (adresse de niveau 3 par Hailand, demande prioritaire possible) ; 4. **tableau de bord**. Pas de boutique sans adresse : tant qu'aucune adresse n'est enregistrée, la page propose de l'identifier d'abord. **Produits, rayons, commandes, ventes, avis et liens à partager n'apparaissent que dans le tableau de bord, boutique ouverte** ; avant, un encart « Tableau de bord » explique qu'il s'ouvre avec la vente.
- **Règle appliquée par la base** (migration `2026-10-19_hailandx_compte.sql`, **appliquée**) : un vendeur ne peut plus ajouter de produit si sa boutique n'est pas « ouverte » (déclencheur `offers_require_open_shop` ; l'équipe n'est pas concernée). Ce n'est donc pas qu'un masquage d'écran.
- **Suppression de compte** (`/parametres`, lien dans « Mon compte »). **Avant** toute confirmation, la page affiche ce qui empêche la suppression (`fn_account_delete_check`) : commande en cours ; achats livrés ou en litige ; boutique ayant des commandes de clients ; livraisons comme livreur ; espèces à reverser ; mouvements d'argent ; dernier administrateur. Ces cas engagent d'autres personnes ou de l'argent : la suppression passe alors par l'équipe Hailand (💡 anonymisation à prévoir). **Sinon**, après avoir tapé SUPPRIMER, `fn_delete_my_account` supprime le compte et toutes ses données : adresses, boutique (produits, variantes, rayons, liens, abonnés, indice), favoris, abonnements, notifications, commandes sans livraison, profil de livreur, droits d'équipe éventuels, profil, puis la ligne d'authentification elle-même. Les images du compte (logo, photos) sont retirées du stockage par la page. **Le numéro redevient libre** : on peut se réinscrire de zéro. Une fiche produit utilisée par une autre boutique est gardée, sans lien avec le compte supprimé. Le compte étant commun, tout l'écosystème (HailandX, Flotte, NavigationX, HailandMap) est concerné.
- 9 tests SQL (`comptes.test.ts`) : produits refusés boutique non ouverte, vérifications, purge complète sans toucher aux autres comptes, protection du dernier administrateur.
- ⚠️ **À exécuter par le fondateur** : le connecteur du bac à sable ne sait pas enregistrer une fonction contenant des `DELETE` (délai dépassé, rien d'enregistré). La fonction `fn_delete_my_account` est dans `supabase/migrations/2026-10-19_hailandx_compte_suppression.sql` : à coller et exécuter dans l'éditeur SQL de Supabase (idempotent). Tant que ce n'est pas fait, le bouton de la page répond que la suppression n'est pas encore activée. Non essayée sur la vraie base : la suppression de la ligne `auth.users` depuis une fonction doit être confirmée à la première utilisation.
- ⚠️ Le compte de test du fondateur (numéro de test) est aussi **administrateur** : le supprimer retire ces droits (un autre compte administrateur existe, le test de blocage « dernier administrateur » l'exige).

## 13. Journal des mises à jour

| Date | Changement |
|---|---|
| 2026-10-12 | Maquettes validées par le fondateur. Phase 1 : squelette du dépôt (monorepo, HailandX, Flotte, paquets ui / commerce / scorpion), comparaison des fournisseurs de SMS (§7 bis), migration SQL de commerce proposée et testée en local (non appliquée), état au §14. |
| 2026-10-12 | Décisions du fondateur (§11) : tout accepté ; nom et domaine laissés à Claude (HailandX, Hailand Flotte, Scorpion, liens `hx.gn`) ; zone pilote plus tard. Phase 0 : canevas de maquettes (14 écrans téléphone + architecture, flux, design) à valider avant d'exécuter (§11.1). |
| 2026-10-12 | Rectification du fondateur : le modèle de référence est **Shopify** (boutique en ligne propre à chaque vendeur, diffusée sur ses réseaux), et non Spotify. |
| 2026-10-12 | Création : vision détaillée du fondateur (vitrine globale « la rue », liens sociaux, Flotte Hailand avec QR, Scorpion, niveaux requis), propositions (fiche commune et offres, indice de confiance, avis vérifiés par la flotte, double preuve de remise, paiement bloqué, panier multi-vendeurs), parcours, place de la flotte, architecture, schéma proposé, design, plan en 8 phases, décisions à prendre. Rien n'est codé. |
| 2026-10-13 | Migration de commerce et de Flotte **appliquée à la base de production** (14 tables, 14 fonctions, sécurité par ligne vérifiée) ; fichier déplacé dans `supabase/migrations/` ; deux correctifs (chemin de recherche `extensions`, droits des déclencheurs). |
| 2026-10-13 | Phase 2 commencée : vitrine lue dans la base (repli sur exemples), connexion par téléphone, espace vendeur, 10 catégories de départ créées en production. |
| 2026-10-13 | Photos (bucket `hx-media`, réduction côté navigateur) ; phase 3 acheteur (panier, commande, suivi, code de remise, avis) et commandes vendeur avec QR ; 3 migrations (téléphone masqué, vitrine visiteurs, bucket) ; défaut de lecture visiteur corrigé. |
| 2026-10-13 | Phase 4 : application Flotte (candidature, missions, scan du QR, remise par code, espèces), indice de confiance calculé par la base, logo et bandeau, modification de produit, liens suivis, console équipe ; parcours réel vérifié avec le numéro de test. |
| 2026-10-14 | Phase 5 : offres de plusieurs vendeurs sur une même fiche (classées), recherche, catégories, litiges (signalement, décision de l'équipe, effet sur l'indice), chiffres clés de la console ; . |
| 2026-10-15 | Phase 6 : paiement numérique (séquestre, règlement à la remise, remboursements, grand livre, reversements, soldes, route de notification signée) ; Orange Money réel non branché (compte marchand à ouvrir). |
| 2026-10-13 | Déploiement Vercel : le build échouait à l'étape TypeScript (Vercel installe depuis la racine de l'application, `typescript` et `@types/*` n'étaient déclarés qu'à la racine). Ajout de `typescript`, `@types/node`, `@types/react`, `@types/react-dom` dans `devDependencies` de chaque application. |
| 2026-10-13 | Déploiement Vercel (suite) : Vercel installe depuis le dossier de l'application, sans les dépendances de développement de la racine (`vitest`) ; `next build` vérifiait le test `orange.test.ts` et échouait (`module_not_found`). Les fichiers `*.test.ts` sont exclus du `tsconfig` de HailandX (ils restent exécutés par `npm test`). Reproduit puis vérifié en local avec une installation depuis `apps/*` : les deux applications se construisent. |
| 2026-10-13 | Déploiement Vercel terminé : projets `hailandx-boutiques` (`apps/hailandx`) et `hailandx-flotte` (`apps/flotte`), production = `main`, variables publiques Supabase posées, accès public. Voir `ECOSYSTEME_HAILAND.md` §14 (révision 65 : projet renommé `hailandx-scorpion`) pour les adresses et le reste à faire. |
| 2026-10-13 | Script `supabase/tests/nettoyage-test.sql` corrigé : il oubliait les litiges, paiements et écritures du grand livre qui référencent les colis et commandes de test (erreur 23503 sur `disputes_parcel_id_fkey`, annulée en bloc, rien n'avait été supprimé). |
| 2026-10-13 | Interface : écran d'ouverture, barre de navigation (dont « Vendre »), bandeau vendeur sur l'accueil, parcours vendeur en 4 étapes (§20). |
| 2026-10-13 | Audit des maquettes et du plan : tableau écran par écran des écarts restants (§21). |
| 2026-10-13 | Blocs 1 à 6 : « Où livrer ? », Suivre / WhatsApp / rayons, filtres de recherche, avertissement navigateur intégré, variantes, étiquette, carte de suivi, ventes par période et par source, adresse en en-tête (§22). Trois migrations appliquées (`boutique`, `variantes`, `suivi_ventes`). |
| 2026-10-13 | Compléments (§23) : certification prioritaire vers HailandMap, favoris, modération des avis, messages de litige, notifications (centre dans l'application), guidage dans Flotte, boutiques triées par distance, page Compte. Migration `complements` appliquée. |
| 2026-10-13 | Détection du bâtiment dans « Où livrer ? » (Scorpion : `osmDetection`, `certifiedBuildings`, `addressDecision`) et photo de remise exigée dans Flotte (§24). Migrations `preuves` et `preuves_stockage` appliquées ; retrait de l'ancienne fonction de remise à appliquer après déploiement. |
| 2026-10-13 | Retrait de l'ancienne fonction de remise appliqué en production après déploiement (migration `hailandx_preuves_retrait_ancienne_remise`) ; vérifié par les droits d'exécution. |
| 2026-10-13 | Parcours vendeur recentré (produits seulement tableau de bord, boutique ouverte, adresse d'abord) et suppression de compte dans Paramètres (§25). Migration `compte` appliquée ; fonction de suppression à exécuter par le fondateur. |
| 2026-10-14 | **Interface v2** validée par le fondateur et codée (§26) : 4 onglets (Accueil, Commandes, Vendre / Ma boutique, Compte), recherche ouverte depuis l'accueil, ouverture de boutique en trois étapes, tableau de bord vendeur et six pages rangées, éditeur de produit plein écran, Compte simplifié, aide. 189 tests. |
| 2026-10-14 | **Plan validé** (§27) : séparer HailandX (acheteurs) et HailandX Vendeur, créer Hailand Console (équipe, rôles, journal, circuit des certifications vers HailandMap), Flotte avec navigation Mapbox plein écran ; tout dans ce dépôt. |
| 2026-10-14 | **Étape 1** (§28) : application **HailandX Vendeur** (`apps/vendeur`, Vercel `hailandx-vendeur`, https://hailandx-vendeur-gn.vercel.app) ; HailandX à 3 onglets ; notifications séparées ; paquet commun `@hailandx/kit` ; lien console retiré de Compte. |
| 2026-10-14 | **Étape 2** (§29) : application **Hailand Console** (`apps/console`, Vercel `hailand-console`, https://hailand-console-gn.vercel.app) ; rôles fondateur / opérateur, journal des actions, paramètres réservés au fondateur avec motif ; circuit des certifications vendeur → console → HailandMap ; `/admin` retiré de HailandX. Migration `hailand_console` **appliquée en production**. 202 tests. |
| 2026-10-14 | **Étape 3** (§30) : **Hailand Flotte, navigation plein écran** — carte Mapbox (style Hailand) dès l'acceptation, fiche retrait / dépôt (quartier, commune, code, repère, appel), guidage virage par virage avec voix française et recalcul hors route, écran maintenu allumé, arrivée à moins de 50 m avec contour du bâtiment, carte des missions disponibles ; plus aucun lien Google. Migration `flotte_navigation` appliquée en production. 218 tests. |
| 2026-10-14 | **Étape 4** (technique) : reconstruction sélective ajoutée aux projets Vercel `hailandx-scorpion` et `hailandx-flotte` (déjà en place pour `hailandx-vendeur` et `hailand-console`). Reste : essais en ligne. |
| 2026-10-14 | Correctif Flotte : le déploiement de la PR #24 échouait (`module_not_found`) car `apps/flotte/src/lib/nav.test.ts` importe `vitest`, absent du build Vercel (installation depuis le dossier de l'application). `*.test.ts` exclus du `tsconfig` de Flotte, comme pour HailandX et HailandX Vendeur. Reproduit (build sans `vitest` : erreur TS2307) puis vérifié (build réussi). **Règle : tout `tsconfig` d'application exclut `src/**/*.test.ts`.** |
| 2026-10-14 | **Plan « Compte Hailand unique »** validé (§31). **Phase 1** : déconnexion réelle commune (`signOutHailand`), NavigationX filtré par compte, script de remise à zéro des comptes (vérifié sur le banc, à exécuter par le fondateur). 222 tests. |
| 2026-10-14 | **Compte Hailand, phases 2 et 3** (§31) : maquettes v4 validées ; connexion « Compte Hailand » commune (déjà un compte / compte créé, nom demandé une fois), passage de session par code à usage unique (table `account_passages`, fonctions `fn_passage_creer` / `fn_passage_consommer` / `fn_compte_resume`, fonction serveur `passage`), `LienHailand`, 30 jours d'inactivité, Flotte branchée sur le kit. Migration et fonction serveur **non mises en ligne** (accord du fondateur). 238 tests. |
| 2026-10-14 | Compte Hailand : migration appliquée en production (`compte_hailand_table`, `compte_hailand_fonctions`, droits vérifiés) et fonction serveur `passage` déployée (accord du fondateur) ; ménage automatique des codes retiré de `fn_passage_creer`. |
| 2026-10-14 | **Compte Hailand, phase 4** (§31) : essai réel du passage Vendeur → NavigationX réussi ; adresse profonde vers l'enregistrement de NavigationX (`lienEnregistrement`), retour avec `?adresse=` dans Vendeur (étape 1, « Changer », réglages) et HailandX (commande) ; **enregistrement d'adresse retiré de HailandX** (`AddressPicker`, `lib/address.ts`). 239 tests. |
| 2026-10-14 | **Compte Hailand, phase 5** (§31) : livreurs ajoutés par la console (`fn_console_courier_add`, invitations, `fn_flotte_rejoindre`), candidature publique fermée, écran Flotte « numéro non enregistré », lien Flotte retiré de HailandX, notification « adresse certifiée » (déclencheur sur `declarations`). Migration appliquée en production le même jour (accord du fondateur). 245 tests. ⚠️ Déploiements Vercel de Console, Vendeur et HailandX limités pour 24 h (quota quotidien du forfait gratuit atteint). |
| 2026-10-16 | Seconde remise à zéro des comptes préparée et testée (`2026-10-16_reinitialisation_comptes_2.sql`, sauvegarde `sauvegarde_20261016`) ; constat : phase 5 pas encore déployée sur Console, Flotte et l'accueil de HailandX (limite Vercel). |
| 2026-10-16 | Redéploiement de la phase 5 : commentaire sans effet dans `apps/console` et `apps/hailandx` pour forcer la reconstruction de Hailand Console et de HailandX (le déploiement du 2026-10-14 avait été refusé par la limite Vercel ; un « Redeploy » reconstruit l'ancien commit). Flotte : « Promote to Production » de l'aperçu de la PR #32. |
| 2026-10-16 | **`BASE_DE_DONNEES.md`** (révision 1, identique dans les 3 dépôts) : explication de chaque table de la base partagée, tables inutilisées, recettes SQL. Contrôle automatique `supabase/tests/schema-doc.test.ts` (toute table créée par une migration doit y être décrite). Script de ménage `supabase/maintenance/2026-10-16_menage_tables_inutilisees.sql` (sauvegarde puis suppression de 8 tables d'anciens prototypes ; test `menage-tables.test.ts`) — ⏳ à exécuter par le fondateur. Écosystème révision 86. |
| 2026-10-20 | Flotte : jeton Mapbox corrigé sur Vercel (un caractère faux), carte de nouveau affichée. Plan « Flotte Nuit, écrans d'ouverture, logos » validé (§32), étape 0 (maquettes) en cours. |
| 2026-10-20 | Plan §32, étapes 0 et 1 : maquettes v5 validées (Flotte A, Vendeur devanture sur fond sombre) ; logos `packages/ui/src/marks.ts` + `AppMark`, icônes d'onglet et d'installation des 4 applications (`scripts/icones.ts`), manifeste de la Console, écran d'ouverture commun `Ouverture` (CSS seulement, une fois par onglet). 258 tests. |
| 2026-10-20 | Plan §32, étape 2 : carte « Hailand Nuit » de Flotte écrite dans le code (`lib/hailandNuit.ts`, Mapbox Streets v8), itinéraire vert lumineux, trajet parcouru éteint (`splitAt`), relief sombre des bâtiments. |
| 2026-10-20 | Plan §32, étape 3 : Flotte refaite selon les maquettes v5 (hors service, en service, mission proposée, retrait, remise, fin, menu), panneau à gauche sur ordinateur, pages `/livraisons` et `/aide`. |
| 2026-10-20 | Plan §32, étape 4 : navigation avancée de Flotte (bandeau de manœuvre, caméra inclinée avec zoom selon la vitesse, flèche animée orientée, vue d'ensemble, vitesse, barre de progression). |
| 2026-10-21 | Essai réel de Flotte : message de plafond d'espèces exact + plafond réglable dans la Console, itinéraire par les routes sur la mission proposée, retrait et dépôt au bâtiment certifié exact (plus d'arrondi du dépôt), bâtiments de retrait (ambre) et de dépôt (vert) surlignés. Migration `2026-10-25_flotte_batiments_exacts.sql` à appliquer. |
| 2026-10-21 | Migration `2026-10-25_flotte_batiments_exacts.sql` appliquée en production (accord du fondateur) et vérifiée. |
| 2026-10-21 | Flotte : position du livreur enfin envoyée au serveur (`fn_courier_ping` jamais exécuté, faute de `.then()`), rayon des missions 8 → 20 km, garde-fou de test. |
| 2026-10-22 | Fiche produit détaillée (§33) : fiche type par catégorie (`fiche.ts`), page produit HailandX enrichie (galerie, En bref, points forts, description, caractéristiques, mot du vendeur, livraison et garanties, carte du vendeur), éditeur du vendeur avec indicateur de complétude, migration `2026-10-26_hailandx_fiche_produit.sql` (⚠️ à appliquer). |
| 2026-10-22 | Migration `2026-10-26_hailandx_fiche_produit.sql` appliquée en production (accord du fondateur) ; vérifications faites. |
| 2026-10-22 | §34 : tous les produits en ligne par catégorie (rangées + grille avec tri), « Produits similaires » sur la page produit, photos par adresse web ; catalogue de démonstration de 50 produits dans Djigo Shop (`demo-…`). |
| 2026-10-22 | Migration `2026-10-27_hailandx_questions_achats.sql` appliquée par le fondateur (éditeur SQL) ; vérifications faites. |
| 2026-10-22 | §36 : panier refait (état en direct, mis de côté, récapitulatif), partage d'un produit par lien direct suivi (HailandX Vendeur), correction `/s/<code>` (offre de la boutique qui partage), tableau de bord sans doublon. §37 : plan « HailandX Vendeur niveau Shopify » proposé. |
| 2026-10-22 | §35 : filtres de catégorie (marque, prix, état), « Vus récemment » (sur le téléphone), « Souvent achetés ensemble », questions-réponses (HailandX, Vendeur, Console) ; migration `2026-10-27_hailandx_questions_achats.sql` (⚠️ à appliquer). |
| 2026-10-23 | §37 validé : maquettes v6 ; barre du bas à 5 onglets ; Commandes (recherche, fiche d'une commande, annulation avec motif) ; Marketing (codes promo, promotions à prix barré, visuel prêt à publier, affiche QR) ; HailandX : prix barré, code promo à la commande. Migration `2026-10-28_hailandx_vendeur_commandes_marketing.sql` (⚠️ à appliquer avant fusion) ; BASE_DE_DONNEES révision 7. |
| 2026-10-23 | Migration `2026-10-28_hailandx_vendeur_commandes_marketing.sql` appliquée en production (accord du fondateur ; fin par l'éditeur SQL) et vérifiée. |
| 2026-10-23 | §37 terminé côté code : accueil « Bien démarrer » et conseil du jour, sélection groupée et duplication de produits, Clients, Boutique en ligne (horaires, vacances, politique, mis en avant), statistiques enrichies, Équipe avec droits limités. Migration `2026-10-29_hailandx_vendeur_boutique_clients_equipe.sql` appliquée en production (accord du fondateur) et vérifiée ; BASE_DE_DONNEES révision 10. |
| 2026-10-23 | §38 : prototype de vidéos publicitaires de produits (`tools/videos-pub`, musique générée sans droits) ; intégration à HailandX Vendeur reportée à la demande du fondateur (fonctionnement, coûts et décisions à prendre notés). |
| 2026-10-23 | Correctif (signalé par le fondateur) : l'écran de bienvenue de HailandX s'affichait par-dessus un lien de produit à la toute première visite. Il ne s'affiche plus qu'à l'ouverture de l'accueil ; un visiteur arrivé par un lien (produit, boutique, `/s/…`) va directement à la page cliquée et l'écran est marqué comme vu (`WelcomeGate`). Vérifié dans un navigateur neuf : produit et boutique directs, accueil avec l'écran. |
| 2026-10-23 | §39 : concurrence par les prix — une carte par produit (« dès … · N vendeurs ») sur l'accueil, les catégories et la recherche ; page produit « Meilleur prix », « Moins cher chez … », comparateur trié par prix avec l'écart ; offre recommandée pesée 45 % confiance / 40 % prix (proportionnel) / 15 % délai ; repère de prix dans HailandX Vendeur (fiche produit et liste). 25 offres de démonstration pour HailandShop sur les fiches de Djigo Shop (`supabase/maintenance/2026-10-23_catalogue_demo_hailandshop.md`). Chargement « HX » animé commun (`Chargement`, `loading.tsx`) dans les 4 applications, copié dans NavigationX et HailandMap ; ECOSYSTEME révision 104. |
| 2026-10-23 | §40 : simulation complète acheteur ↔ vendeur en production (accord du fondateur) avec le 610 01 04 19 et le 623 77 01 66 : 12 commandes en espèces, livraisons, faux code, avis 2 à 5★, signalement, litige tranché et remboursé, annulations, codes promo, questions, versements. Rapport : 14 points dont 2 anomalies à corriger en priorité (annulation attribuée à l'équipe, notifications de litige du vendeur dans la mauvaise application). Données : `supabase/maintenance/2026-10-23_simulation_achats.md`. |
| 2026-10-24 | §41 : corrections A1 à A14 de la simulation (migration `2026-10-30_hailandx_corrections_simulation.sql`, ⏳ à appliquer) : annulation selon le rôle réel, liens de notification (Vendeur, Console), centre de notifications de la Console, plafond qui compte les missions en cours (15 M par défaut), vendeur prévenu de la remise, « remettre en stock ? », remboursement partiel, textes, frais de livraison affichés avant de commander, espèces des livreurs au grand livre, tolérance de remise plafonnée, commandé / encaissé ; NavigationX : bâtiment à toucher quand la position dépasse ±50 m. |
| 2026-10-24 | §41 : migration `2026-10-30_hailandx_corrections_simulation.sql` appliquée en production et vérifiée. |
| 2026-10-24 | §42 : plan **HailandPay** (portefeuille, paiement, envoi entre comptes, recharge de test jusqu'à 50 M) avec le **Syli**, argent de test (1 Syli = 1 GNF) ; étape 0 : maquettes v8 publiées — en attente de validation du fondateur. |
| 2026-10-24 | §42 étape 1 : base HailandPay (`2026-10-31_hailandpay.sql`, ⏳ à appliquer) — portefeuilles, paiement des commandes, règlements et remboursements automatiques, recharge, envoi, retrait, crédit d'équipe, contrôle d'équilibre ; 12 tests. |
| 2026-10-24 | §42 : migration HailandPay appliquée et vérifiée ; étapes 2 et 3 — écrans HailandPay dans HailandX (portefeuille, recharge, envoi par numéro ou QR, réception, retrait simulé, paiement à la commande), Vendeur (portefeuille de la boutique), Flotte (gains), Console (vue d'ensemble, équilibre, crédit / débit) ; 338 tests. |
| 2026-10-24 | §42 étape 4 : essai complet en Syli en production (5 commandes HailandPay, annulations, livraisons, 3 litiges, envoi, retraits, crédit et débit de l'équipe) ; montants et équilibre justes ; anomalies H1 à H5 (textes, nom de l'envoyeur, boutique prévenue, frais et stock au remboursement) ; recette de retrait `supabase/maintenance/2026-10-24_essai_syli.md`. |
| 2026-10-24 | §42 : corrections H1 à H5 appliquées en production (`2026-11-01_hailandpay_corrections_essai.sql`) — textes en Syli, envoyeur reconnaissable, boutique prévenue d'un crédit / débit de l'équipe, **remboursement total par litige : frais de livraison rendus (repris à la boutique) et articles remis en stock** ; 339 tests. |
| 2026-10-24 | Écosystème révision 113 : tracé des contours façon OpenStreetMap dans HailandMap — aucun changement de code dans HailandX. |
| 2026-10-25 | §43 : paiement en ligne par **Chap Chap Pay** (Orange Money, MTN MoMo, PayCard, carte…) — migration `2026-11-02_chapchappay.sql` (⏳ à appliquer), routes démarrer / notification signée / vérifier, écrans HailandX, Console (3 modes), Vendeur ; 13 tests ; libellé Vendeur des commandes HailandPay corrigé. |
| 2026-10-25 | §43 : mise en service en mode test ; **premier paiement Chap Chap Pay réussi** (Orange Money de test, argent bloqué au séquestre) ; message « stock insuffisant » rendu lisible (nom du produit au lieu de l'identifiant). |
| 2026-10-25 | §43 : annulation automatique (toutes les heures, `pg_cron`) des commandes en ligne impayées après 72 h, stock rendu ; paiement tardif compté à rembourser ; migration `2026-11-03_annulation_impayes.sql` (⏳ à appliquer) ; 357 tests. |
| 2026-10-25 | §43 : tarifs Chap Chap Pay notés (2 % + 200 GNF, carte 2,5 % + 200 GNF, à la charge de Hailand) ; annulation automatique appliquée en production (tâche horaire planifiée). |
| 2026-10-27 | §49 étape 1 codée : fiche produit propre au vendeur (plus de comparaison entre vendeurs, de produits similaires ni de favoris ; livraison, En bref, description, points forts, caractéristiques, mot du vendeur, livraison/paiement/retours, avis vérifiés de la boutique, questions, carte vendeur, « Autres produits de cette boutique », « souvent achetés ensemble » limité à la boutique) ; page boutique sans « Suivre », avec WhatsApp et Partager ; accueil `/` = page pour les commerçants ; `/recherche`, `/favoris`, `/bienvenue` renvoient à l'accueil ; écran de bienvenue « Explorer la rue » retiré. Aucune table touchée (données des favoris et abonnements conservées). |
| 2026-10-27 | §49 étape 2 codée : panier limité à une boutique (`addToCart` refuse une autre boutique ; la fiche propose « Garder mon panier » ou « Vider et commander ici » ; un ancien panier mélangé se corrige au panier), « Mis de côté » et « Vus récemment » retirés, barre d'étapes 1 Panier · 2 Adresse · 3 Paiement · 4 Confirmé, connexion par SMS dans le panier et la commande (`PhoneLoginInline` du kit : numéro → code → prénom/nom si absent), « Acheter » devient « Commander » et ouvre le panier. Aucune table touchée. |
| 2026-10-27 | §49 étape 3 codée : parcours d'adresse de NavigationX recopié dans `packages/scorpion/src/parcours/` (`@hailandx/scorpion/parcours` : guide → mesures GPS → bâtiment sur la vue satellite → infos → adresse prête ; écrit `declarations`, jamais `buildings`) et branché dans la commande (« Où livrer ? Repérer mon bâtiment », « + Nouvelle adresse ») et la page « Adresses » ; plus aucun lien vers NavigationX dans HailandX. Ajout : repli sans vue satellite (après 15 s ou erreur Mapbox, seuls les bâtiments certifiés sont examinés, sinon zone de niveau 1). Aucune table touchée. |
| 2026-10-27 | §49 étape 4 codée : HailandX Vendeur repère l'adresse de la boutique sur place (`components/AdresseBoutique.tsx`, même parcours `@hailandx/scorpion/parcours`, usage « boutique ») — « Ouvrir ma boutique » étape 1, « Changer » d'adresse, « Rattachez une adresse », Réglages « Vous déménagez ? » ; textes d'aide sans NavigationX. Les liens entrants de NavigationX (`/ouvrir?adresse=…&depuis=navigationx`) restent acceptés. ECOSYSTEME révision 128. |
| 2026-10-27 | §49 étape 5 (assistant de fiche + Console « Fiches à compléter ») **mise en attente par le fondateur** après présentation du coût estimé (par fiche, 3 photos, cache des consignes : Opus 5.5 ≈ 0,05 $, Sonnet 5.5 ≈ 0,025 $, Haiku 5.5 ≈ 0,0015 $ ; ⚠️ estimations à mesurer). Rien n'est codé. |
| 2026-10-30 | Premier essai de paiement réel (Chap Chap Pay en production, mode équipe) : deux commandes de 1 000 GNF passées, **aucun paiement démarré** — la page de paiement s'ouvrait par un relais (`?paiement=payer`) sur la page de la commande, qui n'a pas abouti. Correction : le bouton « Payer {total} » de la commande ouvre directement la page du fournisseur (`/api/paiement/demarrer`), sinon la page de la commande affiche la raison et « Payer maintenant ». Décision du fondateur : **le client venu par un lien ne sort pas du parcours d'achat** — barre du bas supprimée, plus aucun lien vers l'accueil (connexion, adresses, commandes, panier), carte « Vendre sur HailandX » retirée du compte, HailandPay (Syli) caché aux clients (équipe seulement) ; un bouton « Ma commande » apparaît sur la fiche quand un colis est en cours. Les produits de la même boutique restent accessibles. Essai réel : article `test-paiement-reel-1000` (HailandShop) et frais de livraison mis à 0 le 2026-10-27 (journalisé), **à remettre à 4 500 / 1 500 / 6 000 après l'essai**. |
| 2026-11-01 | §50 : modèle d'argent clarifié par le fondateur ; délai de réclamation **48 h** (au lieu de 72 h) avec motif et preuve, part du vendeur retenue tant qu'un litige est ouvert (migration `2026-11-08_reclamation_48h.sql`, ⏳ à appliquer) ; message exact de Chap Chap Pay gardé et affiché quand la création du paiement est refusée ; « argent réel / test » noté d'après le fournisseur (`is_test`), plus d'après le nom du mode de la Console (mode « Chap Chap Pay — réservé à l'équipe ») ; essai du 30/10 : paiement de 95 000 GNF passé avec la clé **Test** — d'après la documentation, un vrai numéro en mode test est débité de 1 000 GNF (« paiement test »), d'où le SMS Orange Money de 1 000 GNF. |
| 2026-11-01 | Parcours d'adresse : vue satellite noire constatée en production (bâtiment certifié et « chez vous » pourtant trouvés par le repli). Ajout d'un bandeau qui affiche la raison donnée par Mapbox (jeton absent, 401 jeton invalide, 403 adresse web non autorisée, autre) pour diagnostiquer sans deviner. |
| 2026-11-12 | Refonte de lancement (§51), chantiers 1 et 2 : Next.js 16.4.6 (avertissement de sécurité levé) ; localisation — tentatives GPS cumulées (`attempts.ts` : la meilleure est retenue, deux qui s'accordent se confirment, deux éloignées = GPS instable), consignes selon la tentative (fenêtre → balcon ou porte → dehors) et la cause, bouton « Mon bâtiment n'est pas dans le cercle », désignation sans GPS après deux essais, mode « Je ne suis pas sur place » (clients seulement), repère posé à l'endroit touché, photo du portail montrée au livreur ; migration `2026-11-09_adresse_designee.sql` ✅ appliquée le 2026-11-13. |
| 2026-11-13 | Refonte de lancement (§51), chantiers 4 et 5 : ajout de produit en mode rapide (photos, nom, prix, stock ; le reste replié dans « Plus de détails ») ; fiche commune suggérée et comparaison de prix retirées de l'éditeur ; HailandX Vendeur à 4 onglets (Accueil, Commandes, Produits, Boutique) — Marketing, Clients et Équipe ne sont plus proposés ; accueil réduit (à faire, ventes, argent dû, partage) ; page « Ventes et visites » réduite à trois blocs ; SMS au vendeur à chaque commande payée (`apps/hailandx/src/lib/sms.ts`, Twilio, inactif tant que les variables Vercel ne sont pas posées). |
| 2026-11-13 | Refonte de lancement (§51), chantier 3 : frais de livraison exacts dès la fiche pour le client qui a déjà une adresse (`FraisLivraison`, `fn_delivery_quote`) ; bouton « Écrire au vendeur sur WhatsApp » dans le suivi tant que le colis n'est ni remis ni annulé ; migration `2026-11-09_adresse_designee.sql` appliquée en production et frais de livraison remis à 4 500 / 1 500 / 6 000 (accord du fondateur). |
| 2026-11-13 | Refonte de lancement (§51), localisation : **lien de localisation** envoyé au destinataire (`/adresse/lien/[token]`, `LienAdresse`, table `address_requests`) ; **correction du point de remise par le livreur** (Flotte, `fn_mission_fix_dropoff`) ; migration `2026-11-10_lien_adresse_correction.sql` ✅ appliquée le 2026-11-13 ; **défaut corrigé** : l'adresse d'une boutique était envoyée avec le libellé « Boutique », refusé par la base (seuls Domicile, Travail, Autre sont admis) — elle part maintenant avec « Travail ». |
| 2026-11-13 | Écosystème révision 135 : NavigationX reprend la désignation sans GPS de HailandX (« hors du cercle », « pas sur place ») et écrit `declarations.located_by` ; ces adresses ne sont jamais rattachées d'office à un bâtiment certifié. Aucun changement de code ici. |
| 2026-11-14 | HailandX Vendeur parcouru écran par écran dans un navigateur (faux compte, aucune requête vers la vraie base) et corrigé (§51) : connexion — flèche de retour (accueil, puis du code vers le numéro), numéro groupé à la saisie, code validé seul au 6e chiffre, champ vidé après un code faux, compte déjà connecté renvoyé à sa page ; « Me connecter » ramène à la page demandée ; page inconnue en français ; onglet Boutique avec retour avant l'ouverture, bouton menant droit à `/ouvrir` ; retours des écrans QR vers Boutique ; textes qui citaient l'onglet Marketing ou le Menu réécrits ; lien « Liens suivis » et comparaison de prix retirés ; avertissement avant de quitter un produit non publié ou de publier sans photo ; commission illisible (« NaN ») corrigée ; adresse de la boutique affichée par son code Hailand. 396 tests. |
| 2026-11-14 | HailandX Vendeur : « Se déconnecter » demande une confirmation (Rester / Me déconnecter) ; l'onglet Produits a un titre sans flèche de retour, comme Commandes. |
| 2026-11-14 | Design de HailandX Vendeur repris (§52) : palette complétée (`danger`, `warn`, `faint`), couleurs écrites en dur ramenées aux jetons, échelle unique de textes, d'arrondis et de hauteurs de bouton ; composants communs `apps/vendeur/src/components/ui.tsx` (`Btn`, `BtnLink`, `PageTitle`, `EmptyState`, `ActionBar`) ; accueil réordonné (colis à préparer en carte pleine, « Nouveau produit » et « Partager » sous le pouce, puis ventes et argent) ; onglet Boutique avec l'argent en tête et trois blocs ; action principale toujours en barre du bas ; états vides avec icône et action ; écrans Marketing (4), Clients, Équipe, `PriceCompare` et `ShareRow` supprimés ; affiche QR déplacée en `/affiche` ; `ProductPublished` extrait de l'éditeur de produit. 396 tests. |
| 2026-11-14 | `Onboarding.tsx` (ouverture de boutique) découpé en `components/onboarding/{ShopForm,Certification,parts}.tsx`, sans changement de comportement ; les cinq états (adresse, boutique, demande, en cours, certifiée) et la création de la boutique rejoués dans un navigateur. |
| 2026-11-14 | §53 (retours du fondateur après essai) : photo de l'entrée envoyée dès qu'elle est choisie, avec état visible et « Réessayer » (avant, un échec passait inaperçu) ; appareil photo direct pour les produits ; « Confirmer ce bâtiment » toujours proposé quand un bâtiment est détecté, boutons de la vue satellite renommés ; « Où doit arriver le colis ? » (ici / ailleurs sur la carte / lien à la personne sur place) ; suivi de commande retrouvable (bouton sur la fiche et la boutique, « Retrouver cette commande plus tard », SMS au client avec le lien). 398 tests. |
| 2026-11-14 | §53 point 5 revu : une seule question à la commande, « Êtes-vous chez vous en ce moment ? » — Oui : domicile repéré sur place ; Non : panier gardé, rappel WhatsApp, ou lien à la personne chez soi. Plus d'adresse de client montrée à distance dans HailandX. |
| 2026-11-14 | §53 point 5 revu à nouveau : « Non, je ne suis pas chez moi » → « Ici, là où je suis » (repérage sur place, adresse temporaire 30 jours, `declarations.temporary_until`, migration `2026-11-11` ⏳) ou « Chez moi » (rappel, lien à quelqu'un sur place). 401 tests. |
| 2026-11-14 | Migration `2026-11-11_adresse_temporaire.sql` **appliquée en production** (accord du fondateur ; colonne vérifiée, aucune adresse existante modifiée). Règle « adresse toujours repérée sur place » étendue à NavigationX. |
| 2026-11-14 | §54 : photos de produit montrées en entier (cadre gardé, fond flou de la même photo) et plein écran au toucher (`FitImage`, `Lightbox` dans `packages/ui`) ; aperçu des liens partagés généré par HailandX (`/p/[slug]/apercu`, carte JPEG 1200 × 630 : photo, nom, prix, boutique) ; plusieurs catégories par boutique (`CategoryPicker`, `shops.category_ids`) et 21 catégories de plus (migration `2026-11-12_categories_multiples.sql` ⏳). 404 tests. |
| 2026-11-15 | Migration `2026-11-12_categories_multiples.sql` **appliquée en production** (accord du fondateur) : 31 catégories, liste de catégories remplie pour les 4 boutiques existantes. |
| 2026-11-17 | Carte satellite « Mapbox 403 » sur HailandX (capture du fondateur, 16/11) alors que NavigationX marche avec le même jeton : le jeton est limité à certaines adresses web (« URL restrictions » du compte Mapbox) et l'adresse de HailandX n'y figure pas. Réglage à faire par le fondateur sur account.mapbox.com (ajouter les adresses de HailandX, Vendeur, Flotte, Console). Le bandeau d'erreur nomme désormais l'adresse exacte à ajouter. |
| 2026-11-17 | §55 (essai du fondateur, 5 captures) : vue satellite — feuille réduite avec la flèche « afficher les détails » et les actions secondaires en pastilles ; voile sombre hors du cercle et alerte à chaque toucher hors du cercle ; reprise du parcours d'adresse après l'appareil photo (brouillon `@hailandx/scorpion/brouillon`, 2 tests). 406 tests. |
| 2026-11-17 | §56 (essai du fondateur, 7 captures) : **page de commande vide en production depuis le 05/11** (la requête demandait `cancel_courier_gnf`/`cancel_provider_gnf`, non lisibles par le client → 403 sur toute la requête) corrigée ; page renommée « Aperçu » avec chaque article (photo, quantité × prix unitaire, total, sans doublon) et « Annuler cette commande » ; bouton « Mes commandes » toujours vers la liste ; vignettes des articles sur chaque carte de la liste ; WhatsApp à la place du panier en bas de la fiche ; logo de la vitrine plus caché par la couverture. 408 tests. |
| 2026-11-17 | Migration `2026-11-17_montants_annulation_lisibles.sql` **appliquée en production** (accord du fondateur) : le client peut lire `cancel_courier_gnf` / `cancel_provider_gnf` de ses colis (vérifié : `authenticated` oui, `anon` non). |
| 2026-11-17 | §57 (retour du fondateur sur §56) : cartes de « Mes commandes » sans photos (noms des articles seulement) ; « M'envoyer sur WhatsApp » retiré du bloc « Retrouver cette commande » (reste « Copier le lien ») ; « Annuler cette commande » devient un lien discret tout en bas de l'Aperçu. |
| 2026-11-17 | §58 : page de commande — chaque adresse en carte « quartier · commune » + code Hailand (lus via `quartiers(nom)`, `communes(nom)` ; 8/8 adresses actives en ont) au lieu de « Autre — niveau 2 » ; le numéro où le livreur appelle le client (ex-« Téléphone du livreur ») est affiché clairement, numéro du compte par défaut, modifiable par « Modifier » ; « Mes adresses » au même format. |
| 2026-11-17 | §59 : **connexion par numéro + mot de passe** (création de compte avec prénom, nom, mot de passe robuste, e-mail facultatif) dans HailandX, Vendeur, Flotte et Console, en attendant la vérification par WhatsApp ; « Mot de passe oublié » par code reçu sur l'e-mail ; « Mot de passe et e-mail » dans le compte (client et vendeur) ; code SMS gardé derrière un lien. Kit : `CompteMotDePasse`, `MotDePasseOublie`, `SecuriteCompte`, `motDePasse.ts` (4 tests). ⏳ Réglages Supabase à faire par le fondateur (voir §59). |
| 2026-11-17 | §59 : réglages Supabase appliqués par l'API d'administration : téléphone activé sans « Confirm phone », mots de passe 8 caractères avec lettres et chiffres (vérifié : refus `weak_password`). Modèle « Reset password » bloqué par Supabase sans SMTP personnalisé (offre gratuite) ; SMTP non touché. |
| 2026-11-18 | §60 : **installation sur l'écran d'accueil** (PWA) de HailandX, Vendeur et Flotte : bandeau « Installez … » (fermable, revient après 14 jours) — HailandX après une commande (Mes commandes, Aperçu), Vendeur sur l'accueil, Flotte hors service — et ligne « Installer l'application » (Mon compte, Plus, menu Flotte) ; guide adapté (Android : invitation directe de Chrome ; iPhone : Partager → « Sur l'écran d'accueil » ; WhatsApp : ouvrir d'abord dans le navigateur) ; service `sw.js` minimal : page « Pas de connexion » hors réseau, aucune mise en cache. Kit : `Installation.tsx`, `plateforme.ts` (2 tests). NavigationX et HailandMap : pas maintenant (décision du fondateur). |
| 2026-11-18 | §60 corrigé (précision du fondateur) : **pas d'installation pour HailandX ni pour la Console**, seulement pour les vendeurs. Retirés de HailandX : bandeau, ligne du compte, `EcouteInstallation`, `sw.js`, fiche d'installation (`manifest.ts`) et ses icônes ; retirés de la Console : fiche d'installation et icônes. Restent : Vendeur et Flotte (Flotte confirmée par le fondateur). |
| 2026-11-18 | §61 : photos de produit perdues dans HailandX Vendeur installé sur l'écran d'accueil — Android ferme l'application pendant l'appareil photo et la recharge au retour ; les photos n'étaient envoyées qu'à « Publier ». Corrigé : chaque photo part dès qu'elle est prise ou choisie (« Envoi… », « Échec — Réessayer ») et la saisie est gardée en brouillon sur le téléphone (24 h), reprise automatiquement (`lib/brouillonProduit.ts`, 3 tests). |
| 2026-11-18 | §61, essai du fondateur sur téléphone : galerie → « Échec » et aperçu cassé ; appareil photo → « Mémoire insuffisante ». Corrigé : la photo choisie est copiée en mémoire **avant** de vider le sélecteur (Android retirait l'accès au fichier) — aussi pour la photo de l'entrée (Scorpion) ; **appareil photo dans l'application** (`CameraDirecte`, kit) au lieu de l'application Appareil photo du téléphone (repli automatique si la caméra est refusée ou absente) ; le message d'erreur exact s'affiche en cas d'échec d'envoi. |
| 2026-11-18 | §61, 2ᵉ essai du fondateur : l'appareil photo intégré marche ; la galerie échoue encore (« Cette photo ne peut pas être lue ») — photos **HEIC** (Samsung « haute efficacité »), illisibles par Chrome. Corrigé : conversion HEIC → JPEG dans le téléphone (`heic-to` 1.6.7, chargée seulement pour ces photos) ; aperçu montré après conversion ; photo illisible retirée d'elle-même. Photos de l'éditeur redisposées : grille de 3, « Principale », compteur, boutons « Prendre une photo » et « Galerie » en dessous. |
| 2026-11-18 | §62 : **solde et retraits à la demande** pour les vendeurs (étape 1, manuelle). Vendeur → Argent : « Solde », « Disponible », « En attente » (+ date du prochain déblocage), bouton « Retirer » (minimum 10 000 GNF, une demande à la fois, annulable) ; Console → Argent : « Demandes de retrait » (« Envoyé » avec référence, « Refuser » avec motif). Migration `2026-11-18_retraits.sql` (table `payout_requests`, 6 fonctions ; 4 tests) — ⏳ à appliquer avec l'accord du fondateur. |
| 2026-11-18 | §62, retour du fondateur : carte du solde au dessin de la carte HailandPay (pastille « SOLDE » comme « TEST », GNF en vert lime), aussi sur l'accueil du vendeur ; plus aucune mention des frais d'envoi pour le vendeur ; retenue de 48 h à expliquer dans le contrat **vendeur**. Migration autorisée par le fondateur ; première tentative d'application interrompue (question de confirmation du serveur Supabase sans réponse) — rien appliqué. |
| 2026-11-19 | §62, 2ᵉ retour : accueil du vendeur réorganisé — une seule carte (solde + ventes) au dessin HailandPay, urgence en tête, gestes, reste à faire, installation en bas ; page Argent en style réglage (lignes + grand bouton « Retirer »). Migration `2026-11-18_retraits.sql` toujours à appliquer (confirmation Supabase à valider par le fondateur). |
| 2026-11-19 | §62, 3ᵉ retour : gestes au-dessus de la carte ; aperçu de la dernière notification non lue sous l'en-tête (cloche inchangée en haut à droite). |
| 2026-11-20 | Migration `2026-11-18_retraits.sql` **appliquée en production** (accord du fondateur ; la PR avait été fusionnée avant : l'écran Argent a été sans solde quelques heures). Vérifié : table `payout_requests` (0 ligne, RLS active), 6 fonctions, exécutables par les comptes connectés et pas par les visiteurs, 0 versement et 2 moyens de versement inchangés. |
| 2026-11-20 | §63 : partage d'un produit sur iPhone corrigé (liens préparés à l'ouverture, gestes immédiats) ; « Retirer » pour les livreurs (Flotte) ; pages « Mes informations » (Vendeur, HailandX) avec les adresses du compte, quartier et commune ; quartier affiché dans l'adresse de la boutique ; **HailandPay retiré des applications** (base inchangée). |
| 2026-11-22 | §64 : **créneau et zone de livraison** de la Flotte (début : un livreur en scooter électrique, lundi–samedi 14 h–18 h, basé à Kobaya) — jour promis à la commande (« Livraison aujourd'hui entre 14 h et 18 h », commande avant 13 h), adresse hors des communes servies refusée (Ratoma au départ), pastille « livraison … · prêt avant 14 h » chez le vendeur, réglages dans Console → Paramètres. Migration `2026-11-22_creneau_zone_livraison.sql` (5 tests base, 3 tests règles) — ⏳ à appliquer avec l'accord du fondateur. |
| 2026-11-22 | ÉCOSYSTÈME révision 145 : HailandMap — outils de l'Atelier simplifiés, GPS en suivi continu, recherche de quartiers / lieux / coordonnées (`HAILANDMAP.md` §11) — aucun changement pour ce dépôt. |
| 2026-11-23 | §65 : vision « livreur de référence » (colis, repas, transport de personnes, Flotte électrique) notée ; détail dans `ECOSYSTEME_HAILAND.md` §20 (révision 146). Avis : une application client avec onglets, une par métier côté professionnels. |
| 2026-11-23 | §65 : **règle de l'escalier** décidée par le fondateur — on passe à la marche suivante seulement si la précédente marche ; première marche : l'e-commerce (ÉCOSYSTÈME révision 147). |
| 2026-11-26 | §66 : position à l'étape « adresse » — iPhone : « J'ai autorisé, réessayer » recharge la page et rouvre la recherche (Safari garde le refus jusqu'au rechargement) ; Android : le temps ne compte qu'après l'autorisation, 30 s pour le démarrage à froid, haute précision jamais abandonnée ; conseils si la position reste approximative. |
| 2026-11-26 | §67 : piste « services d'IA pour les vendeurs » notée (idée d'Elhaj) ; détail dans `ECOSYSTEME_HAILAND.md` §21 (révision 148). |
| 2026-11-26 | §64 : migration `2026-11-22_creneau_zone_livraison.sql` **appliquée en production** (accord du fondateur ; fonctions de base vérifiées identiques au dépôt avant remplacement). Vérifié : `orders.delivery_date` (46 commandes existantes sans jour, inchangées), 5 réglages (lundi–samedi, 14 h–18 h, limite 13 h, Ratoma), `fn_delivery_window` ouverte aux visiteurs, fonctions privées fermées, `fn_place_order` contrôle la zone. Horaires et zone à ajuster dans la Console selon le futur livreur partenaire. |
| 2026-11-29 | §68 : flux client cible validé ; **lot A** — gain du livreur = frais × part (et non le frais entier), jour de livraison sur les missions (migration `2026-11-29_missions_jour_livraison.sql` ⏳ à appliquer), vrai créneau sur la fiche et l'aperçu du lien, 3 garanties en icônes, bandeau « Nouveau ? » + « Comment ça marche », animations Lottie du fondateur (« Commande lancée », livreur en route, Flotte sans mission). |
| 2026-11-29 | §68 : migration `2026-11-29_missions_jour_livraison.sql` **appliquée en production** (accord du fondateur ; fonctions vérifiées identiques au dépôt avant et après) ; part livreur vérifiée à 9000 (90 %). |
| 2026-11-30 | §69 : **lot B** — question unique « Êtes-vous à l'endroit où vous voulez recevoir le colis ? » (3 choix si non), 2 pages d'aide une seule fois + page d'autorisation, mesure avec l'animation du fondateur et une jauge (plus de chiffres), recherche du quartier avec ses limites pour placer le point soi-même + numéro d'une personne sur place (migration `2026-11-30_contact_sur_place.sql` ⏳), page « Adresse prête » avec vue satellite, photo et partage du Hailand Code. |
| 2026-11-30 | §69 : migration `2026-11-30_contact_sur_place.sql` **appliquée en production** (accord du fondateur). |
| 2026-12-01 | §70 : **lot C** — compte créé avec le nom et le numéro (mot de passe plus tard, rappel), appel de confirmation Hailand avant que le vendeur prépare (Console « Commandes à confirmer », réglage `confirmation_appel`, migration `2026-12-01_appel_confirmation.sql` ⏳). |
| 2026-12-01 | §70 : migration `2026-12-01_appel_confirmation.sql` **appliquée en production** (accord du fondateur ; fonctions vérifiées avant et après). ⚠️ Tant que la PR du lot C n'est pas fusionnée, la Console n'a pas la page « Commandes à confirmer » : les nouvelles commandes attendent. |
| 2026-12-01 | §71 : **lot D** — récapitulatif ligne par ligne avant de payer, bouton « Lancer la commande », reçu imprimable ou en PDF, règles d'annulation et de retour selon la catégorie (fiche, récapitulatif, reçu). |
| 2026-12-02 | §72 : **lot E** — SMS de livraison mis en file par la base (code de remise au départ du colis, « livreur à 10 min », vendeur à la confirmation), envoi par Twilio ou « simulé », distance et arrivée du livreur dans le suivi, page Console « SMS de livraison », position de mission toutes les 10 s ; SMS « préparez-la » au paiement retiré pour une commande à confirmer. Migration `2026-12-02_sms_suivi.sql` ✅ appliquée le 2026-11-29 (7 fonctions identiques au dépôt). Twilio pas encore branché (variables absentes de Vercel). |
| 2026-12-03 | §73 : **lot F** — Flotte autonome : alerte son + vibration des nouvelles missions, écran allumé en service, jauge des espèces à reverser, position filtrée et lissée, incidents à la porte (client absent avec attente de 10 min et SMS, colis refusé ou abîmé avec motif et photo, retour à la boutique), page Console « Incidents de livraison ». Migration `2026-12-03_incidents_livraison.sql` ✅ appliquée (5 fonctions identiques au dépôt). |
| 2026-12-03 | §74 : **lot G** — publication vendeur par catégorie : une fiche pour chacune des 31 catégories (21 retombaient sur « Autres »), 1 à 3 champs obligatoires par catégorie montrés sous le prix (publication bloquée tant qu'ils manquent ; simple rappel en modification), règles de retour étendues (boissons, plats, animaux sans retour ; parfums, mèches fermés seulement). Aucune migration. |
| 2026-12-04 | §75 : SMS par la **passerelle Android** du fondateur (puce guinéenne, sms-gate.app), Twilio en secours ; confirmations de remise (« Remis au téléphone ») ; code de connexion par SMS via le crochet « Send SMS » de Supabase. Migration `2026-12-04_sms_remise.sql` ✅ appliquée. |
| 2026-12-04 | §75 : bouton Console « Envoyer un SMS d'essai » (route `/api/sms/essai`, équipe seulement) pour vérifier la passerelle Android sans commande. |
| 2026-12-04 | §75 : passerelle Android **en service** — cause des premiers échecs : permission SMS bloquée par Android pour une application installée par APK (« paramètres restreints ») ; SMS d'essai remis, confirmations de remise branchées. |
| 2026-12-05 | §76 : page Console « SMS » refaite (état du téléphone passerelle, chiffres sur 24 h, filtres, numéros et codes masqués, relance) ; nouveaux SMS client « commande reçue » (espèces, avec le lien du suivi) et « colis annulé » (boutique ou équipe). Migration `2026-12-05_sms_console.sql` ⏳ à appliquer. |
| 2026-12-06 | §77 : **alertes SMS de l'équipe** (numéros gérés par le fondateur dans Console → SMS ; commande à confirmer depuis 15 min, colis sans livreur, litige, colis abîmé, demande de retrait, livreur au plafond, téléphone SMS hors ligne, bilan du soir) ; SMS livreur « plafond d'espèces atteint » et vendeur/livreur « versement envoyé » ; tâches planifiées qui envoient sans attendre une page. Migration `2026-12-05_sms_console.sql` ✅ appliquée ; `2026-12-06_alertes_equipe.sql` ✅ appliquée. |
| 2026-12-06 | §77 bis : numéros du fondateur et des 3 opérateurs ajoutés, alerte réelle et essai envoyés ; remise des SMS fiabilisée (rappels en retard acceptés 48 h, état demandé à la passerelle toutes les 5 min) ; réglage « Ping » du téléphone conseillé. |
| 2026-12-07 | §78 : parcours client refait écran par écran (fiche épurée, WhatsApp toujours, prix en grand, quartier de la boutique ; panier, adresse et paiement en 3 étapes séparées ; animation « commande lancée » en plein écran ; aperçu avec l'état en grand et le code de remise). Migration `fn_shop_quartier` en attente d'accord. |
| 2026-12-07 | §78 : écrans validés par le fondateur ; migration `fn_shop_quartier` appliquée en production (6 boutiques ouvertes, toutes avec un quartier). |
| 2026-12-07 | §79 : accueil « Bienvenue » à l'ouverture d'un lien (un sourire seul qui se trace d'un trait de pinceau, choisi par le fondateur, « Bon retour, <prénom> » pour un client connu, ≈ 2,6 s, toucher pour passer). |
| 2026-12-07 | §79 : rebond du sourire retiré après l'essai du fondateur. |
| 2026-12-07 | §80 : contours des bâtiments OSM presque invisibles sur la vue satellite ; ils ressortent au balayage et quand le client montre son bâtiment (même chose dans NavigationX). |
| 2026-12-07 | §81 : vue satellite épurée (calques légers, cercle sans fond, réticule, étiquettes et coordonnées retirés) et feuille du bas réduite au strict nécessaire (HailandX, Vendeur, NavigationX). |
| 2026-12-08 | §82 (lot 1) : plus d'étape « adresse » — Panier → Paiement ; « Vous êtes à … », le livreur appelle pour les indications la première fois ; adresses relevées proposées ensuite. Migration `2026-12-08_guidage_appel.sql` à appliquer avant la fusion. |
| 2026-12-01 | §82 : migration `2026-12-08_guidage_appel.sql` appliquée en production avec l'accord du fondateur (fonctions identiques au dépôt). |
| 2026-12-01 | §83 (lot 2) : Flotte — « Appeler le client pour les indications », puis à la porte relevé de l'emplacement (porte, photo de façade, nom) envoyé avec la remise ; table `field_surveys`, `fn_releve_emplacement` (migration à appliquer). |
| 2026-12-01 | §83 : migration `2026-12-09_releve_livreur.sql` appliquée en production avec l'accord du fondateur (fonction identique au dépôt ; table protégée : lecture livreur, agents et équipe, aucune écriture directe, rien pour les visiteurs). |
| 2026-12-01 | §84 (lot 3) : HailandMap, onglet « Relevés Flotte » — approuver (adresse du client à la porte, niveau 3 si bâtiment certifié, sinon « Certifier ce bâtiment ») ou refuser ; migration `2026-12-10_releve_decision.sql` à appliquer. |
| 2026-12-01 | §84 : migration `2026-12-10_releve_decision.sql` appliquée en production avec l'accord du fondateur (4 fonctions identiques au dépôt, réservées aux comptes connectés). |
| 2026-12-01 | §85 (lot 4) : page « Mes adresses » (façade, vue du ciel, quartier, Hailand Code, certifiée) ; `fn_mes_adresses` (migration à appliquer). |
| 2026-12-01 | §85 : migration `2026-12-11_mes_adresses.sql` appliquée en production avec l'accord du fondateur (fonction identique au dépôt ; essai en lecture sur un vrai compte : 6 adresses, toutes avec quartier et code). |
| 2026-12-01 | §86 : « Mon espace » (bouton sur la fiche et la boutique, page refaite : commandes, adresses, informations), « Voir mon adresse » au paiement, SMS « adresse enregistrée » à l'approbation d'un relevé (migration `2026-12-12_sms_adresse.sql` ⏳ à appliquer). 518 tests. |
| 2026-12-01 | §86 : migration `2026-12-12_sms_adresse.sql` appliquée en production avec l'accord du fondateur (fonction identique au dépôt, droits vérifiés). |
| 2026-12-01 | §86 : bouton « Retour » en haut de « Mon espace », vers la fiche ou la boutique d'où vient le client ; petit et discret (gris, à la demande du fondateur). |
| 2026-12-01 | §87 : nouveau chargement des pages (7 losanges citron qui glissent, « taquin »), refait en CSS d'après l'animation Lottie du fondateur ; copié dans NavigationX et HailandMap. |
| 2026-12-02 | §88 : la commande repasse à 3 étapes (Panier, Livraison, Paiement) ; page « Livraison » dédiée (adresses du compte ou nouvelle adresse, téléphone, frais et créneau), textes revus ; Paiement rappelle la livraison en une ligne. |
| 2026-12-02 | §89 : carte d'adresse avec vue du ciel et façade à faire défiler, quartier en grand et Hailand Code (plus de « Domicile / Travail » côté client) ; adresse de livraison actuelle en premier, les autres repliées (Livraison et Mes adresses) ; « Livrer à un autre endroit » ; notification et SMS avec le quartier (migration `2026-12-13_sms_adresse_quartier.sql` appliquée, accord du fondateur). |
| 2026-12-02 | §90 : « Mes commandes » refaite — en cours rangées par état (en route en grand avec le code et les étapes en points, puis problème, prête, en préparation en lignes compactes), repli selon l'urgence ; terminées par mois avec filtres et badges, avis discret. |
| 2026-12-02 | §91 : vérification du produit à la porte (Flotte : vérification obligatoire, photo du produit, puis code) ; « à donner après avoir vérifié le produit » sous le code et dans le SMS « en route » (migration `2026-12-14_sms_verifier.sql` appliquée, accord du fondateur). Plan anti-fraude et garantie par catégorie notés. |
| 2026-12-02 | §92 : « Mes commandes » en cours = une carte par commande (design de la carte « en route » de §90, sans « Le livreur arrive », « Code de remise », photos empilées), plus de répartition sauf « Problème signalé ». |
| 2026-12-02 | §93 : garantie réglable par catégorie et par produit (Console → Garanties), figée à la commande ; signalement après remise limité à 3 motifs, un article, 1 à 3 photos, pendant la garantie ; preuves livreur/client côte à côte ; migration `2026-12-15_garanties.sql` appliquée par le fondateur (vérifiée). |
| 2026-12-02 | §94 : plan des comptes validé ; phase 0 : texte du code de connexion par SMS ; réglages Supabase listés (jeton du fondateur requis) ; le numéro du fondateur est un numéro d'essai de Supabase. |
| 2026-12-02 | §94 : réglages Supabase faits par le fondateur ; essai réel du code SMS réussi (crochet appelé, SMS reçu). |
| 2026-12-02 | §94 phase 1 : connexion des clients sans mot de passe (3 écrans validés : numéro, code en 6 cases, prénom et nom), même parcours dans le panier ; remplissage automatique du code sur Android (ligne WebOTP dans le SMS) ; clients connectés 6 mois. |
| 2026-12-02 | §94 : décisions du fondateur — code secret à l'ouverture après 15 min ; mots de passe vendeurs/livreurs supprimés tout de suite ; SMS « Nouvelle connexion » pour vendeurs, livreurs, équipe ; équipe et fondateurs : numéro + code d'accès personnel, sans SMS. Écrans de la phase 2 proposés. |
| 2026-12-03 | §94 phase 2 : code secret des vendeurs et livreurs (verrou à l'ouverture après 15 min, confirmation avant retrait et moyen de versement, contrôlé par la base) ; mots de passe supprimés (Vendeur, Flotte, Console) ; fondateurs reconnus au numéro partout, accueil à leur prénom et code d'accès, sans SMS. Migration `2026-12-16_code_secret.sql` appliquée (accord du fondateur). |
| 2026-12-03 | §97 : carte de suivi du client au design de Flotte (même taille, même place) : R boutique, D chez vous, itinéraire tracé, livreur en direct. |
| 2026-12-03 | §98 : curseur du livreur « C » (petite flèche blanche, choix du fondateur) dans Flotte et sur la carte du client ; page « Votre commande » réorganisée par priorité (état + animation du livreur + carte, code, montant, articles, actions en petit). |
| 2026-12-03 | §99 : plan du test complet du parcours client (en attente du feu vert du fondateur). |
| 2026-12-03 | §100 : étape Livraison — trois choix toujours visibles « Mon adresse · Ma position · Un quartier » et une phrase qui dit où le colis arrive ; la position actuelle est proposée à tous les clients. |
| 2026-12-03 | §101 : aperçu WhatsApp d'un lien de produit — un produit tout neuf n'était pas encore dans le cache : « Produit introuvable » sans photo ; lecture directe en secours, image d'aperçu toujours à jour, description du vendeur et phrase sur HailandX. |
| 2026-12-03 | §102 : objectif final et règle « qui voit quels vendeurs » (lien du vendeur → ce vendeur seul ; application → tous) — détail dans `ECOSYSTEME_HAILAND.md` §22. |
| 2026-12-06 | §103 : plan de refonte UX/UI de Hailand Flotte (audit ChatGPT) adopté par le fondateur, noté en entier ; anomalies vérifiées dans le code ; rien n'est codé. |
| 2026-12-06 | §103.15 : spécifications écran par écran de la refonte de Flotte rédigées (`FLOTTE_SPECIFICATIONS.md`), à valider par le fondateur. |
| 2026-12-06 | §103.16 : décisions du fondateur (une seule mission, SMS « Nouvelle mission », déplacement payé compté dans les gains) ; lot L0 fait (erreurs des missions, erreurs pendant la livraison, message vendeur). |
| 2026-12-06 | §103.17 : lot L1 — une seule mission active par livreur ; migration `2026-12-19_une_seule_mission.sql` appliquée en production (accord du fondateur), vérifiée ; Flotte n'affiche plus d'autres missions à un livreur occupé. |
| 2026-12-06 | §103.17 : 9 colis d'essai en cours annulés en production (accord du fondateur), sans indemnité livreur, sans SMS, sans retour à faire ; stock remis. |
| 2026-12-06 | §103.18 : lot L2 validé par le fondateur — barre du bas (Activité · Missions · Gains · Retours · Aide), nouvel accueil Activité, passage en service vérifié, onglets Retours et Mon compte. |
| 2026-12-06 | §103.19 : lot L3 — onglet Missions : vue Liste par défaut (cartes triées par distance au retrait) et vue Carte, fiche d'une mission, « Mission prise par un autre livreur », livreur occupé. |
| 2026-12-06 | §103.20 : lot L4 — livraison en cours : fil Retrait → Livraison, « Récupérer le colis » / « Livrer le client », colis récupéré, remise étape par étape avec « Espèces reçues », « Un problème ? », rendre la mission avec confirmation, livraison terminée. |
| 2026-12-06 | §103.21 : lot L5 — retours : écran « Colis à rapporter » avec carte et itinéraire vers la boutique, « Rendu à la boutique », cartes produits avec statut et trajet D → R, carte du trajet dans le retour de produit. |
| 2026-12-06 | §103.22 : lot L6 — gains : périodes Aujourd'hui / Semaine / Mois lues dans `ledger_entries` (déplacements payés et retours compris, même chiffre sur Activité et Livraison terminée), blocs « Mon argent » / « Argent de Hailand » avec jauge du plafond, reversements (règle d'accès `ledger_read` élargie à `courier_cash`, appliquée avec accord). |
| 2026-12-06 | §103.23 : lot L7 — SMS « Nouvelle mission » aux livreurs en service à moins de 20 km, 1 SMS / livreur / 10 min (migration appliquée avec accord). |
| 2026-12-06 | §103.24 : lot L8 — onglet Aide (Appeler / WhatsApp Hailand, questions par moment), `NEXT_PUBLIC_SUPPORT_WHATSAPP` sur Vercel Flotte, nettoyage de `Frame.tsx`, liste des essais sur vrais téléphones. |
| 2026-12-06 | §103.24 : écran Aide validé par le fondateur ; le numéro de support répond aux appels et à WhatsApp (bouton « Appeler » gardé). |
| 2026-12-06 | §103.25 : lot L9 — Missions devient l'accueil (carte plein écran, missions à glisser, « Tout voir »), onglet Activité et choix Liste / Carte supprimés, 4 onglets. |
| 2026-12-06 | §103.26 : laboratoire « Conakry vivante » (`/labo-carte`) — style Hailand à 4 ambiances, bâtiments 3D, circulation, motos et commandes simulées, pluie ; démonstration seulement. |
| 2026-12-06 | §103.27 : carte Hailand Nuit plus vivante — ciel étoilé en navigation, bâtiments en relief variés et fenêtres allumées, lueur et circulation sur les grands axes, rivage ; à valider. |
| 2026-12-08 | §106.2 : itinéraire exact publié par le livreur, suivi en temps réel (canal privé, position chaque seconde), heure d'arrivée sur le vrai trajet ; migration `2027-01-08_suivi_temps_reel.sql` appliquée (accord du fondateur). |
| 2026-12-08 | §106 : navigation et suivi synchronisés — flèche du livreur accrochée à l'itinéraire (détachée hors route et au bout du trajet), aperçu recalculé hors route, client : même itinéraire que le livreur recalculé dès qu'il s'en écarte, carte effacée quand la mission est rendue, positions toutes les 3 s. Aucune migration. |
| 2026-12-08 | §105.6 : `2027-01-07_console_partout.sql` appliquée (accord du fondateur) et vérifiée ; refonte R1–R6 prête pour la PR. |
| 2026-12-08 | §105.6 : lot R6 — santé du système (point de couleur dans l'en-tête), anomalies repérées, clôture de la journée, notes internes, accueil selon le rôle ; migration `2027-01-07_console_partout.sql` écrite et testée, **à appliquer avec l'accord du fondateur**. Refonte R1–R6 terminée côté code. |
| 2026-12-08 | §105.5 : lot R5 — Pilotage : « Direction » devient « Synthèse » et répond (phrase-verdict, généré − dépensé = résultat, objectif de rentabilité) ; phrase-réponse en tête de Ventes, Livraison, Clients et marketing, Prévisions. Aucune migration. |
| 2026-12-08 | §105.4 : lot R4 — espace Argent en 5 onglets (Position avec phrase-réponse et barre de trésorerie, À payer, Comptes, Dépenses, Rapprochements) ; `/comptabilite` renvoie vers Comptes ; nouveau langage visuel sur toute la Console. Aucune migration. |
| 2026-12-08 | §105.3 : lot R3 — Colis en direct (5 étapes, délais, retards), fiche colis (historique, personnes, annulation), page Livreurs refaite (jauge d'espèces) ; migration `2027-01-06_colis_direct.sql` appliquée (lecture seule, accord du fondateur). |
| 2026-12-08 | §105.2 : lot R2 — file unique « À traiter » (urgence, délai, « Je m'en occupe »), accueil « Aujourd'hui » refait, Console optimisée pour le téléphone (barre du bas, 27 pages vérifiées à 390 px) ; migration `2027-01-05_file_a_traiter.sql` appliquée (accord du fondateur). |
| 2026-12-08 | §105 : refonte de la Console validée par le fondateur (7 espaces, plan R1–R6) ; lot R1 — nouveau style, barre latérale qui se déplie au survol, onglets par espace, recherche Ctrl K. |
| 2026-12-08 | §104.22 / §104.27 : PR #144 fusionnée et les 4 applications en ligne ; `2026-12-30_versement_direct_ferme.sql` appliquée et vérifiée — versements et retraits ne s'enregistrent plus qu'après approbation du rôle finance. |
| 2026-12-08 | §104.27 : lot C8 bis — demandes de retrait des vendeurs et livreurs : préparées par l'équipe, approuvées par le rôle finance (migration appliquée ; fermeture du retrait direct avec celle d'après fusion). |
| 2026-12-09 | §108 : fiche du lieu — fiche de l'emplacement pour le livreur suivant (vue du ciel, façade, 3D, repère, étage et porte), relevé du lieu après la remise avec l'accord du client (type de lieu, pastilles sur la vue du ciel, cour proposée, portail, fiches adaptatives), fiche et plan dans HailandMap avec certification pré-remplie ; migration `2027-01-10_lieu_releve.sql` appliquée le 2026-12-09 (accord du fondateur). |
| 2026-12-09 | §109 : Flotte — bouton jour / nuit (carte Papier ou Nuit, choix gardé sur le téléphone) et bouton 3D / 2D hors navigation ; atelier des bâtiments (artefact) ouvert pour régler un témoin OSM et un témoin Hailand avant de généraliser. |
| 2026-12-09 | §110 : designs des bâtiments en production — 5 pour la ville, 4 pour Hailand, au choix du livreur dans Flotte ; étages, appartements (cloisons verticales) et appartement du client allumé ; chantier de navigation (bâtiments construits autour du livreur, aplatis au loin, animés bâtiment par bâtiment). |
| 2026-12-09 | §110.1 : suites — rang de la porte du client (Règle d'Or HailandCode, au-delà de 3 appartements par étage) dans le relevé ; appartement du client allumé aussi dans le suivi HailandX ; migration `2027-01-11_appartement.sql` appliquée (accord du fondateur) et vérifiée. |
| 2026-12-09 | §110 (réglage du fondateur) : chantier de navigation plus lent — contour 1 s, montée 2,6 s avec décalage entre voisins, redescente 1,8 s — et cercle resserré à 90 m (au lieu de 120). |
| 2026-12-09 | §111 : Flotte — photo prise dans l'application (appareil photo intégré) au lieu de l'appareil photo du téléphone, qui faisait recharger la page et perdre la photo ; photo et étapes de la remise gardées sur le téléphone jusqu'à la confirmation. |
| 2026-12-13 | §112 : Console → Argent → **Par mission** — pour chaque colis remis, part du vendeur, du livreur, de Hailand (commission + marge de livraison) et espèces à reverser, chacune « réglée », « en partie » ou « à régler » ; même bloc « Règlement » dans la fiche colis. Aucune migration. |
| 2026-12-13 | §113 : vérification automatique des encaissements Chap Chap Pay — opérations du compte comparées aux paiements HailandX, frais réels enregistrés, écarts dans Console → Argent → Rapprochements. Versements automatiques aux vendeurs et livreurs : impossibles avec la documentation reçue (le « règlement » ne va que vers le compte de Hailand ; l'API PUSH n'y est pas). Aucune migration. |
| 2026-12-13 | §114 : navigation Flotte plus fluide (plus de recalcul des routes tous les 8 m, ombres coupées en navigation, bâtiments du chantier mis en cache, animations allégées) et **vue immersive** près du sol (inclinaison 76°, zoom +2) par défaut, avec bouton pour revenir à la vue éloignée. Aucune migration. |
| 2026-12-14 | §115 : HailandShop — 61 produits China Mall (achat pour le compte du client) ajoutés : 35 au prix du rayon + 15 %, 26 sans prix (à 1 GNF, à fixer par le fondateur) ; tous **inactifs** en attendant le déploiement des photos (`apps/hailandx/public/catalogue/hailandshop/`). 4 rayons créés. Écriture en base faite avec l'accord du fondateur ; aucune migration. |
| 2026-12-14 | §116 : test complet du parcours client (plan §99) exécuté — 4 erreurs corrigées (impasse de paiement au-delà du plafond espèces quand le paiement en ligne n'est pas ouvert, « À payer au livreur » après la remise, livraison hors zone affichée avec un prix et un message caché, page « Commande introuvable » vide) ; gênes et besoins listés pour le fondateur. Aucune migration. |
| 2026-12-14 | §117 : correctif du chantier de navigation — depuis le §114, les bâtiments des tuiles chargées pendant le trajet n'étaient plus lus (horloge partagée avec le calcul du cercle) : ils restaient à plat dès que le livreur avançait. Horloge séparée, tests ajoutés. Aucune migration. |
| 2026-12-14 | §118 : sécurité des comptes — passage de session entre applications **supprimé** (un lien partagé ouvrait le compte de l'expéditeur sur un autre téléphone ; une session ouverte était remplacée sans prévenir). Applications : plus aucun code créé ni échangé. Migration `2026-12-14_passage_desactive.sql` **appliquée** et fonction `passage` **redéployée** (410), accord du fondateur. ECOSYSTEME_HAILAND révision 218. |
| 2026-12-15 | §119 : fiche produit du client réordonnée (un seul bloc livraison et garanties, « En bref » supprimé, un seul tableau « Détails », carte de la boutique, prix rappelé dans la barre d'achat) ; formulaire vendeur : les champs de la catégorie deviennent **facultatifs** (plus aucun blocage) ; nouvelle page de connexion Vendeur. Connexion client **inchangée** (choix du fondateur). Aucune migration. |
| 2026-12-15 | **Paiement en ligne ouvert à tous** (demande du fondateur) : `settings.payment_mode` `chapchappay_test` → `chapchappay` (mêmes clés de production ; avant, seule l'équipe voyait Orange Money). Journal : `parametre_modifie`. Lève le blocage d'une première commande au-delà du plafond des espèces (1 000 000 GNF) relevé au §116. ECOSYSTEME_HAILAND révision 220. |
| 2026-12-15 | À faire, noté au §14 d'ECOSYSTEME_HAILAND (révision 221) : sauvegarde de la base, remboursement automatique des paiements en ligne (aujourd'hui manuel), pages Conditions d'utilisation et Confidentialité (annoncées à la connexion mais absentes). |
| 2026-12-16 | §120 : niveaux d'adresse et photo de la façade — « Mes adresses » montre le niveau (Point GPS → Bâtiment trouvé → Certifiée) ; la photo du livreur s'affiche tout de suite (« En vérification ») ; à partir du niveau 2 le client ajoute ou remplace sa photo, ou signale celle du livreur ; le livreur en mission voit la photo du client. Migration `2027-01-12_facade_client.sql` (table `facades_client`) **appliquée en production le 2026-12-16** (accord du fondateur), vérifiée. BASE_DE_DONNEES révision 88, ECOSYSTEME_HAILAND révision 223. |
| 2026-12-16 | §120 : migration `2027-01-12_facade_client.sql` **appliquée en production** (accord du fondateur), vérifiée. BASE_DE_DONNEES révision 89, ECOSYSTEME_HAILAND révision 224. |
| 2026-12-16 | §121 : **paiement en espèces jamais bloquant** (demande du fondateur) — plus de plafond de 1 000 000 GNF pour une première commande, plus de coupure automatique après refus ou litiges (signalés « à surveiller » dans la Console) ; seule une coupure décidée par l'équipe reste possible. Migration `2027-01-13_especes_jamais_bloquant.sql` appliquée en production, vérifiée (16 comptes sur 16). ECOSYSTEME_HAILAND révision 225. |
| 2026-12-16 | §122 : adresse de la boutique comme celle du client — HailandX Vendeur → Réglages montre la façade, la vue du ciel, le bâtiment 3D et le niveau, et le vendeur ajoute la photo de sa façade ; le livreur photographie la façade de la boutique au retrait et voit la fiche de la boutique. Cartes d'adresse déplacées dans le kit. Migration `2027-01-14_facade_boutique.sql` **appliquée en production le 2026-12-16** (accord du fondateur), vérifiée. BASE_DE_DONNEES révision 90, ECOSYSTEME_HAILAND révision 226. |
| 2026-12-16 | §122 : migration `2027-01-14_facade_boutique.sql` **appliquée en production** (accord du fondateur), vérifiée. BASE_DE_DONNEES révision 91, ECOSYSTEME_HAILAND révision 227. |
| 2026-12-19 | §123 : **HailandMap → Revue → Façades** (maquette validée) — vérifier les photos de façade (accepter, rejeter avec motif) et trancher les signalements (retirer ou remettre la photo) ; migration `2027-01-15_revue_facades.sql` (colonne `facades_client.note`, `fn_facades_revue`, `fn_facade_signalement_decider`, `fn_facade_client_decider` avec motif), ⏳ à appliquer. BASE_DE_DONNEES révision 92, ECOSYSTEME_HAILAND révision 228. |
| 2026-12-19 | §123 : migration `2027-01-15_revue_facades.sql` **appliquée en production** (accord du fondateur), vérifiée. BASE_DE_DONNEES révision 93, ECOSYSTEME_HAILAND révision 229. |
| 2026-12-08 | §107 : cartes Hailand — « Nuit » refaite (anthracite, fil de fer), « Papier » (jour), projecteur de navigation, curseur citron debout, bande de lumière ; bâtiments enregistrés en 3D (verre, un trait par étage, étiquette) dans Flotte, le suivi du client, la Console et 3ᵉ vue « Bâtiment 3D » des adresses ; migration `2027-01-09_batiments_3d.sql` (lectures seulement) appliquée le 2026-12-09 (accord du fondateur). |
| 2026-12-08 | §104.26 : lot S1 — droits `TRUNCATE`, `TRIGGER`, `REFERENCES` retirés aux visiteurs et aux comptes connectés sur toutes les tables (29 tables pouvaient être vidées), privilèges par défaut corrigés (migration appliquée et vérifiée). |
| 2026-12-08 | §104.25 : lots DK2 et DK3 — HailandMap Revue → Chemins (affiner, certifier, rejeter, bord de route) ; chemin certifié en pointillé jusqu'à la porte dans Flotte et le suivi HailandX ; `fn_chemins`, `fn_chemin_decider`, `fn_chemin_porte`, colonnes `points_certifies`, `longueur_certifiee_m` (migration appliquée). |
| 2026-12-08 | §104.24 : lots C11 et C12 (Console) — carte en direct (livreurs, colis en cours, boutiques, domiciles sur demande et notés au journal) et historique des trajets (un livreur, un jour, rejeu, missions) ; `fn_console_carte`, `fn_console_carte_domiciles`, `fn_console_trajet` (migration appliquée) ; `mapbox-gl` dans la Console. |
| 2026-12-07 | §104.23 : lot C10 (Console) — Dossiers : recherche d'un acteur et dossier complet (adresses, commandes, boutiques, missions, argent, litiges, incidents, avis, journal), chaque ouverture notée au journal ; `fn_console_dossier`, `fn_console_acteurs` (migration appliquée). |
| 2026-12-07 | §104.22 : lot C8 (Console) — versement préparé par l'équipe et approuvé par le rôle finance, page Contrôle et rapports (vérifications, 12 rapports mensuels, réglages modifiés, équipe), menu en 6 pôles ; table `versements_a_approuver` (migration appliquée ; fermeture de l'appel direct après fusion). |
| 2026-12-07 | §104.21 : lot C9 (Console) — page Prévisions : seuil de rentabilité, simulations à 10 / 100 / 500 / 1 000 colis par jour, hypothèses préremplies et modifiables, réserve de sécurité. Aucune migration. |
| 2026-12-07 | §104.20 : lots C5–C7 (Console) — pôles Commerce (boutiques, produits, catégories), Flotte et logistique (livreurs, rentabilité par quartier), Croissance (CAC, LTV, sources) ; `fn_console_commerce`, `fn_console_logistique`, `fn_console_croissance` (migration appliquée). |
| 2026-12-07 | §104.19 : lot C4 (Console) — page Direction : les 5 questions, les 12 indicateurs, 5 périodes comparées à la précédente, détail de chaque chiffre, alertes ; `fn_console_direction`, `fn_console_detail` (migration appliquée). |
| 2026-12-07 | §104.18 : lot V5 (Vendeur) — boutique prévenue quand un livreur accepte (« Un livreur arrive ») et retire le colis (migration appliquée) ; même règle d'actualisation sur tous les écrans (retour sur l'écran, réseau, 15 s, rien écran caché) ; pastille limitée aux colis réellement à préparer. Chantier Vendeur V1–V5 fait. |
| 2026-12-07 | §104.17 : lot V4 (Vendeur) — « Où j'en suis » dans l'ouverture (ce qui bloque, à faire, côté Hailand), onglet Boutique en 4 groupes avec Argent, relevé de l'argent sur 7/30/90 jours avec la règle des 48 h, qualité de service dans les statistiques. |
| 2026-12-07 | §104.16 : lot V3 (Vendeur) — publier / modifier un produit en une seule opération (`fn_produit_publier`, `fn_produit_modifier`, migration appliquée), états en stock / stock faible / rupture / masqué avec filtres, alerte « presque épuisés » sur l'accueil, bilan détaillé des modifications groupées. |
| 2026-12-07 | §104.15 : lot V2 (Vendeur) — accueil en 5 blocs avec « À traiter maintenant » (commandes bloquées séparées), « En livraison » dès que le colis est prêt, commandes triées par urgence avec les bloquées à part et l'heure de réception, recherche dans tout l'historique, suivi en 8 étapes dans la fiche. |
| 2026-12-07 | §104.14 : lot C3 — rôle finance (fondateur et associé), Console → Comptabilité (trésorerie réelle, argent des autres, argent libre, réserve cible ; comptes, mouvements, virements ; dépenses et investissements ; rapprochements avec les prestataires) ; migration appliquée. |
| 2026-12-07 | §104.13 : lots T1 et DK1 — trajets des livreurs pendant le service (`trajets_points`, `fn_trajet_points`) et chemin du dernier kilomètre à chaque remise (`chemins_dernier_km`, `fn_dernier_km`) ; migration appliquée ; Aide de Flotte ; S1 : droits `TRUNCATE` à retirer sur 38 tables. |
| 2026-12-07 | §104.12 : lot C2 — commission et marge de livraison séparées au grand livre, frais de paiement enregistrés en charge de Hailand, `fn_console_chiffres` / `fn_console_soldes`, Vue d'ensemble et Argent de la Console lus dans le grand livre ; migration `2026-12-22_chiffres_justes.sql` ✅ appliquée en production. |
| 2026-12-07 | §104.11 : lot V1 (Vendeur) — erreurs et coupures jamais affichées comme vide ou zéro (boutique, commandes, fiche, tableau de bord, solde, produits, argent), bandeau « pas à jour » + Réessayer ; lecture commune `@hailandx/kit/lecture` partagée avec Flotte. Règle H4 gardée ; migrations du plan autorisées par le fondateur. |
| 2026-12-07 | §104.10 : rapport C1 (audit du grand livre, lecture seule) — répartition équilibrée et écritures inverses ✅ ; commission et part de livraison mélangées dès l'écriture, frais de paiement jamais enregistrés (≈ 26 % du gain de Hailand sur une commande en ligne), Vue d'ensemble estimée ❌ ; trésorerie, dépenses, rapprochement, dû aux clients manquants. |
| 2026-12-07 | §104.9 : décisions de la Phase 0 (commission provisoire puis par catégorie, livreur 90 %, zone et frais de paiement à étudier, réserve 3 mois, rôle « finance » au fondateur et à l'associé) ; `ECONOMIE_HAILAND.md` révision 2. |
| 2026-12-07 | §104 : plan de travail validé — Économie (`ECONOMIE_HAILAND.md`, Phase 0), Console « centre de commandement » (C1–C12 : chiffres justes, dépenses, trésorerie, 6 pôles, dossier de chaque acteur, carte en direct, historique des trajets), HailandX Vendeur (V1–V7), trajets et dernier kilomètre (T1, DK1–DK3), sécurité (S1) ; ordre de travail et décisions du fondateur (trajets gardés pour toujours, domiciles visibles par les opérateurs). |
| 2026-12-07 | §103.28 : nettoyage de toute l'activité de test (commandes, colis, paiements, écritures, notifications, litiges, avis) avec copie de secours `sauvegarde_20261206`, stock rendu, portefeuilles et espèces à zéro (accord du fondateur). |
| 2026-12-06 | §103.26 et §103.27 abandonnés : le fondateur garde la carte Hailand Nuit actuelle ; laboratoire et modifications du style retirés de la branche (jamais en production). |
| 2026-12-03 | §94 correctif : les codes d'accès des fondateurs sont les codes fixes de Supabase (numéros d'essai), plus des mots de passe ; l'écran fondateur les vérifie comme tels (HailandX, Vendeur, Flotte, Console, HailandMap). |
| 2026-12-03 | §96 : l'étape « Votre numéro » a sa propre page entre le panier et la livraison, pour un nouveau client seulement (4 étapes) ; un client connu garde 3 étapes. |
| 2026-12-03 | §94 phase 4 : ménage du code — anciens écrans et règles de mot de passe supprimés du kit, « E-mail (facultatif) » seul dans la sécurité du compte ; rien ne change pour les utilisateurs. |
| 2026-12-03 | §95 : anti-fraude étape 4 — remboursement après retour du produit (Console, Flotte, Vendeur, HailandX), historique du client et page Clients (Console), paiement à la livraison selon l'historique et plafond du premier achat. Migration `2026-12-18_anti_fraude.sql` appliquée (accord du fondateur). |
| 2026-12-03 | §94 : SMS « Nouvelle connexion » (vendeurs, livreurs, équipe, sur un téléphone nouveau) et Journal des connexions de l'équipe ; migration `2026-12-17_nouvelle_connexion.sql` appliquée (accord du fondateur). |
| 2026-12-03 | §94 : HailandMap reconnaît aussi les fondateurs (accueil à leur prénom, code d'accès, sans SMS) ; NavigationX mis à l'écart pour le moment (décision du fondateur). |
| 2026-12-02 | §94 réécrit : **plan de référence des comptes** (phases 0 à 4, 3 décisions), noté en entier à la demande du fondateur ; secours Twilio reporté. |

## 14. Phase 1 — état (2026-10-13) ✅ squelette, ✅ migration appliquée à la base de production

**Fait dans ce dépôt** (tests : `npm test` — 96 vérifications ; `npm run lint` ; `npm run build`) :
- **Monorepo** (npm workspaces) : `apps/hailandx` (Next.js 16, React 19, Tailwind 4), `apps/flotte`, `packages/ui` (système de design des maquettes), `packages/commerce` (règles métier), `packages/scorpion` (modules purs repris de NavigationX).
- **HailandX** : accueil « la rue » (fil à un échantillon par boutique et par catégorie, avec rotation), **page d'un produit** (`/p/<produit>`) et **boutique** (`/b/<boutique>`) rendues côté serveur, avec **aperçu riche** (titre, prix, boutique) pour WhatsApp, TikTok et Facebook ✅ vérifié dans le HTML ; manifeste d'application installable. ⚠️ Pas encore d'image d'aperçu (il faudra les vraies photos). Données **d'exemple** (fictives) tant que la base de commerce n'existe pas.
- **Flotte** : écran des missions (thème sombre) avec gains calculés par la règle de frais, niveau d'adresse et précision à la porte.
- **`packages/commerce`** (26 tests) : montants en GNF ; frais de livraison (base 6 000 + 2 100 GNF/km, arrondi à 500, minimum 8 000 — ⚠️ valeurs provisoires) ; cycle de vie d'un colis (8 états, désistement possible) ; code de remise à 4 chiffres avec verrouillage après 5 échecs ; lecture d'un QR de colis ; contrôle de proximité ; **indice de confiance** (35 % avis vérifiés, 30 % fiabilité, 15 % expérience, 10 % qualité, 10 % prix, lissage tant que les avis sont peu nombreux) et badges ; fil « la rue » ; classement des offres ; règles « vendeur niveau 3 » et « acheteur niveau 1 minimum ».
- **`packages/scorpion`** (42 tests) : `gpsAcquisition`, `buildingDetection`, `levels`, `geoDiagnostic` repris **sans changement de logique** de NavigationX. Restent à extraire : `ownBuilding`, `certifiedBuildings`, `osmDetection`, écrans d'enregistrement (§6). ⚠️ Tant que NavigationX garde sa copie, toute correction se fait des deux côtés.
- **Migration SQL de commerce** : `supabase/migrations/2026-10-12_hailandx_commerce.sql` — **APPLIQUÉE à la production le 2026-10-13** (accord explicite du fondateur ; nouvelles tables seulement, aucune table existante modifiée ; vérifié en base : 14 tables avec sécurité par ligne, 22 règles, 14 fonctions, clé de signature des QR générée en base, `anon` sans droit de commander, `authenticated` sans écriture directe sur les commandes ni lecture du code de remise). Une première tentative a été annulée en bloc (pgcrypto vit dans le schéma `extensions` sur Supabase) : correctif dans le chemin de recherche des fonctions de signature ; puis une seconde migration retire les droits d'appel API des trois fonctions de déclencheur. Auparavant : , testée sur un Postgres local embarqué (`supabase/tests/commerce.test.ts`, **28 scénarios**) : boutique (niveau 3 requis pour vendre), catalogue et offres, commande à plusieurs boutiques (un colis par boutique, frais selon la distance, stock décompté, espèces à encaisser), préparation, QR signé, livreur (candidature, validation, mission verrouillée, plafond d'espèces, retrait), remise (scan de l'acheteur ou code, proximité, verrouillage), avis réservés aux remises confirmées, droits de lecture (un acheteur ne voit que ses commandes ; le code de remise n'est lisible que par lui). Le banc d'essai a **trouvé et fait corriger 5 défauts** avant toute exécution réelle.
- **Écarts avec le §8** (proposition initiale) : pas de tables `carts`/`cart_items` (le panier reste dans le navigateur jusqu'à la commande) ; **`deliveries` n'est pas modifiée** (ancienne table, 1 ligne de test, identifiants en texte) : les missions de la Flotte vivent dans `parcels` ; `payments`, `payouts`, `cash_settlements` et `disputes` viendront avec les phases 4 et 6 (le solde d'espèces du livreur est déjà suivi dans `couriers`).

**Ce qui attend le fondateur** (le reste n'est fait qu'avec son accord) :
1. ✅ FAIT le 2026-10-13 — **Appliquer la migration** à la base de production (accord explicite pour cette opération ; la base n'a aucune sauvegarde : je propose un export des tables concernées avant, comme pour les migrations précédentes — la migration ne modifie aucune table existante).
2. **Choisir le fournisseur de SMS** après devis (§7 bis).
3. **Créer le projet Vercel** de HailandX (et de la Flotte) et choisir le domaine (§11, `hx.gn` à vérifier).
4. Valider les **tarifs de livraison** provisoires (base 6 000, 2 100 GNF/km, arrondi 500, minimum 8 000), le **plafond d'espèces** par livreur (500 000 GNF) et la **distance de remise** (150 m).

**Prochaines étapes de code** (après accord) : connexion par téléphone et lecture réelle des boutiques et produits ; Scorpion dans HailandX (adresse à la commande) ; espace vendeur (phase 2).

---

## 15. Phase 2 — état (2026-10-13) ✅ code, ⚠️ connexion réelle à tester avec un vrai SMS

**Fait** (`npm test` : 100 vérifications ; `npm run lint` ; `npm run build`) :
- **Lecture réelle de la vitrine** (`apps/hailandx/src/lib/catalog.ts`) : boutiques **ouvertes** et offres actives lues dans la base avec la clé publique (visiteur) ; si aucune boutique n'est ouverte ou si la base est injoignable, **repli sur les boutiques d'exemple** (mention affichée). Pages d'accueil, boutique (`/b/<slug>`) et produit (`/p/<slug>`) rendues côté serveur, rafraîchies toutes les 60 s ; l'aperçu riche reste servi par le serveur.
- **Connexion par téléphone** (`/connexion`) : numéro guinéen (+224, normalisé et testé) → code à 6 chiffres (`signInWithOtp` / `verifyOtp`) ; session conservée dans le navigateur. Même compte que NavigationX et HailandMap. ⚠️ L'envoi réel du SMS dépend du fournisseur (§7 bis) ; les numéros de test configurés dans Supabase fonctionnent sans SMS.
- **Espace vendeur** (`/vendeur`) : créer sa boutique (nom → lien lisible, catégorie, adresse parmi ses adresses Scorpion), rattacher une adresse, ajouter un produit (fiche + offre + stock), copier le lien ou le partager sur WhatsApp, bouton « Ouvrir la vente » **seulement quand l'adresse est de niveau 3** (la règle est aussi appliquée par la base).
- **Catégories de départ** (10) créées en production (`supabase/migrations/2026-10-13_hailandx_categories.sql`, ajout seulement, accord du fondateur).
- **Vérifié sur la vraie base, sans rien laisser** (transaction annulée) : un compte connecté crée sa boutique (devenue membre propriétaire), un produit, une offre et une variante ; l'ouverture de la vente et le changement de statut sont refusés sans niveau 3 ; l'écriture directe d'une commande est refusée. Base laissée à 0 boutique et 0 produit.
- Écran téléphone (390 px) : accueil, invite de connexion du vendeur, validation du numéro ; aucun défilement horizontal, aucune erreur.

**Pas encore fait (phase 2 suite)** : photos des produits (stockage d'images), modification et suppression de produits, extraction de l'enregistrement d'adresse de NavigationX dans `packages/scorpion` (aujourd'hui l'adresse se crée dans NavigationX), liens suivis (`share_links`, clics par source), certification prioritaire demandée depuis l'espace vendeur.

## 16. Photos et phase 3 (acheteur) — état (2026-10-13) ✅ code et base, ⚠️ pas encore testé avec un vrai compte

**Photos** : bucket public `hx-media` (3 Mo, JPEG/PNG/WebP), écriture seulement dans le dossier de son propre compte (`<compte>/…`, vérifié en base : dossier d'un autre refusé). Le navigateur **réduit la photo** avant l'envoi (côté le plus long ≤ 1 280 px, JPEG 0,8) pour la 3G. Envoi depuis l'espace vendeur ; affichage sur l'accueil, la boutique et la fiche ; la photo sert aussi d'**aperçu riche** (`og:image`) quand elle existe. Migration `2026-10-13_hailandx_media_bucket.sql` (appliquée).

**Acheteur (phase 3)** :
- **Panier** (`/panier`, conservé dans le navigateur) multi-vendeurs : un bloc par boutique = un colis ; quantités ; sous-total.
- **Commande** (`/commande`) : connexion, adresse de livraison parmi ses adresses (niveau 1 au minimum), téléphone prérempli, paiement **espèces à la livraison** (Orange Money « bientôt »). Le serveur (`fn_place_order`) recalcule prix, stock et frais de livraison.
- **Suivi** (`/commandes`, `/commandes/<id>`) : un bloc par colis, étapes Confirmée → Prête → En route → Remise (rafraîchi toutes les 10 s), **code de remise à 4 chiffres** visible seulement une fois le livreur attribué, annulation avant préparation, **avis vérifié** après la remise.
- Fiche produit : barre « Ajouter / Acheter » (inactive sur les produits d'exemple, « Rupture de stock » si plus de stock).

**Vendeur** : `/vendeur/commandes` — commandes à préparer, « Colis prêt » (propose la mission aux livreurs), **QR signé du colis** à faire scanner au retrait, refus / annulation.

**Base** : quatre migrations appliquées le 2026-10-13 en plus de la phase 1 (accord du fondateur) : catégories, bucket d'images, **téléphone de l'acheteur masqué** (plus lisible ni par le vendeur ni par le livreur ; il sera donné au livreur pendant sa mission par une fonction, phase 4), **vitrine lisible par les visiteurs**.
- ⚠️ **Défaut trouvé en rejouant le flux sur la vraie base** : les règles de lecture appelaient `is_admin()`, dont l'exécution est retirée aux visiteurs (durcissement du 2026-10-05) ; un visiteur ne voyait donc aucune boutique et le site retombait sur les exemples. Corrigé (règles séparées pour les visiteurs) et couvert par un test (le banc reproduit désormais ce retrait de droit).

**Vérifié** : `npm test` 101 vérifications (dont 29 scénarios SQL) ; parcours complet rejoué sur la vraie base **en transaction annulée** (niveau 3 du vendeur, boutique ouverte, visible d'un visiteur, commande avec frais 13 000 GNF, stock 5 → 3, colis prêt, QR de 103 caractères, annulation, stock remis à 5) — base laissée à 0 boutique / 0 commande ; 17 contrôles sur écran de téléphone (390 px) avec **session et serveur simulés** (aucun identifiant utilisé) : panier, commande, suivi, code, avis, commandes vendeur, QR ; aucun défilement horizontal.

**Pas encore fait** : indice de confiance mis à jour par les avis (`shop_scores` n'est pas encore recalculé : phase 5), photos des boutiques (logo, bandeau), modification de produit, scan du QR par l'acheteur et par le livreur (phase 4, application Flotte), suivi des clics des liens (`share_links`), Orange Money (phase 6).

## 17. Compléments vendeur et phase 4 (Flotte) — état (2026-10-13) ✅ code et base, ✅ parcours réel vérifié

**Vendeur** : logo et bandeau de la boutique (affichés sur l'accueil, la boutique et la fiche) ; **modifier un produit** (prix, stock, visible / masqué, nouvelle photo) ; **liens suivis** `/s/<code>` par réseau (TikTok, WhatsApp, Facebook, autre), page visée (boutique ou produit), **compteur de clics**, **source conservée jusqu'à la commande** (`orders.source`).
**Indice de confiance** calculé par la base (`fn_refresh_shop_score`, mêmes pondérations que `packages/commerce/src/trust.ts` : avis 35 · fiabilité 30 · expérience 15 · qualité 10 · prix 10) et recalculé à chaque avis, remise, litige, annulation, création de boutique ou changement d'offre. Fiabilité = (remises + 3,5) / (remises + problèmes + 5) (a priori de 0,7 pesant 5 commandes) ; problèmes = litiges et annulations faites par la boutique. Un test compare le résultat SQL au code partagé. La vitrine affiche l'indice de la base.
**Application Flotte** (`apps/flotte`) : connexion par téléphone ; **candidature** (nom, véhicule) ; dossier « en cours de validation » ; **disponibilité** ; position envoyée toutes les 20 s ; **missions proches** (rayon de 8 km autour du vendeur, gain, distance, espèces à encaisser) ; acceptation (un seul livreur obtient la mission) ; **retrait : scan du QR du colis** (caméra arrière, lecture continue ; repli par saisie du code) ; **remise : code à 4 chiffres** de l'acheteur, 5 essais, position contrôlée par le serveur ; solde d'espèces et plafond ; livraisons faites et frais cumulés. Le **téléphone et le point exact de l'acheteur** ne sortent que par `fn_mission_info`, pour le livreur attribué, tant que le colis n'est pas remis.
**Acheteur** : sur le suivi, bouton « Livreur arrivé : scanner le colis » (confirmation de la remise par scan du QR).
**Console équipe** (`/admin`, administrateurs) : valider ou suspendre un livreur, enregistrer un reversement d'espèces (`fn_courier_cash_settle`), suspendre ou réactiver une boutique.
**Base** : migrations `2026-10-13_hailandx_phase4.sql` (indice, `fn_mission_info`, règlement des espèces), `…_liens_suivis.sql` (`fn_open_share_link`), `…_score_init.sql` (indice d'une boutique neuve), toutes appliquées en production.

**Vérifié** : `npm test` 104 vérifications (32 scénarios SQL) ; **parcours réel de bout en bout sur la vraie base avec le numéro de test du fondateur** (identifiants uniquement dans le terminal, jamais écrits) : connexion, boutique de niveau 3 ouverte, logo, bandeau et photos réels dans le stockage, modification de produit, lien TikTok suivi (clic compté, source mémorisée), visiteur voyant la vraie boutique, commande, colis prêt, QR signé, livreur (candidature → validation par SQL → disponible → mission → QR falsifié refusé → QR valide → mauvais code refusé, 4 essais restants → bon code → remise → espèces), avis vérifié, indice recalculé (61), console équipe. 0 erreur de page.
- ⚠️ **Piège du bac à sable** : dans ce bac à sable le proxy remplace le jeton de l'utilisateur par une clé de service pour les requêtes du **navigateur** (droits et sécurité par ligne non testés, `auth.uid()` vide) ; les tests réels font passer les requêtes Supabase par Node (jeton conservé). Voir `CLAUDE.md`.
- ✅ Données de test de la phase 4 nettoyées (par le fondateur, avec `supabase/tests/nettoyage-test.sql`).

**Pas encore fait** : modification du nom ou du lien d'une boutique, suppression d'un produit déjà commandé (on le masque), guidage cartographique dans l'application (aujourd'hui : lien vers l'application de cartes), notifications (SMS / WhatsApp : fournisseur à choisir), paiement Orange Money (phase 6), tarifs et plafond à valider par le fondateur, hébergement (Vercel) et domaine.

## 18. Phase 5 — confiance, classement, litiges, console équipe — état (2026-10-14) ✅ code et base, ✅ parcours réel vérifié

**Plusieurs vendeurs, même produit** : un vendeur qui tape le nom d'un produit voit « Ce produit est déjà vendu ? » et **ajoute son offre à la fiche existante** (une seule offre par produit et par boutique) ; la fiche produit affiche **« Proposé par N vendeurs »**, l'**offre recommandée** (confiance 60 % · prix 25 % · délai 15 %, `rankOffers`) et la liste des autres offres ; un lien reçu (`?b=<boutique>`) ouvre l'offre de ce vendeur.
**Recherche** (`/recherche`) : produits (nom, catégorie, boutique) et boutiques (nom, présentation), sans tenir compte des accents ni des majuscules ; **catégories de l'accueil fonctionnelles** (`/?cat=`). La vitrine est lue avec un cache de 30 s.
**Litiges** : l'acheteur signale un problème (non reçu, abîmé, différent, autre) sur un colis **en route ou remis depuis moins de 72 h** (une fois par colis) ; le colis passe en « litige » ; **l'équipe tranche** (`fn_resolve_dispute`) : en faveur de l'acheteur (colis annulé, remboursement à organiser par l'équipe) ou du vendeur (remise confirmée) ; la décision est visible par l'acheteur ; un litige tranché contre le vendeur **pèse sur sa fiabilité** donc sur son indice. Table `disputes` (lecture : acheteur, vendeur du colis, livreur, équipe ; aucune écriture directe). Migration `2026-10-14_hailandx_litiges.sql` appliquée.
**Console équipe** (`/admin`) : chiffres clés (boutiques ouvertes, commandes, colis remis, livreurs validés, ventes livrées), **litiges ouverts** avec décision en deux boutons, livreurs, reversements d'espèces, boutiques.

**Vérifié** : `npm test` 108 vérifications (36 scénarios SQL dont 4 sur les litiges) ; **parcours réel sur la vraie base avec le numéro de test du fondateur** : recherche (casse, accents, aucun résultat), fiche à 2 vendeurs (recommandée, passage à l'autre offre), filtre de catégorie, signalement d'un problème, décision de l'équipe visible par l'acheteur, proposition de la fiche existante au vendeur, refus d'une seconde offre du même vendeur. Défauts trouvés et corrigés pendant ces essais : chiffres clés vides (une requête `select *` touchait une colonne non lisible), décision invisible après annulation du colis.
- ⚠️ Les `DELETE` et `DROP` ne s'exécutent pas depuis le connecteur Supabase du bac à sable (« timed out » après 60 s, rien n'est supprimé). **Données de test à supprimer par le fondateur** avec `supabase/tests/nettoyage-test.sql` (éditeur SQL de Supabase) : 2 boutiques « Test Claude », 1 commande, 1 litige, 1 livreur de test, 1 fiche produit, l'adresse `TESTX-VENDEUR`. Les images de test ont été supprimées par l'API Storage.
- ⚠️ La limite d'envoi de codes SMS de Supabase empêche plusieurs connexions rapprochées avec le même numéro (les tests se connectent une fois par navigateur).

**Pas encore fait** : modération des avis, remboursement automatique (dépend du paiement numérique, phase 6), historique complet d'un litige (messages), tableau de bord par période, classement des boutiques par catégorie, notifications.

## 19. Phase 6 — paiement numérique : séquestre, règlement, remboursements — état (2026-10-15) ✅ comptabilité et écrans, ⚠️ Orange Money réel NON branché

**Ce qui est décidé et testé par la base** (migrations `2026-10-15_hailandx_paiement.sql` et `…_remboursements.sql`, appliquées en production avec l'accord du fondateur) :
- **Séquestre** : une commande payée par Orange Money ne se prépare pas tant que l'argent n'est pas bloqué (`fn_parcel_ready` refuse) ; `fn_payment_confirm` (réservé à la **clé de service** du serveur de paiement ou à l'**équipe**) vérifie le montant exact, bloque l'argent et ne s'applique qu'une fois.
- **Règlement à la remise** (trigger sur le statut du colis, une seule fois par colis) : le vendeur reçoit les articles **moins la commission**, le livreur sa part des frais de livraison, la plateforme le reste ; l'argent sort du séquestre. Même règlement pour un colis payé en espèces (le livreur garde son solde d'espèces à reverser, `cash_balance_gnf`).
- **Remboursements** : colis payé d'avance annulé avant livraison → l'argent sort du séquestre et revient à l'acheteur ; litige tranché pour l'acheteur après règlement → la part du vendeur et la commission sont reprises et l'acheteur est remboursé des articles (les frais de livraison, déjà dus au livreur, ne sont pas remboursés — ⚠️ à valider).
- **Grand livre** (`ledger_entries`) : chaque mouvement est une ligne ; chacun lit les siens (vendeur, livreur, acheteur), l'équipe lit tout ; aucune écriture directe. **Reversements** : `fn_shop_payout` (l'équipe enregistre ce qui a été versé au vendeur, dans la limite de son solde), `fn_refund_paid` (remboursement versé à l'acheteur), `fn_refunds_due` (liste avec téléphone, équipe seulement).
- **Taux provisoires, modifiables par l'équipe** (table `settings`) : commission **8 %** sur les articles, **80 %** des frais de livraison au livreur. ⚠️ **À valider par le fondateur.**
- Mode de paiement (`settings.payment_mode`) : **`simulation`** (par défaut : Orange Money réservé à l'équipe, bouton « Simuler le paiement ») ou **`orange_money`** (public). Ne passer en `orange_money` qu'une fois le compte marchand ouvert.

**Écrans** : choix « Orange Money » à la commande (grisé « bientôt » pour le public tant que le mode est `simulation`) ; suivi de commande avec « Paiement en attente / bloqué / versé / remboursé » ; vendeur : « en attente du paiement » puis « payé, argent bloqué », **Mon solde** (`/vendeur/solde`) ; console équipe : « À verser aux vendeurs », « Remboursements à effectuer », taux et mode de paiement.

**Vérifié** : `npm test` : 123 vérifications (dont 14 scénarios de paiement SQL, 2 sur la signature de notification) ; **parcours réel sur la vraie base avec le numéro de test du fondateur** (compte administrateur, mode simulation) : commande Orange Money → « paiement en attente » → le vendeur ne peut pas préparer (refus du serveur) → paiement simulé → argent bloqué → colis prêt ; deuxième commande payée puis annulée → remboursement dû ; colis remis → règlement (séquestre à 0, vendeur 110 400 = 120 000 − 8 %, livreur 41 600 = 80 % de 52 000, plateforme 20 000, vérifiés dans le grand livre) ; solde vendeur affiché ; console équipe : versement au vendeur et remboursement enregistrés, solde remis à 0. 0 erreur de page. ⚠️ Le vrai paiement Orange Money n'a PAS été essayé (compte marchand inexistant).

**Notification de paiement** : route `/api/paiement/orange/notify` (signature HMAC-SHA256 vérifiée en temps constant, montant et commande contrôlés par la base, avis rejoué toléré). **Inactive (503) tant que `OM_WEBHOOK_SECRET` et `SUPABASE_SERVICE_ROLE_KEY` ne sont pas configurés côté serveur** (Vercel, jamais dans le dépôt). Le format exact de la notification et l'appel de création de paiement dépendent du contrat Orange : `apps/hailandx/src/lib/orange.ts` les centralise.

**Ce que le fondateur doit obtenir d'Orange Money Guinée** (⚠️ non vérifié pour la Guinée : voir le portail développeur Orange, produit « Orange Money Web Payment », et l'équipe entreprises d'Orange Guinée) : un **compte marchand** (processus d'agrément, pièces de la société), l'accès **API** (identifiants de test puis de production, URL de notification, secret de signature), les **frais** par transaction, les règles de **remboursement** et de **reversement** aux vendeurs, la fenêtre de **règlement** vers le compte de la plateforme. Prévoir aussi une **validation juridique** (monnaie électronique, séquestre pour compte de tiers, conditions générales, fiscalité de la commission).

**Pas encore fait** : appel de création de paiement chez Orange et page de retour (dépendent du contrat), versement automatique aux vendeurs et aux livreurs (aujourd'hui l'équipe verse puis enregistre), rapprochement bancaire, facture / reçu, paiement échoué ou expiré (annulation automatique après délai).

## 26. Interface v2 : navigation, « Ma boutique » et « Compte » (2026-10-14) ✅ code, tests et vérification dans le navigateur (base simulée) ; ⚠️ à essayer en ligne par le fondateur

Retour du fondateur après essai : l'espace vendeur était « une longue page en désordre », l'onglet « Chercher » faisait doublon avec la recherche de l'accueil, « Mon compte » mélangeait tout. Proposition dessinée dans l'artefact des maquettes (page « Proposition v2 — Vendre et Compte », 14 écrans et un plan), **validée telle quelle** le 2026-10-14, puis codée.

- **Barre du bas (4 onglets)** : Accueil · Commandes · **Vendre** (devient **Ma boutique** quand la vente est ouverte) · Compte. Pastilles : colis en cours (acheteur), colis à préparer (vendeur). Masquée sur les écrans plein écran (fiche produit, commande, éditeur de produit, suppression du compte, étiquette).
- **Accueil** : cloche et panier (avec nombre d'articles) en haut, « Livrer à » en une ligne, barre de recherche. L'onglet « Chercher » disparaît : la barre ouvre l'écran de recherche (`/recherche`, rattaché à l'onglet Accueil) avec « Annuler », recherches récentes (dans le navigateur), catégories à parcourir, filtres en puces (prix croissant, livré en moins d'1 h, certifié et fiable) et « Plus de filtres ».
- **Commandes** (acheteur, `/commandes`) : « En cours » (étape du colis le moins avancé, **code de remise** en grand, « Suivre ») et « Terminées » (« Donner mon avis » si un colis remis n'a pas d'avis, « Racheter »). Les boutiques suivies passent dans **Favoris**.
- **Vendre** : sans boutique, écran de découverte (trois étapes). **Ouvrir ma boutique** (`/vendeur/ouvrir`, et `/vendeur` tant que la vente n'est pas ouverte) : un seul écran en trois étapes, seule l'étape en cours ouverte, les étapes faites repliées avec « Modifier », les suivantes verrouillées : 1. adresse (NavigationX ou carte) ; 2. boutique (nom, catégorie, adresse si plusieurs, logo facultatif) ; 3. certification (demande prioritaire → suivi « Visite de l'agent » → « Adresse certifiée » → **Ouvrir la vente**). **Aucun produit** à ce stade (règle déjà imposée par la base, §25).
- **Ma boutique** (`/vendeur`, vente ouverte) — tableau de bord court : ventes (aujourd'hui / 7 jours / 30 jours, tendance, 7 barres), **À faire maintenant** (colis à préparer et attente du plus ancien, problèmes signalés, nouveaux avis, ruptures de stock, premier produit), « Hailand vous doit », indice de confiance, **six pages rangées**, partage (WhatsApp, TikTok, copie) :
  - **Commandes** (`/vendeur/commandes`) : À préparer / En route / Terminées / Problèmes ; un colis reste « à préparer » tant que le livreur ne l'a pas retiré (QR, étiquette, refus, litige, preuve de remise inchangés). Les colis sont maintenant filtrés **par boutique** (un vendeur qui achète ne voit plus ses propres achats ici).
  - **Produits** (`/vendeur/produits`) : recherche, rayons en puces (+ Rayon, suppression), filtre « Rupture », visibilité d'un geste ; **ajout et modification sur un écran plein** (`/vendeur/produits/nouveau`, `/vendeur/produits/[id]`) : jusqu'à 5 photos, nom (fiche commune proposée si le produit existe), prix, variantes avec stock (− / +), rayon, catégorie, visibilité.
  - **Argent** (`/vendeur/argent`, ancien `/vendeur/solde` redirigé) : ce que Hailand doit, argent bloqué en attente de remise, mouvements, commission.
  - **Statistiques** (`/vendeur/statistiques`, ancien `/vendeur/ventes` redirigé) : ventes par jour (7/30/90 j), sources, **liens suivis** (création par réseau et par page), indice de confiance et conseil pour le faire monter.
  - **Avis** : note, répartition, signalement d'un avis abusif. **Réglages** (`/vendeur/reglages`, accessible aussi avant l'ouverture) : bandeau, logo, nom, présentation, catégorie, WhatsApp, adresse (changer d'adresse referme la vente jusqu'à la nouvelle certification : règle de la base).
- **Compte** : profil (numéro masqué, date d'inscription), « Mes achats » (favoris, adresses), « Application » (notifications, **Aide et contact** `/aide`), console de l'équipe pour les administrateurs, « Se déconnecter », « Supprimer mon compte » (`/compte/supprimer` ; `/parametres` redirige). Sans connexion : « Votre numéro suffit ».
- **Code** : briques d'écran communes `components/Screen.tsx`, composants vendeur `components/seller/*`, boutique du compte `lib/useMyShop.ts`, logique pure `lib/seller.ts` (9 tests). `VariantEditor` retiré (remplacé par l'éditeur de produit). Aucune modification de la base.
- **Vérification** : `npm run lint`, build, `npm test` (**189 tests**), et les 25 écrans ouverts dans Chromium en 390×844 avec une base simulée (sans erreur). ⚠️ Pas encore essayé avec un vrai compte en ligne. 💡 Variable facultative `NEXT_PUBLIC_SUPPORT_WHATSAPP` (numéro de l'assistance) : sans elle, la page d'aide n'affiche pas de bouton WhatsApp. ⚠️ « Versé par Hailand sur votre Orange Money » (écran Argent) décrit le principe : le versement reste fait par l'équipe tant qu'Orange Money n'est pas branché (§19).

## 27. Plan validé : une application par métier (2026-10-14) — 📄 plan de travail, à suivre dans l'ordre

Décisions du fondateur (2026-10-14, toutes les propositions acceptées) :
- **Séparer acheteur et vendeur** : deux applications distinctes. **HailandX** (acheteurs) ne garde que l'achat ; elle propose « Vendre sur HailandX », qui ouvre **HailandX Vendeur** (nouvelle application `apps/vendeur`) où se font la création du compte vendeur, l'ouverture, la certification et toute la gestion de la boutique.
- **Une identité par numéro** (un seul compte Supabase), mais **chaque application ne montre que son rôle** ; un vendeur qui veut acheter utilise HailandX comme tout le monde.
- **Hailand Console** (nouvelle application `apps/console`, adresse à part) remplace la page `/admin` de HailandX et gère tout l'écosystème : vue d'ensemble, **certifications** (demande du vendeur → console : vérifier, confirmer ou refuser → **seules les demandes confirmées remontent à HailandMap**), boutiques, livreurs (dossiers, espèces), litiges et avis signalés, argent (versements, remboursements), comptes et administrateurs, **paramètres sensibles réservés au rôle « fondateur »** (commission, part du livreur, frais) avec confirmation et **journal de chaque action**. Rôles : `fondateur`, `operateur`.
- **Hailand Flotte** : la carte Mapbox (style Hailand, plus aucun lien Google) s'ouvre **en plein écran dès l'acceptation** d'une mission ; fiche à deux arrêts (retrait : boutique, quartier, commune, repère, appel ; dépôt : quartier, commune, code Hailand, précision, étage / porte / repère, appel, espèces) ; **navigation guidée** (consignes en français et voix, distance et heure d'arrivée, recalcul hors route, recentrage, écran allumé) ; « Je suis arrivé » à moins de 50 m (scan du QR, puis photo et code) ; contour du bâtiment de destination ; carte des missions disponibles. ⚠️ Web : pas de guidage écran verrouillé (application native plus tard).
- **Dépôts** : tout reste dans `HailandX_Scorpion` (monorepo : code commun, migrations et tests uniques) ; un projet Vercel par application, reconstruit seulement si son code change. NavigationX et HailandMap restent dans leurs dépôts.
- **Base** : migrations autorisées pour les étapes 2 et 3 (ajouts seulement : rôles, journal, statut des demandes de certification, informations de mission enrichies).

| Étape | Contenu | État |
|---|---|---|
| 0 | Maquettes de la Console et de la navigation Flotte (artefact « HailandX — Maquettes », page v3) | ✅ 2026-10-14 (10 écrans) |
| 1 | `apps/vendeur` (espace vendeur v2 déplacé, barre : Tableau de bord, Commandes, Produits, Plus) ; HailandX à 3 onglets (Accueil, Commandes, Compte) + invitation à vendre ; « Voir ma boutique » ouvre la page publique dans HailandX | ✅ 2026-10-14 (§28) |
| 2 | `apps/console` + rôles, journal, circuit des certifications ; retrait de `/admin` ; HailandMap ne voit que les demandes confirmées | ✅ 2026-10-14 (§29) |
| 3 | Flotte : navigation plein écran | ✅ 2026-10-14 (§30) |
| 4 | Mise en ligne : projets Vercel `hailandx-vendeur` et `hailand-console`, variables, documentation, essais | ✅ technique (2026-10-14) : les 4 projets Vercel (`hailandx-scorpion`, `hailandx-vendeur`, `hailand-console`, `hailandx-flotte`) se déploient depuis `main` et **ne se reconstruisent que si leur dossier, `packages/` ou `package-lock.json` changent** ; ⚠️ essais en ligne par le fondateur |

Une PR par étape, testée, documentée, vérifiée à l'écran.

## 28. Étape 1 : HailandX Vendeur séparé de HailandX (2026-10-14) ✅ code, tests, captures (base simulée) ; ⚠️ à essayer en ligne

- **Nouvelle application `apps/vendeur`** (paquet `@hailandx/vendeur`, `npm run dev:vendeur`, port 3002), projet Vercel **`hailandx-vendeur`** (racine `apps/vendeur`, adresse **https://hailandx-vendeur-gn.vercel.app** — `hailandx-vendeur.vercel.app` était déjà pris ; variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_HAILANDX_URL` ; protection Vercel désactivée pour un accès public ; reconstruit seulement si `apps/vendeur`, `packages/` ou `package-lock.json` changent).
  - Tout l'espace vendeur v2 y est déplacé (§26) avec des adresses courtes : `/` (découverte → ouverture en trois étapes → tableau de bord), `/ouvrir`, `/commandes` (+ `/commandes/etiquette`), `/produits` (+ `/produits/nouveau`, `/produits/[id]`), `/argent`, `/statistiques`, `/avis`, `/reglages`, et nouveau : **`/plus`** (pages rangées + compte du vendeur), `/notifications` (celles de la boutique), `/aide` (aide aux vendeurs), `/connexion`, `/compte/supprimer`.
  - **Barre du bas** : Tableau de bord, Commandes (pastille des colis à préparer), Produits, Plus — **affichée seulement une fois la vente ouverte** ; avant, l'application est un seul parcours (découverte puis « Ouvrir ma boutique »), avec « Mon compte » en haut.
  - Étape 1 de l'ouverture : **repérer son bâtiment avec NavigationX** (même numéro), puis « J'ai repéré mon bâtiment : actualiser ». Le repérage sur la carte de HailandX (« Où livrer ? ») reste réservé aux acheteurs.
  - Les pages publiques restent dans HailandX : « Voir ma boutique », partages et liens suivis pointent vers `NEXT_PUBLIC_HAILANDX_URL` (par défaut https://hailandx-hdxk.vercel.app).
- **HailandX (acheteurs)** : barre à **3 onglets** (Accueil, Commandes, Compte) ; carte « **Vendre sur HailandX** » dans Compte, écran d'ouverture et accueil (boutiques d'exemple) renvoient vers HailandX Vendeur ; **lien vers la console de l'équipe retiré de Compte** (la page `/admin` reste jusqu'à la console, étape 2) ; `/vendeur/*` redirige vers HailandX Vendeur.
- **Notifications séparées** : celles dont le lien commence par `/vendeur` (nouvelle commande, avis, litige côté boutique) ne s'affichent que dans HailandX Vendeur (liens réécrits sans `/vendeur`), les autres seulement dans HailandX ; « Tout marquer lu » ne touche que celles de l'application ouverte. Aucune modification de la base.
- **Code partagé** : nouveau paquet **`packages/kit`** (`@hailandx/kit`) : client de la base, session, images, briques d'écran (`Screen`, `BackHeader`, `ListRow`…), connexion par téléphone (`PhoneLogin`), suppression du compte, notifications et cloche, preuve de remise, fil de litige, adresses des applications (`HAILANDX_URL`, `VENDEUR_URL`, `FLOTTE_URL`, `NAVIGATIONX_URL`). La logique pure (ventes, onglets des colis, étapes de commande) passe dans `packages/commerce` (`dashboard.ts`, 9 tests).
- **Vérification** : `npm run lint` (7 projets), `npm test` (**189 tests**), builds HailandX et HailandX Vendeur, 10 écrans ouverts dans Chromium (390×844, base simulée) sans erreur.

## 29. Étape 2 : Hailand Console (2026-10-14) ✅ code, base, tests, captures (base simulée) ; ⚠️ à essayer en ligne

- **Nouvelle application `apps/console`** (paquet `@hailandx/console`, `npm run dev:console`, port 3003), projet Vercel **`hailand-console`** (racine `apps/console`, adresse **https://hailand-console-gn.vercel.app** — `hailand-console.vercel.app` était déjà pris ; variables publiques Supabase et `NEXT_PUBLIC_HAILANDX_URL` ; reconstruit seulement si `apps/console`, `packages/` ou `package-lock.json` changent ; non indexée par les moteurs de recherche). Mise en page large avec barre latérale (barre défilante en haut sur téléphone), pastilles « à traiter » rafraîchies chaque minute.
  - **Accès** : connexion par le numéro (même compte Hailand) ; la console ne s'ouvre qu'aux comptes `agents.role = 'admin'` actifs (`fn_console_role()` ; sinon écran « Réservé à l'équipe Hailand »). La base refuse de toute façon chaque action à un non-administrateur.
  - **Pages** : Vue d'ensemble (`fn_console_overview` : commandes et ventes du jour, commission, livreurs en service, colis bloqués > 45 min, liste « À traiter », journal récent) ; **Certifications** ; Boutiques (chercher, suspendre / réactiver avec confirmation ; réactivée = « en préparation », le vendeur rouvre lui-même la vente) ; Livreurs (valider, refuser, suspendre, espèces reçues `fn_courier_cash_settle`, alerte au-dessus du plafond) ; Litiges et avis (preuve de remise, fil d'échanges, décision confirmée `fn_resolve_dispute` avec note ; avis masqué ou maintenu `fn_moderate_review`) ; Argent (commission cumulée, séquestre, à verser aux boutiques `fn_shop_payout`, à rembourser `fn_refund_paid`, avec confirmation) ; Comptes et équipe ; Paramètres ; Journal (filtre par catégorie, 500 dernières actions).
- **Rôles** (`agents.console_role`) : **fondateur** (tout, plus commission, part du livreur, mode de paiement et équipe) ou **opérateur** (le quotidien). Les deux comptes du fondateur sont `fondateur`, les trois autres administrateurs `opérateur` (✅ vérifié en base). Seul le fondateur ajoute un membre par son numéro (`fn_console_team_set`, compte déjà créé, numéro guinéen `224` + 9 chiffres), change un rôle ou retire un accès ; il ne peut pas se retirer ses propres droits.
- **Paramètres sensibles** : modification réservée au fondateur, **motif obligatoire**, aperçu « avant → après », confirmation (`fn_console_setting_update` ; bornes 0 à 100 %, mode `simulation` / `orange_money`). Un déclencheur sur `settings` refuse toute autre voie depuis les applications (ni opérateur, ni mise à jour directe sans motif) ; l'éditeur SQL (maintenance) reste possible. Frais de livraison et plafond d'espèces : pas encore réglables dans la console (💡).
- **Journal** (`console_journal`, lecture équipe seulement, **aucune écriture ni suppression depuis les applications**) : rempli par la base elle-même (déclencheurs) — statut d'une boutique ou d'un livreur, espèces reçues, litige tranché (avec la note), avis modéré (avec la note), versement et remboursement, paramètre (avec motif), certification confirmée ou refusée, équipe.
- **Circuit des certifications** : `certification_priorities.status` = `a_verifier` → `transmise` ou `refusee` (+ `console_note`, `decided_by`, `decided_at` ; les demandes existantes sont passées `transmise`). La demande du vendeur (`fn_request_priority_certification`) est désormais **à vérifier** et prévient l'équipe ; si le résident l'a déjà demandée dans NavigationX, elle est directement `transmise` (seule la priorité s'ajoute). Dans la console : fiche (vendeur joignable, adresse, code, quartier, commune, niveau, repère, aperçu de l'emplacement), **quatre vérifications à cocher**, puis « Confirmer et transmettre à HailandMap » (`fn_console_certification_decide` : la déclaration passe `certification_status = 'demandee'`, ce que HailandMap lit déjà — **aucune modification de HailandMap**) ou « Refuser » avec motif envoyé au vendeur. Le vendeur est notifié à chaque étape.
- **HailandX Vendeur** : l'étape 3 « Certification en cours » montre « Demande envoyée → **Vérification par l'équipe Hailand** → Visite de l'agent → Adresse certifiée » ; un refus affiche le motif de la console et permet de redemander.
- **HailandX** : page `/admin` supprimée (la console la remplace).
- **Base** : migration `supabase/migrations/2026-10-20_hailand_console.sql` (ajouts seulement, idempotente) **appliquée en production le 2026-10-14** (`hailand_console`, puis `hailand_console_journal_motif` pour inscrire la note des litiges et avis). ⚠️ La note saisie à la confirmation n'est pas encore lue par HailandMap (elle reste dans la console et le journal).
- **Vérification** : `npm run lint` (8 projets), `npm test` (**202 tests**, dont `console.test.ts` 9 et `apps/console/src/lib/format.test.ts` 4 ; `paiement` et `complements` adaptés au nouveau circuit), builds console et vendeur, 15 écrans ouverts dans Chromium (1280×860 et 390×844, base simulée) sans erreur.

## 30. Étape 3 : Hailand Flotte, navigation plein écran (2026-10-14) ✅ code, base, tests, captures (base et Mapbox simulés) ; ⚠️ à essayer en ligne sur un vrai téléphone

- **Carte des missions disponibles** (livreur « En service ») : carte plein écran, montant de chaque mission posé sur la boutique, mission choisie mise en avant (retrait exact, dépôt **à environ 300 m près** tant qu'elle n'est pas acceptée), bandeau « En service · N missions proches · gains du jour · Arrêter », panneau du bas avec « Accepter la mission ». Hors service : tableau simple sans carte ni partage de position.
- **Dès l'acceptation, la carte de la mission s'ouvre en plein écran** (`/mission/[id]`) :
  - **Aperçu** : itinéraire position → **R** (retrait, trait bleu) → **D** (dépôt, pointillés citron) ; fiche **retrait** (boutique, quartier, commune, code, repère, distance et durée, appel de la boutique — WhatsApp de la boutique, sinon numéro du vendeur) et fiche **dépôt** (quartier, commune, code Hailand, niveau de précision, étage, porte, repère, appel de l'acheteur) ; espèces à encaisser en haut ; « Démarrer la navigation vers le retrait / le dépôt ».
  - **Guidage virage par virage** : carte orientée dans le sens de marche et inclinée, bandeau citron (pictogramme, distance, consigne en français), « Puis : … », temps et distance restants, **heure d'arrivée**, **voix française** (annonces de Mapbox, sinon à 400 m, 150 m et 30 m ; voix coupable, choix mémorisé), **recalcul automatique hors route** (écart > 40 m ou précision du GPS + 15 m, au plus toutes les 8 s), « Recentrer » si le livreur déplace la carte, **écran maintenu allumé** (Screen Wake Lock, redemandé au retour dans l'application). Profil d'itinéraire selon le véhicule (moto et voiture : route ; vélo ; à pied).
  - **Arrivée** : déclenchée à **moins de 50 m** du point ou **dans le contour du bâtiment** (bâtiment certifié par HailandMap, sinon contour repéré à la déclaration), **contour surligné**, carte zoomée sur le bâtiment. Retrait : repère, « Scanner le QR du colis », appeler la boutique ; après le scan, **le guidage repart seul vers le dépôt**. Dépôt : code, niveau, étage / porte / repère, espèces, appel, **remise par photo (bouton « Prendre la photo ») puis code** (inchangé côté base : contrôle de proximité 150 m + précision).
  - **Plus aucun lien Google Maps** (« Ouvrir dans l'application de cartes » supprimé) ; sans jeton ou sans réseau, la carte affiche un message et les adresses et appels restent utilisables.
- **Code** : `apps/flotte/src/lib/nav.ts` (calculs purs : position sur l'itinéraire, prochaine manœuvre, hors route, annonces vocales, arrivée, formats ; **10 tests** dans `nav.test.ts`), `lib/device.ts` (écran allumé, voix, hauteur du panneau), `lib/useGeo.ts` (cap calculé d'après le déplacement quand le GPS n'en donne pas), `components/FlotteMap.tsx` (carte plein cadre : repères, tracés, contours, suivi ou cadrage), `components/Icons.tsx`. L'ancien `GuideMap` est supprimé.
- **Style de carte** : celui de NavigationX (`mapbox://styles/hailand/cmqbiiccq000b01qr7ckjeut1`, modifiable par `NEXT_PUBLIC_MAPBOX_STYLE`) ; si Mapbox le refuse (jeton d'un autre compte), bascule automatique sur un style sombre de Mapbox. ⚠️ Non vérifiable depuis la session (le bac à sable altère les réponses de Mapbox) : à confirmer en ligne.
- **Base** (migration `supabase/migrations/2026-10-21_flotte_navigation.sql`, ajouts seulement, **appliquée en production le 2026-10-14**, vérifiée : contours en `Polygon` SRID 4326) :
  - `fn_mission_detail(p_parcel)` → JSON `{status, fee_gnf, distance_km, cod_amount_gnf, handover_failures, pickup{…}, dropoff{…}}` avec quartier, commune, code, repère, étage, porte, téléphone et **contour** de chaque arrêt ; réservé au livreur attribué (colis accepté ou retiré). `fn_mission_info` reste en place (non utilisée par Flotte).
  - `fn_missions_carte(p_lat, p_lng, p_radius_km)` → JSON des missions proposées dans le rayon (≤ 20 km) : retrait exact, dépôt arrondi à 0,003° (≈ 300 m), quartiers et communes, sans téléphone, code ni étage. `fn_missions_proches` reste en place.
  - Fonctions en JSON : de nouveaux champs pourront s'ajouter sans `DROP`.
- ⚠️ Limites du web : pas de guidage écran verrouillé ni en arrière-plan (application native plus tard) ; la voix dépend des voix françaises installées sur le téléphone.
- **Vérification** : `npm run lint` (8 projets), `npm test` (**218 tests**, dont `supabase/tests/flotte.test.ts` 6 et `nav.test.ts` 10), build de Flotte, 6 écrans ouverts dans Chromium (390×844) avec base, Mapbox et GPS simulés, sans erreur.

## 31. Plan « Compte Hailand unique et passerelles » (2026-10-14) — 📄 validé par le fondateur, à suivre dans l'ordre

**Décisions du fondateur (2026-10-14)** : un **Compte Hailand unique** pour tout l'écosystème (le compte créé dans n'importe quelle application sert partout) ; **numéro de téléphone seul** (plus d'e-mail, Google ni Apple dans NavigationX) ; **l'enregistrement d'un emplacement se fait uniquement dans NavigationX** ; NavigationX propose **« Vendre depuis mon emplacement »** ; **Flotte n'est proposée à personne** (livreurs recrutés et ajoutés par l'équipe) ; les demandes de certification des **résidents** (NavigationX) restent directes vers HailandMap, celles des **vendeurs** passent par la console ; **remise à zéro des comptes** pour reprendre les essais proprement. **Pas de nom de domaine pour l'instant** : solution provisoire de passage de session (voir phase 3) ; quand un domaine sera acheté (ex. `hailand.app` : `carte.`, `vendeur.`, `console.`, `flotte.`), la session sera partagée par cookie de domaine (connecté et déconnecté partout sur l'appareil).

| Phase | Contenu | État |
|---|---|---|
| 1. Comptes propres | Toute lecture « mes données » filtre explicitement le compte (un agent ou un administrateur peut LIRE toutes les déclarations : NavigationX lui montrait les adresses de tout le monde comme les siennes) ; déconnexion réelle (révocation côté serveur, puis appareil vidé : session, adresses, favoris, panier, recherches) ; script de remise à zéro (sauvegarde puis purge) **exécuté par le fondateur** | ✅ fait, script exécuté et vérifié (2026-10-14) |
| 2. Maquettes | Page de connexion commune « Compte Hailand », bandeau « vous venez de… » + bouton de retour, carte « Vendre depuis mon emplacement », écran Flotte « livreur non enregistré » | ✅ validées par le fondateur (2026-10-14) : page « v4 » de l'artefact de maquettes (16 écrans K1–K5, P1–P4, N1–N4, F1–F2) |
| 3. Compte Hailand unique | Module de connexion commun (numéro seul ; après le code : « Ce numéro a déjà un compte Hailand : vous êtes connecté » ou « Compte Hailand créé », sans révéler avant le code si un numéro existe ; nom et prénom demandés une fois ; reconnexion après 30 jours d'inactivité). **Passage de session provisoire** : à chaque redirection, l'application de départ crée un code à usage unique (2 min, lié à l'application d'arrivée) ; l'application d'arrivée l'échange contre une session (fonction serveur) ; hors redirection, connexion normale. Déconnexion = révocation de toutes les sessions du compte | ✅ fait et essayé en réel (2026-10-14) |
| 4. Passerelles NavigationX | Adresse profonde vers le **parcours d'enregistrement** de NavigationX avec adresse de retour (liste blanche des applications Hailand) ; à la fin (niveau 1, 2 ou 3) bouton « Revenir à … pour continuer », **seulement après une redirection** ; retour sur la page d'origine avec l'adresse choisie (le panier reste sur l'appareil) ; HailandX (adresse de livraison, commande) et HailandX Vendeur (étape 1) redirigent vers NavigationX ; **l'enregistrement d'adresse de HailandX est retiré** ; « Vendre depuis mon emplacement » ouvre HailandX Vendeur sur la création de boutique, adresse choisie (aucune boutique créée d'office) | ✅ fait ; essai réel (2026-10-14) : Vendeur → enregistrement NavigationX ouvert directement, connecté, bandeau « Demandé par » ; retour non essayé en réel (GPS) |
| 5. Flotte et flux | Liens vers Flotte retirés (accueil de HailandX), candidature publique remplacée par « numéro non enregistré comme livreur », livreurs ajoutés par la console ; **notification « adresse certifiée, vous pouvez ouvrir la vente »** quand HailandMap certifie (absente aujourd'hui) ; tests SQL de chaque aller-retour ; liste d'essais en ligne | ✅ code, tests, captures (base simulée) ; migration appliquée en production (2026-10-14, accord du fondateur) |

**Phase 1 — fait (2026-10-14)** :
- NavigationX (dépôt Lynx) : relecture des adresses filtrée sur le compte (`syncDeclarations`), déconnexion réelle (`signOut` global puis local hors ligne, toutes les données `hx.u.<compte>.*` et la session effacées de l'appareil). Détail : `NAVIGATIONX.md` §9.
- HailandX, HailandX Vendeur, Console : déconnexion commune `signOutHailand` (`packages/kit/src/account.ts`) : révocation de toutes les sessions du compte, puis effacement du panier (`hx.cart`), des recherches récentes (`hx.recherches`) et de la session ; rechargement complet de la page. Flotte : `signOutFlotte`. Les préférences de l'appareil (écran d'ouverture vu, voix, source d'arrivée) restent.
- Audit des lectures : HailandX, HailandX Vendeur et Flotte filtraient déjà explicitement sur le compte ; notifications protégées par la base (`user_id = auth.uid()`).
- **Script de remise à zéro** `supabase/maintenance/2026-10-22_reinitialisation_comptes.sql` (une transaction) : sauvegarde dans le schéma `sauvegarde_20261022`, vidage de toutes les données d'usage (adresses, boutiques, produits, commandes, colis, paiements, avis, litiges, livreurs, notifications, journal, demandes de certification), réclamations de bâtiments retirées, **comptes supprimés sauf ceux de `agents`** (auteurs du cadastre), toutes les sessions fermées ; refuse une seconde exécution. Vérifié sur le banc (`supabase/tests/reinitialisation.test.ts`). ⏳ **À exécuter par le fondateur** dans l'éditeur SQL, puis vider à la main les fichiers des espaces de stockage `hx-media` et `hx-preuves`.
- ⚠️ Pour créer de nouveaux comptes avec un vrai numéro, un fournisseur de SMS est nécessaire ; en attendant, seuls les numéros de test configurés dans Supabase reçoivent un code.

**Phase 3 — fait (2026-10-14)** ✅ code, tests, captures (base simulée), base et fonction serveur en ligne ; ⏳ essai réel après déploiement des applications :
- **Connexion « Compte Hailand » commune** (`packages/kit/src/PhoneLogin.tsx`, maquettes v4 K1–K4), utilisée par HailandX, HailandX Vendeur, la Console et **Flotte** (thème de nuit ; Flotte utilise désormais le kit, son ancienne page de connexion est retirée) : numéro seul → code SMS → **« Ce numéro a déjà un compte Hailand »** (nom, numéro masqué `+224 622 •• •• 33`, application d'origine, « Déjà sur ce compte » : adresses et meilleur niveau, boutique, livreur, équipe — `fn_compte_resume()`) ou **« Compte Hailand créé »** (prénom et nom demandés **une seule fois** pour toutes les applications : `user_metadata.full_name`, `first_name`, `last_name`, `origine`). Un compte est « nouveau » s'il a été créé il y a moins de 10 minutes. On ne dit qu'après le code si un numéro est inscrit.
- **Passage de session** (provisoire, sans domaine) : `LienHailand` (kit) crée un code à usage unique `fn_passage_creer(cible)` (2 min, lié à l'application d'arrivée, au plus 10 en attente par compte, empreinte SHA-256 seulement en base, table `account_passages` sans aucun accès depuis les applications) et l'ajoute à l'adresse (`?passage=…`). À l'arrivée, `sessionPrete()` (lu par `useSession` avant toute lecture de session) retire le code de l'adresse, l'envoie à la **fonction serveur `passage`** (`supabase/functions/passage`, Edge Function, clé de service) qui le consomme (`fn_passage_consommer`, réservée à la clé de service) et renvoie l'empreinte d'un lien de connexion administrateur (jamais envoyé) ; l'application l'échange elle-même contre une **session neuve et indépendante** (`verifyOtp({ token_hash, type: 'magiclink' })`). Aucun jeton de session ne circule dans une adresse ; chaque application garde sa propre session. Les comptes n'ayant qu'un téléphone reçoivent une fois une **adresse e-mail technique non distribuable** `<id>@compte.hailand.invalid` (domaine réservé, jamais affichée : NavigationX la masque). Échec (code expiré ou déjà utilisé) : la page de connexion explique « Le passage depuis l'autre application a expiré… c'est le même compte ».
- Liens passés en `LienHailand` : HailandX → Vendeur (accueil, compte, écran d'ouverture) ; Vendeur → NavigationX (étape 1 « Repérer mon bâtiment », « Modifier » l'adresse, réglages) ; Vendeur → HailandX (« Voir ma boutique »). Le parcours complet avec bouton de retour est la phase 4.
- **Reconnexion après 30 jours d'inactivité** sur l'appareil (`controlerInactivite`, clé d'appareil `hx.activite`) : session de l'appareil fermée, panier et recherches effacés.
- Chaque application déclare son nom dans `next.config.ts` (`NEXT_PUBLIC_HAILAND_APP`).
- Migration **`supabase/migrations/2026-10-23_compte_hailand.sql`** (✅ **appliquée en production le 2026-10-14**, accord du fondateur, en deux migrations `compte_hailand_table` et `compte_hailand_fonctions` ; droits vérifiés : table illisible par `anon`/`authenticated`, `fn_passage_consommer` réservée à `service_role`) : `account_passages`, `fn_passage_creer`, `fn_passage_consommer`, `fn_compte_resume`. Tests : `supabase/tests/compte.test.ts` (8), `packages/kit/src/passage.test.ts` (4), `compte.test.ts` (4) — **238 tests** au total.
- ✅ **Fonction serveur `passage` déployée** le 2026-10-14 (accord du fondateur, `verify_jwt = false`) ; vérifiée : code inconnu → 410 « expire », code mal formé → 400. Le ménage automatique des codes usés a été retiré (le connecteur bloque les migrations qui contiennent une suppression) : seuls les codes encore valides comptent dans la limite de 10. ⏳ Reste : essai réel d'un aller-retour avec le numéro de test une fois les PR fusionnées et déployées ; ⚠️ à vérifier à ce moment-là que Supabase accepte l'adresse technique en `.invalid` (sinon la fonction répond « preparation »).
- ✅ **Essai réel (2026-10-14, applications déployées, numéro de test = compte d'équipe du fondateur)** : connexion à HailandX Vendeur → écran « Ce numéro a déjà un compte Hailand » (« Équipe Hailand ») → lien vers NavigationX → NavigationX ouvert **connecté au même compte**, sans code, adresse nettoyée ; la fonction serveur a répondu 200, l'adresse technique `.invalid` a été acceptée par Supabase, le code a été consommé une seule fois.

**Phase 4 — fait (2026-10-14)** ✅ code, tests, captures (base simulée) ; ⏳ essai réel après déploiement :
- **Adresse profonde** vers le parcours d'enregistrement de NavigationX : `lienEnregistrement(retour, chemin)` (kit) → `<NavigationX>/?enregistrer=1&retour=<vendeur|hailandx>&chemin=<page>`. Retour limité aux applications Hailand connues et à un chemin interne (jamais une adresse libre).
- **HailandX Vendeur** (maquettes P1, P4, N3) : étape 1 « Enregistrer mon emplacement avec NavigationX » (« À la fin, un bouton vous ramène ici ») ; au retour `/ouvrir?adresse=<id>` → bandeau « Adresse reçue de NavigationX : vous continuez ici », adresse présélectionnée (seulement si elle appartient au compte) ; depuis NavigationX (« Vendre depuis mon emplacement ») `/ouvrir?adresse=<id>&depuis=navigationx` → « Point de vente choisi dans NavigationX ». **Aucune boutique créée d'office** : la personne choisit encore le nom. « Changer » l'adresse et les réglages (« Vous déménagez ? ») passent par le même parcours.
- **HailandX : l'enregistrement d'adresse est retiré** (carte Scorpion, `AddressPicker`, `lib/address.ts` supprimés). « Où livrer ? » (`/adresse`) liste les adresses et envoie vers NavigationX ; la commande sans adresse affiche « Enregistrer mon adresse avec NavigationX — votre panier vous attend ici » (maquette N4) et revient sur `/commande?adresse=<id>` avec l'adresse présélectionnée. La commande ne propose plus que les adresses actives (`status = 'active'`).
- Côté NavigationX : voir `NAVIGATIONX.md` §9 (parcours ouvert directement, bandeau « Demandé par … », bouton « Revenir à … » seulement après une redirection, « Vendre depuis mon emplacement »).

**Seconde remise à zéro des comptes (2026-10-16)** — demandée par le fondateur pour retester proprement : `supabase/maintenance/2026-10-16_reinitialisation_comptes_2.sql` (même principe que la première, plus `courier_invitations` et `account_passages` ; sauvegarde dans le schéma `sauvegarde_20261016` ; les comptes de la table `agents` — les 5 comptes de l'équipe — sont gardés avec leur rôle, leurs données d'usage et leurs sessions sont effacées). Testé sur le banc (`supabase/tests/reinitialisation2.test.ts`). ⏳ À exécuter par le fondateur dans l'éditeur SQL (le connecteur expire sur DELETE).
⚠️ Constat du 2026-10-16 : après la limite Vercel du 2026-10-14, **Console, Flotte et l'accueil de HailandX n'ont pas encore reçu la phase 5** (le code en ligne date de la phase 4) ; à redéployer depuis Vercel (le tableau de bord, car l'accès Vercel de la session est refusé).

**Phase 5 — fait (2026-10-14)** ✅ code, tests, captures (base simulée) ; ✅ migration appliquée en production (accord du fondateur, en deux migrations `flotte_recrutement_table` et `flotte_recrutement_fonctions` ; droits vérifiés : invitations sans écriture directe, fonctions fermées aux visiteurs, déclencheur actif, candidature publique fermée) :
- **Flotte n'est proposée à personne** : lien « Je veux livrer avec la Flotte Hailand » retiré de l'écran d'ouverture de HailandX ; la candidature de Flotte est remplacée par l'écran **« Ce numéro n'est pas enregistré comme livreur Hailand »** (maquette F1 : numéro masqué, « Vérifier à nouveau », « Changer de numéro ») ; la base ferme la candidature publique (`alter policy couriers_apply … with check (false)`).
- **Hailand Console → Livreurs → « Ajouter un livreur »** (maquette F2 : numéro, nom, moto / vélo / voiture / à pied) : `fn_console_courier_add` (équipe seulement, journal) — numéro qui a déjà un Compte Hailand → livreur **validé** tout de suite ; sinon **invitation en attente** (`courier_invitations`, lisible par l'équipe seulement), onglet « Invitations en attente ». À la première connexion à Flotte, `fn_flotte_rejoindre()` transforme l'invitation en livreur validé. Les anciennes candidatures restent traitables (onglet affiché seulement s'il en reste).
- **Notification « Adresse certifiée : vous pouvez ouvrir la vente »** : déclencheur `declarations_certified_notify` (après mise à jour de `certified_building_id`, c'est-à-dire quand HailandMap certifie le bâtiment et que la base rattache l'adresse) → notification au propriétaire d'une boutique « en préparation » ou « bientôt » à cette adresse, lien `/vendeur/ouvrir` (centre de notifications de HailandX Vendeur, icône ✅). Les adresses de résidents restent signalées par NavigationX (bandeau de certification existant).
- Migration **`supabase/migrations/2026-10-24_flotte_recrutement_certification.sql`** (✅ appliquée) ; tests `supabase/tests/recrutement.test.ts` (6) ; l'ancien test de candidature adapté. **245 tests**.

## 32. Plan « Flotte Nuit, écrans d'ouverture, logos » (2026-10-20) — 📄 validé par le fondateur, à suivre dans l'ordre

**Constat (2026-10-20, capture du fondateur)** : la carte de Flotte s'affiche (jeton Mapbox corrigé sur Vercel : un caractère faux), mais en grand écran la carte occupe toute la largeur et les panneaux restent une colonne de téléphone collée au centre ; le style de carte est le style clair de NavigationX, sans lien avec l'interface nuit de Flotte. HailandX, HailandX Vendeur, Flotte et Console n'ont **pas d'écran d'ouverture** (HailandX a seulement `/bienvenue`, accueil de première visite) ni d'**icône d'application** (onglet, écran d'accueil du téléphone).

**Décisions du fondateur (2026-10-20)** :
- Logos **gardés tels quels** : HailandMap (carré bleu, maison), HailandX (mot « HailandX », X bleu ; pastille noire), Hailand Console (carré noir, bouclier vert citron), NavigationX (flèche). **À créer** : **Hailand Flotte** et **HailandX Vendeur** (aujourd'hui « HailandX » + étiquette « Vendeur »), dans la même famille.
- **Flotte n'est jamais utilisée sur ordinateur pour une mission** : la version PC doit seulement rester propre si on l'ouvre (panneau à gauche, carte à droite), sans fonction propre.
- **Carte sombre « Hailand Nuit » pour Flotte seulement** (le suivi de colis de HailandX reste en thème clair).

**Plan (chaque étape validée avant la suivante)** :
0. **Maquettes** (artefact « HailandX — Maquettes », page v5) : famille de logos (Flotte, Vendeur ajoutés), écrans d'ouverture des 4 applications, style de carte Hailand Nuit (fond bleu nuit, itinéraire vert citron, trajet parcouru éteint, bâtiments en relief), tous les écrans de Flotte en téléphone et en PC, bandeau de navigation.
1. **Logos et ouverture** : composant d'ouverture commun dans `packages/kit` (logo animé ≈ 1,2 s, une fois par ouverture, animation réduite si demandée, chargement en parallèle) ; icônes d'onglet et d'installation (manifeste, iPhone) dans HailandX, Vendeur, Flotte, Console.
2. **Carte Hailand Nuit** : style sombre de Mapbox recoloré dans le code au chargement (versionné, sans dépendre de Mapbox Studio).
3. **Flotte, parcours et mise en page** : Ouverture → Connexion → (numéro non enregistré) → **Hors service** (gains du jour, espèces à reverser, « Passer en service ») → **En service** (missions proches sur la carte) → **Proposition** (retrait, dépôt, distance, gain) → **Vers le retrait** (navigation) → scan du QR → **Vers le client** → code + photo → **Récapitulatif** → En service ; menu (historique, gains, profil, aide, déconnexion). Téléphone : panneau du bas ; PC : panneau à gauche.
4. **Navigation avancée** : bandeau de manœuvre (flèche, distance, rue, virage suivant), caméra inclinée qui suit le sens de marche avec zoom selon la vitesse, curseur animé, heure d'arrivée, minutes et km restants, trajet parcouru éteint, Recentrer, son, vue d'ensemble.
5. **Fin** : tests, captures, documentation, PR, déploiement ; essai sur un vrai téléphone.

Aucun changement de base de données prévu.

**Étape 0 ✅ (2026-10-20)** : maquettes page v5 validées. Choix du fondateur : **Flotte = A** (carré bleu nuit, itinéraire vert du point bleu à la flèche) ; **Vendeur = devanture à auvent du A sur le fond sombre du B** (sans « X » bleu) ; tout le reste validé tel quel.

**Étape 1 ✅ code (2026-10-20)** — logos, icônes, écrans d'ouverture :
- **Source unique des logos** : `packages/ui/src/marks.ts` (`markSvg(app)`, tracés seulement, `APP_INFO` : nom et phrase). Composant `AppMark` (en-têtes, connexion) ; logo Vendeur devant « HailandX Vendeur », logo Flotte dans la connexion et l'en-tête, logo Console sur la connexion (inchangé visuellement). Flotte a un liseré `#2a3150` pour rester visible sur fond nuit.
- **Icônes** générées par `node --experimental-strip-types scripts/icones.ts` (sharp) : `src/app/icon.svg` (onglet), `src/app/apple-icon.png` (iPhone 180 px), `public/icone-192.png`, `icone-512.png`, `icone-maskable-512.png` (installation) dans les 4 applications ; manifestes complétés ; **la Console a désormais un manifeste**. Test `packages/ui/src/marks.test.ts` : les icônes servies doivent correspondre à la source (sinon relancer le script).
- **Écran d'ouverture** `Ouverture` (`packages/ui`) placé en tête de `<body>` des 4 applications : rendu serveur, animation CSS seulement (`tokens.css` : ≈ 1,35 s, entrée du logo, barre de chargement), aucune attente ajoutée, clics jamais bloqués ; **une fois par onglet** (marque `hx.ouverture.<app>` en `sessionStorage`, classe `hx-sans-ouverture` posée avant React, d'où `suppressHydrationWarning` sur `<html>`) ; animation raccourcie si l'appareil demande moins de mouvement. Vérifié en local (Flotte, Vendeur) : visible au chargement, effacé après 1,35 s, absent au rechargement, 0 erreur. HailandX garde en plus `/bienvenue` (première visite).

**Étape 2 ✅ code (2026-10-20)** — carte « Hailand Nuit » dans Flotte :
- Style écrit dans le code : `apps/flotte/src/lib/hailandNuit.ts` (`HAILAND_NUIT`, palette `NUIT`), sur les données **Mapbox Streets v8** (`mapbox://mapbox.mapbox-streets-v8`) : mer `#070b16`, sol `#10172a`, verdure, rues / secondaires / grands axes de plus en plus clairs, noms des grands axes et des quartiers en capitales, quelques lieux utiles au zoom fort, **bâtiments en relief sombre** à partir du zoom 15 (visibles en navigation inclinée). Aucun réglage Mapbox Studio ; la variable `NEXT_PUBLIC_MAPBOX_STYLE` n'est plus lue par Flotte. Repli inchangé sur `mapbox/dark-v11` si la carte ne se charge pas.
- Tracés (`FlotteMap`) : nouvelle option `glow` (halo flou sous le trait) ; en aperçu de mission, l'étape à faire maintenant est verte et lumineuse, la suivante en pointillé vert ; **en navigation, le trajet déjà parcouru s'éteint** (`splitAt` dans `lib/nav.ts`, gris `#3a4462`) et le reste est vert lumineux ; contour du bâtiment cible en vert à 16 %.
- Vérifié : rendu réel avec les tuiles Mapbox (Coléah, aperçu et navigation inclinée) dans un navigateur de test ; 2 tests ajoutés (`splitAt`) ; build de Flotte OK.

**Étape 3 ✅ code (2026-10-20)** — parcours et mise en page de Flotte (maquettes v5 F1–F8, P) :
- **Cadre commun** `apps/flotte/src/components/Frame.tsx` : téléphone = carte plein écran, barre flottante en haut, panneau qui monte du bas ; **ordinateur (≥ 1024 px) = panneau fixe de 420 px à gauche, carte à droite** (`useWide` adapte le cadrage). Boutons, cartes et avertissements communs (`CTA`, `WARN`, `StopBadge`, `Stat`).
- **Accueil** (`app/page.tsx`) : **hors service** (F1 : gagné aujourd'hui, livraisons, distance, espèces à reverser, plafond, « Passer en service » ; carte assombrie, aucune position demandée) → **en service** (F2 : capsule « En service · n missions · gains », bouton Pause, missions proches en cartes, prix sur la carte) → **mission proposée** (F3 : gain, distance, retrait → dépôt, niveau de l'adresse, espèces à encaisser, « Accepter la mission » ; la mission ouverte reste celle choisie, retour à la liste si elle disparaît) ; **menu** (F8 : nom, moyen de transport, Mes livraisons, Espèces à reverser, Aide, Se déconnecter).
- **Mission** (`app/mission/[id]`) : même cadre ; **retrait** (F5 : « Chez … », repère, scan du QR, appel) ; **remise** (F6 : 1. code, 2. photo, 3. espèces ; bouton qui dit ce qui manque) ; **livraison terminée** (F7 : gain, espèces encaissées, total du jour). Guidage inchangé (étape 4).
- **Nouvelles pages** : `/livraisons` (gains du jour et des 7 jours, espèces à reverser et plafond, historique par jour) et `/aide` (client absent, code, QR, adresse imprécise, espèces, GPS).
- Aucune modification de la base : lectures déjà permises (`parcels` du livreur, `couriers`).
- Vérifié : captures téléphone et ordinateur (base et GPS simulés, vraies tuiles Mapbox) des 11 écrans, 0 erreur ; lint, 257 tests, build de Flotte OK.

**Étape 4 ✅ code (2026-10-20)** — navigation avancée (maquette v5 F4) :
- **Bandeau de manœuvre** : pictogramme sur carré vert, distance en grand, consigne de Mapbox (+ nom de la rue si absent de la consigne, `Progress.nextName`), rangée « Puis » avec le virage suivant ; « Nouvel itinéraire… » pendant un recalcul.
- **Caméra** : inclinée à 60°, orientée dans le sens de marche, **zoom selon la vitesse** (`followZoom` : 17,8 à l'arrêt ou au ralenti → 16,2 à 50 km/h et plus), glissement linéaire d'1 s entre deux points GPS.
- **Curseur du livreur** : flèche bleue bordée de blanc avec halo, posée sur la carte et tournée par Mapbox selon le cap (point bleu si le cap est inconnu), **déplacement animé** (≈ 0,9 s) entre deux positions.
- **Commandes** : voix, **vue d'ensemble** du trajet restant, Recentrer ; **compteur de vitesse** (km/h, masqué si le GPS ne donne pas la vitesse) ; barre du bas avec **barre de progression** (`Progress.fraction`), minutes et distance restantes, heure d'arrivée, « Étape 1 sur 2 : retrait chez … » / « Étape 2 sur 2 : dépôt … », bouton d'arrêt. Sur ordinateur, le panneau de gauche rappelle la mission.
- Vérifié : captures (itinéraire simulé, vraies tuiles Mapbox) téléphone, vue d'ensemble et ordinateur ; 3 tests ajoutés (`followZoom`, `speedKmh`, `nextName`/`fraction`) ; lint, 260 tests, build de Flotte OK. ⚠️ À essayer **sur un vrai téléphone en roulant** (cap, vitesse, voix, écran allumé).

**Étape 5 (fin)** : documentation à jour ; reste l'essai réel sur téléphone par le fondateur, puis les retouches qu'il demandera.

**Retour d'essai réel du fondateur (2026-10-21)** et corrections :
1. **« Reversez vos espèces » alors qu'il n'y avait rien à reverser** : la commande était payable à la livraison pour **865 500 GNF**, au-delà du plafond par défaut de **500 000 GNF** ; le message était trompeur. ✅ Message exact (montant à encaisser, plafond, déjà en main), avertissement **avant** d'accepter dans Flotte (bouton désactivé), et **plafond réglable par le fondateur dans Hailand Console** (Livreurs → Plafond d'espèces → Modifier, motif obligatoire, journalisé : `fn_console_courier_cash_limit`). ⚠️ Décision à prendre : plafond par défaut (500 000 GNF) trop bas pour des commandes de cette taille ?
2. **Itinéraire en ligne droite** sur la mission proposée : ✅ itinéraire Mapbox par les routes (position → retrait en pointillé ambre, retrait → dépôt en vert lumineux), distance et durée réelles.
3. **Point de dépôt décalé** : la carte des missions **arrondissait le dépôt à ≈ 300 m** (règle de confidentialité d'avant l'acceptation). ✅ **Décision du fondateur : plus d'arrondi** — retrait et dépôt sont le **bâtiment certifié lui-même** (`fn_declaration_point` : point intérieur au contour certifié, sinon point d'ancrage, sinon GPS), avant comme après l'acceptation. Restent cachés avant l'acceptation : téléphone, code Hailand, étage, porte, repère. Vérifié en base : les deux adresses de l'essai (niveau 3) ont leur point à 0 m de leur bâtiment certifié.
4. **Bâtiments surlignés** : ✅ **retrait en ambre `#ffb547`**, **dépôt en vert citron `#c8f25a`** (couleurs reprises par les repères R et D) ; l'arrêt vers lequel le livreur va maintenant est plus marqué (halo, remplissage plus dense, volume plus haut en navigation inclinée), l'autre reste visible plus discrètement ; après le retrait, seul le dépôt reste surligné. Contours renvoyés par `fn_missions_carte` (`from_outline`, `to_outline`) et `fn_mission_detail` (`fn_declaration_outline` : bâtiment certifié, sinon contour repéré).
5. **Mission non remontée au livreur (2026-10-21, second essai)** : la commande « Djigo Shop » (`mission_proposee`) était bien proposée par la base, mais seulement à moins de **8 km** de la boutique (rayon demandé par Flotte) ; et **la position du livreur n'était jamais envoyée au serveur** : `void sb.rpc('fn_courier_ping', …)` sans `.then()` — une requête Supabase n'est envoyée que lorsqu'on l'attend (journaux : des centaines d'appels à `fn_missions_carte`, aucun à `fn_courier_ping` ; `couriers.last_seen_at` toujours vide). ✅ Envoi corrigé (Flotte, accueil et mission ; la Console voit désormais qui est en service) ; rayon porté à **20 km** (plafond du serveur) ; garde-fou `apps/flotte/src/lib/requetes.test.ts` (aucune requête lancée sans être attendue).
- Migration **`supabase/migrations/2026-10-25_flotte_batiments_exacts.sql`** (remplacements de fonctions + 4 fonctions ajoutées, aucune donnée modifiée) — ✅ **appliquée en production le 2026-10-21** (accord du fondateur ; vérifié sur la mission en attente : retrait et dépôt à 0 m de leurs bâtiments certifiés, deux contours renvoyés). Tests `flotte.test.ts` (8) ; 262 tests au total.

## 33. Fiche produit détaillée (2026-10-22) ✅ code, tests, migration appliquée ; ⚠️ à essayer en ligne

**Demande du fondateur** : la page d'un produit n'avait que la grande photo et le bouton d'achat ; il faut « toutes les infos essentielles à connaître pour chaque type et catégorie de produit », comme les meilleures plateformes (Amazon, Shopify).

- **Fiche type par catégorie** (`packages/commerce/src/fiche.ts`, testée) : pour chacune des 10 catégories (mode, beauté, téléphones, électronique, maison, alimentation, enfants, santé, auto-moto, autres), la liste des caractéristiques utiles (ex. téléphones : marque, modèle, stockage, mémoire vive, écran en pouces, batterie en mAh, appareil photo, réseau, double SIM, couleur, garantie, contenu de la boîte ; mode : marque, type d’article, pour qui, matière, coupe / taille, longueur, couleur, entretien, origine ; alimentation : produit, marque, poids ou volume net, origine, ingrédients, conservation, allergènes ; santé : utilisation et précautions…). Types de champ : texte, choix (liste proposée + saisie libre), nombre avec unité, oui/non, texte long. `cleanAttributes` ne garde que les clés de la fiche, normalise nombres et oui/non, retire les vides, limite les points forts à 5.
- **Page produit HailandX** (`/p/[slug]`) dans l'ordre : galerie à glisser (compteur, vignettes) → marque, nom, prix → badges (état neuf/occasion, stock « Plus que N en stock » à 5 ou moins, catégorie, boutique) → **« En bref »** (4 caractéristiques clés) → **Points forts** → **Description** (« Lire la suite ») → **Caractéristiques** (tableau) → **Le mot du vendeur** (propre à l'offre) → **Livraison, paiement et garanties** (livraison Flotte à l'adresse certifiée, paiement à la remise ou Orange Money en séquestre, code de remise, 72 h pour signaler un problème) → **carte du vendeur** (indice de confiance, note, ventes) → autres vendeurs, autres produits. Une fiche encore vide affiche un avis neutre au lieu d'un trou. Le début de la description sert aussi d'aperçu sur les réseaux sociaux.
- **HailandX Vendeur** (éditeur de produit) : état (neuf / occasion), **fiche détaillée** (description ≤ 4 000 caractères, 3 à 5 points forts, caractéristiques de la catégorie) avec un **indicateur « Complète à N % »** (photos, description, points forts, caractéristiques), et **« Le mot du vendeur »** (`offers.description`). Règle de la fiche commune (§ « plusieurs vendeurs, même produit ») : **seul le créateur de la fiche (ou l'équipe) la modifie** ; un vendeur qui ajoute son offre à une fiche existante la voit en lecture seule et écrit dans son mot du vendeur.
- **Base** : migration `supabase/migrations/2026-10-26_hailandx_fiche_produit.sql` (ajouts seulement) — limites de taille (`catalog_products.description` ≤ 4 000, `attributes` objet ≤ 16 Ko, `offers.description` ≤ 1 000) et `fn_product_update_details` (créateur ou équipe). Tests `supabase/tests/fiche.test.ts`. ✅ **Appliquée en production le 2026-10-22** avec l'accord du fondateur (données vérifiées avant : aucune hors limite ; après : 3 contraintes présentes, fonction réservée aux comptes connectés, refus vérifié pour un vendeur qui n'a pas créé la fiche, dans une transaction annulée).
- 💡 Ensuite : filtres de recherche par caractéristique (marque, stockage…), questions-réponses des acheteurs sur la fiche, fusion de fiches en double par l'équipe.

## 34. Tous les produits en ligne, par catégorie, et catalogue de démonstration (2026-10-22) ✅ code, tests, données ; ⚠️ à essayer en ligne

**Décision du fondateur** (2026-10-22) : l'ancienne règle « un échantillon par catégorie et par vendeur » (§3.2) n'est pas la bonne. Comme les grandes applications de vente, **tous les produits sont en ligne, rangés par catégorie** ; le nom de la boutique figure sur chaque produit ; en bas d'un produit, on **recommande des produits de même catégorie et de même nature**.

- **Accueil HailandX** (`apps/hailandx/src/app/page.tsx`) :
  - « Tout » : **une rangée par catégorie** (la plus fournie d'abord), 12 produits à faire glisser, avec « Voir tout (N) » ;
  - une catégorie choisie : **tous ses produits en grille**, avec un tri **Pertinence / Prix croissant / Prix décroissant** ; les cartes s'ajoutent au fil du défilement (sans bouton, `components/ProductGrid.tsx`) ;
  - ordre de pertinence inchangé : score du produit, indice de confiance, coup de pouce aux nouvelles boutiques, proximité, boutiques intercalées, rotation horaire (`buildFeed(…, { perGroup: Infinity })`, `packages/commerce/src/feed.ts`).
- **Page produit** : **« Produits similaires »** (`similarProducts`, testé) — même catégorie, toutes boutiques ; d'abord même type d'article, même marque, gamme de prix voisine, puis confiance de la boutique ; lien « Tout <catégorie> ». « Aussi chez <boutique> » reste en dessous (10 produits).
- **Photos par adresse web** : `mediaUrl` rend telle quelle une adresse `https://…` (sinon chemin du stockage `hx-media`).
- **Catalogue de démonstration** (demande du fondateur, accord explicite pour ces écritures) : **50 produits dans Djigo Shop**, 10 catégories, fiches complètes à 100 % (sauf 1), photos de `cdn.dummyjson.com` et de Wikimedia Commons, adresses web en **`demo-…`**. Détail, crédits des photos et requête de retrait : `supabase/maintenance/2026-10-22_catalogue_demo_djigo.md`. ⚠️ À retirer (ou remplacer par de vraies photos) avant l'ouverture au public.
- Essai d'envoi des photos dans le stockage par une fonction temporaire (`demo-photos`, clé de service) **refusé par le garde-fou de sécurité de la session** ; la fonction a été neutralisée (répond 410) — ⚠️ **à supprimer par le fondateur** dans Supabase → Edge Functions.
- 💡 Ensuite : page catégorie dédiée avec filtres (marque, prix, état), « Vus récemment », « Souvent achetés ensemble » quand il y aura des commandes.

## 35. Filtres, « Vus récemment », « Souvent achetés ensemble », questions-réponses (2026-10-22) ✅ code, tests, migration appliquée ; ⚠️ à essayer en ligne

Les 4 suggestions validées par le fondateur après §34.

1. **Filtres d'une catégorie** (accueil, catégorie choisie) : **marque** (liste des marques présentes), **prix minimum et maximum** (GNF), **état** (neuf / occasion). Lus dans l'adresse (`?cat=…&marque=…&min=…&max=…&etat=…`) : une recherche filtrée se partage. Combinables avec le tri. `parseFilters`, `matchesFilters`, `brandsOf` (`packages/commerce/src/fiche.ts`, testés).
2. **« Vus récemment »** : rangée en haut de l'accueil (« Tout »), 20 produits au plus, le dernier vu en premier, bouton « Effacer ». **Gardé sur le téléphone seulement** (stockage du navigateur), jamais envoyé au serveur ; un produit retiré de la vente disparaît de la rangée (`components/RecentlyViewed.tsx`).
3. **« Souvent achetés ensemble »** (page produit, au-dessus de « Produits similaires ») : produits commandés avec celui-ci, les plus fréquents d'abord (« Pris ensemble N fois »). Fonction `fn_bought_together` : uniquement des **nombres agrégés**, et **seulement à partir de 2 commandes distinctes** (aucune commande isolée ne peut être devinée) ; colis annulés exclus. Vide tant qu'il n'y a pas de vraies commandes.
4. **Questions-réponses** :
   - **HailandX** (page produit, avant « Livraison, paiement et garanties ») : questions avec réponse d'abord (4, puis « Voir toutes les questions »), questions en attente ; bouton « Poser une question au vendeur » (connexion requise, 5 questions par jour ; la question est publique **sans le nom ni le numéro** de son auteur).
   - **HailandX Vendeur** : Plus → **Questions des clients** (`/questions`) : questions sur les produits que vend la boutique, sans réponse d'abord ; « Répondre » / « Modifier ma réponse ». Une seule boutique répond à une question (la première) ; les autres boutiques du même produit voient sa réponse.
   - **Notifications** : la boutique est prévenue d'une nouvelle question (❓, lien `/vendeur/questions`), l'acheteur de la réponse (💬, lien vers le produit).
   - **Hailand Console** → **Litiges, avis, questions** : les 50 dernières questions, **Masquer / Rétablir** avec motif (inscrit au journal : « Question masquée sur une fiche produit »).
- **Base** : migration `supabase/migrations/2026-10-27_hailandx_questions_achats.sql` — table `product_questions` (lecture publique sans l'auteur, écriture par fonctions seulement), `fn_ask_question`, `fn_answer_question`, `fn_shop_questions`, `fn_moderate_question`, `fn_bought_together`. Tests `supabase/tests/questions.test.ts` (9). Les scripts de remise à zéro des comptes (`supabase/maintenance/2026-10-16_…_2.sql`, `2026-10-22_….sql`) sauvegardent et vident aussi cette table si elle existe. ✅ **Appliquée en production le 2026-10-22 par le fondateur** (éditeur SQL de Supabase : l'outil de migration du connecteur avait expiré deux fois sans rien écrire). Vérifié ensuite : table et sécurité par ligne en place, 2 règles de lecture, 5 fonctions (seule `fn_bought_together` ouverte aux visiteurs), auteur des questions illisible, aucune écriture directe ; essai dans une transaction annulée (visiteur refusé pour poser une question).

## 36. Panier refait, lien direct vers chaque produit, tableau de bord vendeur sans doublon (2026-10-22) ✅ code ; ⚠️ à essayer en ligne

**Constats du fondateur** : le panier était inutilisable ; HailandX Vendeur n'offrait qu'un lien vers la boutique, alors que le vendeur fait la publicité d'UN produit (lien en bio ou en description) et que le client doit arriver directement dessus, comme avec Shopify ; « Commandes » et « Produits » étaient à la fois dans « Gérer ma boutique » et dans la barre du bas.

- **Panier (HailandX, `/panier`)** — défauts constatés à l'écran : photos en pleine largeur qui poussaient nom, prix et boutons hors de l'écran ; barre du bas posée par-dessus le bouton « Commander ». Nouveau panier, inspiré des grandes applications : en-tête avec retour et nombre d'articles ; un bloc par colis (boutique, « Vendeur certifié », sous-total) ; chaque article avec vignette et nom cliquables, variante, prix (et total pour la quantité), quantité −/+ (croix pour retirer à 1), **Mettre de côté**, Supprimer ; **état en direct** relu dans la base (prix mis à jour et signalé, « Plus que N en stock », « Épuisé », « N’est plus en vente » — la commande est bloquée tant que c'est à corriger) ; **Récapitulatif** (articles, livraison calculée à l'étape suivante, total) ; garanties (payé à la remise ou Orange Money, remise contre code, 72 h) ; section **Mis de côté** ; « Vous avez aussi regardé » ; barre « Total · Commander » qui n'est plus masquée.
- **Lien direct vers un produit (HailandX Vendeur)** : bouton **Partager** sur chaque produit de la liste, dans l'écran « Produit en vente » et en haut de la fiche d'un produit. Feuille de partage (`components/ShareSheet.tsx`) : WhatsApp, TikTok (lien copié pour la bio ou le commentaire épinglé), Facebook, Copier le lien, autres applications ; **un lien suivi par réseau** (`/s/<code>`, table `share_links`, réutilisé s'il existe) → clics et ventes par source dans Statistiques. La boutique se partage de la même façon depuis le tableau de bord.
- **Correction** : un lien suivi de produit ouvrait la fiche sans la boutique : si plusieurs boutiques vendent le même produit, le client pouvait tomber sur l'offre d'un concurrent. `/s/<code>` ajoute désormais `?b=<boutique qui partage>`.
- **Tableau de bord vendeur** : tuiles Commandes et Produits retirées (déjà dans la barre du bas) ; tuiles Argent, Statistiques, Avis, **Questions**, Réglages, Aide ; « À faire » signale les **questions de clients sans réponse**.

## 37. Plan « HailandX Vendeur, niveau Shopify » (2026-10-22) — ✅ validé le 2026-10-23 ; étapes 0, 1 (barre du bas), 3 (Commandes) et 6 (Marketing) codées ; migration appliquée

Demande : « une appli pour les vendeurs e-commerce, exactement comme Shopify mais pensée pour le contexte guinéen ; professionnelle, esthétique et opérationnelle ». Ce que Shopify apporte et qui manque, adapté (téléphone d'abord, 3G, paiement à la remise, Orange Money, WhatsApp et TikTok comme vitrines, adresse certifiée Hailand) :

0. **Maquettes d'abord** (artefact « HailandX — Maquettes », nouvelle page) : accueil, commandes, détail d'une commande, produits, clients, marketing, boutique en ligne, réglages — validation avant code.
1. **Navigation** : barre du bas Accueil · Commandes · Produits · Marketing · Menu ; recherche globale (commande, produit, client).
2. **Accueil** : guide de démarrage à cocher (logo, 5 produits avec fiche complète, premier partage, première vente), ventes du jour, à faire, conseils du jour.
3. **Commandes** : onglets (à préparer, en livraison, livrées, problèmes), **détail d'une commande** (articles, client, adresse niveau, paiement, chronologie, étiquette), appel ou WhatsApp du client par numéro masqué, motif d'annulation.
4. **Produits** : actions groupées (masquer, changer prix ou stock), **dupliquer un produit**, **prix barré** (prix avant promotion), stock bas configurable, réorganiser les rayons, aperçu « comme le client le voit ».
5. **Clients** (nouveau) : clients de la boutique (prénom, nombre de commandes, total, dernière commande ; jamais l'adresse exacte), clients fidèles, relance WhatsApp — fonction de base agrégée, respect de la vie privée.
6. **Marketing** (nouveau) : **codes promo** (pourcentage ou montant, date de fin, limite d'utilisations), promotions avec prix barré, liens suivis par produit, **visuels prêts à publier** (image carrée produit + prix + lien pour statut WhatsApp / TikTok), **QR code** de la boutique à imprimer.
7. **Boutique en ligne** : bannière, description, horaires et **mode vacances**, produits mis en avant, politique d'échange et de garantie affichée sur chaque produit.
8. **Statistiques** : visites (clics), taux de conversion, produits les plus vus et les plus vendus, sources (TikTok, WhatsApp…), comparaison de périodes.
9. **Équipe** : employés avec droits limités (la table `shop_members` a déjà le rôle `employe`).
Les points 3 (annulation), 4 (prix barré), 5, 6 (codes promo) et 7 (horaires, vacances, politique) demandent des **migrations** (accord du fondateur à chaque fois).

**Avancement (2026-10-23)**
- ✅ **Étape 0** : maquettes v6 (12 écrans) dans l'artefact « HailandX — Maquettes », validées par le fondateur.
- ✅ **Barre du bas** : Accueil · Commandes · Produits · Marketing · Menu (`VendeurNav`) ; « Plus » devient « Menu ».
- ✅ **Commandes** (`apps/vendeur/src/app/commandes`) : recherche (numéro HX-… ou produit), onglets avec compteurs, cartes qui ouvrent la **fiche d'une commande** (`/commandes/<colis>`) : articles avec photo, réduction, commission et « vous recevez », client **pseudonyme** (« Client 7F3A », quartier, niveau d'adresse, nombre de commandes chez vous — jamais le numéro ni l'adresse exacte), suivi en 5 étapes, étiquette, « Colis prêt » puis QR, **annulation avec motif obligatoire** (liste + « autre »), transmis au client dans sa notification et sur sa page de commande.
- ✅ **Marketing** (`apps/vendeur/src/app/marketing`) : ventes venues des partages (30 jours, par réseau) ; **codes promo** (pourcentage ou montant, achat minimum, fin, limite, une fois par client, aperçu client, activer/couper) ; **promotions** (−5 à −30 % en un geste, prix arrondi à 500 GNF, l'ancien prix devient le prix barré ; « Arrêter » le rétablit) ; **visuel prêt à publier** (statut 9:16 ou carré, photo, prix barré, lien suivi du réseau choisi, enregistrer ou partager) ; **affiche QR** de la boutique à imprimer ; partage d'un produit en un geste.
- ✅ **HailandX** : prix barré et « −x % » sur les cartes et la page produit ; champ **code promo** à la commande (vérifié par `fn_promo_check`, revérifié par `fn_place_order`) ; réduction et motif d'annulation affichés dans la commande.
- ✅ Prix barré aussi dans l'éditeur de produit (« Prix avant promotion ») et la liste des produits.
- 🗄️ Migration `2026-10-28_hailandx_vendeur_commandes_marketing.sql` (tests `vendeur-marketing.test.ts`, 10 cas) — ✅ **appliquée en production le 2026-10-23** (colonnes par Claude ; tables et fonctions par le fondateur dans l'éditeur SQL, le connecteur expirant) et vérifiée (tables protégées, droits, fonctions).
- ⚠️ **Non fait, décidé** : appel / WhatsApp du client par **numéro masqué** — il faut un fournisseur de téléphonie (relais d'appels) ; en attendant, le livreur reste le seul à recevoir le numéro. À décider : fournisseur, ou messagerie dans l'application.
- ✅ **Suite du plan (2026-10-23, deuxième partie)** :
  - **Accueil (2)** : « Bien démarrer » à cocher (logo, 5 produits, une photo par produit, premier partage, premier code promo, horaires ; disparaît une fois tout fait), **conseil du jour** (le plus utile d'abord : produits sans photo, aucune promotion ; sinon un conseil qui change chaque jour) ; la grille de tuiles qui répétait le Menu est retirée ; « En congé » dans l'en-tête.
  - **Produits (4)** : mode **Sélectionner** avec actions groupées (masquer, afficher, promo −10 %, −20 %, fin de promo) ; **Dupliquer** un produit (nouvelle fiche pré-remplie « (copie) »).
  - **Clients (5)** (`/clients`) : clients **pseudonymes** (« Client 7F3A », quartier, commandes, total, dernière commande), filtres fidèles / pas revenus depuis 30 jours, lien vers un code promo pour les faire revenir. Pas de relance directe : le vendeur n'a pas le numéro.
  - **Boutique en ligne (7)** (`/boutique`, propriétaire) : horaires par jour, **mode vacances** (commandes refusées par la base jusqu'à la date incluse, vitrine visible avec un bandeau), échanges et garantie (affichés sur la vitrine et sur chaque produit), produits mis en avant (6 au plus, en tête de vitrine). HailandX affiche « Ouvert maintenant / Fermé » et les horaires.
  - **Statistiques (8)** : produits les plus vendus, du clic à la commande par réseau. ⚠️ Les visites des pages produit ne sont pas encore comptées (seulement les clics des liens suivis).
  - **Équipe (9)** (`/equipe`, propriétaire) : ajout d'un employé par numéro (compte Hailand existant, 5 au plus, prévenu par notification), retrait ; un employé ne voit ni Argent, ni Réglages, ni Boutique en ligne, ni Équipe (la base le garantit : `shops_update` et `ledger_read` réservés au propriétaire).
  - 🗄️ Migration `2026-10-29_hailandx_vendeur_boutique_clients_equipe.sql` (tests `vendeur-equipe.test.ts`, 6 cas) — ✅ **appliquée en production le 2026-10-23** (colonnes par Claude ; politiques et fonctions par le fondateur dans l'éditeur SQL) et vérifiée (politiques propriétaire, fonctions, droits, contrôle des congés dans `fn_place_order`).

## 38. Vidéos publicitaires automatiques des produits (2026-10-23) — 🧪 prototype validé, ⏸️ intégration reportée par le fondateur

**Fait** : prototype dans `tools/videos-pub` (Remotion + musique générée par `synth.mjs`, sans droits à payer). Deux pubs de 20 s (Jordan, iPhone) en 7 scènes calées sur la musique ; tous les arguments viennent de la fiche et de l'offre réelles. Le fondateur a apprécié la transition de fin HailandX et les thèmes par produit ; il a demandé plus de contenu produit (fait en v2).

**Fonctionnement prévu (💡 proposé, à décider)** — un programme écrit à l'avance, aucune intervention humaine ni de Claude par vidéo :
1. HailandX Vendeur → Marketing → « Créer ma vidéo » (choix du produit) ;
2. une ligne dans une future table de demandes (migration à valider) ; un **service de rendu** (petit serveur ≈ 20–40 $/mois au départ, ou AWS Lambda à l'usage) lit la fiche (photos, prix, prix barré, caractéristiques de la catégorie, points forts, tailles, stock, garanties, lien suivi), choisit le **modèle de la catégorie** (Mode, Tech, Général d'abord) et une musique de la bibliothèque, fabrique la vidéo (≈ 2–3 min sur un petit serveur) et la range dans le stockage ;
3. notification « vidéo prête » ; le vendeur la regarde, l'enregistre ou la partage (lien suivi intégré).
Ni Vercel ni le téléphone du vendeur ne conviennent pour le rendu.

**Coûts et maîtrise** : une vidéo par produit gardée et refaite seulement si la fiche change ; quota par vendeur (ex. 3 gratuites par mois) ; musiques composées une fois. Licence Remotion : gratuite pour une structure de 3 personnes au plus, sinon offre « Automators » 0,01 $ par rendu avec 100 $/mois minimum (⚠️ à vérifier au moment de lancer).

**Décisions attendues du fondateur** : taille de l'équipe (licence), hébergement et budget du serveur de rendu, quota par vendeur. **Qualité** : les photos détourées (sans fond) rendent bien mieux ; prévoir un guide photo ou un détourage automatique (⚠️ outil à choisir).

## 39. Concurrence par les prix et chargement « HX » commun (2026-10-23) ✅ code, tests ; données de démonstration ; ⚠️ à essayer en ligne

Demande du fondateur : « la gestion de produits de même nature, en se basant sur le prix, pour mettre de la concurrence et empêcher d'exagérer sur les prix… le client achètera toujours chez le moins cher » ; et « un chargement au milieu de l'écran avec le logo Hailand, pareil dans tout l'écosystème, l'animation sur les deux lettres HX ».

**Avant** ✅ constaté : la fiche commune existait (§ Phase 5) mais chaque offre faisait sa propre carte — le même produit apparaissait deux fois sur l'accueil ; l'offre recommandée pesait 60 % confiance / 25 % prix ; le vendeur ne voyait pas les prix des autres.

**Règles** (code partagé `packages/commerce/src/market.ts`, tests `market.test.ts`) :
- **Une carte par produit** (`groupByProduct`) sur l'accueil, les catégories et la recherche : l'offre affichée est **la moins chère en stock** ; à partir de 2 boutiques, la carte dit « dès … » et « N vendeurs · comparez » au lieu du nom de la boutique. Le lien ouvre l'offre affichée.
- **Page produit** : badge « Meilleur prix » ; bandeau vert « Moins cher chez … (… de moins) » quand on regarde une offre plus chère ; section « Comparer les N vendeurs », du moins cher au plus cher, avec l'écart en % au meilleur prix, la confiance, le délai, « Recommandée » et « vous regardez ».
- **Offre recommandée** (`rankOffers`) : confiance 45 %, prix 40 %, délai 15 %. Le prix compte **en proportion** du meilleur prix (meilleur ÷ prix) : 5 % plus cher ne coûte presque rien, 50 % plus cher coûte autant que 30 points de confiance. Une boutique sûre mais qui exagère perd la recommandation.
- **Côté vendeur** (`priceHint`, seuil `PRICE_WARN_PCT` = 15 %) : dans la fiche produit (ajout sur une fiche existante ou modification), encadré « vendu par N autres vendeurs · meilleur prix · prix habituel (médiane) » avec un message : meilleur prix / dans le marché / plus cher que le marché (> 15 % au-dessus de la médiane) / bien trop cher (> 30 %). Dans la liste des produits : « Meilleur prix sur HailandX » ou « +X % au-dessus du meilleur prix ». Rien n'est interdit : le vendeur reste libre de son prix, la vitrine et la recommandation font la concurrence.
- Seules les offres **actives** des boutiques **ouvertes** comptent (lecture publique déjà permise par RLS, aucune migration).

**Données de démonstration** : 25 offres de HailandShop sur les fiches de Djigo Shop, prix plus bas, égaux, plus hauts et un prix exagéré (miel +38 %) — `supabase/maintenance/2026-10-23_catalogue_demo_hailandshop.md`.

**Chargement « HX »** (remplacé le 2026-12-01 par le chargement « taquin », §87) (`packages/ui/src/Chargement.tsx`, styles `hx-chargement*` dans `tokens.css`) : au milieu de l'écran, le carré noir du logo ; le **H** (blanc) puis le **X** (vert citron) se tracent trait par trait, restent, s'effacent, en boucle (1,9 s) ; CSS seulement, mouvement réduit si le téléphone le demande ; calque transparent qui laisse l'en-tête utilisable ; `enLigne` pour un emplacement dans une carte. Remplace tous les « Chargement… » de HailandX, HailandX Vendeur, Hailand Flotte et Hailand Console, et sert de `loading.tsx` (changement de page) dans les 4 applications. **Copies conformes** dans NavigationX (`src/ui/Chargement.tsx`) et HailandMap (`src/components/Chargement.tsx`) — modifier les trois ensemble. Les écrans d'ouverture (une fois par onglet) ne changent pas.

## 40. Simulation complète acheteur ↔ vendeur (2026-10-23) ✅ faite en production ; 🔧 corrections proposées, en attente d'accord

Demande du fondateur : « une utilisation complète entre acheteur et vendeur… divers achats, différents avis, retours du vendeur… tous les cas… un rapport… voir toutes les statistiques dans Djigo Shop et HailandShop… paiement en espèces ».
**Méthode** : les **vraies fonctions de la base**, appelées au nom de chaque compte (rôle `authenticated` + identité du compte, exactement ce que font les applications), avec les acheteurs **610 01 04 19** et **623 77 01 66** (adresses enregistrées par le fondateur dans NavigationX), les vendeurs Djigo Shop et HailandShop, le 610 comme livreur, l'équipe pour la Console. Détail des données et retrait : `supabase/maintenance/2026-10-23_simulation_achats.md`.

**Ce qui marche** ✅ constaté : commande multi-boutiques (un colis par boutique) ; codes promo en pourcentage et en montant, réutilisation refusée (« une fois par client ») ; stock contrôlé (« stock insuffisant ») et décompté ; préparation → mission → acceptation → retrait par QR → remise par code ; **remise refusée à 14 km** de l'adresse ; faux code compté puis bon code accepté ; le livreur ne peut pas lire le code de remise ; avis seulement après remise ; avis signalé puis maintenu ; litige avec messages, décision et remboursement ; **grand livre équilibré au franc près** (commission 8 %, 80 % des frais au livreur) ; versements aux boutiques et remboursement payé ; **journal de la Console complet** (motifs compris) ; statistiques vendeur (ventes du jour, clients pseudonymes avec quartier, sources WhatsApp / Facebook / TikTok / application) ; indices de confiance recalculés (Djigo Shop 57, HailandShop 65 — note 3,75 avec l'avis « trop cher »).

**Anomalies et améliorations** (🔴 à corriger, 🟠 important, 🟡 amélioration) :
| # | Constat | Correction proposée |
|---|---|---|
| A1 🔴 | `fn_parcel_cancel` teste « administrateur » **avant** vendeur et acheteur : un administrateur qui est aussi vendeur ou acheteur annule « au nom de l'équipe » (libellé faux, motif non exigé, étapes non contrôlées). Constaté sur les 2 annulations (corrigées à la main). | Ordre vendeur → acheteur → équipe (migration). |
| A2 🔴 | Notifications de litige destinées au **vendeur** (« Un acheteur a signalé un problème », « Nouveau message », « Litige tranché ») : lien `/commandes/<commande>` → elles s'affichent dans **HailandX acheteur**, pas dans HailandX Vendeur, et mènent à une commande que le vendeur n'a pas passée. | Lien `/vendeur/commandes/<colis>` (migration). |
| A3 🟠 | Notifications d'**équipe** (« Litige à traiter », « Avis signalé ») : lien `/admin` → affichées dans le fil acheteur de HailandX ; la Console n'a pas de centre de notifications. | Préfixe `/console`, exclu de HailandX ; pastille dans la Console. |
| A4 🟠 | Plafond d'espèces : seul l'argent **déjà en main** est compté, pas celui des missions acceptées non livrées (on peut accepter plusieurs missions et dépasser le plafond). Plafond par défaut de 1 000 000 GNF : **6 colis sur 13** le dépassaient (téléphones, AirPods). | Compter les missions en cours ; plafond par défaut à décider (ex. 3 à 5 M). |
| A5 🟠 | Le **vendeur n'est pas prévenu** quand son colis est remis ni de l'argent crédité. | Notification « Colis remis — X GNF ajoutés à votre solde ». |
| A6 🟠 | Annulation par le vendeur pour **rupture** : le stock est **remis** (iPhone Graphite revenu à 2). | Demander « Remettre en stock ? » (non par défaut si rupture). |
| A7 🟡 | Litige : remboursement toujours du **colis entier** (455 000 GNF, dont 3 sachets de fonio que l'acheteur disait bons). | Remboursement partiel (par article ou montant). |
| A8 🟡 | Textes : « Nouvelle commande » sans produit ni montant ; « Colis annulé » côté vendeur sans dire qui ni pourquoi quand l'acheteur annule ; « en faveur de acheteur ». | Textes complétés. |
| A9 🟡 | Panier sur 2 boutiques = **2 frais de livraison** (42 500 + 35 500 GNF) ; l'avis 3★ le reproche. | Décision du fondateur : regrouper, ou l'afficher clairement avant de commander. |
| A10 🟡 | Grand livre : le séquestre est « libéré » à la remise alors que l'argent est encore chez le livreur ; le reversement d'espèces (5 M) n'a **aucune écriture** (seulement le solde du livreur et le journal). | Compte « espèces chez les livreurs » dans le grand livre. |
| A11 🟡 | Adresses enregistrées avec **500 m de précision** (relevé d'ordinateur ?) acceptées au niveau 2 → la remise est tolérée jusqu'à 650 m. | NavigationX : demander ≤ 50 m ou une correction sur la carte. |
| A12 ⚠️ | Les **4 comptes d'essai** (610, 612, 613, 623) sont **administrateurs** (`agents`) : droits d'équipe partout (préparer ou annuler les colis d'une autre boutique, notifications d'équipe). Les règles propres au vendeur et à l'acheteur n'ont donc pas pu être jouées en conditions réelles (elles sont couvertes par les tests automatiques). | Retirer le rôle aux comptes vendeur/acheteur, garder un compte d'équipe. |
| A13 🟡 | Statistiques : « ventes » compte aussi les colis **non encore remis**. | Distinguer « commandé » et « encaissé ». |
| A14 🟡 | Retrait en boutique sans contrôle de position (le QR suffit). | À garder tel quel ou ajouter la position (au choix). |

**Non vérifié** : les écrans (pas de code de connexion pour ces numéros dans cette session) ; les photos de remise (chemin valide, aucun fichier) ; Orange Money (non réglé) ; toutes les dates sont réelles (activité concentrée sur le 23 octobre).

## 41. Corrections de la simulation (2026-10-24) ✅ code, tests, migration appliquée en production

Accord du fondateur : « corrige A1 et A2 puis A3 à A6 ainsi que le reste ; laisse à 15 millions le plafond ; frais de livraison, choisis la meilleure option, celle des autres entreprises ; ne retire pas le rôle administrateur aux comptes vendeurs ».
Migration `supabase/migrations/2026-10-30_hailandx_corrections_simulation.sql` (idempotente), tests `supabase/tests/corrections.test.ts` (10 scénarios) ; suite complète 322 vérifications.

| # | Correction |
|---|---|
| A1 | `fn_parcel_cancel` : **vendeur**, puis **acheteur**, puis **équipe** — un administrateur qui vend ou achète annule avec son vrai rôle (motif exigé du vendeur). |
| A2 | Notifications de litige du vendeur → `/vendeur/commandes/<colis>` (HailandX Vendeur, fiche de la commande). Les notifications déjà envoyées sont corrigées par la migration. |
| A3 | Notifications d'équipe → `/console/litiges` ; HailandX acheteur ne montre plus `/vendeur…` ni `/console…` ; **Hailand Console** a un onglet **Notifications** (pastille des non lues). |
| A4 | `fn_courier_accept` compte l'argent en main **et** les espèces des missions acceptées ou en route ; plafond par défaut des nouveaux livreurs **15 000 000 GNF** (celui du livreur d'essai reste à 15 M). |
| A5 | À la remise, le vendeur reçoit « Colis remis au client — X GNF ajoutés à votre solde (commission déduite) ». |
| A6 | Annuler (Vendeur) : case « Remettre les articles en stock » — décochée d'office pour « Rupture de stock » (`p_restock`). |
| A7 | Litige : la Console peut **rembourser une partie** (montant facultatif ; vide = tout le colis). Partiel : le colis reste livré ; la boutique rend la somme moins la commission, Hailand rend la commission (`disputes.refund_gnf`). |
| A8 | Textes : « Nouvelle commande · 800 000 GNF — Pagne wax (Bleu) ×2 · quartier. À préparer. » (envoyée quand articles et montant sont connus) ; « Commande annulée par le client » ; « Litige tranché en votre faveur / en faveur de l'acheteur / du vendeur » avec le montant ; pas de double « Colis remis » après un litige. |
| A9 | **Frais de livraison** : un colis et un frais **par boutique** (pratique de Jumia, Amazon, Instacart : chaque boutique est un point de départ différent), mais désormais **affichés avant de commander** (`fn_delivery_quote`) : « Livraison depuis X · 12,3 km · 32 000 GNF » par boutique, explication quand il y en a plusieurs, **total à payer**. |
| A10 | Grand livre : compte `courier_cash` (espèces chez les livreurs) alimenté à la remise et vidé au reversement ; solde d'ouverture pour les espèces déjà en main ; tuile « Espèces chez les livreurs » dans Console → Argent. |
| A11 | Remise : tolérance de 150 m autour du point **désigné sur la carte** ; sans point désigné, 150 m + précision GPS **plafonnée à 100 m** (250 m au plus, au lieu de 650 m). **NavigationX** : au-delà de ±50 m, le bâtiment deviné n'est plus validable d'un geste — l'utilisateur le **touche sur la vue satellite** (le point devient l'adresse de livraison). |
| A12 | Gardé tel quel à la demande du fondateur (les comptes vendeurs restent administrateurs) ; A1 rend ce cumul sans effet sur les annulations. |
| A13 | `fn_shop_sales` renvoie aussi `delivered_gnf` : l'accueil Vendeur affiche « Commandé … · dont … encaissés », les statistiques aussi. |
| A14 | Retrait en boutique : **gardé sans contrôle de position** — le QR n'existe que sur le téléphone du vendeur, le livreur est donc forcément devant lui ; une position GPS imprécise bloquerait des retraits légitimes. La position est déjà enregistrée dans `delivery_events` quand elle est connue. |

**Mise en production (2026-10-24)** : partie 1 appliquée par Claude (anciennes fonctions renommées `fn_parcel_cancel_ancienne`, sans droits), le reste collé par le fondateur dans l'éditeur SQL (les questions de confirmation du connecteur expiraient). Vérifié : fonctions et droits, compte `courier_cash` (solde d'ouverture 1 877 000 GNF du livreur d'essai), `disputes.refund_gnf`, plafond par défaut 15 M, liens corrigés, devis de livraison (35 000 / 29 000 GNF, identiques à la simulation), ventes « encaissé » (4 613 000 sur 5 463 000 GNF chez HailandShop). Les PR peuvent être fusionnées.

## 42. HailandPay et le Syli, argent de test (2026-10-24) — ✅ étapes 0 à 4 (maquettes, base appliquée, écrans, essai complet en production) ; ✅ corrections H1 à H5 appliquées

**Demande du fondateur** : « ajouter de l'argent propre à Hailand afin de pouvoir simuler, vérifier les ajustements ou améliorations, afin que lorsque l'argent réel sera apte à être mis en place, tout soit déjà ok… on va appeler l'opérateur HailandPay ». Décisions du 2026-10-24 : monnaie **Syli** ; **recharge de test en libre-service jusqu'à 50 000 000 Syli** par compte ; **envois entre comptes dès maintenant**.

**Le Syli** : monnaie de la Guinée de 1972 à 1986 (« éléphant » en soussou), reprise comme **argent de test sans valeur**. **1 Syli = 1 GNF** : prix, frais, commissions identiques ; toujours affiché « Syli » avec la mention TEST ; jamais convertible en argent réel.

**Principe** : HailandPay est un **moyen de paiement** branché sur le circuit existant (séquestre, grand livre, remboursements, versements). Au passage à l'argent réel (Orange Money, Soutra Money, PayCard, Visa), **seul l'opérateur change** : montants, commissions, séquestre, écrans et contrôles auront déjà servi.

**Ce que fait HailandPay** :
1. **Portefeuille** pour chaque compte (acheteur, livreur) et pour chaque **boutique** (géré par le propriétaire) : solde, montant bloqué, historique (rechargé, payé, remboursé, reçu, envoyé, retiré).
2. **Recharge de test** en libre-service, **plafond cumulé 50 000 000 Syli par compte** ; au-delà, l'**équipe crédite** (ou débite) depuis la Console, **motif obligatoire**, inscrit au journal.
3. **Payer une commande** avec HailandPay : le portefeuille est débité à la commande, l'argent est **bloqué** (séquestre) jusqu'à la remise ; annulation ou litige tranché pour l'acheteur → **retour immédiat** dans le portefeuille (total ou partiel).
4. **À la remise** : la boutique reçoit le net (commission 8 % déduite) **dans son portefeuille**, le livreur reçoit son gain (80 % des frais) **dans le sien** — plus d'espèces à porter ni de versement manuel pour ces commandes. Les commandes en espèces gardent le circuit actuel.
5. **Envoyer / recevoir** entre comptes Hailand **par numéro** (ou QR) : nom du destinataire affiché masqué (« Mariama B. »), confirmation, **sans frais**, non annulable (l'équipe peut corriger) ; notification au destinataire.
6. **Retrait simulé** (vers « Orange Money (simulé) ») et passage **boutique → portefeuille du propriétaire**.
7. **Console → HailandPay** : Syli en circulation (créés − retirés), dans les portefeuilles, bloqués, recharges, crédits de l'équipe ; derniers mouvements ; **contrôle d'équilibre** (soldes = grand livre, au Syli près) ; créditer / débiter un compte.

**Écrans (maquettes v8, canevas HailandX — Maquettes)** : A1 portefeuille · A2 recharger · A3 envoyer · A4 recevoir · A5 payer une commande (HailandX) ; B1 portefeuille de la boutique (Vendeur) · B2 gains (Flotte) ; C1 HailandPay (Console).

**Base (prévu, étape 1)** : portefeuilles (compte ou boutique) avec solde et montant bloqué, verrouillés pendant chaque opération ; mouvements visibles par leur titulaire ; écritures au grand livre (compte `wallet`) pour que la Console vérifie l'équilibre ; `orders.payment_method` et `payments.provider` acceptent `hailandpay` ; fonctions de recharge, crédit d'équipe, envoi, retrait, paiement ; règlement et remboursement automatiques dans les fonctions existantes. Migration remise au fondateur à coller dans l'éditeur SQL (la confirmation du connecteur expire).

**Étapes** : 0 plan et maquettes (fait) → 1 base et tests → 2 HailandX (portefeuille, envoi, paiement) → 3 Vendeur, Flotte, Console → 4 essai complet en Syli (même scénario que la simulation §40) et rapport.

⚠️ **Avant l'argent réel** : garder de l'argent réel pour le compte des gens (soldes de portefeuille) exige en principe un **agrément de la BCRG** (établissement de monnaie électronique) — ⚠️ à vérifier. Le Syli d'essai n'est pas concerné. Au passage au réel : s'appuyer sur un opérateur agréé, ou obtenir l'agrément.

**Étape 1 — base (2026-10-24)** ✅ code et tests ; ✅ migration appliquée par le fondateur (éditeur SQL) et vérifiée (essai annulé : recharge, recherche « Compte Hailand · 6•• •• 19 », envoi de 250 000 Syli) : `supabase/migrations/2026-10-31_hailandpay.sql`, tests `supabase/tests/hailandpay.test.ts` (12 scénarios) ; suite complète 334 vérifications.
- Tables `wallets` (compte ou boutique, solde jamais négatif, total rechargé) et `wallet_movements` (historique) ; lecture par le titulaire et l'équipe, **aucune écriture directe**.
- `private.wallet_move` : le seul chemin qui change un solde (verrou, refus « solde HailandPay insuffisant », historique et grand livre écrits ensemble).
- Paiement : `fn_place_order(…, 'hailandpay')` débite à la commande, `payment_status = bloque` ; rien à encaisser pour le livreur.
- Règlement automatique (déclencheur `ledger_hailandpay` sur le grand livre) : à la remise, net de la boutique et gain du livreur versés dans leurs portefeuilles ; remboursement (annulation, litige total ou partiel) versé à l'acheteur ; ce qu'une boutique rend est repris sur son portefeuille.
- Fonctions : `fn_wallet_me`, `fn_wallet_topup` (plafond cumulé 50 M), `fn_wallet_lookup` (nom masqué), `fn_wallet_transfer` (notification « Vous avez reçu … Syli »), `fn_wallet_withdraw` (simulé), `fn_shop_wallet_to_owner`, `fn_wallet_admin_adjust` (équipe, motif, journal), `fn_hailandpay_overview` (masse, bloqué, recharges, crédits, retraits, **portefeuilles déséquilibrés : 0**).
- Scripts de remise à zéro des comptes : sauvegardent et vident aussi `wallets` et `wallet_movements`.
- Sans effet sur les applications en ligne tant qu'elles ne proposent pas HailandPay (les autres moyens de paiement sont inchangés) : la migration peut être appliquée avant l'étape 2.

**Étapes 2 et 3 — écrans (2026-10-24)** ✅ code, types, 338 tests, builds des 4 applications ; ⏳ pas encore essayé à l'écran avec un vrai compte (étape 4) :
- Paquets communs : `@hailandx/commerce` `syli.ts` (`formatSyli`, plafond et paliers de recharge, libellés des 13 mouvements, QR `hailandpay:<numéro>`, 4 tests) ; `@hailandx/kit` `HailandPay.tsx` (`useWallet` → `fn_wallet_me`, `TestBand` « argent de test, sans valeur réelle », `WalletCard`, `MovementList`, `WithdrawForm` → `fn_wallet_withdraw`) ; 7 icônes ajoutées ; notifications de type `paiement` avec l'icône 💳.
- **HailandX** (maquettes A1 à A4) : `/compte/hailandpay` (solde, bloqué, Recharger · Envoyer · Recevoir · Retirer, historique) ; `recharger` (paliers 1 / 5 / 10 / 20 M, jauge du plafond de 50 M) ; `envoyer` (numéro ou QR → nom masqué → montant → confirmation « sans frais, ne s'annule pas » → envoyé) ; `recevoir` (QR et numéro, partager / copier) ; `retirer` (simulé : Orange Money, Soutra Money, PayCard, banque). Ligne **HailandPay** avec le solde dans Compte. **Paiement à la commande** : choix « HailandPay » avec le solde, le solde après paiement, refus et lien « Recharger » si le solde ne suffit pas ; suivi de commande : « Payé avec HailandPay » (bloqué jusqu'à la remise / versé au vendeur / rendu) et « vos Syli sont rendus » en cas d'annulation.
- **HailandX Vendeur** (B1) : page Argent → bloc **HailandPay** de la boutique (solde, à recevoir à la remise, « Vers mon portefeuille » → `fn_shop_wallet_to_owner`, retrait simulé, mouvements).
- **Hailand Flotte** (C1) : Mes livraisons → **gains HailandPay** (solde du portefeuille, total gagné sur les livraisons payées en Syli, retrait simulé, lien vers HailandX).
- **Hailand Console** (D1) : nouvelle page **HailandPay (test)** → `fn_hailandpay_overview` (Syli dans les portefeuilles, bloqués, recharges, crédits / débits de l'équipe, retraits, **contrôle d'équilibre** solde = grand livre, 30 derniers mouvements) ; **créditer / débiter** un compte (numéro) ou une boutique avec motif obligatoire et confirmation (`fn_wallet_admin_adjust`, inscrit au journal, titulaire prévenu).

**Étape 4 — essai complet en production (2026-10-24, accord du fondateur : « oui vas-y pour l'essai complet »)** ✅ — détail, soldes et recette de retrait : `supabase/maintenance/2026-10-24_essai_syli.md`.
- Joué par les vraies fonctions, au nom de chaque compte : recharges (623 : 5 000 000, 610 : 400 000) ; 5 commandes payées HailandPay (dont une sur 2 boutiques) ; annulation par l'acheteur et par la boutique (Syli rendus aussitôt) ; envoi de 300 000 Syli 623 → 610, qui paie ensuite une commande avec ; 4 colis retirés et remis par le livreur 610 ; 3 litiges (remboursement total, geste de 60 000, décision pour le vendeur) ; boutique → propriétaire ; 2 retraits simulés ; crédit et débit de l'équipe.
- ✅ **8 refus attendus** (solde insuffisant à la commande, envoi à soi-même, numéro inconnu, envoi ou retrait au-delà du solde, boutique d'autrui, recharge au-delà du plafond, montant nul), messages clairs, rien d'écrit.
- ✅ **Tous les montants justes au Syli près** : boutique = articles − 8 %, livreur = 80 % des frais, **espèces du livreur inchangées** (rien à encaisser), reprise sur la boutique = sa part nette, remboursement partiel = 60 000 rendus et 55 200 repris.
- ✅ **Équilibre** : 5 140 000 Syli injectés (recharges + crédit − débit − retraits) = 5 068 300 dans les portefeuilles + 71 700 de commission Hailand ; séquestre et sommes dues à 0 ; **0 portefeuille déséquilibré** (contrôle de la Console).
- Anomalies relevées (aucune ne fausse un montant) :
  - **H1** 💡 textes des notifications en GNF pour une commande payée en Syli : le vendeur lit « 87 400 GNF ajoutés à votre solde », l'acheteur « 380 000 GNF vous seront remboursés » alors que les Syli sont **déjà** dans son portefeuille. Correction proposée : texte selon le moyen de paiement (« … Syli versés dans le portefeuille HailandPay de la boutique », « … Syli rendus dans votre portefeuille »).
  - **H2** 💡 un compte sans nom dans son profil apparaît comme « Compte Hailand » seul dans la notification « Vous avez reçu … » : ajouter le numéro masqué de l'envoyeur (« Compte Hailand · 6•• •• 66 »).
  - **H3** 💡 crédit ou débit de l'équipe sur une **boutique** : le propriétaire n'est pas prévenu (il l'est pour un compte). Correction proposée : le prévenir dans HailandX Vendeur.
  - **H4** ⚠️ décision du fondateur : un remboursement **total** par litige rend les articles (380 000) mais **pas les frais de livraison** (29 000), comme pour les paiements en espèces ou Orange Money. La plupart des places de marché les rendent quand la faute vient du vendeur.
  - **H5** ⚠️ décision du fondateur : ce remboursement ne remet pas l'article en stock (logique pour un article abîmé ; l'annulation, elle, demande « remettre en stock ? »).
  - Rappel : les 4 comptes d'essai sont administrateurs ; ils reçoivent donc aussi « Litige à traiter » et voient tous les portefeuilles. La lecture réservée au titulaire est vérifiée par les tests automatiques ✅, pas sur ces comptes.
- Les données d'essai sont gardées pour que le fondateur voie les écrans (portefeuilles, historique, page HailandPay de la Console) ; la recette de retrait est prête.

**Corrections H1 à H5 (2026-10-24, accord du fondateur : « oui corrige H1 à H3, rends les frais et remets en stock »)** ✅ migration `supabase/migrations/2026-11-01_hailandpay_corrections_essai.sql` appliquée en production (uniquement des `create or replace`) et vérifiée par un scénario annulé :
- **H1** : notifications selon le moyen de paiement : « 193 200 Syli versés dans le portefeuille HailandPay de la boutique », « 239 000 Syli rendus dans votre portefeuille HailandPay (articles et livraison) », annulation « vos Syli sont rendus… » ; inchangé en GNF pour les espèces et Orange Money.
- **H2** : « Vous avez reçu … Syli — De Compte Hailand · 6•• •• 66 : « … » » (nom et numéro masqués de l'envoyeur).
- **H3** : crédit ou débit de l'équipe sur une boutique → ses membres sont prévenus (« … Syli (boutique) », lien Argent de HailandX Vendeur).
- **H4** (règle, **tous moyens de paiement**) : litige tranché pour l'acheteur avec remboursement **total** → les **frais de livraison sont rendus aussi**, **repris à la boutique** (le litige est tranché contre elle) ; le livreur garde son gain, la commission est rendue à la boutique comme avant. Le remboursement partiel ne change pas.
- **H5** : ce remboursement total **remet les articles en stock**.
- Tests : 13 scénarios HailandPay (+1 : remboursement total, frais, stock, textes ; vérification de la notification de la boutique), suite complète **339**.

## 43. Paiement en ligne par Chap Chap Pay (2026-10-25) — ✅ code et tests ; ✅ migration appliquée (2026-12-16), clés à poser, essai en mode test

**Demande du fondateur** : brancher les API de Chap Chap Pay (compte marchand « Hailand » ouvert le 2026-10-25, KYC en cours : RCCM à fournir). Site déclaré : `https://hailandx-hdxk.vercel.app/`.
**Sources** : Référence API copiée par le fondateur depuis son tableau de bord (OpenAPI 0.1.0) ✅ ; modules publics PrestaShop (`mapaycard/ccp-prestashop`) et WooCommerce (`NabySidime/ccp-woocommerce`) ✅ ; guide public `chapchappay.com/guide` ✅.
**Ce qu'on sait de l'API** ✅ : `POST /api/ecommerce/create` (en-têtes `CCP-Api-Key` et `CCP-HMAC-Signature` = HMAC-SHA256 hexadécimal du corps JSON brut avec la clé d'encryptage) → `operation_id` + `payment_url` (page où le client choisit Orange Money, MTN MoMo, PayCard, Soutra Money, Kulu, Akiba ou carte) ; notification `callback_url` signée sur le corps brut (statuts `success` définitif, `canceled`, `failed`, `error`, `expired` après 72 h ; envois multiples possibles ; réponse 2xx en 20 s, 5 nouvelles tentatives si injoignable) ; statut `GET /api/ecommerce/{operation_id}` (répond `completed` pour un paiement réussi) ; frais `fee_handling` `deduct` (par défaut, payés par le marchand) ou `add` ; comptes de test (Orange Money 720000001 réussi / 720000002 échec, MTN 760000001 / 760000002, PayCard 111000001 / 111000002 avec code 0000, carte 2303779999000275, CVV 123) — **uniquement avec la clé de test**. Règlements (payout) disponibles par API (non branchés).
**Choix** : le moyen de paiement de la commande reste `orange_money` (= payé d'avance, argent bloqué jusqu'à la remise ; tout le circuit séquestre / règlement / remboursement existe déjà) ; le fournisseur qui encaisse est noté `payments.provider = 'chapchappay'`. Frais : `deduct` (le client paie le prix affiché). Réglage `payment_mode` : `simulation` → `chapchappay_test` (vraie page, clés de test, équipe seulement) → `chapchappay` (ouvert à tous, clés de production).
**Code** :
- Base : `supabase/migrations/2026-11-02_chapchappay.sql` (colonnes de suivi dans `payments`, `fn_pay_attach`, `fn_pay_provider_status`, `fn_pay_start` et `fn_payment_confirm` mises à jour, modes du réglage) ; tests `supabase/tests/chapchappay.test.ts` (5). ⚠️ Contient un `drop constraint` : **à coller dans l'éditeur SQL**.
- HailandX : `src/lib/chapchappay.ts` (signature, vérification en temps constant, lecture des notifications, appels création / statut ; 6 tests), `src/lib/settlePayment.ts` (seul `success` confirme, montant vérifié par la base, idempotent ; 2 tests), routes `POST /api/paiement/chapchappay/demarrer` (au nom de l'acheteur ; réutilise un lien encore valide pour ne jamais faire payer deux fois), `/notification` (signature + clé API, puis statut), `/verifier` (au retour du client, demande le statut à Chap Chap Pay si la notification tarde).
- Écrans : à la commande, « Mobile Money ou carte » ; juste après, la page de paiement s'ouvre ; suivi de commande : « Payer maintenant », « Reprendre le paiement », paiement en cours de confirmation (« ne payez pas une seconde fois »), échec (« réessayer »), vérification au retour. Console → Paramètres : les 3 modes. Vendeur : « Payé en ligne » ; corrigé au passage : une commande HailandPay s'affichait « Espèces à la remise ».
**Mise en service (à faire par le fondateur, dans l'ordre)** :
1. Régénérer les clés **Test** (elles ont été visibles sur une capture) ; ne jamais les coller dans une conversation ni dans le dépôt.
2. Coller `2026-11-02_chapchappay.sql` dans l'éditeur SQL de Supabase.
3. Vercel → projet HailandX → variables : `CCP_API_KEY` (clé API) et `CCP_ENCRYPTION_KEY` (clé d'encryptage HMAC), environnement Production ; vérifier que `SUPABASE_SERVICE_ROLE_KEY` y est ; redéployer.
4. Console → Paramètres → Paiement en ligne → « Chap Chap Pay — test, équipe » (motif).
5. Essai par l'équipe avec les comptes de test, puis rapport.
6. KYC validé → clés de **Production** dans Vercel → mode « ouvert à tous ».

**Mise en service (2026-10-25)** ✅ migration collée et vérifiée, clés posées dans Vercel (routes : « signature invalide » sans signature, donc configurées), mode « Chap Chap Pay — test, équipe ».
- **Essai 1 ✅ (fondateur, compte 623, Orange Money de test 720000001)** : commande de 6 620 000 GNF → page Chap Chap Pay → retour → `payments` : `chapchappay`, `paye`, `provider_status = success`, `provider_method = orange_money`, `provider_test = true`, référence `ECOM-ORA-…` ; commande `bloque`, une écriture « paiement » au séquestre.
- Essai 2 bloqué avant le paiement : le canapé n'avait plus de stock (2 exemplaires : une commande en espèces du 2026-10-24 et l'essai 1). Refus correct, mais le message montrait l'identifiant de l'offre → corrigé : nom du produit, de la variante et de la boutique (`src/lib/orderError.ts`, 2 tests). À refaire avec un autre produit (compte 720000002 : échec attendu).

**Annulation automatique des commandes en ligne impayées (2026-10-25, accord du fondateur : « oui fais l'annulation automatique »)** ✅ code et tests ; ⏳ migration `supabase/migrations/2026-11-03_annulation_impayes.sql` à coller dans l'éditeur SQL (active `pg_cron`, contient un `drop trigger`).
- `private.expire_unpaid_online_orders(72)`, **toutes les heures (minute 17, tâche `hailandx-commandes-impayees`)** : une commande « Mobile Money ou carte » encore à payer **72 h** après sa création est annulée (`cancelled_by = equipe`, motif « Paiement non reçu dans les 72 h… »), ses articles **reviennent en stock**, l'acheteur et la boutique sont prévenus, le lien de paiement est oublié ; une ligne au journal de la Console. **On attend** si un lien de paiement a moins de 73 h (le client a pu commencer à payer tard) ; une commande payée n'est jamais touchée.
- **Paiement tardif** (confirmé après l'annulation) : déclencheur `orders_refund_if_cancelled` → encaissé puis aussitôt **compté à rembourser** (grand livre : séquestre à zéro, acheteur créditeur ; paiement `rembourse`), acheteur et équipe prévenus (Console → Argent → Remboursements).
- `fn_pay_start` refuse une commande entièrement annulée ; le suivi de commande n'affiche plus « Payer » pour elle.
- Tests : 3 scénarios de plus dans `supabase/tests/chapchappay.test.ts` (8) ; suite complète 357.
- ⚠️ Au premier passage, la commande en ligne impayée du 2026-10-21 (`0a3a2c16…`, essai) sera annulée et son stock rendu.

**Tarifs Chap Chap Pay (tableau de bord du fondateur, 2026-10-25)** ✅ E-Commerce : PayCard, Orange Money, MTN MoMo, Kulu, Soutra Money, Akiba **2 % + 200 GNF** par paiement ; carte bancaire **2,5 % + 200 GNF**. Avec `fee_handling = deduct` (choisi), ces frais sont **pris sur la part de Hailand** : le client paie le prix affiché. Exemples (commission 8 % des articles + 20 % des frais de livraison) : commande de 210 000 + 29 000 GNF → frais Chap Chap Pay 4 980, revenu Hailand 22 600, reste 17 620 ; 55 000 + 29 000 → frais 1 880, revenu 10 200 ; 6 500 000 + 35 000 → frais 130 900, revenu 527 000. La commission couvre toujours les frais. ⚠️ Coûts non couverts : une commande payée puis annulée est remboursée en entier, les frais (≈ 2 %) restent perdus pour Hailand ; les envois d'argent aux vendeurs et aux clients (Orange Money, virement) ont leurs propres frais, non comptés au grand livre.
**Annulation automatique en service (2026-10-25)** ✅ `pg_cron` 1.6.4 activé, tâche `hailandx-commandes-impayees` planifiée (minute 17 de chaque heure), déclencheur du paiement tardif en place.

## 44. Tarifs de livraison réglables dans la Console (2026-10-25) — ✅ code, tests, migration appliquée ; ✅ grille du fondateur en service

**Demande du fondateur** : « rendre les tarifs modifiables dans la console » ; vérifier la formule avec son exemple (moto-taxi rond-point T8 → sa maison certifiée à Samatran Plateau : **7 000 GNF**).
**Mesure de l'exemple** ✅ : rond-point T8 = OSM way 690247427 (croisement Transversale 8 / autoroute Le Prince), centre **9.677143, -13.543619** ; maison du fondateur = bâtiment certifié de sa déclaration (base, code `GN-CKY-01-05-016-0001`), point **9.692995, -13.564368**. **À vol d'oiseau : 2 877 m** ; par la route (OSRM) 3,65 km, ~6 min (rapport ≈ 1,27).
**Constat** : avec la formule de départ (6 000 + 2 100 × km, minimum 8 000, arrondi à 500), la livraison T8 → Samatran coûte **12 000 GNF**, soit ≈ 1,7 fois le moto-taxi. Une grille « B » 4 000 + 1 100 × km, minimum 6 000 donne **7 000 GNF** (proposée, au fondateur de choisir).
**Code** :
- Base : `supabase/migrations/2026-11-04_tarifs_livraison.sql` — 3 réglages `delivery_base_gnf` (6000), `delivery_per_km_gnf` (2100), `delivery_min_gnf` (8000) ; calcul unique `private.delivery_fee(km)` utilisé par `fn_delivery_quote` et `fn_place_order` (même résultat qu'avant tant que les réglages ne changent pas) ; aperçu `fn_delivery_fee_preview(km)` ; `fn_console_setting_update` accepte ces clés (base et minimum 0 à 1 000 000 GNF, prix par km 0 à 100 000). Seulement des `create or replace` et un `insert … on conflict do nothing` : applicable par `apply_migration` avec l'accord du fondateur.
- Console → Paramètres : les 3 réglages en GNF, avec un **aperçu avant / après** (T8 → Samatran 2,9 km, 1, 5 et 10 km) ; motif obligatoire, journal ; s'applique aux nouvelles commandes seulement.
- Tests : `supabase/tests/tarifs.test.ts` (2 : valeurs de départ = 12 000 à 2,88 km ; grille B = 7 000 enregistré sur la commande ; seul le fondateur modifie, bornes contrôlées), `apps/console/src/lib/format.test.ts`.
**Tronçon** (question du fondateur) : un tronçon est une portion de trajet entre deux repères connus (carrefour, rond-point, marché) ; les taxis collectifs et souvent les motos fixent leur prix par tronçon (prix fixe par portion, additionné). Notre formule « prise en charge + prix au km » en est l'équivalent continu. 💡 Plus tard : un tarif par moyen de déplacement (moto, tricycle, voiture) — non codé.
**En service (2026-10-25)** ✅ : migration présente en production (collée par le fondateur dans l'éditeur SQL). **Grille choisie par le fondateur : 4 000 + 1 100 GNF/km, minimum 6 000** — appliquée par `fn_console_setting_update` au nom du fondateur, 3 lignes `parametre_modifie` au journal. Contrôle en base : 1 km → 6 000 · T8 → Samatran (2,88 km) → **7 000** · 5 km → 9 500 · 10 km → 15 000 · 15 km → 20 500 GNF.
**Répartition d'une commande** (réglages en service : commission 8 % des articles, livreur 80 % des frais de livraison, Chap Chap Pay 2 % + 200 GNF du total payé en ligne, 2,5 % + 200 par carte, pris sur la part de Hailand) — exemple article 55 000 GNF livré T8 → Samatran (7 000) : acheteur paie 62 000 ; vendeur 50 600 ; livreur 5 600 ; Hailand 5 800 brut (4 400 commission + 1 400 sur la livraison), 4 360 net après Chap Chap Pay (1 440) ; en espèces : pas de frais Chap Chap Pay, Hailand garde 5 800. ⚠️ Le livreur reçoit 5 600 pour un trajet qu'un moto-taxi fait payer 7 000 : à surveiller pour recruter (réglage `courier_share_bps`).
**Part du livreur portée à 90 % (2026-10-25, demande du fondateur)** ✅ `courier_share_bps` 8000 → 9000 (journal `parametre_modifie`). Nouvelle répartition, article 55 000 + livraison T8 → Samatran 7 000 = 62 000 payés : vendeur 50 600 ; livreur **6 300** ; Hailand 5 100 brut (4 400 + 700), **3 660 net** en ligne après Chap Chap Pay (1 440), 5 100 en espèces. Article 210 000 à 5 km (9 500) : livreur 8 550, Hailand 17 750 brut / 13 160 net. Article 15 000 à 1 km (6 000) : livreur 5 400, Hailand 1 800 brut / 1 180 net. Les colis déjà remis gardent leur répartition.
**Prix stratégique (2026-10-25, délégué par le fondateur : « le livreur doit gagner un peu plus qu'un taxi motard »)** ✅ en service : **4 500 + 1 500 GNF/km, minimum 6 000**, livreur 90 %. T8 → Samatran (2,88 km) : l'acheteur paie **9 000**, le livreur reçoit **8 100** (moto-taxi : 7 000, soit +16 %), Hailand 900. Autres distances : 1 km 6 000 (livreur 5 400) · 5 km 12 000 (10 800) · 10 km 19 500 (17 550) · 15 km 27 000 (24 300). ⚠️ Calé sur **un seul** prix de moto-taxi connu : à vérifier avec un trajet court et un long. Article 55 000 livré T8 → Samatran : acheteur 64 000 ; vendeur 50 600 ; livreur 8 100 ; Hailand 5 300 brut (4 400 + 900), 3 820 net en ligne (Chap Chap Pay 1 480).

## 45. Annulation tardive : frais retenus après le départ du livreur (2026-10-25) — ✅ code, tests, migration appliquée en production

**Demande du fondateur** : « lorsqu'un client passe une commande et n'a pas annulé tout de suite, il attend que le livreur ait commencé sa mission pour annuler, alors à partir de là déjà des frais pourront s'appliquer, on lui restituera son argent bien sûr mais après avoir pris ce que ça a exactement coûté au livreur et à Hailand ».
**Avant** : l'acheteur ne pouvait annuler qu'avant la préparation (`attente_vendeur`) ; le livreur n'était jamais payé pour une course annulée.
**Règle** :
| Stade du colis | Retenu à l'acheteur | Va à |
|---|---|---|
| Avant qu'un livreur accepte (`attente_vendeur`, `prepare`, `mission_proposee`) | rien | — |
| Livreur parti vers la boutique (`accepte`) | 50 % des frais de livraison (`cancel_fee_accepte_bps`) | livreur |
| Colis en route (`retire`) | 100 % des frais de livraison (`cancel_fee_retire_bps`) — course + retour à la boutique | livreur |
| + payé par Chap Chap Pay, à partir de `accepte` | frais réels du paiement sur ce colis (2 % + 200 GNF au prorata ; carte 2,5 %) | Hailand (qu'il a payés à Chap Chap Pay) |
Hailand ne prend **aucune commission** sur un colis annulé. Exemple T8 → Samatran (article 55 000 + livraison 9 000 = 64 000) : annulé livreur en route vers la boutique → 4 500 au livreur, 1 480 de frais Chap Chap Pay, **58 020 rendus** (HailandPay : 59 500 rendus) ; annulé colis en route → 9 000 au livreur, 1 480, **53 520 rendus**.
**Autres cas** : la **boutique** annule après l'acceptation → l'acheteur est remboursé en entier, l'indemnité du livreur est reprise sur le solde de la boutique ; l'**équipe** annule → Hailand paie l'indemnité ; commande **en espèces** annulée par l'acheteur après le départ du livreur → rien à retenir, Hailand paie le livreur et le **paiement à la livraison est suspendu 30 jours** pour cet acheteur (Mobile Money et HailandPay restent ouverts).
**Code** :
- Base : `supabase/migrations/2026-11-05_annulation_tardive.sql` — colonnes `parcels.cancel_courier_gnf`, `cancel_provider_gnf`, `return_courier_id`, `returned_at` ; réglages `cancel_fee_accepte_bps` 5000 et `cancel_fee_retire_bps` 10000 (Console) ; `private.provider_fee_gnf`, `private.cancel_costs`, `fn_parcel_cancel_quote` (aperçu pour l'acheteur), `fn_parcel_cancel` (acheteur jusqu'à `retire`), `parcel_money_after` (indemnité `courier:gain_livreur`, `platform:frais_paiement_annulation`, `platform:indemnite_livreur`, `shop:annulation_vendeur`), `fn_parcel_returned` et `fn_my_returns` (retour du colis), `notify_parcel_events` (livreur prévenu), `fn_place_order` (suspension des espèces). Ajouts et `create or replace` seulement.
- HailandX : bouton « Annuler ce colis » jusqu'au colis en route ; après le départ du livreur, détail de ce qui est retenu et rendu avant confirmation ; rappel sur le colis annulé.
- Flotte : carte « Colis annulé par le client — rapportez-le à … » avec itinéraire et « Rendu à la boutique ».
- Vendeur : avertissement dans « Annuler » quand un livreur est déjà en route. Console → Paramètres : les deux taux.
- Tests : `supabase/tests/annulation_tardive.test.ts` (6) ; suite complète 366.
💡 **Suite** : refus du colis à la porte / client injoignable signalé par le livreur (mêmes frais, avec preuve photo et position) — non codé.
**En service (2026-10-25)** ✅ migration appliquée par Claude avec l'accord du fondateur (« oui applique la migration ») ; vérifié : 4 colonnes, 5 fonctions, réglages `cancel_fee_accepte_bps` 5000 / `cancel_fee_retire_bps` 10000. Les fonctions remplacées étaient identiques au dépôt (empreintes comparées).

## 46. Relevé d'adresse par la Flotte → certification niveau 3 dans HailandMap (2026-10-25) — 📄 plan validé, ⏸ en attente (le fondateur dira quand commencer), rien n'est codé

**Décisions du fondateur (2026-10-25)** ✅ :
- La Flotte relève l'emplacement du client **à chaque passage chez un client de niveau 1 ou 2** (première commande ou suivante) : « dès qu'il y a passage de la flotte, il y a passage au niveau 3 ».
- **Prime de 3 000 GNF par relevé, payée par Hailand** ; certification **offerte** au client, **aucun frais** ajouté à la commande. **Le niveau 3 payant est abandonné** (« pour éviter de faire fuir ») — remplace ECOSYSTEME §17.3.
- Le livreur **ne trace rien** : il touche les bâtiments sur la vue satellite (numérotés 1, 2, 3… dans l'ordre des touches), remplit une fiche courte par bouton ; **HailandMap trace** ensuite la cour et les bâtiments avec les fiches déjà prêtes.
- La **nature de l'occupation** se demande d'abord au client : **maison familiale** (toute la cour = une famille, pas d'appartements à détailler) ou **logements séparés** (étages, portes, bâtiments de la cour à détailler). Le formulaire d'enregistrement (HailandMap, NavigationX) est à revoir dans ce sens.

**Plan proposé (à valider)** :
- Étape 0 — maquettes : écrans Flotte (questions au client, carte satellite à touches numérotées, fiche par bouton, photo, envoi) et panneau « Relevés Flotte » de HailandMap.
- Étape 1 — base : tables `field_surveys` (un relevé par colis : nature, structure, entrée, photo, repère, logement du client, position et précision du livreur, état `a_verifier` / `accepte` / `refuse`) et `field_survey_points` (bâtiments touchés : numéro, coordonnées, fiche) ; occupation (`familial`, `logements`, `commerce`, `mixte`) dans `buildings` et `declarations` ; réglage `survey_bonus_gnf` 3000 ; prime `courier:prime_releve` / `platform:prime_releve` à l'acceptation ; contrôles d'authenticité (position du livreur, délai après la remise, photo prise sur place).
- Étape 2 — Flotte : relevé guidé juste après la remise, hors ligne possible, envoi en un geste.
- Étape 3 — HailandMap : onglet « Relevés Flotte » (prioritaire), carte centrée sur les points numérotés, fiches pré-remplies dans l'assistant de tracé, « Certifier » (rattache l'adresse du client, niveau 3, prime payée) ou « Refuser » avec motif ; question d'occupation ajoutée au formulaire.
- Étape 4 — HailandX (avis au client, notification « adresse certifiée grâce à votre livraison »), Console (prime réglable, taux d'acceptation par livreur), NavigationX (même question d'occupation), essai réel.
**Précisions du fondateur (2026-10-25)** ✅ : on commence par l'**étape 0 (maquettes)** ; **photo de l'entrée obligatoire** ; les **questions au client se posent après la remise** du colis (« le client sera de bonne humeur à la réception »). **Mise en attente** : « note ce plan, on en viendra après » — ne rien coder avant sa demande.
**Déroulé retenu pour le livreur** (après la remise) : 1) deux questions au client — qui habite ici (une famille · logements séparés · commerce/bureau/autre) et comment est le lieu (bâtiment seul · cour) ; 2) vue satellite centrée sur le livreur, entrée pré-placée à sa position GPS, bâtiments touchés et numérotés 1, 2, 3… ; 3) fiche courte par numéro (type pré-rempli, niveaux ; logements séparés : portes par étage + « le client habite ici », étage et porte) ; 4) photo de l'entrée (appareil photo, pas la galerie) + repère ; 5) récapitulatif et envoi (file d'attente hors ligne, photo ≈ 150 Ko). Garde-fous : livreur à moins de 60 m, relevé dans les 20 min après la remise, un relevé par adresse, prime versée seulement si HailandMap accepte. Avis au client à la commande (« le livreur relèvera votre adresse pour la certifier gratuitement », refus possible) ; « +3 000 GNF relevé » affiché sur la mission ; taux d'acceptation par livreur dans la Console.

## 47. Paiement en ligne par Djomy (2026-10-25) — ✅ code, tests, migration appliquée, clés posées ; ⏳ essai en sandbox

**Contexte** : Chap Chap Pay exige un RCCM pour le compte de production (KYC). Le fondateur a ouvert un compte **Djomy** (djomy.africa) au nom de **Loura Voyage SARL** (RCCM/GC-KAL/049.351A/2014, objet social « commerce général, prestation de services » ; Hailand déclaré comme son activité de place de marché) : sandbox et compte live, **aucune pièce demandée** à l'ouverture (⚠️ des pièces peuvent être demandées plus tard, avant un retrait ou au-delà d'un plafond).
**Sources** : documentation API v1.0 copiée par le fondateur depuis l'espace développeur ✅ ; plugin Odoo officiel `djoomy/djomy-odoo-plugin` (adresses `https://sandbox-api.djomy.africa/v1/` et `https://api.djomy.africa/v1/`, champs `accessToken`, `redirectUrl`, `transactionId`) ✅.
**Fonctionnement** : `X-API-KEY: <clientId>:<HMAC-SHA256(clientId, clientSecret)>` ; `POST /v1/auth` → jeton Bearer ; `POST /v1/payments/gateway` (montant en GNF, `payerNumber` au format 00224…, `merchantPaymentReference` = commande) → page Djomy (Orange Money, MTN MoMo, Soutra Money, PayCard, Visa/Mastercard) ; webhook `X-Webhook-Signature: v1:<HMAC-SHA256(corps brut, clientSecret)>` (V1 `data`, V2 `data.payment`) ; `GET /v1/payments/{id}/status`. Le webhook donne les **frais réels** (`fees`) : gardés dans `payments.provider_fee_gnf` et utilisés pour une annulation tardive (§45). Versements (payouts) disponibles par API, non branchés.
**Code** :
- `apps/hailandx/src/lib/djomy.ts` (+ tests, 7) ; routes communes `/api/paiement/demarrer` et `/api/paiement/verifier` (choisissent le fournisseur selon `payment_mode` / le paiement) ; webhook `/api/paiement/djomy/notification` ; les anciennes adresses Chap Chap Pay renvoient aux routes communes.
- Base : `supabase/migrations/2026-11-06_djomy.sql` — fournisseur `djomy`, colonne `payments.provider_fee_gnf`, modes `djomy_test` / `djomy`, `private.payment_provider`, `fn_pay_start`, `fn_pay_attach`, `fn_payment_confirm`, `fn_pay_provider_fee`, `private.provider_fee_gnf`. ⚠️ Contient un `drop constraint` : **à coller dans l'éditeur SQL**. Tests `supabase/tests/djomy.test.ts` (3) ; suite complète 376.
- Console → Paramètres : deux modes de plus (« Djomy — test, équipe », « Djomy — ouvert à tous »). HailandX : nom du fournisseur affiché selon le mode.
**À faire par le fondateur** : (1) coller la migration ; (2) Vercel (HailandX) : `DJOMY_CLIENT_ID`, `DJOMY_CLIENT_SECRET` (sandbox d'abord ; régénérer le secret montré en capture) ; (3) espace développeur Djomy → Webhooks : `https://hailandx-hdxk.vercel.app/api/paiement/djomy/notification` ; (4) Console → Paramètres → « Djomy — test, équipe » ; essai ; puis clés du compte live et « Djomy — ouvert à tous » après un vrai petit paiement.
**En service (2026-10-26)** ✅ PR fusionnée ; migration collée par le fondateur (vérifié : fournisseur `djomy`, `payments.provider_fee_gnf`, `fn_pay_provider_fee`, `private.payment_provider` à jour) ; clés `DJOMY_CLIENT_ID` / `DJOMY_CLIENT_SECRET` posées (la route du webhook en ligne répond « signature invalide » à un appel non signé, donc les clés sont lues). Mode en production encore `chapchappay_test`.

## 48. Versements aux vendeurs et aux livreurs (2026-10-26) — ✅ code et tests ; ⏳ migration à appliquer

**Question du fondateur** : « on parle de versement au vendeur, au livreur et à Hailand, mais où ? » — **Constat** : l'argent payé en ligne arrive sur le compte marchand de Hailand (Chap Chap Pay / Djomy, au nom de Loura Voyage SARL) ; le grand livre dit ce qui est dû à chacun ; l'équipe versait à la main sans savoir sur quel numéro.
**Décisions du fondateur (2026-10-26)** ✅ : Hailand **paie les frais** de versement ; versement **chaque semaine** ; argent disponible **48 h après la remise** ; sur une commande **en espèces, le livreur garde son gain** et ne reverse que le reste.
**Code** :
- Base : `supabase/migrations/2026-11-07_versements.sql` — tables `payout_methods` et `payouts` ; `fn_payout_method_set` (changement utilisable après 48 h, titulaire et équipe prévenus), `fn_my_payout_summary` (solde, disponible, en attente), `fn_payouts_due` et `fn_payout_record` (équipe), `private.payable_gnf` ; `parcel_money_after` (espèces : écritures `gain_garde_especes`) et `fn_parcel_handover` (espèces à reverser = encaissé − gain gardé) ; rappel `pg_cron` chaque lundi 8 h 07 (`hailandx-versements-hebdo`). Ajouts et `create or replace` seulement. Scripts de remise à zéro mis à jour (nouvelles tables).
- HailandX Vendeur → Argent : carte « Versements » (disponible, en attente 48 h, moyen de versement à choisir ou changer, versements reçus).
- Flotte → Mes livraisons : « Gains à recevoir » (livraisons payées en ligne) et moyen de versement ; texte des espèces à reverser corrigé.
- Console → Argent : « Versements de la semaine » (boutiques et livreurs, disponible, moyen et numéro complet, référence de l'envoi), blocages affichés (pas de moyen, moyen modifié < 48 h, rien de disponible).
- Tests : `supabase/tests/versements.test.ts` (3) ; tests d'espèces ajustés (commerce, corrections) ; suite complète 380.
**Suite** 💡 : envoi automatique par l'API Djomy (`POST /v1/payout-orders`, 5 bénéficiaires par envoi, webhook `payout.success` / `payout.failed`) — en attente des moyens et frais de versement de Djomy et du format exact d'un bénéficiaire (absent de la documentation copiée).

## 49. Phase de lancement : HailandX boutique « à la Shopify », commande sur place (2026-10-26) — 📄 décidé ; ✅ étape 0 maquettes v9 ; ✅ étapes 1 à 4 codées (2026-10-27)

**Décision du fondateur (2026-10-26)** : phase d'initiation, « la plus fragile » — **déployer le strict nécessaire**, évoluer selon les résultats. Modèle **Shopify** : HailandX sert aux **vendeurs** (boutique, produits, liens partagés) ; le **client n'arrive que par un lien** vers la fiche d'un produit et commande sur place ; Hailand encaisse et livre.
**Décisions (réponses « oui aux quatre »)** :
1. **Plus de vitrine globale** : pas d'accueil mélangeant les vendeurs, pas de recherche ni de comparaison entre vendeurs, pas de catégories ni de favoris côté client (données gardées en base, réactivables).
2. **Fiche produit refaite**, avec « Autres produits de cette boutique » et **page boutique** (ce vendeur seulement), comme Shopify.
3. **Panier limité à une seule boutique** (une commande = un vendeur = un colis).
4. **NavigationX mis de côté temporairement** : le parcours d'enregistrement de NavigationX (conseils → mesures GPS → bâtiment sur la vue satellite → informations → adresse prête) est **recopié tel quel** dans HailandX, pour le **client** (à la commande) et pour le **vendeur** (adresse de la boutique, HailandX Vendeur). Il écrit dans `declarations` comme aujourd'hui (compte unique : NavigationX retrouvera ces adresses à sa réouverture).
5. **Maquettes d'abord** : ✅ maquettes v9 (artefact « HailandX — boutique et commande sur place », 12 écrans : page sans lien pour les vendeurs, fiche, page boutique, panier + connexion SMS, adresse en 5 écrans, paiement, suivi, adresse du vendeur).
**Plan** : étape 0 maquettes ✅ → 1 fiche + page boutique + page d'accueil vendeurs, retrait de la vitrine → 2 panier une boutique + connexion SMS dans la commande → 3 parcours d'adresse recopié de NavigationX (client) → 4 même parcours dans HailandX Vendeur, retrait des redirections vers NavigationX → 5 essais réels, documentation.

**Étape 1 ✅ (2026-10-27)** — `apps/hailandx` : `p/[slug]` = fiche de l'offre du vendeur du lien (`?b=`), sans offres concurrentes ni produits d'autres boutiques ; `b/[slug]` = ses seuls produits par rayon, WhatsApp + Partager (`ShareButton`) ; `/` = page pour les commerçants (maquette A1) ; `/recherche`, `/favoris`, `/bienvenue` → `/` ; composants retirés : `RueStrip`, `DeliverTo`, `FollowButton`, `FavoriteButton`, `RecentSearches`, `WelcomeGate`, `WelcomeScreen`. 

**Étape 2 ✅ (2026-10-27)** — `lib/cart.ts` : une boutique par panier (`addToCart(..., replace)`, `cartShop`, `keepShop`) ; `panier` = étape 1 (articles d'un seul colis, « + Ajouter un autre produit de … », connexion SMS sur place si le compte n'est pas connecté ou n'a pas de nom) ; `commande` = adresse + paiement, refuse un panier mélangé ; `components/OrderSteps.tsx` ; `packages/kit/src/PhoneLoginInline.tsx` (+ `aUnNom`). La base accepte toujours plusieurs boutiques par commande (`fn_place_order`) : la règle est tenue par l'application. ⚠️ À essayer en ligne avec un vrai SMS.

**Étape 3 ✅ (2026-10-27)** — `packages/scorpion/src/parcours/` (importé par `@hailandx/scorpion/parcours`, chargé côté navigateur seulement) : `AdresseSurPlace` (orchestration, `usage` « client » ou « boutique »), `RegistrationGuide`, `GpsAcquisitionView` + `ScanAnimation` + `useGpsAcquisition`, `BuildingScan` (vue satellite Mapbox, contours OSM, bâtiments certifiés, « chez vous »), `ownBuilding`, `declarations` (`submitDeclaration`, `resolveAdminAddress`, `myDeclarations` ; client Supabase passé en paramètre). Copie fidèle de NavigationX (`RegistrationFlow` et `registration/*`) : ⚠️ **toute correction se fait des deux côtés** tant que NavigationX garde sa copie. Écarts voulus : couleurs HailandX ; étapes « Adresse · n sur 5 » ; infos = nom, type, étage, porte, repère (plus d'étages R+N) ; un bâtiment déjà au compte → « Utiliser cette adresse » ; **repli sans vue satellite** (absent de NavigationX, 💡 à y reporter). `apps/hailandx` : `components/AdresseClient.tsx`, `commande` (le parcours s'ouvre sur place, puis l'adresse créée est choisie), `adresse` (idem, `?next=`). Non fait : « Pas chez vous ? Montrer le bâtiment sur la carte » de la maquette (adresse sans mesure GPS) — ⚠️ à décider, car la base attend une position mesurée (`gps_point`). Essai : guide, GPS simulé, repli sans satellite et infos vérifiés à l'écran ; ⚠️ vue satellite et enregistrement réel à essayer en ligne (le jeton Mapbox refuse `localhost`).

**Étape 4 ✅ (2026-10-27)** — `apps/vendeur` : `components/AdresseBoutique.tsx` (maquette « VendeurAdresse » : « Où est votre boutique ? », « Localiser ma boutique », encadré « Vente ouverte au niveau 3 ») ; `Onboarding` (étape 1, « Changer », « Rattachez une adresse » : une nouvelle adresse est rattachée à la boutique existante), `reglages` (déménagement → même confirmation qu'avant : la vente se referme jusqu'à la nouvelle certification). La certification reste demandée ensuite (`fn_request_priority_certification`), inchangée. ⚠️ Vérifier que `NEXT_PUBLIC_MAPBOX_TOKEN` est posé dans les projets Vercel `hailandx-scorpion` et `hailandx-vendeur` et que le jeton autorise leurs domaines.

**Étape 5 ⏸ (2026-10-27, en attente — décision du fondateur : « je préfère attendre pour cette fonctionnalité »)** — assistant de fiche (photos + quelques mots → nom, catégorie, caractéristiques, description, points forts ; prix et stock toujours par le vendeur) et Console « Fiches à compléter ». Coût estimé présenté (⚠️ estimations, prix publics Anthropic au 2026-10-06) : environ 4 500 jetons d'images + 3 000 de consignes en cache + 1 500 reçus par fiche → Opus 5.5 ≈ 0,05 $ (≈ 450 GNF), Sonnet 5.5 ≈ 0,025 $, Haiku 5.5 ≈ 0,0015 $ ; lancement 100 vendeurs × 30 produits (×1,5 pour les « Refaire ») ≈ 225 $ / 110 $ / 7 $. Garde-fous proposés : plafond par boutique et par jour (20, réglable dans la Console), plafond de dépense chez Anthropic, mesure des jetons réels sur les 20 premières fiches. À la reprise : choisir le modèle et le plafond ; clé `ANTHROPIC_API_KEY` posée par le fondateur dans Vercel (`hailandx-vendeur`, `hailand-console`).

**Parcours fermé pour le client (2026-10-30, décision du fondateur)** — « le client venu par un lien reste dans la fiche, il n'en sort pas, pas de menu ; seulement le strict nécessaire pour passer sa commande et récupérer son colis ». Code : `layout` sans `BottomNav` (supprimé) ; `PhoneLogin` du kit accepte `homeHref={null}` (HailandX : logo sans lien) ; `adresse`, `commandes`, `panier`, `compte` sans lien vers `/` ; `components/SuiviCommande.tsx` (« Ma commande », colis en cours seulement). La page `/` (pour les commerçants) n'est plus liée nulle part côté client. Paiement en ligne : ouverture directe depuis la commande (voir journal du 2026-10-30).
**Fiche riche et assistant (2026-10-26)** — remarque du fondateur : « la fiche doit être très riche… pour chaque type et catégorie de produit ». La fiche détaillée par catégorie existe déjà (§34, `packages/commerce/src/fiche.ts`, `catalog_products.attributes`) : la nouvelle fiche l'affiche entièrement (en bref, description, points forts, caractéristiques selon la catégorie, mot du vendeur, livraison-paiement-retours, avis vérifiés, questions au vendeur, carte du vendeur) — maquettes A2 bis et A2 ter.
**Décisions** ✅ : **assistant de fiche** oui (le vendeur prend 2-3 photos et écrit quelques mots ; l'assistant — API d'Anthropic, clé posée par le fondateur dans Vercel — propose nom, catégorie, caractéristiques de la catégorie, description, points forts ; champs incertains « à confirmer » en orange ; **prix et stock toujours saisis par le vendeur** ; rien n'est publié sans sa validation ; indicateur « fiche complète à X % ») ; **note vocale : non pour l'instant** ; **l'équipe peut compléter les fiches** depuis la Console (journalisé, le vendeur est prévenu et peut corriger). Maquettes D1 à D5. ⚠️ Coût par fiche à estimer avant de brancher.

## 50. Argent des ventes : Hailand garde la main, 48 h de garantie (2026-11-01) — 📄 décidé ; ✅ code et tests ; ⏳ migration à appliquer

**Le modèle (fondateur, 2026-11-01)** : le client paie, l'argent arrive sur **le compte Chap Chap Pay de Hailand** (LOURA-VOYAGE SARL). Le « blocage » est notre comptabilité (séquestre au grand livre) : l'argent appartient au vendeur et au livreur, mais Hailand ne le verse pas encore. Le **QR** et le **code de remise** servent de **signature** (le bon colis remis au bon client). Le client a **48 h après la remise** pour signaler un problème, **avec un motif et une preuve** ; la part du vendeur n'est versable qu'après ces 48 h, et reste retenue tant qu'un litige est ouvert (l'équipe tranche). Ces règles iront dans le **contrat vendeur**, accepté pour entrer sur HailandX : elles découragent la vente de n'importe quoi. Le message « HailandX bloque l'argent » reste juste.

**Code** : `supabase/migrations/2026-11-08_reclamation_48h.sql` (`fn_open_dispute` : 48 h ; `private.payable_gnf` : retient aussi les ventes dont le colis est en litige ; uniquement des `create or replace`) ; tests `commerce` (48 h) et `versements` (litige retenu). Textes de la fiche : « 48 h, avec un motif et une preuve (photo) ».

**Distribution de l'argent** — documentation Chap Chap Pay lue (Guide + Référence API) : *Règlements (Payout API)* = vider le solde vers le compte de Hailand ; *PUSH API* = envoyer de l'argent vers Orange Money, MTN, PayCard, Kulu, Soutra, Akiba (Agent API avec permission PUSH, signature HMAC, solde suffisant ; détail des appels et frais **absents de la documentation fournie**). Décision proposée : **à la main au début** (Console → Argent → « Versements de la semaine », `fn_payouts_due` / `fn_payout_record`), puis **bouton « Envoyer » par ligne** dans la Console appelant la PUSH API après confirmation du fondateur, quand Chap Chap Pay aura fourni la référence PUSH et ses frais (essai d'abord avec les comptes de test, jamais avec un vrai numéro en mode test).

**Chap Chap Pay, à retenir** : aucun montant minimum n'est documenté ; le mode test ou production est décidé **par la clé API seule** (même adresse `chapchappay.com/api`) ; en mode test, un **vrai** numéro Orange Money/MTN/PayCard… est réellement **débité de 1 000 GNF** par paiement test — n'utiliser que les comptes de test (720000001…) tant que l'opération apparaît dans l'onglet Test.

## 51. Refonte de lancement : localisation, fiche, commande, vendeur (2026-11-12) — 🚧 en cours

**Demande du fondateur** : un premier modèle opérationnel de bout en bout — le vendeur partage le lien d'une fiche, le client commande et est trouvé par la localisation intégrée ; tout doit être simple, beau, rapide ; l'inutile disparaît. Décisions : certification **obligatoire** avant de vendre ; SMS au vendeur à chaque commande ; adresse sans être sur place acceptée pour les clients (« à confirmer par le livreur ») ; code direct, sans maquettes.

**Chantier 1 ✅** — Next.js 16.4.6 dans les quatre applications.

**Chantier 2 ✅ code (localisation)** — `packages/scorpion/src/attempts.ts` (`combineAttempts`, `guidanceFor`, `liveHint`, 5 tests) ; `parcours/AdresseSurPlace` : chaque tentative est gardée (même faible), la meilleure qui s'accorde avec les autres est retenue ; verdict « instable » → consignes renforcées ; `RegistrationGuide` affiche les consignes de l'essai n ; `BuildingScan` : `onOutside` (« Mon bâtiment n'est pas dans le cercle » → nouvel essai), mode `free` (`hors_cercle` après deux essais, `a_distance` pour un client absent : pas d'analyse, pas de cercle, pas de bâtiments certifiés proposés), repère de 3 m à l'endroit touché, repli sans jeton Mapbox ; `declarations.ts` envoie `located_by` et `gate_photo_path` ; Flotte : photo de l'entrée et avertissement « adresse montrée sans GPS » à la remise. Base : `2026-11-09_adresse_designee.sql` (deux colonnes, déclencheurs repris de la production avec ces seuls ajouts : point montré gardé sans limite de distance et **aucun rattachement certifié** quand `located_by <> 'gps'`). Une boutique se repère toujours sur place (pas de mode à distance). ⚠️ Vérifié à l'écran : consignes des essais 1 à 3, alternatives ; la carte (bouton hors du cercle, désignation libre) est à essayer en ligne (pas de jeton Mapbox dans l'environnement de travail). 💡 À reporter dans NavigationX. Non fait : lien de localisation envoyé au destinataire ; carte affichée pendant la mesure ; correction du point par le livreur (§46).

**Chantier 4 ✅ code (ajout de produit)** — `apps/vendeur/src/components/ProductEditor.tsx` : l'écran d'ajout ne montre que **photos, nom, prix, stock** puis « Publier » (écran de partage) ; tout le reste (prix barré, état, catégorie — par défaut celle de la boutique —, fiche détaillée, mot du vendeur, rayon) est replié dans « Plus de détails · facultatif » (ouvert d'office en modification). Retirés : la suggestion « déjà vendu sur HailandX » et la comparaison de prix (chaque fiche est propre au vendeur depuis §49).

**Chantier 5 ✅ code (interface vendeur)** — barre du bas à **4 onglets** : Accueil, Commandes, Produits, Boutique (`/plus`). Marketing, Clients et Équipe ne sont plus proposés (les pages existent encore, sans lien ; seule l'affiche QR reste accessible depuis Boutique). Accueil : « À faire maintenant » en premier, ventes, « Hailand vous doit », partage ; « Bien démarrer » réduit à 3 étapes (premier produit, partager un lien, logo) ; conseil du jour et indice de confiance retirés. « Ventes et visites » : ventes par jour, produits les plus vendus, visites des liens — rien d'autre.

**SMS au vendeur ✅ code, ⏳ à activer** — `apps/hailandx/src/lib/sms.ts` (3 tests) : à la confirmation du paiement (`settle`, une seule fois), chaque boutique de la commande reçoit un SMS (numéro du compte propriétaire, à défaut WhatsApp de la boutique). Fournisseur Twilio ; variables à poser par le fondateur dans le projet Vercel de HailandX : `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`. Sans elles rien n'est envoyé ; un échec n'empêche jamais la confirmation. ⚠️ Non essayé en réel (aucune clé dans l'environnement de travail).

**Chantier 3 ✅ code (fiche et suivi)** — `apps/hailandx/src/components/FraisLivraison.tsx` : sur la fiche, le client connecté qui a déjà une adresse voit les frais exacts et la distance (même calcul que la commande) ; sinon « calculée à l'adresse ». Suivi de commande : bouton « Écrire au vendeur sur WhatsApp » par colis (si la boutique a un numéro), tant que le colis n'est ni remis ni annulé.

**Base (2026-11-13, accord du fondateur)** : migration `2026-11-09_adresse_designee.sql` ✅ appliquée ; frais de livraison ✅ remis (base 4 500, par km 1 500, minimum 6 000).

**Lien de localisation ✅ code, ✅ migration appliquée le 2026-11-13 (essai annulé sur la base : adresse créée au compte du demandeur, code attribué)** — le client qui commande pour quelqu'un d'autre touche « Envoyer un lien au destinataire » sur la commande (`components/LienAdresse.tsx`) : il donne un nom, envoie le lien par WhatsApp, et la page attend. Le destinataire ouvre `/adresse/lien/<jeton>` **sur place, sans compte**, suit le même parcours (GPS, satellite, hors du cercle possible ; pas de « Je ne suis pas sur place ») ; l'adresse est créée au compte du demandeur (`fn_address_request_fulfil`), apparaît dans sa liste sous « Chez <nom> » et la commande continue. Lien à usage unique, valable 72 heures, dix en attente au plus. `AdresseSurPlace` reçoit pour cela `submit` (enregistrement fourni par l'application) et `allowRemote`.

**Correction du point par le livreur ✅ code, ✅ migration appliquée le 2026-11-13** — dans Flotte, à l'étape de remise, « Je suis à la bonne porte, le point est faux » : la position du livreur devient le point de remise (`parcels.dropoff_fix_*`), le guidage et le contrôle de distance s'y rapportent. Bornes : 600 m du point pour une adresse mesurée au GPS, 5 km pour une adresse montrée sur la carte ; colis en main seulement ; le code de remise et la photo restent exigés. 5 tests (`supabase/tests/lien-adresse.test.ts`).

**Défaut corrigé (constaté en production le 2026-11-13)** — aucune adresse n'avait été enregistrée depuis le 2026-10-23 : le parcours envoyait le libellé « Boutique » pour l'adresse d'une boutique, alors que `declarations.declared_label` n'admet que Domicile, Travail, Autre ; l'enregistrement échouait donc à la dernière étape côté vendeur. Le libellé envoyé est maintenant « Travail ». ⚠️ À confirmer par un essai réel du vendeur.

**Essai d'interface de HailandX Vendeur (2026-11-14) ✅** — tous les écrans parcourus dans un navigateur avec un faux compte (réponses de la base simulées : visiteur, compte sans boutique, boutique en attente, boutique ouverte). Corrigé : la connexion partagée (`packages/kit/src/PhoneLogin.tsx`, donc aussi HailandX, Flotte et Console) a une flèche de retour, valide le code seule, groupe le numéro (`phone.ts`, 2 tests) et renvoie un compte déjà connecté ; `SellerGate` garde la page demandée ; `not-found.tsx` ; retours cohérents (`BackAuto`, écrans QR, onglet Boutique avant l'ouverture) ; textes et liens hérités du Marketing retirés ; garde-fous de l'ajout de produit (quitter sans publier, publier sans photo). ⚠️ Non couvert par cet essai : la carte (pas de jeton Mapbox ici), l'envoi réel de photos, les SMS réels.

**Reste** : essai réel complet sur téléphone, report de la localisation renforcée dans NavigationX (tentatives cumulées, hors du cercle).

## 52. Design de HailandX Vendeur : une seule échelle, des composants communs (2026-11-14) — ✅ code, ⚠️ à juger sur téléphone

**Constat (exploration du 2026-11-14)** : identité saine (Sora, Manrope, sable, encre, bleu, citron) mais appliquée sans règle — six hauteurs de bouton, neuf arrondis, vingt-deux tailles de texte, une quinzaine de couleurs écrites en dur ; boutons réécrits à la main dans chaque page ; états vides réduits à un cadre pointillé ; action principale tantôt en bas, tantôt dans le flux.

**Règles posées** (à respecter pour tout nouvel écran de Vendeur) :
- **Couleurs** : uniquement les jetons de `packages/ui/src/tokens.css`. Ajoutés : `danger` / `danger-soft` (annuler, supprimer, erreur), `warn` / `warn-soft` (rupture, attente), `faint` (chevrons, légendes).
- **Textes** : 12 (légende), 13, 14 (texte), 15 (titre de ligne, bouton), 16 (saisie), 20 (titre de bloc), 26 (titre de page), 30 (grand chiffre). Plus de demi-pixels.
- **Arrondis** : 14 (petits blocs), 16 (boutons, champs), 20 (cartes), 24 (cartes sombres).
- **Boutons** : 54 px (action principale), 48 px (secondaire), 40 px (dans une ligne) — toujours par `Btn` / `BtnLink` (`components/ui.tsx`), jamais à la main.
- **Action principale** : en bas de l'écran, dans `ActionBar` (au-dessus de la barre d'onglets si elle est visible).
- **Écran ou bloc vide** : `EmptyState` (icône, phrase, action), jamais un cadre pointillé seul.
- **Onglets** (Accueil, Commandes, Produits, Boutique) : `PageTitle`, sans flèche de retour ; pages secondaires : `BackHeader`.

**Écrans repris** :
- **Accueil** : colis à préparer en carte pleine citron, en tête ; autres choses à faire en liste ; « Nouveau produit » et « Partager » côte à côte ; « Bien démarrer » ; ventes (avec lien vers le détail) ; « Hailand vous doit ».
- **Boutique** : carte sombre « Hailand vous doit » en tête, puis Activité (ventes, avis, questions), Ma boutique (nom, logo, adresse ; horaires et congés ; affiche QR ; voir comme un client), Mon compte.
- **Produits, Commandes, fiche de commande, horaires, éditeur de produit** : barre d'action commune, états vides, titres d'onglet.
- **Ouverture de boutique** : à « Certification en cours », le bouton est « Actualiser » (l'aperçu d'une boutique encore fermée est retiré).

**Ménage** : supprimés `app/marketing/{page,codes,promotions,visuel}`, `app/clients`, `app/equipe`, `components/PriceCompare.tsx`, `components/ShareRow.tsx` (restent dans l'historique git ; les tables et fonctions de la base ne sont pas touchées). L'affiche QR passe de `/marketing/qr` à `/affiche`. `ProductPublished.tsx` extrait de `ProductEditor.tsx`. `Onboarding.tsx` découpé (233 → 107 lignes) : il garde l'état et les écritures ; l'affichage est dans `components/onboarding/` — `ShopForm.tsx` (étape 2), `Certification.tsx` (étape 3, tous ses états), `parts.tsx` (étape ouverte, faite, à venir, ligne de suivi, décor). Aucun changement de comportement.

**Limites** : vérifié dans un navigateur avec un faux compte (visiteur, sans boutique, boutique en attente, boutique ouverte) ; pas sur un vrai téléphone, ni avec de vraies données. Les autres applications (HailandX client, Flotte, Console) ne sont pas reprises : seuls les jetons ajoutés et les couleurs de `packages/kit/src/Screen.tsx` les touchent, sans changement visible attendu.

## 53. Retours d'essai du fondateur : photos, boutons de la localisation, suivi, client absent (2026-11-14) — ✅ code, ⚠️ à essayer sur téléphone

1. **Photo de la façade / de l'entrée qui « ne marche pas »** — constaté en base : l'adresse d'une boutique créée le 2026-11-14 n'a aucune photo, et aucune photo n'a été envoyée à ce moment-là. Cause : la photo n'était envoyée qu'au moment d'« Enregistrer l'adresse », et tout échec était avalé en silence. Corrigé (`packages/scorpion/src/parcours/AdresseSurPlace.tsx`) : la photo part **dès qu'elle est choisie**, l'état s'affiche (« Envoi de la photo… », « Photo enregistrée. », ou la raison de l'échec avec « Réessayer l'envoi ») et l'enregistrement attend la fin de l'envoi ; deux boutons, « Prendre la photo » (appareil) et « Galerie ». La réduction des photos (`packages/kit/src/media.ts`) a un second décodeur et garde la photo d'origine (< 8 Mo) si la réduction échoue sur un petit téléphone. ⚠️ Cause possible restante, non corrigée : sur un téléphone à court de mémoire, ouvrir l'appareil photo peut recharger la page et faire perdre le parcours en cours.
2. **Produits : appareil photo direct** — `ProductEditor` : deux tuiles, « Appareil photo » (ouvre la caméra) et « Galerie » (plusieurs photos). Les autres choix d'image de Vendeur (logo, bandeau) acceptent `image/*`, ce qui laisse le téléphone proposer l'appareil photo.
3. **Localisation : pas de bouton pour confirmer le bâtiment détecté** — quand la position était imprécise (± plus de 50 m, fréquent à l'intérieur), le seul bouton était « Montrer mon bâtiment sur la carte ». Maintenant « **Confirmer ce bâtiment** » est toujours proposé, avec un avertissement si la position est imprécise. Boutons renommés : « Confirmer ce bâtiment / cet emplacement », « Choisir un autre bâtiment » (au lieu de « Ce n'est pas le mien »), « Relancer la localisation » (au lieu de « Recommencer », « Refaire la récupération »), « Indiquer mon bâtiment sur la carte », « Mon bâtiment est hors du cercle », « Lancer la localisation » ; étiquettes « BÂTIMENT DÉTECTÉ », « INDIQUEZ VOTRE BÂTIMENT ». Même chose dans NavigationX.
4. **Le client, venu par un lien, peut-il retrouver sa commande ?** — Il le pouvait déjà en partie (« Ma commande » en haut de la fiche, `/commandes`), pas assez visiblement. Ajouté : le bouton s'affiche aussi sur la page de la boutique, et devient « Mes commandes » quand rien n'est en cours ; sur la page de suivi, « Retrouver cette commande plus tard » (« M'envoyer sur WhatsApp », « Copier le lien ») ; SMS au client à la confirmation du paiement avec le lien du suivi (`notifyBuyerOfOrder`, actif quand les variables Twilio seront posées). La connexion reste gardée sur le téléphone : rouvrir n'importe quel lien HailandX montre la commande. ⚠️ Un lien ouvert dans le navigateur interne de WhatsApp ou TikTok n'a pas la même mémoire que Chrome : le client y est reconnecté par son numéro.
5. **Le client qui n'est pas chez lui au moment de commander** (revu deux fois avec le fondateur) — règle : **l'adresse se repère toujours sur place** (GPS, vue satellite, bâtiment confirmé), jamais montrée à distance ; mais un client hors de chez lui (séjour, travail, de passage) doit pouvoir être livré **là où il est**. La commande pose une seule question, « **Êtes-vous chez vous en ce moment ?** » :
   - **Oui** → « Enregistrons votre domicile » : adresse durable, proposée pour toutes les commandes ;
   - **Non** → « Où voulez-vous être livré ? » :
     - **Ici, là où je suis** → même repérage sur place, mais l'adresse est **temporaire** (`declarations.temporary_until` = 30 jours, migration `2026-11-11_adresse_temporaire.sql` ✅ appliquée le 2026-11-14) : pas de nom Domicile / Travail (« Autre »), affichée « Adresse temporaire · jusqu'au … », plus proposée après la date, jamais comptée comme domicile (Compte, NavigationX) ;
     - **Chez moi** → panier gardé, « M'envoyer un rappel sur WhatsApp », ou « Quelqu'un est chez moi : je lui envoie le lien » (lien de localisation, §51) ;
   - lien discret « Le colis est pour quelqu'un d'autre ? Envoyez-lui le lien ».
   Code : `AdresseSurPlace` prop `temporary` (`TEMPORARY_DAYS`, `temporaryUntil()` dans `declarations.ts`) ; `apps/hailandx/src/lib/addresses.ts` (`myAddresses`, `isLive`, `addrName`, 2 tests) lit les adresses avec ou sans la colonne ; `AdresseClient` passe `allowRemote={false}` (plus d'adresse de client montrée sans y être). Base : test `supabase/tests/lien-adresse.test.ts` (commande sur une adresse temporaire). La règle vaut aussi pour **NavigationX** (décision du fondateur, 2026-11-14) : « Je ne suis pas sur place » y est retiré, et il écarte les adresses temporaires de sa liste.

## 54. Photos entières, aperçu des liens, catégories multiples (2026-11-14) — ✅ code, ✅ migration appliquée (2026-11-15), ⚠️ à essayer sur téléphone

1. **Photos de produit rognées** — le cadre gardait son format en coupant la photo (`object-cover`). Désormais la photo s'y montre **en entière** (`object-contain`), l'espace restant est rempli par la même photo agrandie et floutée : le cadre reste beau. Toucher la photo l'ouvre **en plein écran** (glisser d'une photo à l'autre, toucher pour agrandir à l'endroit touché, croix, Échap ou bouton retour du téléphone pour fermer). Composants communs `FitImage` et `Lightbox` (`packages/ui/src/Lightbox.tsx`) ; `PhotoSlot` (cartes produits, panier) suit la même règle ; dans HailandX Vendeur, les vignettes de l'éditeur de produit s'ouvrent aussi en plein écran.
2. **Lien partagé sans image** — la page envoyait bien `og:image`, mais la photo brute (parfois en WebP pour le catalogue de démonstration, format que WhatsApp ignore ; sans dimensions annoncées). Désormais HailandX génère sa propre image d'aperçu : `/p/<produit>/apercu?b=<boutique>` (`apps/hailandx/src/app/p/[slug]/apercu/route.tsx`) — carte **1200 × 630** en JPEG (≈ 50 Ko) : la photo entière sur fond flou à gauche ; à droite la boutique, le nom, le prix en bleu, « Livré à votre porte · paiement protégé », HailandX et « Commander ». Police Manrope chargée à la volée (police par défaut si le réseau manque). Métadonnées complétées : `og:url`, `og:image:width/height/type/alt`, `canonical`. Dépendance ajoutée : `sharp` (déjà utilisé par Next.js). ⚠️ WhatsApp garde en mémoire l'aperçu d'un lien déjà partagé : un ancien lien suivi (`/s/…`) peut rester sans image chez ceux qui l'ont déjà reçu ; les nouveaux partages montrent la carte.
3. **Une seule catégorie possible** — à l'ouverture de la boutique et dans les réglages, le vendeur choisit **autant de catégories qu'il veut**, avec « Tout sélectionner » (`components/CategoryPicker.tsx`) ; la première choisie est la principale. Base : `shops.category_ids` (+ déclencheur de cohérence) et **21 catégories ajoutées** pour le commerce de Conakry (tissus et pagnes, chaussures, sacs, bijoux, mèches et perruques, parfums, informatique, électroménager, meubles, cuisine, bébé, jouets, sport, fournitures, bricolage, matériaux, agriculture, boissons, restauration, animaux, artisanat) — migration `2026-11-12_categories_multiples.sql` ✅ appliquée le 2026-11-15 (3 tests ; les instructions « drop … if exists » ont été retirées avant application, inutiles sur des objets neufs). Le vendeur lit ses catégories avec ou sans la colonne. Dans l'éditeur de produit, les catégories de la boutique sont proposées en premier.

## 55. Vue satellite plus fluide, et reprise après l'appareil photo (2026-11-17) — ✅ code, ⚠️ à essayer sur téléphone

Retours du fondateur après essai (5 captures, 17/11) :
1. **Feuille réduite** — dès qu'on touche la carte, les textes se replient et seul le bouton principal reste (bon principe, gardé). Désormais, feuille réduite, on voit aussi : une **petite flèche** au-dessus du bouton principal, qui rouvre les détails tout de suite (sans attendre les 3 s), et les **actions secondaires** (« Relancer la localisation », « Choisir un autre bâtiment », « Mon bâtiment est hors du cercle ») en **pastilles discrètes** sous le bouton. Feuille ouverte, elles redeviennent des liens. Transitions fluides (repli en hauteur et en opacité). Code : `BuildingScan.tsx`, feuille décrite par `primary`, `links`, `hint`.
2. **Toucher hors du cercle** — une **alerte** s'affiche en haut à chaque fois : « Hors du cercle (N m de votre position). Touchez un bâtiment à l'intérieur ; s'il est vraiment dehors, touchez « Mon bâtiment est hors du cercle ». » (4 s). Et un **voile sombre** couvre la carte hors du cercle (calque `reg-mask`), pour attirer l'œil à l'intérieur.
3. **Retour au début après la photo du portail** — sur certains téléphones, ouvrir l'appareil photo recharge la page (ou remonte le parcours) : on revenait avant le repérage. L'étape « infos » (position, bâtiment, nom, type, étage, porte, repère, photo déjà envoyée) est maintenant **gardée sur le téléphone 30 minutes** et **reprise toute seule** : HailandX (commande, mes adresses) et Vendeur (ouverture de boutique, réglages) rouvrent le parcours à cette étape. Effacée à l'enregistrement ou si l'on ferme le parcours. Module `packages/scorpion/src/parcoursDraft.ts` (`@hailandx/scorpion/brouillon`, sans React ni carte), prop `draftKey` et `photoUrl` de `AdresseSurPlace`. ⚠️ Si la page est rechargée pendant que l'appareil photo est ouvert, la photo elle-même est perdue (le téléphone ne la rend pas) : il faut la reprendre, mais tout le reste est retrouvé.
⚠️ La vue satellite n'a pas pu être essayée ici (pas de jeton Mapbox dans l'environnement de travail) : points 1 et 2 à vérifier sur téléphone ; le point 3 a été vérifié dans un navigateur (brouillon repris, puis effacé à la fermeture). NavigationX n'a pas encore ces changements de feuille.

## 56. Commandes du client : « Mes commandes », Aperçu détaillé, annulation (2026-11-17) — ✅ code, ⚠️ à essayer sur téléphone

Retours du fondateur (7 captures du 17/11) sur l'app client :

- ✅ **Bogue de production** : la page d'une commande n'affichait que les 3 lignes du total, sans colis. Cause constatée dans les journaux de la base : la requête `parcels` demandait `cancel_courier_gnf` et `cancel_provider_gnf` (ajoutées le 05/11, §45), colonnes **non accordées** au rôle `authenticated` (la table n'est lisible que colonne par colonne) → **403 sur toute la requête**. Correctif : la requête principale ne les demande plus ; elles sont lues à part, seulement pour un colis annulé, et l'échec ne bloque rien (défense en profondeur). ✅ Migration `2026-11-17_montants_annulation_lisibles.sql` (`grant select (cancel_courier_gnf, cancel_provider_gnf) on public.parcels to authenticated`) **appliquée en production le 17/11 avec l'accord du fondateur** : les montants retenus s'affichent de nouveau ; les lignes restent filtrées par RLS, rien pour `anon`.
- ✅ **Bouton « Mes commandes »** (`SuiviCommande`) : toujours ce libellé, toujours vers `/commandes` (plus vers le suivi de la commande en cours). Sur la vitrine, il quitte la couverture et se place à droite du logo.
- ✅ **Vitrine** : le logo n'est plus à moitié caché (la section qui chevauche la couverture passe au-dessus, `relative z-10`).
- ✅ **Fiche produit** : en bas à gauche, le bouton **WhatsApp** (message prérempli avec le produit et le prix) remplace le panier, déjà présent en haut. Sans numéro WhatsApp, le panier reste.
- ✅ **Liste « Mes commandes »** : chaque carte montre en bref son contenu — vignettes des articles (4 au plus, « ×2 » pour la quantité, « +N » au-delà) et leurs noms. Le bouton « Suivre » devient **« Aperçu »**.
- ✅ **Aperçu** (`/commandes/[id]`, ex-« Suivi de commande ») : chaque article **une seule fois** (`lib/orderLines.ts`, `groupLines`, 2 tests : même offre + même variante + même prix = une ligne, quantités additionnées) avec photo, « quantité × prix unitaire » et total de la ligne ; puis Articles, Livraison, Total. La livraison n'est répétée par colis que s'il y en a plusieurs.
- ✅ **« Annuler cette commande »** : annule tous les colis encore annulables (`fn_parcel_cancel`). Avant le départ du livreur : gratuit, confirmation simple. Après : les devis `fn_parcel_cancel_quote` (§45) sont additionnés et montrés avant de confirmer. Avec plusieurs colis annulables, chacun garde aussi son « Annuler ce colis ». La politique de remboursement détaillée viendra plus tard (décision du fondateur) ; les règles de §45 s'appliquent en attendant.
- Une migration (droit de lecture ci-dessus) ; aucune donnée modifiée.

## 57. Retouches de l'Aperçu et de la liste des commandes (2026-11-17) — ✅ code

Retour du fondateur après essai de §56 :
- ✅ Cartes de « Mes commandes » : **plus de photos** (jugées inutiles et peu élégantes) ; le contenu reste résumé par les noms des articles (« Souris ×2 · iPhone 7 »). Photos, prix et détail sont dans l'Aperçu.
- ✅ Bloc « Retrouver cette commande plus tard » : le bouton « M'envoyer sur WhatsApp » est retiré ; l'explication et « Copier le lien » suffisent.
- ✅ « Annuler cette commande » : lien discret (texte souligné, gris) tout en bas de l'Aperçu, sous le bloc du lien. La confirmation et le devis d'annulation (§56) sont inchangés.

## 58. Adresse et numéro à la commande (2026-11-17) — ✅ code, ⚠️ à essayer sur téléphone

Retour du fondateur (capture « Adresse et paiement ») :
- ✅ **« Livraison à »** n'affiche plus « Autre — niveau 2 » (nom donné + niveau interne) mais, pour chaque bâtiment enregistré, une **carte** : le **quartier et la commune** (rattachement administratif de la déclaration, `quartiers(nom)`, `communes(nom)`, lus par `myAddresses`), le **code Hailand**, puis le nom donné (Domicile, Chez Maman, adresse temporaire…) et les précisions (étage, porte, repère). Plusieurs adresses : on touche la carte voulue. Le niveau n'est plus montré au client.
- ✅ **Numéro** : le champ s'appelait « Téléphone du livreur » mais c'est le numéro **du client**, où le livreur de la Flotte l'appelle (`orders` via `fn_place_order.p_phone`). Il s'affiche désormais clairement (« Le livreur vous appelle au … », numéro du compte par défaut) avec un lien **« Modifier »** : le client peut donner un autre numéro pour cette commande (décision du fondateur). Sans numéro sur le compte, le champ de saisie s'affiche directement. ✅ Cas prévu par le fondateur (autre puce, proche qui réceptionne) : c'est bien le numéro saisi ici que reçoit le livreur — `orders.buyer_phone`, transmis à la Flotte (`'phone', o.buyer_phone` dans les fonctions de mission) — et non le numéro de connexion.
- ✅ « Mes adresses » (`/adresse`) suit le même format. Libellés de paiement (« essai équipe ») sur une ligne.
- `lib/addresses.ts` : `addrPlace`, `addrDetails` (+1 test). Aucune migration.

## 59. Connexion par numéro + mot de passe, en attendant WhatsApp (2026-11-17) — ✅ code ; ✅ réglages téléphone et mot de passe ; ⏳ SMTP + modèle d'e-mail

**Décision du fondateur** : la vérification du numéro passera par **WhatsApp** (code envoyé par la plateforme WhatsApp de Meta, via le crochet « Send SMS » de Supabase ; SMS en secours plus tard). Tant que Meta n'a pas validé le compte, clients et vendeurs se connectent avec **leur numéro et un mot de passe robuste** ; la récupération d'un mot de passe oublié passe par une **adresse e-mail**.

**Ce qui est codé (kit commun, donc HailandX, HailandX Vendeur, Flotte et Console)** :
- `CompteMotDePasse` : deux onglets, « J'ai un compte » (numéro + mot de passe, `signInWithPassword`) et « Créer un compte » (prénom, nom, numéro, mot de passe, e-mail facultatif ; `signUp` avec le nom et l'application d'origine). Le lien « Recevoir plutôt un code par SMS » garde l'ancien parcours (numéros de test de l'équipe ; deviendra WhatsApp). Utilisé par `PhoneLogin` (pages `/connexion`) et `PhoneLoginInline` (panier et commande de HailandX).
- Mot de passe (`motDePasse.ts`, 4 tests) : au moins 8 caractères, lettres **et** chiffres, ni le numéro de téléphone, ni un mot de passe courant ; jauge de robustesse ; erreurs de Supabase traduites. ⚠️ Ces règles côté écran ne suffisent pas : la même règle doit être posée dans Supabase (ci-dessous).
- `MotDePasseOublie` (pages `/mot-de-passe` des 4 applications, ouvertes sans session) : e-mail → **code reçu par e-mail** (marche même si l'e-mail est lu sur un autre appareil) → nouveau mot de passe (`resetPasswordForEmail`, `verifyOtp` type `recovery`, `updateUser`). La page ne dit jamais si une adresse a un compte.
- `SecuriteCompte` : « Mot de passe et e-mail » dans Mon compte (HailandX `/compte/securite`, Vendeur `/securite` depuis « Plus ») — ajouter ou changer l'e-mail de récupération (confirmation par e-mail), créer ou changer le mot de passe (utile aux comptes ouverts avec un code SMS).

**État des réglages Supabase (2026-11-17, faits par l'API d'administration avec un jeton du fondateur)** :
- ✅ constaté 1 et 2 : `external_phone_enabled = true`, `sms_autoconfirm = true` (« Confirm phone » désactivé), `password_min_length = 8`, `password_required_characters` = lettres + chiffres. Vérifié par `/auth/v1/settings` (`phone_autoconfirm: true`) et par trois inscriptions refusées avant création (`abcdefgh`, `abc1`, `12345678` → `weak_password`) ; aucun compte créé.
- ⏳ 3 et 4 : **bloqués ensemble**. Supabase refuse de modifier les modèles d'e-mail sur l'offre gratuite tant que l'envoi intégré est utilisé (`entitlement_required`, `auth.email_templates`). Il faut d'abord brancher le SMTP (étape 3), puis mettre `{{ .Token }}` dans « Reset password » (étape 4). Tant que ce n'est pas fait, « Mot de passe oublié » envoie un **lien** et non un code : la page `/mot-de-passe` ne peut pas aboutir.
- ⚠️ Création réelle d'un compte numéro + mot de passe : pas encore testée (crée un compte en production, accord du fondateur requis).

Rappel des réglages prévus :
1. Authentication → Sign In / Providers → **Phone** : activer ; **désactiver « Confirm phone »** (sinon Supabase exige un SMS à l'inscription).
2. Authentication → Sign In / Providers → **Email** (section mots de passe) : longueur minimale **8**, exigence **lettres et chiffres**.
3. **Envoi des e-mails (SMTP personnalisé)** : l'envoi intégré de Supabase n'écrit qu'aux membres de l'équipe et en très petit nombre ; brancher un service gratuit (ex. Brevo : 300 e-mails par jour, expéditeur vérifié sans nom de domaine) dans Authentication → Emails → SMTP Settings.
4. Authentication → Emails → modèle **« Reset password »** : mettre le code `{{ .Token }}` dans le message (« Votre code Hailand : {{ .Token }} »).

**Limites connues** :
- ⚠️ Le numéro n'est **pas vérifié** pendant cette période : quelqu'un peut ouvrir un compte avec un numéro qui n'est pas le sien. Risque accepté temporairement par le fondateur ; la vérification WhatsApp le refermera (à prévoir : vérifier les comptes ouverts entre-temps).
- ⚠️ **NavigationX** (dépôt Lynx) ne connaît encore que le code par SMS : un compte créé avec mot de passe ne s'y connecte pas encore. À reprendre dans NavigationX.
- Sans e-mail sur le compte, un mot de passe oublié ne se récupère que par l'équipe.
- Connexion Google : gratuite chez Supabase et Google, mais le compte Google ne donne pas de numéro de téléphone (identité de l'écosystème) ; non mise en place.

## 60. Installer les applications sur l'écran d'accueil (2026-11-18) — ✅ code, ⚠️ à essayer sur téléphone

> **Correction du 2026-11-18 (fondateur)** : l'installation n'est utile **que pour les vendeurs**. **HailandX** (clients, qui arrivent par un lien) et la **Console** ne sont plus installables : bandeau, ligne du compte, service `sw.js`, fiche d'installation (`manifest.ts`) et icônes retirés. Restent installables : **HailandX Vendeur** et **Hailand Flotte** (Flotte confirmée par le fondateur). Ce qui suit décrit le mécanisme ; les emplacements HailandX ne s'appliquent plus.

**Décision du fondateur** : pas encore d'applications dans les boutiques (Play Store, App Store). D'abord, guider chacun à **mettre l'application sur son écran d'accueil** (application web installable, « PWA »), pour **HailandX, HailandX Vendeur et Hailand Flotte**. NavigationX et HailandMap : pas maintenant. Plus tard (accord de principe) : HailandX reste un site installable ; Vendeur, Flotte et NavigationX en applications Android emballées (Capacitor) ; HailandMap installable sur ordinateur, puis logiciel (Tauri) si besoin ; la Console reste un site.

- ✅ Fiches d'installation et icônes : déjà présentes (`manifest.ts`, icônes 192, 512 et « maskable », icône Apple) dans les 4 applications Next.
- ✅ `EcouteInstallation` (dans la mise en page de chaque application) : garde l'invitation d'installation de Chrome (`beforeinstallprompt`) et enregistre `/sw.js` en production.
- ✅ `BandeauInstaller` (fermable ; « Plus tard » le cache 14 jours, par application) et `Installer` (ligne de menu) ; rien n'est montré quand l'application est déjà ouverte depuis son icône. Emplacements : HailandX — Mes commandes (dès qu'il y a une commande) et Aperçu d'une commande, ligne dans Mon compte ; Vendeur — accueil, ligne dans « Plus » ; Flotte — panneau « hors service » (jamais pendant une mission), ligne dans le menu.
- ✅ `GuideInstallation` : Android/ordinateur sans invitation → menu ⋮ → « Installer l'application » ; iPhone → Partager → « Sur l'écran d'accueil » → « Ajouter » (Apple n'autorise pas de bouton direct) ; navigateur de WhatsApp, Facebook… → l'ouvrir d'abord dans Chrome ou Safari (copie du lien).
- ✅ `public/sw.js` (HailandX, Vendeur, Flotte) : ne met **rien** en cache (pas de risque d'ancienne version) ; seulement, sans réseau, une page « Pas de connexion — Réessayer » aux couleurs de l'application.
- Vérifié dans un navigateur (iPhone et navigateur intégré simulés) : bandeau, guide, « Plus tard », ligne du compte. ⚠️ L'invitation directe de Chrome ne se teste que sur un vrai téléphone Android, site en ligne.

## 61. Photos de produit qui disparaissent dans l'application installée (2026-11-18) — ✅ code, ⚠️ à essayer sur téléphone

**Constat du fondateur** : après avoir installé HailandX Vendeur sur l'écran d'accueil (§60), l'ajout d'une image de produit ou la prise directe de la photo ne marche pas.
**Cause (✅ constatée dans le code)** : l'éditeur gardait les photos en mémoire jusqu'au bouton « Publier ». Une application installée est souvent fermée par Android pendant que l'appareil photo est ouvert, puis rechargée au retour : la photo et toute la saisie disparaissaient (même cause que la photo de l'entrée, §53–§55).
**Correctif** :
- chaque photo est **envoyée tout de suite** (prise ou choisie) ; sur la vignette : « Envoi… », puis rien, ou « Échec — Réessayer » ; « Publier » attend que toutes les photos soient envoyées ;
- la saisie (nom, prix, variantes, détails, photos déjà envoyées) est gardée en **brouillon sur le téléphone** pendant 24 h (`apps/vendeur/src/lib/brouillonProduit.ts`, une clé par boutique et par produit : nouveau, copie, modification) et **reprise automatiquement** à la réouverture (« Votre saisie a été reprise… ») ; effacé à la publication, à l'enregistrement ou en quittant volontairement.
- Vérifié dans un navigateur : photo ajoutée, saisie, page rechargée → nom, prix et photo revenus ; publication avec la photo ; brouillon effacé.
- Non touché : logo et bandeau des réglages (déjà envoyés tout de suite). Le logo du formulaire d'ouverture de boutique reste envoyé à la validation (risque plus faible : galerie).

**Essai du fondateur sur téléphone (2026-11-18, 2 captures)** — deux problèmes restaient :
1. **Galerie → « Échec », aperçu cassé** : ✅ cause constatée dans le code — le sélecteur de fichier était vidé juste après le choix ; sur Android, cela retire l'accès à la photo (lien `content://`), qui devient illisible avant d'être lue. Corrigé : la photo est **copiée en mémoire avant** de vider le sélecteur (éditeur de produit, et photo de l'entrée dans `AdresseSurPlace` de Scorpion). Le message d'erreur exact de l'envoi s'affiche désormais.
2. **Appareil photo → « Impossible de terminer l'opération précédente. Mémoire insuffisante »** (message d'Android) : l'application Appareil photo du téléphone, ouverte depuis l'application installée, la faisait fermer. Corrigé : **appareil photo dans l'application** (`packages/kit/src/CameraDirecte.tsx` : caméra arrière dans la page, plusieurs photos d'affilée, « Terminé ») ; aucune sortie de l'application. Repli automatique sur l'appareil photo du téléphone si la caméra est refusée (explication + bouton) ou absente.
- Vérifié dans un navigateur (caméra simulée) : 1 photo de la galerie + 2 photos prises dans l'application → 3 vignettes envoyées, aucun échec. ⚠️ À confirmer sur téléphone (autorisation caméra demandée une fois par le navigateur).
- 💡 Photo de l'entrée (parcours d'adresse) : seule la lecture est corrigée ; elle ouvre encore l'appareil photo du téléphone (le brouillon §55 reprend le parcours si l'application se recharge). Passer aussi à l'appareil photo intégré si le problème s'y présente.

**2ᵉ essai du fondateur (2026-11-18, capture)** : l'appareil photo intégré fonctionne ; la galerie échoue encore avec « Cette photo ne peut pas être lue sur ce téléphone », aperçus cassés ; la disposition des photos est jugée laide.
- ⚠️ Cause probable (déduite, non constatée sur le fichier du fondateur) : photos au format **HEIC/HEIF** (« photos à haute efficacité » des Samsung, aussi l'iPhone), que Chrome ne sait ni afficher ni décoder. ✅ Corrigé : `shrinkImage` (kit) reconnaît le HEIC (type, extension ou signature `ftyp…`, `estHeic`) et le convertit en JPEG dans le téléphone avec **`heic-to` 1.6.7** (nouvelle dépendance du kit, chargée **seulement** quand une photo HEIC est choisie, ≈ 3 Mo) ; l'éditeur réduit et convertit d'abord, montre l'aperçu converti, puis envoie le JPEG. Une photo vraiment illisible est retirée d'elle-même (message clair) ; « Réessayer » ne reste que pour un problème de réseau.
- ✅ Disposition : carte « Photos » avec compteur « n / 5 », grille de 3 vignettes carrées (la première marquée « Principale »), puis deux boutons pleine largeur « Prendre une photo » (appareil photo intégré) et « Galerie » ; plus de défilement de côté.
- Vérifié dans un navigateur : une vraie photo HEIC (exemple public libheif, `ftypmif1`, 718 Ko) + un JPEG choisis ensemble → convertie (≈ 300 Ko), aperçu correct, 2 envois, aucun échec ; appareil photo intégré toujours bon (3 photos).

## 62. Solde et retraits à la demande pour les vendeurs (2026-11-18) — ✅ code et tests ; ✅ migration appliquée en production (2026-11-20)

**Demande du fondateur** : remplacer « Hailand vous doit » par un **solde** professionnel, avec ce qui est **disponible** et un bouton **« Retirer »** ; l'argent reste sur le compte **Chap Chap Pay** de Hailand jusqu'au retrait. **Décisions (2026-11-18)** : **étape 1 manuelle** (plus sûre pour le début) ; étape 2 (envoi automatique par la **PUSH API** de Chap Chap Pay) plus tard, quand l'automatisation sera nécessaire ; **minimum 10 000 GNF** ; frais d'envoi payés par Hailand (décision du §48) ; la retenue de 48 h sera expliquée dans le **contrat que le vendeur accepte** à son inscription (motif : protéger l'acheteur contre un vendeur qui livre « n'importe quoi ») ; les frais d'envoi ne sont **pas évoqués** au vendeur (précisions du fondateur).

**Vendeur → Argent** (`SoldeCard`) : « Solde » (tout ce qui revient à la boutique), « Disponible » (ventes remises depuis plus de 48 h, sans litige, moins la demande en cours), « En attente » et « + X GNF disponibles demain à 14 h » ; bouton **« Retirer »** : montant (« Tout », « La moitié »), destination (moyen de versement masqué), confirmation ; demande en cours affichée avec « Annuler » ; refus récent affiché avec son motif. Les raisons d'un bouton grisé sont dites (pas de moyen de versement, moyen changé depuis moins de 48 h, moins de 10 000 GNF disponibles). La carte « Versements » devient « Où recevoir votre argent » (+ « Retraits reçus »). Accueil et onglet Boutique : « Solde » au lieu de « Hailand vous doit », lien « Retirer ».
**Accueil et page Argent (2ᵉ retour du fondateur : « deux cartes, c'est le désordre »)** :
- **Accueil réorganisé** : 1. en-tête (logo, nom, état, « tout est à jour » en petit) ; 2. l'urgence (colis à préparer, carte verte) ; 3. **une seule carte** au dessin de la carte HailandPay (marque « Hailand**X** », pastille « SOLDE », solde en grand avec GNF en vert lime, Disponible · En attente, « Retirer » ou la demande en cours) qui porte **aussi les ventes** sous un filet (petits onglets Auj. / 7 j / 30 j, montant commandé, barres des 7 jours, « Détail ») ; 4. « Nouveau produit » et « Partager » ; 5. le reste à faire (avis, questions, ruptures) et « Bien démarrer » ; 6. le bandeau d'installation, en bas. L'employé ne voit que la partie ventes.
- **3ᵉ retour du fondateur** : « Nouveau produit » et « Partager » passent **au-dessus** de la carte ; **notifications** : la cloche reste en haut à droite (badge du nombre de non lues), et quand il y en a, une ligne bleue sous l'en-tête montre **la plus récente** (titre, détail, il y a combien de temps ; « + n » vers toutes) — elle disparaît une fois lues (`unreadLatest`, kit). « Bien démarrer » disparaît quand les 3 étapes sont faites ; le bandeau d'installation disparaît quand l'application est ouverte depuis son icône (ou 14 jours après « Plus tard »).
- **Page Argent** présentée comme un réglage (`SoldeArgent`) : le solde en titre, des lignes claires (Disponible « retirable maintenant », En attente avec la prochaine date, retrait en cours avec « Annuler »), un grand bouton **« Retirer »**, puis « Où recevoir votre argent » et les mouvements. La carte noire est réservée à l'accueil.
- Une seule logique (`useRetrait`) et une seule fenêtre de retrait pour les deux écrans (`components/SoldeCard.tsx`).
**Console → Argent** : panneau **« Demandes de retrait »** (montant, boutique, moyen et numéro complet, date) : l'équipe envoie l'argent depuis Chap Chap Pay ou Orange Money, puis **« Envoyé »** (référence facultative → `fn_withdraw_done` : versement et écriture au grand livre, vendeur prévenu) ou **« Refuser »** (motif montré au vendeur). Si le disponible a baissé entre-temps (litige), la Console le signale et ne propose que « Refuser ». Le panneau « Versements de la semaine » reste (versements à l'initiative de l'équipe).
**Base** : `supabase/migrations/2026-11-18_retraits.sql` — table `payout_requests` (une demande en cours au plus par boutique ou livreur, RLS lecture propriétaire / livreur / équipe), `fn_my_balance`, `fn_withdraw_request`, `fn_withdraw_cancel`, `fn_withdraw_requests`, `fn_withdraw_done`, `fn_withdraw_refuse`, `private.withdrawable_gnf`, réglage `retrait_minimum_gnf` (10 000 par défaut). Ajouts seulement. Tests : `supabase/tests/retraits.test.ts` (4).
**Étape 2 (à préparer avec Chap Chap Pay)** : activer la permission PUSH sur le compte LOURA-VOYAGE SARL ; obtenir la documentation de la PUSH API (adresse, champs, signature, réponses, notifications), les frais par envoi et les plafonds. Les livreurs pourront retirer de la même façon (la base le prévoit déjà ; écran Flotte à faire).

## 63. Partage sur iPhone, « Retirer » pour les livreurs, « Mes informations », HailandPay retiré (2026-11-20) — ✅ code, ⚠️ à essayer sur téléphone

**Partage d'un lien produit sur iPhone** (retour du fondateur : le partage ne marchait pas sur le compte créé par un ami sur iPhone). **Cause** ✅ : `ShareSheet` attendait la création du lien suivi (aller-retour réseau) **avant** d'ouvrir WhatsApp, de copier ou d'ouvrir le partage du téléphone ; Safari n'autorise ces gestes que dans l'instant du toucher et les refuse silencieusement après une attente. **Correction** : les liens suivis (WhatsApp, TikTok, Facebook, autre) sont préparés dès l'ouverture de la fenêtre ; le toucher agit immédiatement (lien direct de la boutique si le lien suivi n'est pas encore prêt). Le lien est aussi affiché en clair, sélectionnable.
**Flotte → « Retirer »** (`CourierPayout`) : comme pour les vendeurs (§62) — Disponible / En attente (`fn_my_balance` sans boutique), bouton « Retirer » (minimum 10 000 GNF), demande en cours avec « Annuler », motif d'un refus. Même base (`payout_requests.courier_id`), même panneau Console.
**« Mes informations »** (`kit/MesInformations.tsx`) : Vendeur → Plus → « Mes informations » (`/informations`) et HailandX → Compte → carte du profil (`/compte/informations`). Montre en clair : nom, téléphone, e-mail (ou « Ajouter »), date de création du compte, et **toutes les adresses liées au compte** (déclarations actives) avec **quartier · commune**, code Hailand, nom donné, étage / porte / repère, niveau, pastilles « Boutique », « Temporaire », « Certifiée ». Lien vers « Changer le mot de passe ou l'e-mail ». L'adresse de la boutique (`declLabel`, `useMyShop`) montre désormais « Quartier · Commune — code ». Lecture seule, aucune table touchée.
**HailandPay retiré des applications** (décision du fondateur : « on n'en a plus besoin ») : pages HailandX `/compte/hailandpay/*`, choix « HailandPay » à la commande, portefeuille Vendeur (`ShopWallet`), Flotte (`CourierWallet`), page Console `/hailandpay`, composants `kit/HailandPay.tsx` et `commerce/syli.ts` supprimés. Paiement à la commande : à la livraison ou Orange Money (Chap Chap Pay). Les anciennes commandes payées en Syli s'affichent « Payé (test) ». **Base inchangée** : tables `wallets`, `wallet_movements` et fonctions gardées (tests `supabase/tests/hailandpay.test.ts` conservés) ; les supprimer demanderait une migration et l'accord du fondateur.

## 64. Créneau et zone de livraison de la Flotte (2026-11-22) — ✅ code et tests ; ✅ migration appliquée en production (2026-11-26)

**Contexte (fondateur, 2026-11-22)** : la Flotte Hailand roulera **uniquement en scooters et motos électriques** (recharge sur une simple prise, coût par course bien plus bas que la moto-taxi à essence, bonne autonomie selon le témoignage d'un ami). Au début, pas de scooter acheté : **un ami du fondateur livre avec son scooter**, après l'école, **du lundi au samedi de 14 h à 18 h**, depuis **Kobaya (Ratoma)**. Objectif : trois vendeurs e-commerce qui ont déjà leur clientèle utilisent Hailand. Risques notés : délestages (recharger chaque soir, batterie de rechange plus tard), capacité (≈ 6 à 10 livraisons par après-midi), remise de l'argent liquide encaissé, rémunération fixe par livraison décidée d'avance.
**Règle** : une commande passée **un jour de livraison avant l'heure limite (13 h)** est livrée **le jour même entre 14 h et 18 h** ; sinon **le prochain jour de livraison** (après 13 h ou le dimanche → jour ouvrable suivant). Les adresses de livraison sont limitées aux **communes servies** (au départ : **Ratoma**) ; hors zone, la commande est refusée avec la liste des communes servies.
**HailandX → Commande** : sous l'adresse choisie, « **Livraison aujourd'hui entre 14 h et 18 h** » (ou « demain », « lundi 24 novembre »), avec « Livraisons du lundi au samedi, de 14 h à 18 h. Commandez avant 13 h pour être livré le jour même. » ; adresse hors zone : « Pas encore de livraison à Matam — pour l'instant, Hailand livre à Ratoma », bouton de commande grisé. **Aperçu de la commande** : « Livraison prévue … » tant que le colis n'est pas en route.
**Vendeur → Commandes** : pastille « livraison aujourd'hui · prêt avant 14 h » sur les colis à préparer.
**Console → Paramètres** (fondateur, motif obligatoire) : jours (Lun … Dim), début et fin du créneau, heure limite, communes servies (Kaloum, Dixinn, Matam, Ratoma, Matoto, Coyah, Dubréka ; aucune = partout). S'applique aux nouvelles commandes.
**Base** : `supabase/migrations/2026-11-22_creneau_zone_livraison.sql` — 5 réglages `livraison_*`, colonne `orders.delivery_date` (jour promis), `private.delivery_date`, `private.delivery_zone_ok` (commune de l'adresse, sinon celle de son quartier), `fn_delivery_window` (créneau pour tous ; zone seulement pour le titulaire de l'adresse), `fn_place_order` (refus hors zone, jour promis), `fn_console_setting_update` (vérifie les nouvelles valeurs). Ajouts seulement. Tests : `supabase/tests/creneau.test.ts` (5), `packages/commerce/src/creneau.test.ts` (3). Les écrans restent entiers tant que la migration n'est pas appliquée (lecture à part, sans bloquer).
**Plus tard** 💡 : capacité par jour (nombre de livraisons), plusieurs créneaux, zone par rayon autour du livreur, scooters électriques de la Flotte (achat, recharge, batteries).

## 65. Vision : colis, repas, transport de personnes (2026-11-23) — 📄💡 rien n'est codé

Le fondateur veut que Hailand soit **le livreur de référence** en Guinée, avec une Flotte 100 % électrique : boutiques, **courses de colis**, **livraison de repas**, puis **transport de personnes**. Détail, risques, ordre conseillé et choix des applications : `ECOSYSTEME_HAILAND.md` **§20**.
**Ce que ça donnera dans ce dépôt** 💡 (à valider) :
- **HailandX** (client) : une seule application avec des onglets par service — Boutiques, Colis (« Envoyer un colis » : où récupérer, où livrer ou lien de localisation au destinataire, taille, prix, paiement), Repas (restaurants ouverts et proches, temps estimé), plus tard Trajets.
- **Vendeur** : « mode restaurant » (plats, options, temps de préparation, accepter / refuser, épuisé).
- **Flotte** : une seule liste de missions (colis de boutique, course de colis, repas ; plus tard passagers), badges selon ce que le livreur a le droit de faire ; missions urgentes pour les repas.
- **Base** : colis sans commande ni boutique (courses de colis), temps de préparation et acceptation (repas) — migrations à faire valider.
**Décidé (2026-11-23)** : **règle de l'escalier** — marche par marche ; **première marche : l'e-commerce**. Le plan d'« Envoyer un colis » attend que l'e-commerce marche (critères : `ECOSYSTEME_HAILAND.md` §20.4).

## 66. Récupération de la position à l'étape « adresse » : iPhone bloqué, Android qui rate la 1re tentative (2026-11-26) — ✅ code et tests, ⚠️ à essayer sur téléphone

**Retour du fondateur et d'Elhaj** : sur iPhone, même après avoir autorisé la localisation dans Safari, la position ne vient toujours pas au retour dans la page ; sur Android, la 1re tentative échoue, la 2de marche.
**Causes** ✅ (code de `packages/scorpion`) :
1. **iPhone** : quand la localisation est refusée, Safari garde ce refus **pour la page déjà ouverte** ; changer le réglage puis toucher « Réessayer » relançait la demande dans la même page, toujours refusée. Il faut **recharger la page**.
2. **Android** : les 15 s de mesure étaient comptées **dès l'ouverture de l'écran**, y compris le temps passé à répondre à « Autoriser la localisation » et le **démarrage à froid du GPS** ; et la haute précision était **abandonnée après 8 s** pour une position réseau (imprécise). À la 1re tentative, le temps était écoulé ou la précision insuffisante ; à la 2de, l'autorisation était donnée et le GPS déjà chaud.
**Corrections** :
- **iPhone** : localisation refusée → bouton **« J'ai autorisé, réessayer »** : la page se recharge et rouvre toute seule le parcours d'adresse **directement sur la recherche de position** (`markResume` / `peekResume` / `hasParcours`, `parcoursDraft.ts` ; pages : commande, `/adresse`, ouverture de boutique, réglages de la boutique). Les consignes iPhone le disent.
- **Horloge** (`acquisitionVerdict`, `gpsAcquisition.ts`) : le temps ne compte qu'à partir de la **première réponse du téléphone** (« Autorisez la localisation » affiché pendant l'attente, 60 s au plus) ; sans mesure, jusqu'à **30 s** (démarrage à froid) ; après la première mesure, 15 s de mesures, **25 s** si elles restent imprécises. Le décompte affiché part de la première mesure.
- **Haute précision jamais abandonnée** (`useGpsAcquisition`) : si rien n'arrive en 10 s, une écoute en précision réduite **s'ajoute** ; les mesures se combinent, la meilleure l'emporte.
- **Position très imprécise** (au-delà de 200 m) : l'écran explique le réglage à activer — iPhone « Position exacte », Android « Précision de la localisation Google » et « position exacte » pour Chrome (`describeImprecise`).
Tests : `gpsAcquisition.test.ts` (horloge), `parcoursDraft.test.ts` (reprise).

## 67. Piste : services d'IA pour les vendeurs (2026-11-26) — 📄💡 rien n'est codé

Idée d'Elhaj, notée à la demande du fondateur : proposer aux vendeurs HailandX des services d'IA (fiche produit écrite depuis une photo, photo propre, textes de vente, traductions, assistant client, mise en situation, essayage virtuel), avec une formule gratuite et des formules payantes. Détail (fonctionnement, coûts estimés, formules, ordre) : `ECOSYSTEME_HAILAND.md` **§21**. Pas pour maintenant (règle de l'escalier, §20.4).
Dans ce dépôt, le moment venu 💡 : boutons dans **Vendeur** (éditeur de produit : « Écrire la fiche avec l'IA », « Nettoyer la photo ») ; appels aux fournisseurs **côté serveur** seulement (route Next.js ou fonction Supabase, clé secrète jamais dans le téléphone) ; table d'usage et de crédits (migration) ; suivi des coûts dans la **Console**.


## 68. Flux client cible et lot A « Informations justes » (2026-11-29) — ✅ code et tests ; ✅ migration appliquée en production (2026-11-29)

**Flux client cible** (validé par le fondateur le 2026-11-29, à partir de ses 12 pages manuscrites) : le lien mène **directement à la fiche produit** (plus de pages de bienvenue : une ligne « Nouveau ? » et « Comment ça marche ») ; nom + téléphone ; **adresse demandée une seule fois** (question unique « Êtes-vous à l'endroit où vous recevrez le colis ? », 3 choix sinon) ; paiement ; **appel de confirmation Hailand** avant que le vendeur prépare ; suivi, SMS à 10 min, remise par code. Document : « Flux client HailandX — version cible » (Claude Docs, privé) ; plan en 7 lots A → G (`ECOSYSTEME_HAILAND.md` §14).

**Lot A — fait** :
- **Gain du livreur** ✅ : la Flotte affichait le **frais de livraison entier** comme gain (« Votre gain », « Gagné aujourd'hui », écran de fin, « Mes livraisons »). Elle affiche maintenant **frais × part livreur** (`courierGainGnf`, `packages/commerce/src/money.ts`, même arrondi que la base) ; la part est lue dans `settings.courier_share_bps` (`useCourierShare`, `apps/flotte/src/lib/useCourierShare.ts`). La base prend 80 % par défaut si le réglage manque ; ✅ en production le réglage vaut **9000 (90 %)**, comme dans l'accord livreur (vérifié le 2026-11-29).
- **Jour de livraison sur les missions** ✅ : pastille « À livrer · Aujourd'hui, 14 h – 18 h » / « à livrer demain » sur la liste, la fiche ouverte et la mission acceptée (`missionJourTexte`, `missionPlusTard`, `creneau.ts`). Données : champ `delivery_date` ajouté à `fn_missions_carte` et `fn_mission_detail` — migration `2026-11-29_missions_jour_livraison.sql` ✅ **appliquée en production le 2026-11-29** (accord du fondateur ; les deux fonctions en base étaient identiques au dépôt avant remplacement ; après : corps identiques à la migration, `anon` sans droit, `authenticated` autorisé ; aucune table ni droit ne change).
- **Fiche produit** ✅ : le « ≈ 35 min » (faux) est remplacé par le **vrai créneau** lu sur `fn_delivery_window` : « Livré demain entre 14 h et 18 h », jours, heure limite, zone (`ficheLivraison`) — aussi dans l'**aperçu du lien** WhatsApp ; **3 garanties en icônes** sous le prix (`Rassurance` : paiement protégé, annulation gratuite tant qu'aucun livreur n'est parti, équipe vérifiée) qui mènent au détail ; ligne **« Annulation »** ajoutée au détail (gratuite avant le départ d'un livreur, ensuite tout ou partie des frais de livraison dus, §55) ; **bandeau « Nouveau ? »** pour un visiteur non connecté, avec « Comment ça marche » en 3 étapes (`BienvenueBandeau`), masqué après « J'ai compris ». « Commander » était déjà le bouton principal.
- **Animations** ✅ (fichiers du fondateur, Lottie) : composant `Animation` (`packages/ui`, lecteur `lottie-web` 5.12.2 version légère, sans `eval`, chargé seulement là où il sert ; image fixe si les animations sont réduites dans le téléphone ; pause hors de l'écran). Fichiers dans `public/animations/` (nombres arrondis, −20 %) : `commande-lancee.json` → carte **« Commande lancée »** en tête du suivi pendant 30 min après la commande (`CommandeLancee`) ; `livreur.json` → **« Comment ça marche »**, suivi quand un livreur est parti (`LivreurEnRoute`), Flotte sans mission ; `localisation.json` → réservé au lot B (étape adresse).
Tests : `gain.test.ts`, `creneau.test.ts` (jour des missions, bloc livraison), `flotte.test.ts` (champ `delivery_date`). Vérifié sur écran de téléphone (390 px) avec la vraie base en lecture : fiche, garanties, créneau, aperçu du lien, « Comment ça marche ».

## 69. Lot B « Nouvelle étape adresse » (2026-11-30) — ✅ code et tests ; ✅ migration appliquée en production (2026-11-30) ; ⚠️ à essayer sur téléphone

D'après les pages manuscrites du fondateur (§68) — l'étape « la plus importante de tout le projet Hailand ».
- **Question unique** (page de commande, `ChezVous`) : « Êtes-vous à l'endroit où vous voulez recevoir le colis ? » → **Oui, je suis chez moi** (domicile repéré sur place) · **Oui, mais ce n'est pas chez moi** (adresse temporaire, §53) · **Non, je n'y suis pas** → trois choix : (1) envoyer un lien à une personne sur place (elle repère la porte, `LienAdresse`) ; (2) **placer moi-même le point sur la carte**, avec le numéro d'une personne sur place ; (3) me le rappeler plus tard (rappel WhatsApp ; rien n'est payé ; le SMS viendra au lot E). Un client qui a déjà une adresse ne voit pas cette étape (inchangé).
- **Deux pages d'aide, une seule fois par téléphone** (`RegistrationGuide`) : « Votre téléphone trouve votre porte » avec l'animation de la carte, puis « Pour une position précise » avec un dessin du signal (sous un toit il dévie, à ciel ouvert il est précis) et les conseils → « J'ai compris, lancer la localisation ». Ensuite et à chaque nouvel essai : la seule page des conseils (fenêtre, puis balcon, puis dehors). **Localisation déjà refusée** (vu avant de lancer, quand le navigateur le dit) : page dédiée à l'autorisation (⏳ captures iPhone du fondateur à ajouter).
- **Mesure simplifiée** (`GpsAcquisitionView`) : l'animation dit ce qui se passe (cercle qui se resserre en boucle, épingle qui tombe quand la position est trouvée) ; une **jauge à 3 barres** (`signalGauge`, mêmes seuils que la confiance) remplace la colonne de chiffres ; **un conseil à la fois** (`tipIndex`, change toutes les 5 s). L'ancienne animation `ScanAnimation` est supprimée.
- **Placer le point soi-même** : le parcours s'ouvre directement sur la carte (`startRemote`) ; **recherche du quartier** par son nom (`searchQuartiers`, table `quartiers` en lecture) qui dessine ses **limites** et cadre la carte dessus ; puis le client touche sa maison. L'étape suivante exige le **numéro d'une personne sur place** (`declarations.contact_phone`), montré au livreur avec un bouton d'appel (Flotte). Comme toute adresse montrée à distance (§51), aucun rattachement à un bâtiment certifié : le livreur confirme l'endroit.
- **Adresse prête** : **vue satellite** du bâtiment avec son contour (`satelliteSnapshotUrl`, image fixe Mapbox), **photo de l'entrée** en vignette si elle a été prise, **Hailand Code** + quartier + niveau, phrase « ce code sert à toutes vos prochaines commandes », bouton **« Partager mon Hailand Code »**.
- Migration `2026-11-30_contact_sur_place.sql` ✅ **appliquée en production le 2026-11-30** (accord du fondateur ; `fn_mission_detail` vérifiée identique au dépôt avant et après ; 19 adresses existantes inchangées) : colonne `declarations.contact_phone` (format vérifié) et `fn_mission_detail` qui la donne au livreur. Sans elle, une adresse « placée moi-même » ne peut pas s'enregistrer (message clair) ; le reste du lot fonctionne.
Tests : `gauge.test.ts`, `snapshot.test.ts`, `quartierSearch.test.ts`, `flotte.test.ts` (numéro sur place transmis au livreur, format refusé). Écrans vérifiés sur téléphone (390 px, page d'essai retirée ensuite) : aide 1/2 et 2/2, mesure, position trouvée, signal faible.
⚠️ **Reste à faire dans ce lot** : captures iPhone d'autorisation (fondateur) ; le numéro de service Hailand à montrer sur la page « Adresse prête » (à fournir) ; l'appel de confirmation Hailand pour une adresse placée à distance arrive au lot C.

## 70. Lot C « Identité légère et appel de confirmation » (2026-12-01) — ✅ code et tests ; ✅ migration appliquée en production (2026-12-01) ; ⚠️ à essayer

Décision du fondateur (flux client cible, §68) : au premier achat, le nom et le numéro suffisent ; **Hailand appelle chaque client** pour confirmer avant que le vendeur prépare, et cet appel vérifie le numéro.
- **Identité légère** (`CompteMotDePasse` / `PhoneLoginInline`, option `sansMotDePasse`, sur le panier et la commande) : « Vos coordonnées » — prénom, nom, numéro, « Continuer ». Un mot de passe aléatoire est posé (jamais montré) et le compte porte `mot_de_passe_a_choisir` ; **« Choisissez un mot de passe »** est rappelé sur le suivi de commande et dans « Mon compte » (`RappelMotDePasse`) jusqu'au choix (« Compte → Sécurité »). « J'ai un compte » reste pour les clients connus. ⚠️ Un client qui se déconnecte avant d'avoir choisi son mot de passe ne revient que par le **code SMS** : vérifier qu'il fonctionne en production.
- **Appel de confirmation** (migration `2026-12-01_appel_confirmation.sql`, ✅ **appliquée en production le 2026-12-01** — accord du fondateur ; les 3 fonctions remplacées étaient identiques au dépôt, les 7 fonctions sont identiques à la migration après ; 49 commandes existantes restées `confirmee`) : une nouvelle commande est **« à confirmer »** (réglage `confirmation_appel`, Console → Paramètres, oui par défaut). L'équipe reçoit « Commande à confirmer par téléphone » ; le **vendeur n'est prévenu qu'à la confirmation** et ne peut pas marquer le colis prêt avant (`fn_parcel_ready`). Console → **« Commandes à confirmer »** : nom, boutons d'appel (client, personne sur place), adresse (quartier, code, façon dont elle a été donnée, repère), articles, montant, jour promis ; **Confirmée** (vendeur et client prévenus) · **Injoignable** (essai compté, client prévenu « Hailand a essayé de vous appeler ») · **Annuler la commande** (`fn_parcel_cancel` par l'équipe ; remboursement comme d'habitude). Alerte après 24 h ; une commande payée en ligne ne se confirme qu'après le paiement.
- **Client** : la carte « Commande lancée » et le suivi disent « Hailand vous appelle pour confirmer ». **Vendeur** : pastille « Hailand confirme » et message « Ne préparez pas encore » (lus à part : la liste reste entière si la base n'a pas encore les colonnes).
- Commandes passées avant la migration : `confirmee` (rien ne change pour elles).
Tests : `confirmation.test.ts` (7 scénarios : à confirmer, vendeur bloqué, liste réservée à l'équipe, injoignable, confirmée, réglage coupé, valeur par défaut) ; banc : `auth.users.raw_user_meta_data` ajouté (comme en production), appel coupé par défaut pour les autres scénarios. Formulaire « Vos coordonnées » vérifié sur téléphone (390 px).

## 71. Lot D « Récapitulatif, reçu, annulation et retours » (2026-12-01) — ✅ code et tests ; ⚠️ à essayer

D'après la page « Paiement » du fondateur (§68). Aucune migration.
- **Récapitulatif avant de payer** (page de commande) : « Votre commande » liste chaque article en clair — photo, nom, variante, **quantité × prix unitaire**, total de la ligne, boutique — puis articles, réduction, **livraison** par boutique et **total** ; trois garanties en une ligne chacune (paiement protégé, annulation, retour) ; le bouton dit **« Lancer la commande »** (« · payer X GNF » pour le paiement en ligne, qui ouvre Chap Chap Pay).
- **Reçu** (`/commandes/[id]/recu`) : numéro de commande (HX-…), date, client, adresse (quartier, Hailand Code, jour prévu), articles par boutique, réduction, livraison, total, mode et état du paiement, règles de remise, d'annulation et de retour ; **« Imprimer ou enregistrer en PDF »** (impression du téléphone) ; jamais le code de remise. Accès : « Voir le reçu » sur « Commande lancée » et sous le total du suivi ; « Suivre ma commande » ramène au suivi.
- **Règles d'annulation et de retour** (`retours.ts`, une seule source pour la fiche, le récapitulatif et le reçu) : annulation gratuite tant qu'aucun livreur n'est parti, ensuite tout ou partie des frais de livraison dus (§55) ; retour **48 h** après la remise avec photo et motif (litige tranché par l'équipe, §35) ; **ne se retournent pas** : alimentation, santé (`retourRegle` = `aucun`) ; beauté **seulement non ouvert** ; sous-vêtements exclus. Sur la fiche, la ligne « Échange » devient **« Retour »** (selon la catégorie), et la politique propre de la boutique s'affiche à part quand elle existe. Le délai par valeur de produit reste à étudier (décision du fondateur).
Tests : `retours.test.ts`.
⏳ Le SMS « le livreur est à 10 min » annoncé dans le suivi arrive au lot E.

## 72. Lot E « Suivi et SMS » (2026-12-02) — ✅ code et tests ; ✅ migration appliquée en production (2026-11-29) ; ⏳ fournisseur de SMS à brancher

Décision du fondateur (§68) : le client reçoit son **code de remise par SMS** et un SMS quand le livreur est **à 10 minutes** ; le suivi montre où est le livreur.
- **File des SMS dans la base** (migration `2026-12-02_sms_suivi.sql`, ✅ **appliquée** avec l'accord du fondateur ; une erreur de mise en file est seulement signalée, elle ne bloque jamais un retrait, une position ou une confirmation) : table `sms_outbox`, un SMS par colis et par sorte, 160 caractères (alphabet GSM : é, è, à) :
  - `en_route` — colis retiré : « HailandX : votre colis <boutique> est en route. Code de remise : 1234, à donner au livreur seulement. »
  - `proche` — position du livreur (`fn_courier_ping`) à moins de **1 500 m** de l'adresse (réglable par `settings.sms_proche_m`) : « … le livreur arrive dans 10 min environ… Préparez votre code de remise. »
  - `vendeur` — à la **confirmation par téléphone** (§70) : « nouvelle commande confirmée, préparez-la ». **Corrigé** : avant, le vendeur recevait son SMS « préparez-la » dès le paiement en ligne, avant l'appel ; `settle` ne l'envoie plus pour une commande à confirmer, et le client reçoit « paiement reçu, Hailand vous appelle pour confirmer ».
- **Envoi** : route `/api/sms/envoyer` de HailandX (clé de service + Twilio, comme les SMS du §51) : vide la file, 3 essais au plus, puis « abandonné » ; **sans les variables Twilio, chaque SMS est marqué « simulé »** (rien n'est envoyé). Appelée par la Flotte (après chaque position pendant la mission, désormais **toutes les 10 s**, et au retrait du colis), par le suivi du client et par la Console (« Confirmée »). Helper `relancerSms` (`packages/kit`).
- **Suivi** : au-dessus de la carte, « Le livreur est à 1,2 km · arrivée dans ≈ 5 min » (`arriveeTexte` : vol d'oiseau × 1,3, 20 km/h), puis « presque arrivé ».
- **Console** → **SMS de livraison** : ce qui est parti, en attente, simulé ou en échec, et « Envoyer ceux en attente ».
- ⚠️ **Constaté le 2026-12-02** : les variables `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` **n'existent pas** dans le projet Vercel `hailandx-scorpion` : aucun SMS n'est parti jusqu'ici (ni ceux du §51). À ajouter par le fondateur (compte Twilio, expéditeur autorisé pour la Guinée), puis redéployer.
Tests : `sms.test.ts` (5 scénarios : rien avant le retrait, SMS en route avec le code, « proche » une seule fois, file fermée aux applications et essais, formats de numéro), `confirmation.test.ts` (SMS du vendeur à la confirmation), `suivi.test.ts`, `sms.test.ts` (application : texte « à confirmer »). Scripts de remise à zéro : `sms_outbox` sauvegardée puis vidée.

## 73. Lot F « Flotte autonome » (2026-12-03) — ✅ code et tests ; ✅ migration appliquée en production (2026-11-29) ; ⚠️ à essayer sur téléphone

Décision du fondateur (§68) : le livreur termine seul une course, sans appeler l'équipe ; il ne rate plus une mission.
- **Alerte des nouvelles missions** (accueil Flotte, en service) : deux notes + vibration courte-courte quand une mission apparaît (la première liste ne sonne pas). Le son est autorisé par le toucher « Passer en service » (règle des navigateurs). Bouton haut-parleur dans la capsule « En service » pour couper/remettre (mémorisé sur l'appareil). `lib/device.ts` : `unlockAlert`, `playMissionAlert`, `useMissionAlert`, `newMissionIds`.
- **Écran allumé** pendant tout le service (Screen Wake Lock, déjà utilisé pendant le guidage).
- **Espèces à reverser** : jauge vers le plafond (`couriers.cash_limit_gnf`, 500 000 GNF par défaut) sur « Ma journée » et, s'il y a de l'argent en main, sur « Missions proches » ; ambre à 80 %, rouge au plafond avec la consigne (reverser à l'équipe, Console → Livreurs).
- **Position fiable** (`lib/fix.ts`, utilisé par `useGeo`) : mesure imprécise (> 80 m) ignorée tant qu'une bonne de moins de 30 s existe ; saut impossible (> 40 m/s, au-delà des deux précisions) écarté ; après 3 refus de suite on repart de la nouvelle mesure ; lissage (Kalman simplifié) à l'arrêt ou au pas, aucun lissage au-delà de 11 km/h pour ne pas retarder le guidage.
- **Incidents à la porte** (remise, sous le formulaire du code ; `components/Incident.tsx`) — migration `2026-12-03_incidents_livraison.sql` :
  - **Client absent** : à l'adresse (même contrôle de position que la remise, 150 m), « Le client est absent » lance l'attente (`fn_courier_absent_start`) ; le client reçoit une notification et un **SMS `attente`** (« le livreur est devant chez vous… il attend 10 min… Code : 1234 ») ; compte à rebours de **10 min** (`settings.absent_attente_min`), appels du client et de la personne sur place à portée ; ensuite « Rapporter le colis à la boutique ». Le client voit dans son suivi « Le livreur est devant chez vous. Il attend jusqu'à 14:32 ».
  - **Colis refusé** (motifs : ne veut plus, ne correspond pas, ne peut pas payer, autre) ou **abîmé** (description) : motif + **photo** obligatoires (stockage privé `hx-preuves`, même chemin que la preuve de remise).
  - `fn_courier_incident` annule le colis et le confie au livreur pour le retour (`return_courier_id` ; bannière « Colis à rapporter à la boutique » puis « Rendu à la boutique », inchangés depuis §45) :
    - **absent / refusé** = annulation par l'acheteur colis en route (§45) : déplacement du livreur payé (100 % des frais), retenu sur le remboursement d'un paiement en ligne ; commande en espèces → Hailand paie le livreur et le paiement à la livraison est suspendu 30 jours ; stock remis en rayon ;
    - **abîmé** = annulation « équipe » : client remboursé en entier, **pas d'indemnité automatique** pour le livreur, stock non remis ; l'équipe est prévenue. ✅ Décidé (le fondateur a laissé le choix à Claude, 2026-12-03) : on ne sait pas qui l'a abîmé (emballage de la boutique ou transport), donc l'équipe décide au cas par cas, photo à l'appui.
  - Messages exacts (« Livraison impossible : vous étiez absent », « Client absent : colis rapporté »…) envoyés par `fn_courier_incident` ; `notify_parcel_events` (reprend 2026-11-05) n'envoie plus « annulé par le client » pour un incident.
  - **Console → Incidents de livraison** : liste avec photo et motif. Console → SMS : nouvelle sorte « Livreur devant la porte ».
- **Base partagée** : colonnes `parcels.absent_started_at`, `incident_kind` (`absent` / `refuse` / `abime`), `incident_note`, `incident_photo`, `incident_at` ; réglage `absent_attente_min` ; `sms_outbox.kind` accepte `attente`. Aucune suppression. Rien à changer dans HailandMap et NavigationX.
- Vérifié avant d'écrire la migration : `notify_parcel_events` en production a la même logique que le dépôt (copie appliquée sans les commentaires).

Tests : `incidents.test.ts` (7 scénarios : loin de l'adresse, attente unique + SMS, rapport refusé avant 10 min, absent après 10 min avec argent et stock, motif et photo obligatoires, refus en espèces → suspension, abîmé → remboursement total), `fix.test.ts` (6), `device.test.ts`, `paiement.test.ts` (liste des réglages). Suite complète : 475 tests ✅.

## 74. Lot G « Publication vendeur par catégorie » (2026-12-03) — ✅ code et tests ; aucune migration ; ⚠️ à essayer par un vendeur

Demande du fondateur (pages manuscrites, §68) : « côté vendeur, un formulaire de publication adapté à chaque catégorie, avec champs obligatoires et facultatifs ».
- **Constaté** : 31 catégories en production, mais seulement 10 fiches types (`packages/commerce/src/fiche.ts`, §33) ; les 21 catégories ajoutées le 2026-11-12 (chaussures, parfums, informatique, boissons, matériaux…) retombaient sur la fiche « Autres » (marque, type, matière, dimensions, couleur, garantie). Aucun champ n'était obligatoire.
- **Une fiche par catégorie** (31) : conseil adapté (« Les pointures disponibles et la matière évitent les retours ») et champs propres (pointures ; cheveux naturels ou synthétiques ; or, argent ou plaqué ; conditionnement « sac de 50 kg » ; portion d'un plat ; processeur, RAM, stockage…).
- **Champs obligatoires** (`required`, 1 à 3 par catégorie, choisis par Claude, le fondateur ayant laissé le choix) : ce qu'un acheteur doit savoir pour commander sans appeler. Exemples : téléphones → marque, modèle, stockage ; mode → type, pour qui ; chaussures → type, pour qui, pointures ; bijoux → type, matière ; matériaux → type, conditionnement ; plats → plat, portion ; électroménager et informatique → type, garantie (« Sans garantie » est un choix possible).
- **Formulaire Vendeur** (`ProductEditor`) : la catégorie et le bloc « L'essentiel pour l'acheteur » (champs obligatoires, compteur 2 / 3) passent **juste sous le prix** ; les autres champs restent dans « Plus de détails » (facultatif). **Nouveau produit** : publication refusée tant qu'un champ obligatoire est vide (message « Complétez d'abord : pointures… », le bloc est amené à l'écran ; le bouton dit « Publier · 1 champ à remplir »). **Modification** : simple rappel « À compléter », jamais bloquant (un prix doit toujours pouvoir changer). Offre ajoutée à la fiche d'un autre vendeur : rien d'obligatoire (la fiche n'est pas à elle).
- **Rien de perdu** : aucune clé retirée des 10 fiches existantes ; les clés déjà saisies en production ont été relevées (2026-12-03) et sont toutes présentes dans les nouvelles fiches (`garantie` ajoutée à « Sacs et accessoires » pour le seul produit concerné).
- **Retours** (`retours.ts`, §71) : sans retour aussi pour boissons, plats et animaux ; « seulement fermé, jamais essayé » aussi pour parfums et mèches / perruques.
- **Contrôle** : la base ne vérifie pas encore les champs obligatoires (règle d'interface ; les caractéristiques restent du JSON libre). 💡 Une vérification côté base pourra suivre si des fiches incomplètes passent quand même.
Tests : `fiche.test.ts` (chacune des 31 catégories lues dans les migrations a sa fiche ; 1 à 3 obligatoires ; `missingRequired` ; clés de production conservées), `retours.test.ts`. Suite complète : 481 tests ✅ ; `next build` de Vendeur ✅.

## 75. SMS par la passerelle Android du fondateur (2026-12-04) — ✅ code et tests ; ✅ migration appliquée en production ; ✅ passerelle en service (2026-12-04) ; ⏳ code de connexion par SMS

Question du fondateur : envoyer les SMS depuis un numéro guinéen, facturés sur son forfait, plutôt que par Twilio. **Décidé** : un téléphone Android avec une puce dédiée (Orange ou MTN) et l'application **SMS Gateway for Android** (sms-gate.app, code ouvert, serveur en ligne gratuit, prévenir l'éditeur au-delà de 1 000 SMS/jour ; installation par APK : https://github.com/capcom6/android-sms-gateway/releases). Comparée à httpSMS (200 SMS/mois gratuits), textbee (300/mois) et Traccar (pas de confirmation de remise).
- **Envoi** (`apps/hailandx/src/lib/sms.ts`) : un seul point d'envoi `sendSmsDetailed`, **passerelle d'abord** (`POST <SMSGATE_URL>/messages`, `{ textMessage: { text }, phoneNumbers: [+224…], ttl: 6 h }`, identifiants en Basic), **Twilio si la passerelle refuse ou ne répond pas**. Sert à la file de livraison (§72) et aux SMS de paiement (§51). Référence enregistrée `gate:<id>`. Sans variable : « simulé », comme avant.
- **Confirmation de remise** : route `/api/sms/passerelle` (rappels `sms:delivered` et `sms:failed`, signature HMAC-SHA256 vérifiée avec `SMSGATE_SIGNING_KEY`, horodatage à ±5 min) → `fn_sms_delivery` : statut **`remis`** (+ `delivered_at`) ou **`echec`** avec la raison (nouvel essai automatique, 3 au plus). Inscription des rappels depuis **Console → SMS de livraison → « Brancher les confirmations de remise »** (route `/api/sms/passerelle/inscrire`, équipe seulement, sans doublon). La Console affiche aussi le fournisseur utilisé.
- **Code de connexion par SMS** : route `/api/auth/sms`, crochet « Send SMS » de Supabase Auth (norme Standard Webhooks, signature vérifiée avec `SUPABASE_SMS_HOOK_SECRET`) : le code part par la passerelle (puis Twilio). Texte : « HailandX : votre code de connexion est 123456. Ne le donnez a personne, meme a Hailand. »
- **Variables à ajouter par le fondateur dans Vercel (projet `hailandx-scorpion`)** : `SMSGATE_USERNAME`, `SMSGATE_PASSWORD` (affichés par l'application, mode Cloud), `SMSGATE_SIGNING_KEY` (Réglages → Webhooks → Signing Key), et pour le code de connexion `SUPABASE_SMS_HOOK_SECRET` (généré par Supabase en activant le crochet : Authentication → Hooks → Send SMS → HTTPS → `https://<HailandX>/api/auth/sms`). Facultatif : `SMSGATE_URL` (serveur privé).
- **Téléphone** : puce dédiée (pas le numéro personnel : les clients le verront et pourront y répondre), forfait SMS, économie de batterie désactivée pour l'application, branché en permanence.
- **SMS d'essai** (ajouté le 2026-12-04) : Console → SMS de livraison → numéro + « Envoyer un SMS d'essai » (route `/api/sms/essai`, équipe seulement, texte fixe, rien en base) : vérifie la passerelle sans passer de commande. Constaté le 2026-12-04 : le serveur répondait encore « essai » — aucune variable `SMSGATE_*` dans Vercel.
- ✅ **Mise en service (2026-12-04)** : variables `SMSGATE_*` ajoutées dans Vercel, serveur en « mode passerelle ». Premiers essais en échec sur le téléphone (Samsung A16, application installée par APK) : `android.permission.SEND_SMS` refusée — Android 13+ bloque la permission SMS des applications installées hors Play Store (« paramètres restreints »). **Correction** : Paramètres → Applications → l'application → ⋮ → « Autoriser les paramètres restreints », puis Autorisations → SMS → Autoriser, batterie « Non restreinte », redémarrer le service. Ensuite : SMS d'essai **remis** (Pending → Processed → Sent → Delivered), rappels `sms:delivered` et `sms:failed` inscrits vers `/api/sms/passerelle` (constaté via l'API de la passerelle).
- ✅ **Vérifié le 2026-12-06** : l'identifiant renvoyé à l'envoi est bien celui de la passerelle (même identifiant de 21 caractères), donc les rappels de remise retrouveront le SMS. ⚠️ **Constaté le même jour** : le téléphone (Samsung A16) ne s'était plus connecté à la passerelle depuis 40 min — les SMS restaient « Pending » chez elle. Cause probable : mise en veille de l'application par Android / Samsung (« Applications en veille », économie de batterie). À régler sur le téléphone : batterie « Non restreinte », application dans « Applications jamais mises en veille », économiseur de données désactivé pour elle. La veille automatique (`/api/sms/veille`, §77) préviendra l'équipe dès son déploiement.
- (Note d'origine) Reste à vérifier sur un vrai SMS de livraison : l'identifiant renvoyé à l'envoi est bien celui des rappels (`payload.messageId`) — la documentation ne décrit pas la réponse d'envoi ; sinon les SMS restent « Envoyé » au lieu de « Remis ».
- Migration `2026-12-04_sms_remise.sql` (✅ appliquée avec l'accord du fondateur ; `fn_sms_delivery` identique au dépôt, réservée à service_role) : valeur `remis` et colonne `delivered_at` sur `sms_outbox`, fonction `fn_sms_delivery` (service_role). Aucune suppression. Sans elle, l'envoi marche ; seule la confirmation de remise attend.
Tests : `signatures.test.ts` (4 : signatures de la passerelle et de Supabase, rejeu refusé), `sms.test.ts` (application : configuration, corps, secours Twilio, texte du code), `sms.test.ts` (base : remise, échec après coup, droits). Suite complète : 491 ✅ ; `next build` de HailandX ✅.

## 76. Console « SMS » et nouveaux SMS indispensables (2026-12-05) — ✅ code et tests ; ✅ migration appliquée en production (2026-12-06, fonctions identiques au dépôt) ; ⏳ page Console à déployer (limite Vercel)

Demande du fondateur : améliorer la page SMS de la Console et proposer d'autres SMS utiles.
- **Constaté** : un client qui paie **en espèces** ne recevait **aucun SMS** à la commande (celui du §51 ne part qu'après un paiement en ligne) : s'il fermait la page, il perdait son suivi. Et un colis annulé par la boutique ou l'équipe n'était annoncé que dans l'application.
- **Nouveaux SMS** (migration `2026-12-05_sms_console.sql`, file `sms_outbox`) :
  - `commande` — client, commande payable en espèces (une fois par commande, au 1er colis) : « HailandX : commande recue, payable a la livraison. Hailand vous appelle. Suivi : <lien> » (seul SMS avec un lien : c'est sa raison d'être).
  - `annule` — client, colis annulé par la boutique ou l'équipe (y compris colis abîmé, §73) : boutique, motif (45 caractères), « Vous ne payez rien » / « Vous etes rembourse ». Rien si le client annule lui-même, ni pour « absent » ou « refusé ».
  - `fn_console_sms_retry` : l'équipe relance un SMS en échec ou abandonné de moins de 6 h.
- **Page Console « SMS »** (renommée) : état du fournisseur (téléphone passerelle en ligne ou hors ligne, vu il y a…, Twilio en secours, confirmations de remise branchées ou non ; alerte si le téléphone ne répond plus) via la route `/api/sms/etat` (équipe seulement, aucun secret renvoyé) ; 5 chiffres sur 24 h (remis, envoyés, en attente, échecs, taux de remise) ; liste filtrable par statut et par sorte ; **numéro masqué** (+224 6•• •• 63 42) et **code de remise masqué** dans le texte ; bouton « Relancer » ; outils repliés (SMS d'essai, brancher les confirmations, quand part chaque SMS). Fonctions d'affichage testées : `apps/console/src/lib/smsConsole.ts`.
- **Autres SMS proposés, non faits** (💡 à décider, chaque SMS coûte sur le forfait) : client « colis remis, merci, donnez votre avis » ; vendeur « un livreur vient chercher le colis » (à l'acceptation) ; livreur « plafond d'espèces atteint » ; fondateur « commande à confirmer depuis 15 min » et « téléphone passerelle hors ligne » (ce dernier ne peut pas partir par la passerelle elle-même : Twilio ou e-mail) ; vendeur « versement effectué ».
Tests : `sms-console.test.ts` (6 : commande en espèces sur deux boutiques = un SMS, « Hailand vous appelle », rien pour un paiement en ligne, annulation boutique / client / équipe, relance), `smsConsole.test.ts` (3). Suite complète : 500 ✅ ; `next build` de la Console ✅.

## 77. Alertes SMS de l'équipe, SMS aux livreurs et vendeurs (2026-12-06) — ✅ code et tests ; ✅ migration appliquée en production (15 fonctions identiques au dépôt, 3 tâches planifiées, pg_net 0.20.4) ; ⏳ déploiement Vercel (limite atteinte, 24 h)

Demande du fondateur : « mon numéro spécial fondateur, pour recevoir tous les messages importants ou urgents, et depuis la Console la possibilité d'ajouter plusieurs autres numéros (les admins) qui recevront les mêmes messages ; si je manque un message, eux ne le zapperont pas ».
- **Numéros d'alerte** (`team_alert_phones`, 10 au plus) : Console → SMS → « Numéros qui reçoivent les alertes » (composant `AlertPhones`) ; ajout, coupure, retrait par le **fondateur** (journalisés), liste visible des opérateurs. Chaque alerte = un SMS par numéro actif (+ notification Console pour les pannes du téléphone SMS).
- **Alertes de l'équipe** (préfixe « Hailand ALERTE : », un SMS de 160 caractères, lien vers la page Console utile) :
  - **commande à confirmer depuis 15 min** (`alerte_confirmation_min`) ; **colis prêt sans livreur depuis 45 min**, livraison prévue aujourd'hui (`alerte_bloque_min`, d'après `parcels.ready_at`) — vérifiées chaque minute, une seule alerte par commande ou colis ;
  - **litige ouvert**, **colis abîmé** (§73), **demande de retrait** (§62 : l'argent part à la main), **livreur au plafond d'espèces** — dès l'événement (déclencheurs) ;
  - **téléphone SMS hors ligne** depuis 15 min : route `/api/sms/veille` (appelée toutes les 5 min par la base) → `fn_sms_veille` décide (une alerte toutes les 2 h au plus, puis « de nouveau en ligne »). La passerelle ne peut pas annoncer sa propre panne : notification Console toujours, SMS par **Twilio** seulement s'il est configuré (sinon, 💡 e-mail à prévoir) ;
  - **bilan du soir** à 20 h 03 (Conakry = UTC) : commandes et montant du jour, remises, annulations, incidents, SMS partis et en échec (`alertes_resume`).
- **Livreur** : « plafond d'espèces atteint, reversez à Hailand » au passage du seuil. **Vendeur / livreur** : « versement de X GNF envoyé sur votre compte Orange Money **42 » à chaque versement (`payouts`).
- ✅ **Constaté en production (2026-12-06)** : à l'application, 2 SMS clients attendaient en file depuis 12 et 16 min (personne n'avait ouvert de page) ; la tâche `hailandx-sms-minute` les a fait partir à la minute suivante (réponse du serveur : 2 envoyés, mode passerelle).
- **Envoi sans attendre une page** : avant, la file n'était vidée que quand la Flotte, un suivi ou la Console appelait `/api/sms/envoyer`. Désormais la base appelle elle-même le serveur chaque minute s'il y a un SMS en file (**pg_cron + pg_net**, extension `pg_net` activée par la migration ; adresse `settings.hailandx_url`, défaut `https://hailandx-hdxk.vercel.app`).
- `sms_outbox` : SMS sans colis (`parcel_id`, `order_id` facultatifs), `audience` (client, vendeur, livreur, équipe), `dedupe_key` (unique). Console : libellés des nouvelles sortes.
- **Suggestions suivantes** (💡, non faites) : nouvelle boutique à certifier / nouveau livreur candidat ; paiement en ligne resté « en attente » ; avis 1 étoile ; client « colis remis, donnez votre avis » ; vendeur « un livreur arrive » ; plusieurs échecs de code de remise sur un colis (fraude ?) ; e-mail de secours si le téléphone SMS tombe et que Twilio n'est pas configuré.
Tests : `alertes.test.ts` (9 : droits du fondateur, alerte 15 min une seule fois et numéro coupé, colis bloqué, litige et retrait, plafond au passage du seuil, versements, bilan, file fermée, veille du téléphone). Suite complète ✅.

### 77 bis. Essai réel des alertes et fiabilisation de la remise (2026-12-06)
- **Numéros d'alerte ajoutés en base** à la demande du fondateur (Console pas encore déployée) : son compte fondateur « téléphone » et les 3 opérateurs actifs (numéros de leurs comptes, inscrits au journal). Une **vraie alerte** « commande à confirmer depuis 15 min » est partie aussitôt aux 4 numéros ; un SMS d'essai « essai des alertes » aussi.
- **Constaté** : (1) le téléphone passerelle ne relève les SMS en attente que **toutes les 15 min** quand Android/Samsung bloque l'éveil par notification (doc sms-gate « Ping ») — réglage à faire : application → Settings → **Ping** → 60 s (plus de batterie, téléphone branché) ; (2) deux SMS « Delivered » chez la passerelle restaient « Envoyé » chez nous : les rappels de remise n'aboutissaient pas (route `/api/sms/passerelle` en 401 « signature invalide » pour une requête non signée : clé présente ; causes possibles : clé différente de l'application, ou rappels envoyés en retard par un téléphone endormi avec leur horodatage d'origine, refusés au-delà de 5 min).
- **Corrigé** : fenêtre d'horodatage des rappels de la passerelle portée à **48 h** (`GATE_MAX_SKEW_S` ; rejouer est sans effet) ; et la route de veille (`/api/sms/veille`, toutes les 5 min) **demande elle-même l'état** des SMS « envoyés » de moins de 48 h à la passerelle (`GET /messages/{id}`, 30 par passage) → « remis » ou « échec » sans dépendre des rappels. Actif au prochain déploiement Vercel.
- À vérifier par le fondateur : application → Settings → Webhooks → **Webhook Queue** : une erreur 401 voudrait dire que la clé `SMSGATE_SIGNING_KEY` de Vercel n'est pas celle de l'application (la recopier, puis redéployer).

## 78. Parcours client refait écran par écran, pour un ancien client qui paie en espèces (2026-12-07) — ✅ code ; ✅ migration `2026-12-07_quartier_boutique.sql` appliquée en production (2026-12-07, accord du fondateur) ; ✅ écrans validés par le fondateur

Demande du fondateur (2026-11-30) : un parcours compris par un enfant de 5 ans comme par une personne de 80 ans, scolarisée ou non. **Une étape à la fois**, gros caractères pour l'important, boutons évidents, aucun texte inutile.

- **Fiche produit** (`app/p/[slug]/page.tsx`) :
  - le **bouton WhatsApp** est toujours affiché dans la barre du bas ; si la boutique n'a pas de numéro, c'est celui de Hailand (`NEXT_PUBLIC_SUPPORT_WHATSAPP`, ✅ renseigné dans Vercel) ;
  - le lien panier en bas est retiré : il reste l'icône du panier en haut ;
  - le nom est écrit en 19 px et le **prix en grand** (30 px), en vert vif sur une pastille noire ;
  - badges : « Boutique certifiée » et « ★ note · avis » ;
  - **carte « La boutique est à » + quartier**, placée sous les badges ;
  - deux garanties seulement : « Paiement protégé » et « Équipe vérifiée » (`Rassurance.tsx`) ;
  - livraison : le créneau du jour et les frais selon la distance ;
  - **retirés** : « pas encore détaillé », tableau « Livraison, paiement et retours » et sa note, avis de la boutique, questions au vendeur (`AskQuestion.tsx` supprimé), carte du vendeur.
- **Étape 1 Panier** (`panier/page.tsx`, `OrderSteps.tsx`) :
  - en-tête « Étape 1 sur 3 » avec le titre en 30 px et trois barres ;
  - une grande carte par article : photo, nom, prix, gros boutons − et +, « Retirer » en rouge **en haut à droite, loin de la quantité** ;
  - plus de « chez le vendeur » ;
  - « Ajouter un autre article » ;
  - en bas, le total en grand et le bouton « Continuer : où livrer ? ».
- **Étape 2 Adresse** (`commande/page.tsx`) :
  - **adresse seule** : l'adresse choisie est en évidence (cadre bleu épais, quartier en 22 px, Hailand Code) ;
  - les autres adresses sont **repliées** sous « Changer d'adresse », avec « Nouvelle adresse » ;
  - plus de texte « aujourd'hui entre 14 h… » ;
  - bouton « Continuer : paiement ».
- **Étape 3 Paiement** (nouvelle page `commande/paiement/page.tsx`) :
  - deux grandes cartes de paiement : 💵 En espèces / 📱 Mobile Money ou carte (« Bientôt disponible » ; plus de mention « essai équipe ») ;
  - « Le livreur vous appelle au » + numéro, avec « Changer » ;
  - code promo replié ;
  - carte « Votre commande » : articles, livraison (km), **total en grand** (« À payer au livreur »), puis 3 garanties en une ligne chacune : paiement protégé, annulation gratuite tant qu'aucun livreur n'est parti, retour 48 h avec photo ;
  - bouton vert « Lancer la commande ».
- **Commande lancée** : l'**animation seule, en plein écran, au centre** (2,5 s), puis l'aperçu apparaît.
- **Aperçu de commande** (`commandes/[id]/page.tsx`) :
  - en haut, en grand, **ce qui se passe maintenant** : « Hailand va vous appeler » pour confirmer, le vendeur prépare, le livreur arrive, etc., avec le créneau ;
  - le **code de remise visible dès la commande**, en très grand ;
  - les articles et leurs prix, puis articles + livraison + total « À payer au livreur » et « Voir le reçu » ;
  - « Annuler » reste discret, en bas ;
  - **retirés** : la carte d'explication « Commande lancée », la barre d'étapes, « Retrouver cette commande plus tard » (`GarderSuivi.tsx` supprimé) ;
  - le badge d'état d'un colis n'apparaît que s'il y a plusieurs colis.
- **Base partagée** : nouvelle fonction en lecture `fn_shop_quartier(slug)`, qui donne le quartier d'une boutique ouverte (migration `2026-12-07_quartier_boutique.sql`, test `quartier-boutique.test.ts`).
  - ✅ **Appliquée en production le 2026-12-07** (accord du fondateur), contenu identique au fichier : les 6 boutiques ouvertes ont toutes un quartier, et l'exécution sans compte est vérifiée.
  - Aucune table ni colonne ne change, donc `BASE_DE_DONNEES.md` reste inchangé.
- Vérifié : TypeScript, `next build`, captures au format téléphone de chaque écran avec des données fictives pour les écrans connectés.

## 79. Accueil « Bienvenue » avec un sourire à l'ouverture d'un lien (2026-12-07) — ✅ code ; ⏳ validation du fondateur

Demande du fondateur : une belle interface d'ouverture, épurée et fluide, qui souhaite la bienvenue avec un sourire à toute personne qui clique sur un lien.

- `components/Bienvenue.tsx` remplace, **dans HailandX seulement**, l'écran d'ouverture commun `Ouverture` (logo et barre de chargement). Vendeur, Flotte et Console gardent le leur.
- Déroulé (≈ 2,6 s, CSS seulement) :
  - **un sourire seul** se trace au centre d'un trait de pinceau, de gauche à droite (bord doux), **sans rebond** (retiré après l'essai du fondateur) ; une lueur citron s'allume derrière ;
  - choix du fondateur : après plusieurs propositions (visage citron, logo devenu visage, grand rire, coucou, 5 animations du sourire seul), il a retenu le **sourire seul, large, affiné** et l'animation **« Le trait »** ;
  - « **Bienvenue** » apparaît en grand, avec la phrase « Commandez en confiance, on livre à votre porte. » et HailandX en bas ;
  - l'écran s'efface vers le haut et laisse la page.
- Un client déjà connu sur ce téléphone voit « **Bon retour, <prénom>** ». Le prénom est lu dans la session du navigateur et écrit comme simple texte.
- Rendu par le serveur : l'accueil est visible dès le premier affichage pendant que la page se charge derrière. Il n'ajoute aucune attente.
- Un toucher le passe tout de suite. Il s'affiche une fois par onglet, et il est raccourci si le téléphone demande moins d'animations.
- Vérifié : TypeScript, et vidéos au format téléphone pour un visiteur nouveau et un client connu.

## 80. Contours des bâtiments plus discrets sur la vue satellite (2026-12-07) — ✅ code ; ⏳ essai du fondateur

Demande du fondateur : sur la vue satellite de l'étape adresse, les contours 2D des maisons (issus d'OSM, par les tuiles Mapbox Streets) gênent la vue. Ils doivent être discrets, et ne ressortir que lorsqu'ils servent.

- `packages/scorpion/src/parcours/BuildingScan.tsx` (HailandX et Vendeur) :
  - **par défaut**, les contours sont presque invisibles (trait blanc à 10 %, et encore moins quand la carte est éloignée) ;
  - **au passage du balayage** (l'analyse du début), ils ressortent (50 %) ; les contours examinés s'allument toujours un à un en cyan ;
  - **quand le client montre lui-même son bâtiment**, ils sont visibles (30 %) pour qu'il voie ce qu'il peut toucher ;
  - le **bâtiment détecté ou touché** garde sa couleur pleine (vert certifié, orange sinon, violet « chez vous ») ;
  - les changements se font en fondu (0,7 s) ;
  - le remplissage des contours est quasi invisible : il ne sert qu'à les retrouver pour la détection, qui ne change pas.
- Même correction dans la copie de NavigationX (dépôt Lynx, `src/components/registration/BuildingScan.tsx`).
- Vérifié : TypeScript (HailandX, Vendeur, Lynx). Rendu à juger sur téléphone, avec une vraie image satellite.

## 81. Vue satellite épurée : la vue d'abord, le strict nécessaire en bas (2026-12-07) — ✅ code ; ⏳ essai du fondateur

Demande du fondateur, après essai sur téléphone : les couleurs des bâtiments détectés (vert, violet) et le fond du grand cercle sont trop lourds ; la priorité absolue est la vue, elle ne doit jamais être gênée ; en bas, seulement le strict nécessaire, pour que l'utilisateur ne se perde pas.

- **Carte** (`packages/scorpion/src/parcours/BuildingScan.tsx`, et la copie de NavigationX) :
  - bâtiment retenu ou touché : trait de 2 px, fond à 8 % (au lieu de 3,5 px et 30 %) ;
  - bâtiments certifiés voisins : trait fin à 40 % ;
  - « chez vous » (violet) : trait de 1,5 px, fond à 6 % (au lieu de 28 %) ;
  - **cercle de précision sans fond** (trait fin) ; l'anneau tournant ne s'affiche que pendant l'analyse ;
  - balayage et contours examinés plus légers ; voile hors du cercle de choix à 30 % ; limites du quartier plus fines ;
  - **retirés** : les lignes graduées en « + » et leurs étiquettes (m), la mention « ±x m », l'étiquette au-dessus des crochets (« CERTIFIÉ HAILAND »…) et la pastille des coordonnées en haut ;
  - les crochets autour du bâtiment restent, plus fins.
- **Feuille du bas** : un repère discret (« ✓ Certifié Hailand » ou « Chez vous »), un titre, **une ligne au plus**, le bouton, puis les actions secondaires :
  - **retirés** : surface, recouvrement, distance, niveau, nombre de contours, explications sur les niveaux et le tableau de l'analyse ;
  - pendant l'analyse : « Recherche de votre bâtiment… » seulement ;
  - position peu précise : une seule ligne d'alerte.
- Vérifié : TypeScript (HailandX, Vendeur, Lynx), tests (68 + 71), captures sur la vraie image satellite à l'endroit de la photo du fondateur (balayage, résultat, choix).

## 82. Plus d'étape « adresse » : le livreur appelle pour les indications, la première fois (lot 1, 2026-12-08) — ✅ code et tests ; ✅ migration `2026-12-08_guidage_appel.sql` appliquée en production (2026-12-01, accord du fondateur) ; ⏳ fusion et essai

Décision du fondateur (2026-11-30, notes manuscrites et échanges) : le client **n'indique plus chez lui sur la vue satellite**. Le livreur l'appelle pour les indications, **la première fois seulement** ; sur place, il relève l'emplacement (lot 2), HailandMap l'approuve (lot 3) et le client le retrouve dans « Mes adresses » avec quartier, commune, photo satellite, photo de façade et Hailand Code (lot 4). Ensuite, plus besoin d'indications par téléphone pour cette adresse (d'autres appels restent possibles). Deux appels différents : **l'appel Hailand** confirme la commande et rassure (§70, inchangé) ; **l'appel du livreur** sert aux indications.

- **Parcours** : 2 étapes au lieu de 3, **Panier → Paiement**. `/commande` (l'ancienne étape adresse) renvoie au paiement ; `OrderSteps` affiche « Étape 2 sur 2 ».
- **Page Paiement, bloc « Où livrer ? »** :
  - **sans adresse relevée** : la position est prise **en silence** à l'ouverture de la page, et le client voit seulement « **Vous êtes à Kipé · Ratoma** » (`fn_resolve_admin_address`, rien n'est écrit en base) ; puis « Le livreur vous appellera au … », « Il vous appellera pour vous trouver. Seulement cette fois : ensuite, il connaîtra votre porte. » et le lien discret « **Livrer dans un autre quartier ?** » (recherche de quartier) ;
  - **position refusée** : « Dans quel quartier livrer ? » avec la recherche ouverte ; la commande attend seulement le quartier ;
  - **avec des adresses relevées** : l'adresse choisie en évidence (« Le livreur connaît déjà votre porte »), les autres repliées sous « Changer d'adresse », et « **Un autre endroit** » (le livreur appelle, puis relève ce nouvel emplacement) ;
  - hors de la zone de livraison : alerte et bouton désactivé.
- **Base** (migration `2026-12-08_guidage_appel.sql`, ajouts seulement) :
  - `declarations.located_by` accepte `appel` : point du client au moment de la commande (position du téléphone, ou centre du quartier choisi), sans rattachement à un bâtiment certifié ; ces points ne sont **pas** montrés comme adresses (`myAddresses`, « Mes informations », `myDeclarations`) ;
  - `fn_point_appel(lng, lat, précision, quartier)` crée ce point **seulement au moment de « Lancer la commande »**, ou réutilise celui du même compte à moins de 100 m (ou du même quartier) ; la commande passe ensuite par `fn_place_order`, inchangée ;
  - `fn_delivery_quote_at(lng, lat, offres)` : frais de livraison depuis un point, avant toute écriture.
  - ⚠️ Le déclencheur d'insertion des déclarations attribue aussi un Hailand Code à ces points (il ne distingue pas `appel`). Ce code n'est montré nulle part ; le relevé du livreur (lot 2) donnera l'adresse réelle.
- **Retiré du parcours client** : la vue satellite et la détection de bâtiment, « Envoyer un lien à une personne sur place », « Placer moi-même le point ». Ces outils restent dans le code (page `/adresse`, NavigationX) et serviront au relevé du livreur.
- **Ordre de mise en ligne** : migration appliquée **avant** la fusion, comme prévu. Vérifié en production : contrainte à jour, 2 fonctions identiques au dépôt, droits « comptes connectés » seulement, frais calculés depuis un point (essai annulé, rien écrit), 403 quartiers sur 403 avec un centre.
- **Suite** : lot 2 (Flotte : « Appeler le client pour les indications », relevé à la remise), lot 3 (HailandMap : approbation, niveau 3), lot 4 (HailandX : « Mes adresses » détaillées).
- Vérifié : TypeScript, tests de base (515, dont `guidage-appel.test.ts`), captures téléphone (nouveau client, autre quartier, position refusée, client avec adresse relevée).

## 83. Lot 2 : le livreur appelle pour les indications, puis relève l'emplacement à la remise (2026-12-01) — ✅ code et tests ; ✅ migration `2026-12-09_releve_livreur.sql` appliquée en production (2026-12-01, accord du fondateur) ; ⏳ fusion et essai

Suite de §82 : pour une commande « à guider par appel », le point du client n'est qu'une indication. Le livreur appelle le client, se fait guider jusqu'à la porte, puis enregistre l'emplacement pour que la prochaine fois il n'y ait plus besoin d'indications.

- **Flotte, mission** (`apps/flotte/src/app/mission/[id]/page.tsx`) :
  - aperçu : carte « **Première livraison à cette adresse** » qui explique que le point D est la position du client au moment de la commande, avec un gros bouton « **Appeler le client pour les indications** » ; « Naviguer vers le quartier du client » ; « Je suis à la porte du client » ;
  - à la porte, avant la remise, un bloc « Première livraison ici : enregistrez l'emplacement » : 1) « **Je suis à la porte du client** » (position du livreur = point de remise, `fn_mission_fix_dropoff` existante, jusqu'à 5 km du point) ; 2) **photo de la façade** (appareil photo), **nom de l'adresse** demandé au client (Domicile, Travail, Autre) et un repère facultatif ;
  - puis comme d'habitude : code, photo du colis, espèces. « Valider la remise » reste désactivé tant que la porte, la façade et le nom manquent ;
  - à la validation, la façade est envoyée avant la remise (le stockage n'accepte les photos que pendant la livraison), puis le relevé ; l'écran « Livraison terminée » affiche « Emplacement du client : Relevé · à vérifier ». Un échec du relevé n'empêche jamais la fin de la livraison.
- **Base** (migration `2026-12-09_releve_livreur.sql`, ajouts seulement) :
  - nouvelle table `field_surveys` (relevés : colis, livreur, client, point « appel », porte, photo de façade, nom, repère, état `a_verifier` / `accepte` / `refuse`) ; lecture par le livreur (ses relevés), les agents et l'équipe ; aucune écriture directe ;
  - `fn_releve_emplacement(colis, photo, nom, repère)` : dans l'heure qui suit la remise, par le livreur du colis, seulement pour une adresse `appel` ; position = porte corrigée, sinon dernière position (moins de 15 min) ; un relevé par colis ;
  - scripts de remise à zéro des comptes (`supabase/maintenance/`) : `field_surveys` sauvegardée et vidée avec les colis.
- **Suite** : lot 3 (HailandMap : onglet des relevés, approuver = adresse niveau 3 rattachée au client), lot 4 (HailandX : « Mes adresses » avec façade, satellite, Hailand Code ; le client choisit ensuite cette adresse et le livreur vient sans indications).
- Vérifié : TypeScript (Flotte, HailandX), 517 tests de base (dont `releve-livreur.test.ts`), captures téléphone de la mission avec des données fictives.

## 84. Lot 3 : HailandMap approuve les relevés des livreurs (2026-12-01) — ✅ code et tests ; ✅ migration `2026-12-10_releve_decision.sql` appliquée en production (2026-12-01, accord du fondateur) ; ⏳ fusion et essai

Suite de §83 : chaque relevé d'emplacement fait par un livreur arrive dans HailandMap, onglet **Revue → « Relevés Flotte »** (onglet ouvert par défaut).

- **HailandMap** (`src/v2/views/RelevesPanel.tsx`, `src/lib/releves.ts`) :
  - liste « À vérifier · n », « Approuvés », « Refusés » ; pour chaque relevé : nom de l'adresse, quartier et commune, livreur, date, **photo de la façade**, repère, coordonnées, « Voir la porte sur la carte » ;
  - « **Approuver le relevé** » crée l'adresse du client à la porte (nom et repère compris). Si la porte est dans un bâtiment certifié, l'adresse y est rattachée aussitôt (**niveau 3**) ; sinon, « **Certifier ce bâtiment (niveau 3)** » ouvre le parcours de certification existant sur cette adresse ;
  - « Refuser… » demande un motif (10 caractères au moins) ;
  - les points « à guider par appel » ne s'affichent plus dans l'onglet « Demandes » (ce ne sont pas des demandes de résidents).
- **Base** (migration `2026-12-10_releve_decision.sql`) :
  - `field_surveys.address_id` : l'adresse du client créée à l'approbation ;
  - `fn_releves(état)` (agents et équipe) : liste avec quartier, commune et nom du livreur ;
  - `fn_releve_accepter(relevé)` : crée l'adresse du client à la porte (mesurée sur place, `located_by = 'gps'`), ou reprend la sienne à moins de 15 m ; notifie le client : « Votre adresse est enregistrée… la prochaine fois, le livreur vient directement à votre porte » ;
  - `fn_releve_refuser(relevé, motif)` ;
  - `fn_proof_readable` élargie : les agents voient aussi la **photo de façade** d'un relevé (rien d'autre du stockage privé).
- **NavigationX** : les points « appel » ne sont plus montrés comme adresses de l'utilisateur.
- **Suite** : lot 4 (« Mes adresses » dans HailandX : façade, satellite, Hailand Code ; l'adresse approuvée est déjà proposée au paiement, avec « Le livreur connaît déjà votre porte »).
- Vérifié : 518 tests de base (dont le scénario complet relevé → refus → approbation), HailandMap (lint, 87 tests), Lynx (lint, 71 tests), capture de l'onglet avec des données fictives.

## 85. Lot 4 : « Mes adresses » dans HailandX (2026-12-01) — ✅ code et tests ; ✅ migration `2026-12-11_mes_adresses.sql` appliquée en production (2026-12-01, accord du fondateur) ; ⏳ fusion et essai

Dernière étape du nouveau parcours (§82–§84) : le client voit chaque adresse que le livreur a relevée et que HailandMap a approuvée.

- **Page `/compte/adresses`** (lien « Mes adresses » dans le compte ; « Mes informations » y renvoie) : une grande carte par adresse :
  - en haut, la **photo de la façade** prise par le livreur et la **vue du ciel** (image satellite fixe Mapbox avec un repère sur la porte) ; la vue du ciel seule, plus basse, quand il n'y a pas de façade ;
  - le **nom** (Domicile, Travail…) en grand, le **quartier et la commune**, un badge « **Certifiée** » (niveau 3) ou « Relevée » ;
  - le **Hailand Code** dans un bandeau noir ; le repère et les précisions ; « Le livreur vient directement à cette porte. » ;
  - sans adresse : « Pas encore d'adresse — à votre prochaine commande, le livreur vous appelle pour vous trouver, puis enregistre votre porte » ; en bas : « Une nouvelle adresse ? À la commande, choisissez « Un autre endroit » ».
  - L'ancienne page `/adresse` (vue satellite) n'est plus proposée depuis le compte.
- **Base** (migration `2026-12-11_mes_adresses.sql`, ajout seulement) : `fn_mes_adresses()` — les adresses du compte connecté (sans les points « appel »), avec quartier, commune, niveau, position et la photo de façade du relevé approuvé. La photo reste dans le stockage privé ; le client la lit par un lien temporaire (déjà permis : il est l'acheteur du colis).
- Vérifié : TypeScript (HailandX, Vendeur), 518 tests de base (dont `fn_mes_adresses` : façade, exclusion des points « appel », aucun accès pour un autre compte ni un visiteur), captures téléphone avec des données fictives et une vraie vue du ciel.

## 86. « Mon espace » pour le client venu par un lien, et SMS « adresse enregistrée » (2026-12-01) — ✅ code et tests ; ✅ migration `2026-12-12_sms_adresse.sql` appliquée en production (2026-12-01, accord du fondateur) ; ✅ écrans validés par le fondateur

Constat du fondateur : le client venu par un lien (parcours fermé, décision du 2026-10-30) ne voyait ni ses adresses, ni son Hailand Code, ni ses informations ; seul « Mes commandes » apparaissait, et seulement après une commande.

- **Bouton « Mon espace »** (`components/SuiviCommande.tsx`) sur la fiche produit et la boutique, dès que le client est connecté (même sans commande) ; remplace « Mes commandes ».
- **Page « Mon espace »** (`/compte`, refaite) : « Bonjour <prénom> · numéro masqué », trois grandes cartes — **Mes commandes** (« N en cours » en bleu), **Mes adresses** (nombre · Hailand Code), **Mes informations** (nom et numéro) — puis Notifications, Mot de passe et e-mail, Aide, Se déconnecter. Toujours aucun lien vers l'accueil ni d'autres boutiques.
- **« Retour »** en haut de « Mon espace » (demande du fondateur) : ramène le client à la fiche produit ou à la boutique d'où il a ouvert « Mon espace » (retenue dans le navigateur par le bouton, `lib/retour.ts`) ; absent si rien n'est retenu. Pas de carte « reprendre mes achats » : le fondateur juge le bouton suffisant.
- **Mes commandes** : retour vers « Mon espace » ; **Mes adresses** sans connexion : bouton « Me connecter » (retour à la page après le code) ; **Paiement** : « Voir mon adresse » sous « Le livreur connaît déjà votre porte ».
- **SMS « adresse enregistrée »** (accord du fondateur) : quand HailandMap approuve un relevé (`fn_releve_accepter`), un SMS part au numéro de la commande : « HailandX : votre adresse <nom> est enregistree. Le livreur viendra directement a votre porte. Voir : …/compte/adresses ». Un par colis ; un échec du SMS ne bloque jamais l'approbation. La notification dans l'application mène aussi à « Mes adresses ». Console → SMS : sorte « Client · Adresse enregistrée ».
- **Base** (`2026-12-12_sms_adresse.sql`) : `sms_outbox.kind` accepte `adresse` ; `fn_releve_accepter` reprise à l'identique, plus le SMS. Aucune donnée modifiée.
- Vérifié : TypeScript (toutes les applications), 518 tests (dont le SMS : un seul, au client, texte et lien), captures téléphone avec des données fictives.

## 87. Nouveau chargement des pages : losanges citron « taquin » (2026-12-01) — ✅ code ; ✅ choix du fondateur

Le fondateur trouvait le chargement « HX » (§39) trop moche et a fourni une animation Lottie (Drive, `loading.lottie.zip`) : 7 losanges arrondis dans une grille en losange de 3 × 3, l'un après l'autre glisse dans la place vide, comme un taquin.

- **Refaite en CSS** (pas de lecteur Lottie, ≈ 250 Ko évités en 3G ; visible dès le rendu serveur) : `Chargement.tsx` affiche `<span class="hx-glisse">` avec 7 `<i>` ; styles `hx-glisse*` dans `tokens.css` ; boucle de 1,6 s (8 glissements de 0,2 s).
- **Couleur** : citron du logo (`#c8f25a`), **sans fond** (choix du fondateur entre bleu, noir, citron sur noir, citron soutenu).
- Moins de mouvement demandé par le téléphone : losanges immobiles qui pulsent.
- Propriétés d'animation écrites une par une : le raccourci `animation: 1.6s infinite both` était mal réécrit par la minification (durée 0 s, un seul losange visible).
- Même chargement dans NavigationX (`src/ui/Chargement.tsx`, `index.css`) et HailandMap (`src/components/Chargement.tsx`, `index.css`).
- Vérifié : TypeScript des trois dépôts ; capture et vidéo sur la page « Mes adresses » en chargement.

## 88. La commande repasse à 3 étapes : « Livraison » a sa propre page (2026-12-01) — ✅ code ; ✅ écrans validés par le fondateur

Demande du fondateur : « l'étape adresse doit être entière, seule dans une page », et les phrases d'explication de §82 (« Vous êtes à… », « Seulement cette fois… », « Changer d'adresse », « Un autre endroit ») n'étaient pas professionnelles. Le principe de §82 reste : pour une nouvelle adresse, le livreur appelle le client pour trouver sa porte, puis la relève (§83–§84).

- **Étapes** : Panier → **Livraison** (`/commande`) → Paiement (`/commande/paiement`) ; `OrderSteps` à 3 barres.
- **Livraison** (`app/commande/page.tsx`), deux rubriques :
  - **Adresse** : les adresses du compte en cartes à choisir (nom, quartier · commune, Hailand Code, badge « Certifiée » au niveau 3), puis « Nouvelle adresse » ; sans adresse, directement la nouvelle adresse. Nouvelle adresse : « Position actuelle » (quartier en grand, commune dessous, lue en silence) avec « Modifier » → recherche « Quartier de livraison » ; position refusée → la recherche s'ouvre d'elle-même. Une seule ligne d'information : « Le livreur vous appellera pour trouver votre porte. »
  - **Contact** : « Téléphone » (celui du compte, « Modifier » pour cette commande).
  - En bas : frais de livraison et créneau (« Livré aujourd'hui entre 14 h et 18 h »), « Continuer » (grisé tant que rien n'est choisi ; zone non desservie : « Livraison indisponible à … pour le moment »).
- Le choix est gardé pour l'onglet (`lib/livraison.ts`, `sessionStorage`) ; **Paiement** le rappelle en une ligne (« Livraison · Kipé · Ratoma · téléphone », « Modifier » → Livraison) et renvoie à Livraison s'il manque. Le point « à guider par appel » n'est toujours créé qu'au moment de commander (`fn_point_appel`).
- Vocabulaire unifié : « Modifier » partout, « Nouvelle adresse » (aussi dans « Mes adresses »), séparateur « · ».
- Base : rien ne change. Vérifié : TypeScript, tests, captures téléphone (première commande, adresses du compte, nouvelle adresse, recherche du quartier, position refusée, paiement).

## 89. Cartes d'adresse avec photos, adresse de livraison actuelle, textes avec le quartier (2026-12-02) — ✅ code et tests ; ✅ migration `2026-12-13_sms_adresse_quartier.sql` appliquée en production (2026-12-02, accord du fondateur) ; ✅ écrans validés par le fondateur

Précisions du fondateur sur §88 et « Mes adresses » (« toutes les cartes alignées, on se perd vite »).

- **Carte d'adresse commune** (`components/AdresseCarte.tsx`) : vue du ciel et photo de la façade que l'on fait défiler (points), **quartier en grand**, commune, « Certifiée », **Hailand Code**. **Plus de « Domicile / Travail » côté client** : le nom donné au livreur reste en base (utile à HailandMap : nature du lieu), il n'est plus montré dans HailandX. Autres adresses : petites cartes repliées (`AdresseLigne`).
- **Adresse de livraison actuelle** : retenue sur le téléphone (`lib/mesAdresses.ts`, `hx.adresse-livraison`), toujours en premier ; mise à jour à « Continuer » (Livraison) ou par « Utiliser pour la livraison » (Mes adresses). Sur un autre téléphone : la plus récente.
- **Livraison** : client avec adresses → une seule grande carte (l'actuelle), « Livrer à un autre endroit » (recherche du quartier par son nom, sans GPS ; « Annuler » revient à l'adresse), « Mes autres adresses · n » repliées (en choisir une la met dans la grande carte). Première commande → « Votre position actuelle » (point bleu, GPS en silence), même lien « Livrer à un autre endroit ». Une seule ligne : « Le livreur vous appellera pour trouver votre porte. »
- **Mes adresses** : en haut, seule en grand, « Adresse de livraison actuelle » ; dessous « Autres adresses · n » repliées ; dépliée, une autre adresse montre la carte complète, marquée « Autre adresse » (bordure grise), avec « Utiliser pour la livraison » et « Replier ».
- **Textes** (migration `2026-12-13_sms_adresse_quartier.sql`, `fn_releve_accepter` reprise, seuls les textes changent) : notification « Votre adresse à Wareya-Tabossy est enregistrée » et SMS « HailandX : votre adresse à Wareya-Tabossy est enregistrée. Le livreur viendra directement à votre porte. Voir : …/compte/adresses ». Quartier de l'adresse (sinon celui de la position) ; sans quartier connu : « Votre adresse est enregistrée ».
- Vérifié : TypeScript, 518 tests (texte du SMS sans le nom « Travail »), captures téléphone (photos réelles de la vue du ciel ; façade d'essai).

## 90. « Mes commandes » refaite : groupes qui se déplient selon l'urgence, étapes en points (2026-12-02) — ✅ code ; ✅ écrans validés par le fondateur

Constat du fondateur (captures de son téléphone, 21 commandes en cours, 13 terminées) : « des cartes interminables, pas précis quand ça devient beaucoup », terminées « pas du tout bien faites ».

- **En cours**, rangées par état, l'urgent d'abord : **En route** (grande carte « Le livreur arrive », étapes en points reliés Confirmée → Prête → En route → Remise, **code à donner au livreur** — le seul endroit de la liste où il apparaît, et le seul code lu), **Problème signalé**, **Prête pour le livreur**, **En préparation**. Lignes compactes (photo, article, boutique, 4 petits points d'étape, date « Aujourd'hui / Hier / 29 nov. »), 12 à la fois puis « Afficher plus ».
- **Repli intelligent** : « En route » et « Problème » toujours dépliés ; les autres repliés s'il y a de l'urgent (petite carte : nombre, « Dernière : aujourd'hui », 3 photos), dépliés sinon (le premier groupe) ou s'ils comptent 2 commandes au plus ; tout se déplie ou se replie au toucher.
- **Terminées** : filtres Toutes / Livrées / Annulées ; rangées par mois (date de remise, sinon de commande), seul le mois le plus récent déplié ; badge « Livrée » (vert) ou « Annulée » (gris, ligne pâlie) ; « Donner un avis » en petite ligne grise (pas urgent) ; plus de gros bouton « Racheter » (l'Aperçu de la commande garde le détail).
- Phrase « Un problème ? Ouvrez la commande… » retirée : le bouton « Signaler un problème » est dans la commande (colis en route ou remis depuis moins de 48 h ; litige, argent de la vente bloqué, décision de l'équipe).
- Base : rien ne change.

## 91. Vérification du produit à la porte (2026-12-02) — ✅ code et tests ; ✅ migration `2026-12-14_sms_verifier.sql` appliquée en production (2026-12-02, accord du fondateur) ; ✅ validé par le fondateur

Question du fondateur : un client qui abîme lui-même le produit après la remise, puis le signale. Règle décidée : **le client vérifie le produit devant le livreur ; donner son code vaut accord sur l'état visible.** Plan en 4 étapes validé : 1) « Mes commandes » (§90) ; 2) vérification à la porte (ici) ; 3) signalement avec photos, motifs limités aux défauts cachés et non-conformités, **garantie réglable par catégorie et par produit** (aucune, 1 h, 24 h, 48 h… après la remise) ; 4) remboursement seulement après retour du produit, historique des litiges par client (Console), paiement à la livraison retiré au-delà d'un seuil.

- **Flotte, remise** dans l'ordre : 1. « Le client vérifie le produit » (« Montrez-lui le produit, déballé si possible. Abîmé ou pas le bon : il le refuse ici, vous le rapportez. » ; bouton « Le client a vérifié le produit », obligatoire ; refus : « Le client refuse », existant) ; 2. **photo du produit remis** (le produit lui-même, base de comparaison en cas de litige) ; 3. code ; 4. espèces. Voix à l'arrivée : « Faites vérifier le produit, photographiez-le, puis demandez le code. » La case n'est pas enregistrée en base : la preuve reste la photo et le code.
- **HailandX** : sous le code de remise, « À donner au livreur après avoir vérifié le produit » (commande et « Mes commandes »).
- **SMS « colis en route »** (migration `2026-12-14_sms_verifier.sql`, `private.sms_enqueue` reprise, seul ce texte change) : « … Code de remise : 1234, à donner au livreur après avoir vérifié le produit. » (≤ 160 caractères, testé).

## 92. « Mes commandes » : une carte par commande en cours (2026-12-02) — ✅ code ; ✅ validé par le fondateur

Retour du fondateur sur §90 (« c'est compliqué ») : plus de répartition par état, sauf les colis signalés ; pour chaque commande en cours, **la carte « en route » de §90** (choisie par le fondateur), sans « Le livreur arrive ».

- **Carte** (`CarteCommande`) : photos des articles — **empilées comme des cartes à jouer** quand il y en a plusieurs (3 au plus, en éventail) —, nom de l'article (« iPhone 17 + 4 ») et boutique, flèche vers le détail, parcours en points (Confirmée → Prête → En route → Remise), **« Code de remise »** en citron. Le détail complet est dans la commande.
- Ordre : la plus avancée d'abord, puis la plus récente ; 12 à la fois, « Afficher plus ». Codes lus pour tous les colis en cours.
- **Problème signalé** : seule section à part, en bas, en lignes blanches (photo, article, boutique, date).
- Terminées : inchangé (§90).

## 93. Garantie par catégorie et par produit, signalement avec photos (2026-12-02) — ✅ code et tests (519) ; ✅ migration `2026-12-15_garanties.sql` appliquée en production (2026-12-02, par le fondateur dans l'éditeur SQL ; vérifiée : fonctions identiques au dépôt, droits corrects)

Décisions du fondateur : le client **vérifie le produit à la porte** (§91) ; après la remise, il ne peut signaler que ce que la vérification ne pouvait pas montrer, **avec 1 à 3 photos**, **pendant la garantie du produit** ; passé ce délai, plus de retour. Hailand tranche. La garantie se règle **par catégorie et par produit** (« pas pareil pour tout »).

- **Garantie** : aucune (0 h : vérification à la porte seulement), 1 h, 24 h, 48 h ou 7 jours, et « non ouvert seulement ». Ordre : produit → catégorie → réglage `garantie_heures_defaut` (48 h). Départ : 0 h pour alimentation, boissons, restauration, santé, animaux ; 24 h non ouvert pour beauté, parfums, mèches-perruques. **Figée sur l'article à la commande** (déclencheur `order_items_garantie`) : un réglage changé plus tard ne touche pas les commandes passées.
- **Console → Garanties** (`/garanties`, équipe seulement) : durée par catégorie, « Non ouvert seulement », exceptions par produit (recherche) ; chaque changement est inscrit au journal (`fn_console_garantie_categorie`, `fn_console_garantie_produit`).
- **Signaler un problème** (détail de la commande) : en route, seulement « Je n'ai pas reçu le colis » ; après la remise, choix de l'article (avec sa fin de garantie), 3 motifs (« Il ne fonctionne pas », « Ce n'est pas ce que j'ai commandé », « Il manque une pièce »), 1 à 3 photos prises sur place (`<client>/<colis>/litige-…` dans `hx-preuves`). Bouton « Signaler un problème · jusqu'au … » ; sinon « Garantie terminée le … » ou « Pas de retour après la vérification à la porte ». La base refuse le reste (`fn_open_dispute` : MOTIF_EN_ROUTE, MOTIF_APRES_REMISE, ARTICLE_REQUIS, GARANTIE_AUCUNE, GARANTIE_TERMINEE, PHOTOS_REQUISES).
- **Preuves côte à côte** (`LitigePreuves`, kit) : photo du produit prise par le livreur à la remise et photos du client, dans la Console (Litiges) et chez le vendeur.
- Fiche produit, paiement et reçu affichent la garantie réelle du produit.
- 💡 Reste du plan anti-fraude (étape 4) : remboursement seulement après retour du produit, historique des litiges par client dans la Console, paiement à la livraison coupé au-delà d'un seuil.

## 94. Comptes et connexion : plan de référence (validé par le fondateur le 2026-12-02)

> **Plan de référence** des comptes HailandX (clients, vendeurs, livreurs, équipe), noté ici à la demande du fondateur pour ne plus le perdre. Pour chaque phase : écrans → validation du fondateur → code et tests → accord du fondateur pour la base → mise en ligne. Ordre : phase 0, puis phase 1 (la plus visible).

### Phase 0 — le socle (avant tout le reste) — ✅ faite, sauf le secours
- ✅ **Vrai SMS de connexion** : le code part par la passerelle Android du fondateur (`/api/auth/sms`, crochet « Send SMS » de Supabase). **Essai réel réussi le 2026-12-02** (Supabase : « Hook ran successfully », SMS reçu ; l'essai a créé un compte vide pour ce numéro). Le numéro principal du fondateur est un numéro d'essai de Supabase (code fixe, aucun SMS).
- ⏸️ **Secours** (Twilio ou autre fournisseur, qui prend le relais si le téléphone passerelle tombe en panne) : aucune clé Twilio dans Vercel ; **reporté, décision du fondateur** (pas configurable pour l'instant). ⚠️ Tant qu'il manque, une panne du téléphone passerelle empêche toute connexion par code.
- ✅ **Réglages Supabase** (faits par le fondateur) : code à 6 chiffres, valable 5 minutes, au plus 3 codes par numéro et par heure, 30 secondes avant de pouvoir en redemander un.
- ✅ **Texte du SMS** (`otpText`) : « Hailand : votre code est 123456. Ne le donnez à personne, Hailand ne vous le demandera jamais. » Le plan disait « pas même à Hailand » : « ê » n'est pas dans l'alphabet GSM des SMS, le message serait coupé en 2 SMS (payés 2 fois) ; même sens, un seul SMS.

### Phase 1 — les clients (HailandX), sans mot de passe — ✅ écrans validés par le fondateur (2026-12-02) ; ✅ code et tests (520)
- **Fait** : `ConnexionCode` (kit) — page `/connexion` et carte dans le panier (même parcours) ; retirés côté client : mot de passe, rappel « Choisissez un mot de passe », « Mot de passe et e-mail » (→ « E-mail (facultatif) », `SecuriteCompte sansMotDePasse`), `/mot-de-passe` mène à `/connexion`. Vendeur, Flotte, Console gardent `PhoneLogin` jusqu'aux phases 2 et 3.
- **Remplissage automatique** (accord du fondateur) : le SMS finit par la ligne `@hailandx-hdxk.vercel.app #123456` (norme WebOTP : Chrome sur Android remplit le code tout seul dans HailandX ; un seul SMS, 130 caractères).
- **Durée de connexion** (accord du fondateur) : 6 mois sans venir pour les clients de HailandX (`inactiviteMax`), 30 jours inchangés pour les autres applications.
- Le secours Twilio existe déjà dans le code d'envoi (`sendSmsDetailed` : passerelle, puis Twilio) : il suffira d'ajouter `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` dans Vercel.
- **Nouvelle page de connexion**, dans le style de l'écran d'accueil au sourire, en 3 écrans très simples :
  1. **« Votre numéro »** : un grand champ, +224 déjà rempli, bouton « Recevoir mon code ».
  2. **« Le code »** : 6 cases ; sur Android, le code se remplit tout seul à l'arrivée du SMS ; « Renvoyer dans 30 s », « Changer de numéro », avertissement « Ne donnez jamais ce code ».
  3. **Nouveau compte seulement** : prénom et nom, une seule fois. Un client qui a déjà un compte entre directement.
- **Le même parcours s'ouvre dans le panier** quand le client commande sans être connecté : le numéro est toujours vérifié avant la première commande.
- **Retiré côté client** : onglets mot de passe, « Mot de passe oublié », rappel « Choisissez un mot de passe », « Mot de passe et e-mail » (remplacé par « E-mail (facultatif) »).
- Le client **reste connecté des mois** ; le code est redemandé seulement sur un nouveau téléphone.

### Phase 2 — vendeurs et livreurs : code SMS + code secret à 4 chiffres — ✅ écrans validés (2026-12-03) ; ✅ code et tests (531) ; ✅ migration `2026-12-16_code_secret.sql` appliquée en production (2026-12-03, accord du fondateur ; vérifiée : table protégée, 6 fonctions, 2 déclencheurs, 4 fondateurs reconnus)
- **Fait** : `CodeSecret` (pavé, 4 points ; l'initiale de la personne ou un cadenas, **sans logo d'application** — demande du fondateur) ; `VerrouCodeSecret` autour de Vendeur et Flotte (choisir + confirmer ; ouverture après 15 min ou nouveau téléphone ; 5 erreurs = 15 min ; « Code secret oublié ? » = déconnexion, code SMS, nouveau code) ; `confirmerCodeSecret` avant retrait et moyen de versement (Vendeur `SoldeCard`, `PayoutCard` ; Flotte `CourierPayout`). Base : `codes_secrets` (bcrypt), `fn_code_secret_*`, déclencheurs `CODE_SECRET_REQUIS`. Tant que la migration n'est pas appliquée, rien n'est bloqué.
- **Mots de passe supprimés** (décision 2) : `PhoneLogin` (Vendeur, Flotte, Console) passe au parcours de `ConnexionCode` ; « Mot de passe oublié » mène à la connexion ; « Mot de passe et e-mail » → « E-mail (facultatif) » dans Vendeur.
- **Fondateurs partout** (décision 4) : après le numéro, `fn_connexion_fondateur` les reconnaît → écran « Bon retour, <prénom> », pastille « Fondateur · Hailand », code d'accès personnel (mot de passe Supabase), **aucun SMS** ; jamais de code secret. Le fondateur accepte qu'un inconnu tapant son numéro voie cet écran (sans le code, pas d'accès). HailandX, Vendeur, Flotte, Console : ✅ ; HailandMap : ✅ (2026-12-03, `AgentGate`) ; NavigationX : écarté (décision du fondateur, 2026-12-03).
- ✅ **SMS « Nouvelle connexion »** (2026-12-03, migration `2026-12-17_nouvelle_connexion.sql` appliquée, accord du fondateur) : identifiant de téléphone tiré au hasard (`idAppareil`, kit) ; après chaque connexion, `fn_connexion_appareil` une fois par session (Vendeur, Flotte, Console, HailandMap ; pas les clients). Téléphone nouveau (pas le tout premier) d'un vendeur, livreur ou membre de l'équipe → SMS « Hailand : nouvelle connexion à votre compte (<application>) depuis un autre téléphone, le 03/12 à 14:05. Si ce n'est pas vous, contactez Hailand tout de suite. » (un SMS). Chaque connexion de l'équipe est inscrite au Journal. Console « SMS » : sorte « Nouvelle connexion ».
- ⏳ **Reste** : « espèces » (remise d'argent liquide par le livreur) quand ce geste existera dans Flotte.
- Première connexion : code SMS, puis « Choisissez votre code secret » (4 chiffres, tapés deux fois).
- Code secret demandé : à l'ouverture après 15 minutes sans utiliser l'application (décision 1) ; avant chaque action d'argent (retrait, versement, espèces) ; sur un nouveau téléphone.
- 5 erreurs → blocage 15 minutes. « Code secret oublié » → code SMS, puis nouveau code secret.
- **Contrôlé par la base**, pas seulement par l'écran : actions d'argent refusées sans code secret validé dans les 10 dernières minutes. Code enregistré chiffré, illisible même par l'équipe.
- SMS « Nouvelle connexion à votre compte » sur un nouveau téléphone (décision 3).

### Phase 3 — l'équipe (Console et HailandMap)
- Code SMS et code secret à chaque connexion ; déconnexion automatique après 30 minutes sans activité ; chaque connexion inscrite au Journal.

### Phase 4 — le ménage
- Comptes existants : à la prochaine connexion, vérification du numéro par code SMS une fois ; le mot de passe reste possible quelque temps par un petit lien discret, puis disparaît (décision 2).
- ✅ **Ménage du code (2026-12-03)** : supprimés du kit `CompteMotDePasse`, `MotDePasseOublie`, `RappelMotDePasse`, `PhoneLoginInline`, les règles de mot de passe (`problemeMotDePasse`, `forceMotDePasse`) et le résumé de compte de l'ancien écran (`estNouveau`, `lignesResume`, `origineTexte`) ; `SecuriteCompte` = e-mail facultatif seulement ; `aUnNom` passe dans `account.ts`. Les adresses `/mot-de-passe` restent et mènent à la connexion (anciens liens). Aucune modification de la base (la fonction `fn_compte_resume` n'est plus appelée).
- ~~NavigationX aligné sur les mêmes écrans~~ : **NavigationX est mis à l'écart pour le moment** (décision du fondateur, 2026-12-03) — on ne touche plus à son code ; sa documentation (`ECOSYSTEME_HAILAND.md`, `BASE_DE_DONNEES.md`) continue d'être recopiée. HailandMap : fondateurs reconnus au numéro (fait) ; les agents non fondateurs gardent le code SMS.
- Console « SMS » : affiche aussi les codes de connexion envoyés et ceux qui ont échoué, pour repérer une panne tout de suite.

### Décisions du fondateur (2026-12-02)
1. **Code secret à l'ouverture** après 15 minutes sans utiliser l'application (comme Wave) : **oui**.
2. **Mots de passe existants** (vendeurs, livreurs) : **supprimés tout de suite**, code SMS dès la prochaine connexion (pas de transition de 30 jours). ⚠️ Sans secours Twilio, une panne du téléphone passerelle bloque alors toute connexion par code.
3. **SMS « Nouvelle connexion »** : seulement vendeurs, livreurs et équipe.
4. **Correctif (2026-12-03)** : le « code d'accès » que chaque fondateur a associé à son numéro dans Supabase est un **code de connexion fixe** (réglage « numéros d'essai » de la connexion par téléphone : Supabase n'envoie aucun SMS et répond `test-otp`), pas un mot de passe — d'où le refus de tous les codes. `connexionFondateur` (kit) et `signInFounder` (HailandMap) essaient d'abord le mot de passe, puis vérifient le code fixe (`signInWithOtp` sans envoi, puis `verifyOtp`).
5. **Équipe et fondateurs (remplace la phase 3)** : **pas de code SMS, partout sur Hailand** (précisé le 2026-12-03). Après le numéro, Hailand reconnaît le fondateur et l'accueille à son prénom, puis demande son **code d'accès personnel** (le mot de passe configuré dans Supabase). Le fondateur accepte que n'importe qui puisse voir cet écran en tapant le numéro d'un fondateur : sans le code, pas d'accès. Gardés : déconnexion après 30 minutes sans activité, chaque connexion au Journal, SMS « Nouvelle connexion » sur un nouveau téléphone. Dans HailandX ou Vendeur, un fondateur se connecte comme tout le monde.

## 95. Anti-fraude, étape 4 : remboursement après retour, historique du client, paiement à la livraison (2026-12-03) — ✅ choix et écrans validés par le fondateur ; ✅ code et tests (548) ; ✅ migration `2026-12-18_anti_fraude.sql` appliquée en production (2026-12-03, accord du fondateur ; vérifiée : 2 tables protégées, 15 fonctions, déclencheur, 5 réglages, fonctions identiques au dépôt)

Choix du fondateur : retour par un **livreur Hailand** ; paiement à la livraison **selon l'historique** ; historique **dans chaque litige** + page « Clients ». Aussi validé : course du retour payée par la boutique (produit reçu), par Hailand si la boutique conteste le produit rendu ou si le client ne le rend pas ; client qui ne rend pas le produit = pas de remboursement, litige tranché contre lui.

- **Remboursement après retour** : Console → litige → « Rembourser après retour du produit » (`fn_console_litige_retour`) : litige `retour`, ligne dans `retours` (`a_recuperer`). Flotte : carte « Retour de produit » (`fn_retours_disponibles`), « Prendre » (`fn_retour_accepter`), page `/retour/[id]` (chez le client puis à la boutique, itinéraire, appel ; « Produit récupéré (photo) » → `fn_retour_recupere`, photo `<livreur>/<colis>/retour-…` ; « Le client n'a pas rendu le produit » → `fn_retour_non_rendu`). Vendeur : « J'ai reçu le produit » (`fn_retour_recu` : client remboursé via `private.trancher_litige`, course payée par la boutique) ou « Ce n'est pas le bon produit, ou il est abîmé » (`fn_retour_non_conforme` : litige rouvert pour l'équipe, course payée par Hailand). Client (HailandX) : carte « Hailand vous donne raison » avec les étapes Décision → Récupéré → Reçu → Remboursé.
- **Historique du client** (`ClientFiche`, Console) : commandes, litiges (90 jours), tranchés pour / contre, refus et absences à la porte, badge « À surveiller » ; dans chaque litige et sur la nouvelle page **Clients** (recherche par numéro, `fn_console_client`).
- **Paiement à la livraison** (`private.client_historique`, déclencheur `orders_verifier_especes`) : coupé si, sur 90 jours, 2 colis refusés ou absents, ou 2 litiges tranchés contre le client ; nouveau client (aucun colis remis) : 1 000 000 GNF au plus ; l'équipe autorise, coupe ou remet la règle automatique (`fn_console_especes`, `clients_especes`, journal). HailandX, étape Paiement : option grisée avec l'explication (`fn_especes_etat`). Réglages : `especes_fenetre_jours`, `especes_seuil_incidents`, `especes_seuil_litiges`, `especes_premiere_max_gnf`, `retour_frais_gnf` (15 000 GNF).
- `fn_resolve_dispute` garde son contrôle (équipe) et refuse un litige en retour ; son cœur passe dans `private.trancher_litige`. Scripts de remise à zéro : table `retours` ajoutée.

## 96. Commande : l'étape « Votre numéro » à part (2026-12-03) — ✅ code ; demande du fondateur

Règle du fondateur : **on ne mélange jamais deux grandes étapes.** Le numéro et le nom ne sont plus dans le panier.
- **Nouveau client** (pas encore de compte nommé sur ce téléphone) : Panier → **Votre numéro** (`/commande/numero` : numéro, code SMS, prénom et nom, `ConnexionCode cadre="etape"`) → Livraison → Paiement ; « Étape x sur 4 ».
- **Client déjà connu** : Panier → Livraison → Paiement, « Étape x sur 3 » ; il ne voit jamais l'étape du numéro.
- `OrderSteps` prend le nom de l'étape (`etape`) ; la marque `hx-etape-numero` (onglet) garde 4 étapes jusqu'à la commande passée. Livraison et Paiement renvoient à « Votre numéro » si le compte n'est pas prêt.

## 97. Carte de suivi du client au design de Flotte (2026-12-03) — ✅ code ; demande du fondateur

Dans la commande (« Mes commandes » → la commande, colis accepté ou en route), la carte **garde sa taille et sa place** (220 px, sous « Votre colis est en route ») ; seul son contenu change (demande du fondateur : pas de nouvelle page) :
- carte sombre **« Hailand Nuit »** de Flotte (style partagé dans `@hailandx/ui`, `carteNuit.ts` ; Flotte le reprend) ;
- **R** orange = la boutique d'où part le livreur ; **D** citron = chez le client ;
- **itinéraire tracé** en citron lumineux (Mapbox Directions, de la boutique au client), la partie déjà parcourue en gris ;
- **le livreur en direct** : flèche (petite flèche blanche depuis §98) qui glisse d'une position à l'autre (toutes les 10 s), tournée dans son sens de marche, quand il a le colis et que sa position a moins de 10 minutes (règle de `fn_parcel_tracking`, inchangée) ;
- légende : R Boutique · D Chez vous · Livreur (vu il y a X min).

## 98. Curseur du livreur et page « Votre commande » réorganisée (2026-12-03) — ✅ code ; choix du fondateur

**Curseur.** Six propositions montrées au fondateur ; choix **C** : petite flèche blanche pleine (26 px, ombre légère, sans halo),
tournée dans le sens de marche ; sans cap connu, un petit point blanc. Remplace la flèche bleue à halo de 52 px, jugée « grosse et
compliquée ». Même curseur dans Flotte (`apps/flotte/src/components/FlotteMap.tsx`, repère `me`) et sur la carte de suivi du client
(`apps/hailandx/src/components/TrackingMap.tsx`). Légende du client : « Livreur · à l'instant / il y a X min ».

**Page « Votre commande »** (`apps/hailandx/src/app/commandes/[id]/page.tsx`), par ordre de priorité, seulement le nécessaire :
1. alerte « Le livreur est devant chez vous » (si elle existe), tout en haut ;
2. **ce qui se passe maintenant** ; quand le livreur va chercher le colis ou arrive : titre, phrase, **animation du livreur** à droite
   (gardée à la demande du fondateur, à la place de l'icône), et, avec un seul colis, la distance / l'arrivée et la carte dans le même bloc ;
3. **code de remise** sur une ligne (code en grand à droite) ;
4. **montant** sur une ligne : « À payer au livreur / Payé — 410 000 GNF », « Livraison comprise » ;
5. **articles** (photo, nom, variante, quantité × prix ; total de ligne seulement si quantité > 1), puis selon l'étape : bouton
   « Livreur arrivé : scanner le colis » (contour), preuve, avis, motif d'annulation ; « Signaler un problème » en lien discret pendant la livraison ;
6. en petit, tout en bas : « Voir le reçu » · « Annuler la commande ».
Le bloc « Votre colis est en route » séparé (`CommandeLancee.tsx`) est supprimé : l'animation vit dans le bloc du haut. Plusieurs
colis : la carte reste dans chaque colis. Aucune donnée ni règle de la base ne change.

## 99. Test complet du parcours client — ✅ exécuté le 2026-12-14 (résultats §116)

**Demande du fondateur.** Tester tout le parcours d'un client, nouveau ou ancien, du clic sur le lien jusqu'à la remise : tous les
boutons, toutes les fonctions, tous les choix possibles ; trouver ce qui cloche, corriger, et proposer des améliorations. Se mettre
« dans la tête du client » : penser aussi aux besoins qui n'existent pas encore (proposés, jamais codés sans accord).
Règle de fond pour tout écran client chez Hailand : **simple, clair, intuitif, efficace — accessible à tous.**

**Mise en ligne vérifiée avant le test.** HailandX (#136) en production le 2026-12-03 ✅ ; Flotte, Console et HailandMap bloquées
par la limite Vercel (100 déploiements/jour) ⚠️ — à relancer.

**Personnes imaginées.** Premier achat en ligne et lecture difficile ; client pressé qui revient ; personne âgée, petit téléphone,
réseau faible ; commande pour un proche ; client méfiant (peur de payer pour rien) ; client qui change d'avis.

**Parcours couvert.**
1. Arrivée : lien boutique / produit ; nouveau client, client connu, client déconnecté.
2. Produit (variantes, quantités), panier (ajouter, retirer, vider), code promo bon ou mauvais.
3. Étape « Votre numéro » (code SMS, mauvais code, renvoi, nom), adresse et créneau.
4. Paiement à la livraison (y compris refusé, §95) et Orange Money.
5. « Commande lancée », puis chaque étape : appel de confirmation, préparation, livreur qui va chercher, en route, livreur devant la
   porte (absent), code de remise, scan du QR, remise, avis.
6. Cas difficiles : annulation avant et après le départ du livreur ; commande de plusieurs boutiques ; problème signalé, garantie,
   retour de produit, litige ; commande annulée ; reçu, « Mes commandes », déconnexion ; pas de réseau, double clic, retour arrière.

**Questions posées à chaque écran.** Est-ce que je comprends où je suis et quoi faire ? combien je paie, quand, à qui ? quand j'aurai
mon colis et qui l'apporte ? suis-je en sécurité (vérifier avant de payer, être remboursé, être aidé) ? puis-je revenir en arrière
sans tout perdre ? ça marche avec peu de réseau, peu de batterie, un petit écran ? un mot compliqué, une étape de trop, un bouton caché ?

**Accessible à tous.** Mots simples et phrases courtes, gros boutons, une seule action importante par écran, icônes parlantes,
bon contraste, rien d'important caché.

**Méthode.** Applications lancées en local ; client, vendeur et livreur simulés avec de fausses données (aucune écriture dans la
base de production) ; captures à chaque écran.

**Ce qui sera rendu.**
1. Erreurs trouvées → corrigées directement.
2. Gênes pour le client → correction proposée.
3. Besoins nouveaux, classés par utilité → validés par le fondateur avant d'être codés. Pistes déjà notées : joindre le livreur ou
   Hailand en un geste, partager le suivi avec la personne qui reçoit, recommander en un clic, être prévenu quand le livreur est tout proche.

**Données du suivi en direct (constaté dans le code, chiffres estimés ⚠️ non mesurés).** Le livreur envoie sa position toutes les
10 s en mission (20 s à l'accueil), que le client regarde ou non. Le client n'envoie rien ; sa page demande la position et relit la
commande toutes les 10 s : ≈ 1–2 Mo au premier affichage de la carte, puis ≈ 50 Ko/min, soit ≈ 3 Mo pour 30 min. Tout s'arrête en
quittant la page ; onglet laissé ouvert en arrière-plan : rien dans le code ne coupe les demandes (seul le téléphone les ralentit).
💡 Proposé (partie 2 du test) : couper les demandes quand l'écran n'est pas visible, interroger toutes les 30 s quand le livreur est
loin et 10 s à l'approche → ≈ 1,5 Mo par livraison.

## 100. « Où livrer ? » : Mon adresse · Ma position · Un quartier, pour tous les clients (2026-12-03) — ✅ code ; demande du fondateur

**Besoin.** Un client qui a déjà ses adresses est chez ses cousins : il veut être livré là où il est, vite, sans taper de quartier.
Avant, « Votre position actuelle » n'existait qu'à la toute première commande.

**Étape Livraison** (`apps/hailandx/src/app/commande/page.tsx`), refaite sur la remarque du fondateur (le client ne doit jamais
confondre son adresse enregistrée, un quartier cherché et sa position du moment) :
- titre **« Où livrer ? »** et **trois grands choix toujours visibles**, icône + mot : **Mon adresse** · **Ma position** · **Un quartier** ;
  celui qui est pris est plein en bleu, les autres blancs (première commande, sans adresse : seulement Ma position · Un quartier) ;
- juste dessous, **une courte explication, discrète** (petite, grise) : « Vos adresses enregistrées. » / « Là où vous êtes maintenant, si cet endroit n'est pas dans vos adresses enregistrées. » (première commande : « Là où vous
  êtes maintenant. ») / « Indiquez vous-même le quartier. » (phrases choisies par le fondateur) ; puis la carte du choix ;
- « Changer d'adresse · N autres » (les autres adresses enregistrées) n'apparaît qu'avec « Mon adresse » ;
- position refusée ou introuvable (15 s) : retour au choix d'avant et phrase juste sous la carte : « Position introuvable. Autorisez la
  localisation du téléphone, ou choisissez un quartier. » (première commande : « Un quartier » s'ouvre).
La position envoyée suit le même chemin que la première commande (livraison « nouvelle », frais calculés au point). Aucune donnée ni
règle de la base ne change.

## 101. Aperçu WhatsApp d'un lien de produit : « Produit introuvable » corrigé (2026-12-03) — ✅ code ; signalé par le fondateur

**Constaté (capture du fondateur).** Deux liens courts `/s/…` partagés sur WhatsApp montraient « Produit introuvable · HailandX » et la
phrase générale du site, sans photo. Le jour du contrôle, les mêmes liens donnaient le bon aperçu (titre, prix, image 1200 × 630) ✅.

**Cause.** Le catalogue est gardé en cache 30 s, mais un cache périmé est d'abord **rendu tel quel**, puis mis à jour en arrière-plan.
Avec peu de visites, il pouvait dater de longtemps : un produit créé puis partagé aussitôt n'y était pas → la page de l'aperçu
répondait « Produit introuvable », et WhatsApp **garde cet aperçu** pour le lien.

**Correction.**
- `getCatalogFrais` (`apps/hailandx/src/lib/catalog.ts`) : lecture directe, sans cache ;
- page produit (`/p/[slug]`) et son aperçu : si le produit manque au cache → lecture directe (plus de « introuvable » pour un produit neuf) ;
- image d'aperçu (`/p/[slug]/apercu`) : toujours lue à jour (photo ou prix changés juste avant le partage) ;
- boutique (`/b/[slug]`) : même secours pour une boutique toute neuve ;
- description de l'aperçu : la description écrite par le vendeur pour son offre (sinon celle du produit), puis « Vendu par …, vendeur
  certifié Hailand. Livré …, à votre porte. Sur HailandX, vous vérifiez le produit à la livraison : votre argent est protégé jusqu'à la remise. » ;
- produit vraiment absent : « Produit indisponible » (non indexé).
⚠️ Les messages déjà envoyés gardent leur ancien aperçu (c'est WhatsApp qui le garde) : il faut repartager le lien.

## 102. Objectif final : tous les vendeurs sur HailandX — règle « qui voit quels vendeurs » (2026-12-03) — ✅ décidé ; place de marché pas encore ouverte

Détail complet : `ECOSYSTEME_HAILAND.md` §22. En bref :
- **But** : regrouper tous les vendeurs e-commerce sur HailandX ; les réseaux sociaux servent à « pêcher » les clients, HailandX est
  l'espace professionnel du vendeur (Shopify) et, pour le client, l'endroit où trouver tous les vendeurs (Amazon).
- **Règle décidée par le fondateur** (à respecter dans tout écran futur) :
  - client arrivé **par le lien d'un vendeur** (`/s/…`, `/p/…?b=`, `/b/…`) → il ne voit **que ce vendeur**, jamais un concurrent
    (déjà le cas aujourd'hui : §49) ;
  - client arrivé **par l'application** (accueil, recherche, catégories) → il voit **tous les vendeurs**.
- Aujourd'hui : mode « lien seulement » (décision du fondateur pour le début). L'ouverture de la place de marché se fera plus tard.

## 103. Refonte UX/UI de Hailand Flotte — plan adopté (2026-12-06) — 📄 plan ; ⏳ rien n'est codé ; prochaine étape : spécifications écran par écran

**Origine.** Audit et plan rédigés par ChatGPT à la demande du fondateur (lecture du dépôt, branche `claude/busy-cerf-cd22ke`, et de la base
en lecture seule ; aucune modification). Le fondateur a décidé le 2026-12-06 : **« nous allons l'appliquer »** — Flotte doit être bien
faite et complète. Ce paragraphe reprend le plan **en entier**, sans rien retirer. Les vérifications faites par Claude dans le code le
même jour sont marquées **[vérifié Claude]** ; les chiffres lus par ChatGPT dans la base et non revérifiés sont marqués ⚠️.
Légende : ✅ constaté · 📄 décidé / documenté · ⚠️ à vérifier · 💡 proposé.

### 103.1 Diagnostic général
Il ne s'agit pas « d'embellir » Flotte mais de **revoir son organisation**. L'application a déjà beaucoup de bonnes fonctions
(géolocalisation, carte Mapbox, navigation vocale, QR, preuve de livraison, espèces, retours), mais elles sont **regroupées dans une même
expérience** où plusieurs préoccupations se superposent. Trois problèmes prioritaires :
1. **La découverte des missions manque de fiabilité apparente** : une erreur technique peut être présentée comme une absence de mission.
2. **La notification des nouvelles missions est insuffisamment explicite** : surtout une actualisation périodique, pas d'alerte serveur
   garantie au livreur.
3. **L'interface est trop centrée sur la carte** : activité, missions, retours, argent et navigation dans le même écran.
**Recommandation : organiser Flotte autour de l'activité du livreur, avec une interface qui s'adapte à sa situation.**
Idée centrale : **« La carte est un outil. La mission est son travail. »**

### 103.2 Identité visuelle à préserver ✅ (tokens `packages/ui/src/tokens.css` [vérifié Claude])
| Élément | Valeur |
|---|---|
| Police des titres et chiffres | Sora |
| Police des textes | Manrope |
| Fond clair | `#F6F4EF` |
| Encre | `#12141C` |
| Bleu Hailand | `#3346F0` |
| Citron | `#C8F25A` |
| Fond sombre | `#0F1424` |
| Cartes sombres | `#151A2E` |
| Bordures sombres | `#2A3150` |
| Texte sombre | `#F3F4F8` |
- **Vendeur** : clair, commercial, rassurant. **Flotte** : sombre, contrasté, lisible en extérieur, adapté à la mobilité.
- **Citron** = actions importantes et états positifs ; **ambre** = le retrait ; couleurs d'alerte **réservées aux vrais problèmes**.
- Éviter de multiplier couleurs, cartes et effets décoratifs : l'identité doit être reconnaissable sans fatiguer.

### 103.3 Parcours actuel : de la commande du vendeur à la mission du livreur
1. **Vendeur prépare** : bouton « Colis prêt — appeler un livreur » → `fn_parcel_ready(p_parcel)` : vérifie les droits du vendeur, le
   paiement, que l'appel de confirmation Hailand n'est pas en attente ; passe le colis en `mission_proposee` ; événements `prepare` et
   `propose`. Le vendeur voit « Colis prêt : les livreurs proches sont prévenus. Montrez ce QR au livreur. » et peut afficher le QR.
2. **Flotte cherche** : `fn_missions_carte(p_lat, p_lng, p_radius_km)` — colis `mission_proposee`, livreur validé et disponible, dans le
   rayon. Rayon demandé **20 km**, plafonné aussi à 20 km par la fonction ✅ [vérifié Claude : `RAYON_KM = 20`, `least(p_radius_km, 20)`].
   Renvoie : vendeur, quartier et point de retrait, quartier et point de livraison, frais, espèces à encaisser.
3. **Le livreur accepte** : `fn_courier_accept(p_parcel)` — compte validé, disponible, plafond d'espèces ; attribue le colis (`accepte`).
   La mise à jour exige que le colis soit encore `mission_proposee` : **deux livreurs ne peuvent pas prendre la même mission** ✅.
4. **La livraison** : page `/mission/[id]` — navigation vers le vendeur, scan du QR, confirmation du retrait, navigation vers le client,
   photo de preuve, code de remise, confirmation de la livraison.
**État de la base lu par ChatGPT** ⚠️ (non revérifié, données d'essai) : 17 colis en attente du vendeur, 8 missions proposées, 6 acceptées,
3 retirées ; les 8 missions proposées ont leurs points de retrait et de livraison. Conclusion : la transmission existe et les missions sont
bien dans la file ; **leur apparition réelle sur le téléphone d'un livreur n'est pas confirmée**.

### 103.4 Anomalies démontrées (toutes vérifiées par Claude dans le code le 2026-12-06)
1. **Message vendeur trop affirmatif** ✅ — « les livreurs proches sont prévenus » (`apps/vendeur/src/app/commandes/[id]/page.tsx`) alors que
   `fn_parcel_ready` ne prévient aucun livreur ; le déclencheur `notify_parcel_events()` gère acceptation, retrait, remise, annulation,
   litige, **mais rien pour `mission_proposee`** ; pas de publication Realtime active sur colis / événements / notifications (⚠️ lu par
   ChatGPT). Le fonctionnement réel : le livreur passe en service → Flotte relit les missions **toutes les 10 s** → un son (et une
   vibration) si les alertes sont activées et l'application ouverte. **Pas une notification instantanée garantie.** Aligner le message
   sur la réalité, ou faire évoluer le mécanisme.
2. **Erreur présentée comme absence de mission** ✅ — `apps/flotte/src/app/page.tsx` : `setMissions((r.data as Mission[] | null) ?? [])`,
   `r.error` n'est jamais lu. Aucune mission, coupure réseau, erreur de fonction, réponse inaccessible → **tout s'affiche « aucune
   mission »**. Distinguer **chargement / aucune mission / erreur**.
3. **Missions simultanées** ✅ — `fn_courier_accept` vérifie la disponibilité mais **pas l'absence d'une autre livraison active** ; l'accueil
   ne montre qu'une mission courante (`mine[0]`). Décision : **une seule mission active par livreur** pour commencer (plus simple à
   exploiter, contrôler, expliquer) — sinon il faudrait une vraie gestion de tournée.
4. **Chargement d'une mission mal distingué** ✅ — `apps/flotte/src/app/mission/[id]/page.tsx` : `fn_mission_detail` sans données → « Cette
   mission n'est plus à vous (annulée, remise ou reprise) ». Une coupure réseau produit le même écran. Distinguer **terminée / annulée /
   réattribuée / erreur de chargement**. ⚠️ Avis Claude : **le plus grave des quatre** (en pleine livraison, réseau faible → le livreur
   croit avoir perdu sa mission).

### 103.5 Nouvelle architecture (écrans)
**Écran 1 — Activité (accueil).** Le livreur comprend sa situation d'un coup d'œil.
- *Hors service* : nom, statut « Hors service », gains du jour, nombre de livraisons, distance parcourue, espèces à reverser, bouton
  principal **« Passer en service »**. La carte n'occupe plus tout l'écran quand elle n'est pas utile.
- *Passage en service* (au toucher) : 1) permission de localisation ; 2) compte validé ; 3) position exploitable ; 4) statut disponible ;
  5) alertes autorisées. Localisation refusée → explication claire de ce qui manque.
- *En service* : tableau de situation — « En service », nombre de missions disponibles, mission active s'il y en a une, gains du jour,
  bouton **« Mettre en pause »**. Carte en aperçu possible, pas obligatoire.

**Écran 2 — Missions** (la « boîte de réception professionnelle »). Chaque mission est une carte :
| Information | Exemple |
|---|---|
| Gain estimé | 15 000 GNF |
| Retrait | Boutique X |
| Quartier de retrait | Lambanyi |
| Livraison | Client |
| Quartier de livraison | Ratoma |
| Distance jusqu'au retrait | 1,4 km |
| Distance totale | 5,8 km |
| Paiement à la livraison | 0 GNF |
Le montant affiché est **le gain réel du livreur** (après sa part). Toucher une mission → fiche détaillée : itinéraire, distance, gain,
espèces à encaisser, l'essentiel du retrait et du dépôt ; deux actions **« Accepter la mission »** / **« Retour aux missions »**. Après
acceptation, la livraison s'ouvre directement. **Mapbox est gardé** mais en fonction secondaire (aperçu des missions, distances,
navigation pendant la livraison) ; **une mission doit rester consultable même si la carte ne marche pas**.

**Écran 3 — Livraison en cours** (le cœur de Flotte). On garde le travail fait (navigation, itinéraires, repères R/D), en **deux étapes** :
- *A. Retrait* — « Récupérer le colis » : nom de la boutique, adresse, distance, **« Appeler la boutique »**, **« Démarrer la
  navigation »** ; à proximité « Vous êtes arrivé » ; puis **« Scanner le QR du colis »**. QR validé → statut `retire`, l'acheteur est
  informé, la mission passe à la livraison.
- *B. Livraison* — « Livrer le client » : quartier, adresse Hailand, repères du bâtiment, numéro de téléphone, itinéraire, montant à
  encaisser s'il y en a ; à proximité « Vous êtes arrivé » ; le livreur fait vérifier le produit, prend la photo de preuve, saisit le
  code de remise, confirme. **Livraison terminée.**
On garde tous les contrôles de sécurité : QR, photo, code, vérification de proximité.

**Écran 4 — Gains.** « Mes gains » : aujourd'hui, cette semaine, ce mois ; puis nombre de livraisons, gains réalisés, historique des
missions, espèces encaissées, espèces à reverser, plafond d'espèces, reversements effectués. Règle : **gains du livreur ≠ espèces
encaissées** (les gains sont sa rémunération ; les espèces sont l'argent de Hailand à reverser) — distinction essentielle.

**Écran 5 — Aide.** Accessible à tout moment : client absent, vendeur sans colis prêt, QR impossible à scanner, code incorrect, GPS
indisponible, carte indisponible, colis refusé, annulation, problème de paiement. L'aide actuelle (`/aide`) est une bonne base.

### 103.6 Les retours : une rubrique à part
Aujourd'hui les retours apparaissent sur l'accueil. Deux opérations différentes :
| Type | Opération |
|---|---|
| Retour de colis | rapporter à la boutique un colis déjà retiré puis annulé |
| Retour de produit | récupérer un produit chez un client et le ramener à la boutique (§95) |
Rubrique **Retours** avec deux catégories : **Colis à rapporter** et **Produits à récupérer**. Chaque retour : motif, point de départ,
destination, montant, statut, action principale. Les retours n'encombrent plus les missions ordinaires.

### 103.7 Navigation finale
| Rubrique | Fonction |
|---|---|
| Activité | statut, résumé de la journée |
| Missions | missions disponibles et livraison active |
| Gains | rémunération, espèces, reversements |
| Retours | colis et produits à rapporter |
| Aide | assistance |
Sur mobile : **barre inférieure** simple. **Pendant une livraison, la barre disparaît** (mode mission, sans distraction). Un menu
secondaire garde les réglages du compte et la déconnexion.

### 103.8 États de l'application (à définir précisément)
| État | Comportement |
|---|---|
| Compte non validé | écran d'attente ou de suspension |
| Hors service | activité et gains |
| Activation en cours | vérification GPS et disponibilité |
| En service sans GPS | message de permission ou de position indisponible |
| En service sans mission | état vide normal |
| En service avec missions | liste des missions |
| Mission acceptée | parcours de retrait |
| Colis retiré | parcours de livraison |
| Livraison terminée | confirmation et gains |
| Erreur réseau | message explicite + « Réessayer » |
| Carte indisponible | adresses et actions restent accessibles |
**Règle :** une liste vide n'est **jamais** la réponse à tous les problèmes. Messages distincts : « Aucune mission disponible »,
« Recherche de votre position », « Localisation refusée », « Connexion perdue », « Impossible de récupérer les missions ».

### 103.9 Notifications et géolocalisation
**Notifications (cible)** : 1) une commande devient disponible ; 2) le serveur identifie les livreurs éligibles ; 3) ils reçoivent une
notification ; 4) Flotte actualise aussitôt sa liste ; 5) le livreur peut accepter ; 6) si un autre l'a prise avant, message clair
« mission plus disponible ». L'actualisation toutes les 10 s reste en **secours** ; le son local est gardé mais **n'est plus le seul moyen**.
💡 Piste Claude : SMS « Nouvelle mission près de vous » par la passerelle SMS existante (`sms_outbox`, téléphone Android du fondateur).
**Géolocalisation** : afficher localisation activée ou non, dernière position reçue, précision GPS, état de la connexion, disponibilité.
Tester : téléphone en intérieur, GPS imprécis, réseau perdu, application en arrière-plan, retour après interruption. La position n'est
partagée que lorsque c'est nécessaire au service ou à une mission active (règles de confidentialité à définir).

### 103.10 Fonctions existantes : décision
| Fonction | Décision |
|---|---|
| Mapbox et carte Hailand Nuit | conserver |
| Navigation virage par virage | conserver |
| Navigation vocale | conserver |
| QR au retrait | conserver |
| Photo de preuve | conserver |
| Code de remise | conserver |
| Vérification de proximité | conserver |
| Gestion des espèces | réorganiser |
| Historique | conserver |
| Retours de colis | isoler |
| Retours de produits | isoler |
| Alertes sonores | améliorer |
| Géolocalisation | améliorer la visibilité des états |
| Menu actuel | remplacer par une navigation structurée |

### 103.11 Ordre de mise en œuvre
| Priorité | Travail | Objectif |
|---|---|---|
| P0 | Corriger la gestion des erreurs de récupération des missions | ne plus confondre erreur et absence de mission |
| P0 | Tester le parcours vendeur → livreur | valider la transmission réelle |
| P0 | Définir la règle des missions simultanées | éviter les incohérences |
| P1 | Concevoir la nouvelle navigation | simplifier l'organisation |
| P1 | Refaire l'accueil Activité | vision claire du statut |
| P1 | Refaire l'écran Missions | simplifier découverte et acceptation |
| P1 | Réorganiser la livraison active | étapes évidentes |
| P2 | Isoler les retours | éviter les mélanges |
| P2 | Refaire les gains | clarifier l'argent |
| P3 | Améliorer les notifications | moins dépendre de l'actualisation |
| P3 | Tests complets et déploiement progressif | sécuriser la mise en production |
Avant de coder : **spécifications UX/UI détaillées** (chaque écran, composant, état, interaction), validées par le fondateur.

### 103.12 Scénarios de test indispensables (sur vrais comptes d'essai et vrais téléphones)
| Test | Résultat attendu |
|---|---|
| Vendeur prépare un colis | statut `mission_proposee` |
| Livreur validé, disponible et proche | la mission apparaît |
| Livreur hors service | la mission ne lui est pas proposée |
| Livreur sans GPS | l'application explique le problème |
| Erreur Supabase | message d'erreur, pas un faux état vide |
| Deux livreurs acceptent la même mission | un seul l'obtient |
| Livreur accepte | la mission s'ouvre |
| QR valide | colis `retire` |
| Code incorrect | remise refusée |
| Code et preuve valides | colis `remis` |
| Client annule après retrait | retour à la boutique clairement proposé |
| Carte indisponible | parcours utilisable avec les adresses |

### 103.13 Limites de l'audit (dites par ChatGPT)
- **Confirmé** : fonctions de préparation, recherche, acceptation ; transitions de statuts ; conditions de géolocalisation ; volumes par
  statut ; points géographiques des 8 missions ; défaut d'erreur dans la récupération des missions ; pas de notification aux livreurs
  dans le déclencheur examiné.
- **Non confirmé par un test réel** : apparition d'une mission sur le téléphone d'un livreur précis ; délai réel ; comportement en
  arrière-plan ; réception des SMS ou notifications ; fluidité de la navigation selon les appareils.
- Code lu sur la branche `claude/busy-cerf-cd22ke`, pas comparé à la production. ✅ Constat Claude du 2026-12-06 : la production était
  bien en retard (Flotte et Console sur la PR #135) ; remis à jour le jour même.

### 103.14 Points à trancher par le fondateur avant les spécifications
- Une seule mission active par livreur (recommandé par ChatGPT et Claude) : ✅ / ❌ — règle à garantir aussi dans la base (migration, accord requis).
- Moyen de notification des nouvelles missions (SMS par la passerelle, notification du navigateur, les deux).
- Contenu exact des gains affichés (part du livreur sur les frais) et règles de confidentialité de la position.

### 103.15 Spécifications écran par écran — 💡 rédigées le 2026-12-06, à valider
Document complet : [`FLOTTE_SPECIFICATIONS.md`](./FLOTTE_SPECIFICATIONS.md) — principes, composants communs, navigation (adresses),
écrans Activité (hors service, passage en service vérifié pas à pas, en service), Missions (liste, carte d'une mission, fiche, 7 états),
Livraison en cours (étape A retrait, étape B livraison avec remise ①–④, « Un problème ? », livraison terminée, erreurs §4.4), Gains
(« Mon argent » / « Argent de Hailand »), Retours (colis à rapporter, produits à récupérer), Aide, Compte ; décisions à prendre (une
seule mission, SMS « Nouvelle mission », gains) ; textes exacts des états ; transitions ; changements techniques (code seul / base) ;
17 scénarios de test ; **9 lots** de mise en œuvre (L0 fiabilité → L8 nettoyage), chacun : maquettes → validation → code → tests → PR.

### 103.16 Décisions du fondateur et lot L0 (2026-12-06) — ✅ décisions ; ✅ L0 codé
**Décisions** (les trois recommandations de `FLOTTE_SPECIFICATIONS.md` §8, acceptées) :
1. **Une seule mission active par livreur** ; un retour de produit pris compte comme mission en cours (lot L1, base).
2. **Nouvelle mission prévenue par SMS** aux livreurs en service à moins de 20 km, au plus 1 SMS par livreur toutes les 10 min ;
   notification du téléphone plus tard (lot L7, base).
3. **Gains = frais × part du livreur** ; le déplacement payé d'une annulation tardive compte dans les gains du jour (lot L6).

**Lot L0 — fiabilité (code seul, sans base)** :
- `apps/flotte/src/lib/erreurs.ts` (+ tests) : réseau coupé / erreur du serveur / réussite distingués ; textes exacts des états ;
  messages de la base traduits (« Mission prise par un autre livreur »).
- Accueil (`apps/flotte/src/app/page.tsx`) : `r.error` enfin lu ; états « Recherche de votre position », « Localisation refusée »,
  « Recherche des missions… », « Connexion perdue » / « Impossible de récupérer les missions » + **Réessayer** (la dernière liste reste
  visible, grisée, avec son heure), « Aucune mission… vous serez prévenu (son et vibration) » ; une lecture ratée n'efface plus la
  mission en cours, les retours ni les gains ; rechargement immédiat au retour du réseau ou de l'application à l'écran.
- Livraison (`apps/flotte/src/app/mission/[id]/page.tsx`) : **un réseau coupé ne fait plus jamais perdre la mission** (bandeau
  « Connexion perdue : la mission reste affichée… », nouvel essai toutes les 10 s) ; quand la mission n'est vraiment plus là, la
  raison exacte : livraison déjà terminée / le client a annulé (+ rapporter le colis s'il est retiré) / confiée à un autre livreur ;
  premier chargement sans réseau : « Connexion perdue » + Réessayer (au lieu d'un chargement sans fin) ; retrait enregistré puis
  coupure : passage quand même à l'étape livraison.
- Vendeur : « Colis prêt : la mission est proposée aux livreurs proches » (au lieu de « les livreurs proches sont prévenus »).

### 103.17 Lot L1 — une seule mission active (2026-12-06) — ✅ codé ; ✅ migration appliquée en production
- **Base** (`supabase/migrations/2026-12-19_une_seule_mission.sql`, ✅ appliquée le 2026-12-06 avec l'accord du fondateur ; fonctions
  identiques au dépôt et droits inchangés, vérifiés) : aide privée `private.mission_en_cours(livreur)` (« colis » si un colis
  `accepte`/`retire`, « retour » si un retour de produit `accepte`/`en_route`) ; `fn_courier_accept` et `fn_retour_accepter` refusent
  avec `UNE_SEULE_MISSION` (« Terminez votre livraison en cours avant d'en accepter une autre ») et verrouillent la ligne du livreur
  (deux acceptations simultanées du même livreur ne passent pas). `fn_missions_carte` inchangée.
- **Tests** : `supabase/tests/uneSeuleMission.test.ts` (6) ; `corrections.test.ts` A4 adapté (la 2ᵉ mission est refusée par la règle) ;
  toute la suite : 308/308.
- **Flotte** : livreur occupé → pas d'appel à `fn_missions_carte` (moins de données), message « Terminez votre livraison (ou retour)
  en cours pour voir les autres missions », capsule « Livraison en cours » ; retours de produits libres : « Après votre livraison en
  cours » au lieu de « Prendre ».
- ✅ **Nettoyage fait le 2026-12-06 (accord du fondateur)** : un compte livreur avait **9 colis d'essai en cours** (`accepte`/`retire`, créés
  du 2026-10-21 au 2026-11-29). Annulés **directement** (statut `annule`, `cancelled_by` vide, motif « Colis d'essai annulé (nettoyage
  avant la refonte de Flotte, accord du fondateur le 2026-12-06) », événement `annule`, stock remis) et **pas** par `fn_parcel_cancel`,
  qui aurait payé une indemnité au livreur (argent fictif retirable), envoyé un SMS « annulé » aux acheteurs et créé 3 « colis à
  rapporter ». Effet automatique vérifié : la seule commande payée en ligne (21 500 GNF, Orange Money) est passée « remboursée »
  (écritures `remboursement_escrow` / `remboursement`, comme une annulation normale). Aucun SMS mis en file. Plus aucun colis en cours.
- **Test réel vendeur → livreur** (P0 du plan) : reste à faire sur de vrais téléphones.

### 103.18 Lot L2 — structure et accueil Activité (2026-12-06) — ✅ codé, ✅ écrans validés par le fondateur (« on garde l'écran simple »)
- **Barre du bas** (`components/BarreBas.tsx`, posée dans `app/layout.tsx`) : Activité · Missions · Gains · Retours · Aide ; pastilles
  (missions disponibles, retours) publiées par les pages (`lib/badges.ts`) ; cachée pendant une livraison, un retour, à la connexion et
  sur les écrans d'entrée (pas livreur, dossier, suspendu). Place réservée : `lib/barre.ts`. En-tête commun `EnTete` (titre + initiale
  du livreur → « Mon compte »).
- **Activité** (`app/page.tsx`, nouveau) — sans carte (choix du fondateur : pas d'aperçu de carte, écran simple) : hors service (gagné
  aujourd'hui, livraisons, distance, `JaugeEspeces`, « Passer en service », installer) ; **passage en service vérifié pas à pas**
  (compte, localisation, position ± m, service enregistré, alertes ; l'étape qui bloque dit quoi faire, « Réessayer » / « Rester hors
  service ») ; en service : bandeau (± m, âge de la position, connexion perdue, localisation refusée), livraison ou retour en cours en
  tête, colis à rapporter, « N missions disponibles · la plus proche à X » → Missions, alertes, « Mettre en pause » (bloqué pendant une
  livraison) ; son et vibration d'une nouvelle mission aussi depuis l'Activité. Écrans d'entrée déplacés ici.
- **Missions** (`app/missions/page.tsx`, ancien accueil carte) : la journée, les retours et le menu en sont retirés ; initiale → compte ;
  hors service : « Vous êtes hors service » → `/?service=1` (la vérification démarre sur Activité).
- **Retours** (`app/retours/page.tsx`, nouveau) : « Colis à rapporter » et « Produits à récupérer », mêmes actions qu'avant (L5 pour la suite).
- **Gains** (`app/gains/page.tsx`, ancien `/livraisons`, qui redirige) : même contenu, refonte au lot L6. **Aide** : place pour la barre.
- **Mon compte** (`app/compte/page.tsx`, nouveau) : nom, véhicule, numéro masqué, alertes, installer, se déconnecter ; l'ancien `Menu`
  de `Frame.tsx` est supprimé. `JaugeEspeces` devient un composant commun.

### 103.19 Lot L3 — écran Missions (2026-12-06) — ✅ codé, ✅ écrans validés par le fondateur
`apps/flotte/src/app/missions/page.tsx` :
- **Vue Liste par défaut** (pas de carte chargée : moins de données, lisible d'une main), **vue Carte** au choix (Liste / Carte, retenu
  sur le téléphone). En-tête « Missions » + « N disponibles · rayon 20 km » (ou Hors service / Livraison en cours).
- **Carte d'une mission** : gain réel (frais × part) en citron, distance de la course, R boutique · quartier, D quartier, « Retrait à
  X km · ≈ N min » (estimation à ≈ 18 km/h), espèces à encaisser, « Au-delà de votre plafond d'espèces » (carte grisée), jour de
  livraison. **Tri** : la plus proche du retrait d'abord.
- **Fiche** (au toucher) : sur la carte, itinéraire réel, gain, distance et durée, R → D, niveau de l'adresse, espèces, avertissement
  de plafond, **« Accepter la mission »** et « Retour aux missions » (visible aussi sur téléphone). Acceptation → la livraison s'ouvre.
- **Mission prise par un autre livreur** : la fiche se ferme, message « Mission prise par un autre livreur. » (s'efface en 5 s).
- **Livreur occupé** (§103.17) : seule la livraison en cours (« Reprendre ») et « Terminez votre livraison en cours pour voir les
  autres missions » ; ni choix Liste/Carte ni jauge. **Hors service** : « Vous êtes hors service » → passage en service sur Activité.
- États de chargement / erreur / connexion perdue / aucune mission : ceux du lot L0, identiques dans les deux vues.

### 103.20 Lot L4 — livraison en cours (2026-12-06) — ✅ codé, ✅ écrans validés par le fondateur
`apps/flotte/src/app/mission/[id]/page.tsx` (carte Hailand Nuit, guidage virage par virage et voix inchangés) :
- **Fil des étapes** `Etapes` : ● Retrait ── ○ Livraison (retrait coché une fois le colis récupéré). Titres : **« Récupérer le colis »**
  (colis `accepte`) / **« Livrer le client »** (`retire`).
- **Colis récupéré** : après le scan du QR, écran de réussite 1,5 s (« Colis récupéré · le client est prévenu »), vibration, puis
  l'aperçu de l'étape Livraison (« Démarrer la navigation ») au lieu de lancer le guidage d'office.
- **Colis pas prêt** : phrase à l'arrivée chez la boutique (appeler, attendre). **Rendre la mission** : confirmation (« Elle sera
  proposée à un autre livreur… » · Garder la mission / Oui, la rendre) au lieu d'un rendu en un toucher.
- **Remise, une étape à la fois** (`Etape`) : ① le client vérifie → ② photo du produit → ③ code à 4 chiffres → ④ **« Espèces
  reçues »** (nouveau, seulement si paiement à la livraison) ; les étapes suivantes restent grisées ; bouton **« Confirmer la
  livraison »** (dit ce qui manque). Contour du navigateur retiré sur la case du code.
- **« Un problème ? Client absent, colis refusé ou abîmé »** : un bouton discret qui ouvre le composant `Incident` existant.
- **Carte indisponible** : « ouvrir dans Google Maps » en secours (seulement quand la carte ne se charge pas).
- **Livraison terminée** : le gain de la course en grand (« + 17 600 GNF »), gagné aujourd'hui, espèces à reverser, relevé de
  l'emplacement ; **« Voir les missions »** et « Retour à l'activité ».
- Erreurs pendant la livraison (§4.4) : traitées au lot L0 (raison lue sur le colis) ; aucune fonction de base ajoutée.

### 103.21 Lot L5 — retours (2026-12-06) — ✅ codé, ✅ écrans validés par le fondateur
- **Onglet Retours** : « Colis à rapporter » (le client a annulé après le retrait) ouvre un écran dédié (**« Rapporter → »**) ;
  chaque produit à récupérer montre son statut (À RÉCUPÉRER / PRIS PAR VOUS / EN ROUTE VERS LA BOUTIQUE), le produit et le
  trajet D chez le client (quartier) → R boutique (quartier).
- **Nouvel écran `/retour-colis/[id]`** : carte Hailand Nuit (position du livreur, boutique R, itinéraire ambre par les routes),
  distance et durée, déplacement payé, bouton **« Rendu à la boutique »** (`fn_parcel_returned`, inchangée) puis écran
  « Colis rendu à … + X GNF » avec « Voir les missions » / « Retour à l'activité ». Sans barre du bas ; hors ligne : nouvel essai
  toutes les 10 s ; sans carte : lien Google Maps.
- **Retour de produit `/retour/[id]`** : petite carte du trajet vers l'arrêt en cours (chez le client, puis la boutique) avec
  distance et durée (composant `CarteTrajet`, logo Mapbox réduit et discret) ; lien « ‹ Retours » et, à la fin, « Voir les retours ».
- Aucune fonction de base ajoutée ni modifiée.

### 103.22 Lot L6 — gains (2026-12-06) — ✅ codé, ✅ écrans validés par le fondateur, ✅ migration appliquée
- **Périodes** : Aujourd'hui · Semaine (depuis lundi) · Mois (depuis le 1er), choix gardé sur le téléphone. Grand montant citron
  puis « 3 livraisons · 17 km · 1 déplacement payé · 1 retour ».
- **Source unique des gains** ✅ : `ledger_entries`, compte `courier`, sortes `gain_livreur` et `gain_retour` (déjà lisibles par le
  livreur, règle `ledger_read`). Montants déjà à la part du livreur ; le **déplacement payé d'une annulation tardive** (§45) y est un
  `gain_livreur` sur un colis annulé : il compte dans les gains (décision §103) et s'affiche « Déplacement payé · boutique ·
  commande annulée ». Plus de limite à 60 livraisons / 7 jours. Activité (« Gagné aujourd'hui ») et « Livraison terminée » lisent
  la même source : les trois écrans donnent le même chiffre. `lib/gains.ts` + tests.
- **Deux blocs titrés** : « Mon argent » (gains à recevoir, retrait, moyen de versement — `CourierPayout` inchangé) et « Argent de
  Hailand » (espèces à reverser, plafond avec jauge citron / ambre dès 80 % / rouge, phrase « Ces espèces appartiennent à Hailand :
  votre part est déjà déduite. »).
- **Reversements effectués** : lus dans `ledger_entries` (compte `courier_cash`, sorte `especes_reversees`). Migration
  `2026-12-20_reversements_livreur.sql` (ajoute `courier_cash` aux comptes lisibles par leur propriétaire, lecture seule) :
  ✅ **appliquée en production avec l'accord du fondateur le 2026-12-06**, politique `ledger_read` vérifiée après application.
  Testée sur le banc (`reversementsLivreur.test.ts`, `paiement.test.ts` adapté).
- Historique groupé par jour (« Dimanche 6 décembre »), vide : « Votre première livraison apparaîtra ici. » / « Aucun gain sur cette
  période. » ; erreur : dernières valeurs gardées + « Réessayer ».

### 103.23 Lot L7 — SMS « Nouvelle mission » (2026-12-06) — ✅ codé, testé sur le banc, ✅ migration appliquée en production (accord du fondateur)
- **Décision du fondateur (§103)** : SMS aux livreurs **en service à moins de 20 km**, **au plus 1 SMS par livreur toutes les 10 min**.
- Migration `2026-12-21_sms_nouvelle_mission.sql` (ajouts seulement) : sorte de SMS `mission` ; réglages `sms_mission_actif` (1),
  `sms_mission_rayon_km` (20), `sms_mission_pause_min` (10) ; fonction `private.sms_nouvelle_mission()` et déclencheur
  `parcels_sms_mission` quand un colis passe en `mission_proposee` (préparé par la boutique, ou mission rendue par un livreur).
- **Destinataires** : livreur validé, en service, position envoyée il y a moins de 15 min, à moins de 20 km de la boutique, sans
  livraison ni retour en cours (§103.17), plafond d'espèces non dépassé par ce colis ; pas déjà prévenu depuis 10 min, ni déjà
  prévenu pour ce colis ; 30 livreurs au plus (les plus proches).
- **Texte** (un seul SMS, 144 caractères dans l'essai) : « Hailand : nouvelle mission a 2,2 km, 11 600 GNF pour vous (Kadi Wax,
  Coleah Domino). Ouvrez Flotte : https://hailandx-flotte.vercel.app/missions » — le gain affiché est la part du livreur.
- Comme tous les SMS : une erreur n'empêche jamais la préparation du colis ; le réglage `sms_mission_actif` = 0 coupe tout.
- Banc : `smsNouvelleMission.test.ts` (6 scénarios), `paiement.test.ts` (liste des réglages) adapté. `BASE_DE_DONNEES.md` rév. 65.
- ✅ Appliquée le 2026-12-06 avec l'accord du fondateur ; vérifié : contrainte `sms_outbox_kind_check` avec `mission`, 3 réglages, déclencheur
  `parcels_sms_mission`, fonction identique au dépôt (md5 67358e4e…), aucun droit public. `fn_sms_claim` n'a pas de filtre par sorte :
  ces SMS partent comme les autres. ⚠️ À vérifier en vrai (lot L8) : réception par un livreur réel.

### 103.24 Lot L8 — aide, nettoyage, essais sur vrais téléphones (2026-12-06) — ✅ codé, ✅ écran validé par le fondateur, ⏳ essais réels à faire
- **Onglet Aide** : en haut, « Un problème pendant une course ? » avec **Appeler** et **WhatsApp** (message prérempli « Bonjour
  Hailand, je suis livreur Flotte et j'ai besoin d'aide. »), puis les questions groupées par moment : Trouver une mission (pas de
  mission, SMS « nouvelle mission », une seule mission, plafond d'espèces), Pendant la livraison (colis pas prêt, adresse imprécise,
  client absent, code, annulation après retrait), Argent (gain, espèces, retrait avec code secret), Téléphone (GPS, connexion).
- Numéro : `NEXT_PUBLIC_SUPPORT_WHATSAPP` ajoutée au projet Vercel **hailandx-flotte** (production, preview, développement), même
  numéro que HailandX (déjà public sur sa page Aide). Sans numéro, l'écran dit « Contactez votre responsable de l'équipe Hailand ».
  ✅ Confirmé par le fondateur : ce numéro répond aux appels **et** à WhatsApp.
- **Nettoyage** : `Frame.tsx` › `PANEL_W`, `CARD`, `Stat` supprimés (plus utilisés depuis la refonte). Aucun autre composant ni
  fichier `lib` inutilisé dans Flotte.
- **Essais sur vrais téléphones** (⏳ avec le fondateur, deux téléphones : un vendeur, un livreur) :
  1. Livreur : connexion, passer en service, la jauge et la position s'affichent (Activité).
  2. Vendeur : « Colis prêt » → le livreur reçoit le **SMS « Nouvelle mission »** (une seule fois en 10 min) et voit la mission
     (onglet Missions, liste et carte).
  3. Livreur : accepter → une deuxième mission est refusée (« une seule mission ») ; itinéraire vers R ; scanner le QR chez le
     vendeur → « Colis récupéré ».
  4. Livreur : remise pas à pas (vérification, photo, code du client, « Espèces reçues ») → « Livraison terminée », gain affiché ;
     même chiffre dans Activité et Gains.
  5. Annulation après retrait (par le client) → « Colis à rapporter » dans Retours, carte vers la boutique, « Rendu à la boutique ».
  6. Gains : périodes, « Argent de Hailand » ; un reversement enregistré par l'équipe dans la Console apparaît dans « Reversements
     effectués ».
  7. Aide : « Appeler » ouvre le téléphone, « WhatsApp » ouvre la conversation Hailand.
  8. Hors réseau (mode avion pendant une mission) : dernières informations gardées, message clair, reprise seule.
- Résultats : **essai 1 ✅** (2026-12-06, position reçue par la base, en service) ; essais 2 à 8 après le lot L9 (§103.25).

### 103.25 Lot L9 — Missions devient l'accueil, onglet Activité supprimé (2026-12-06) — ✅ codé, ✅ écrans validés par le fondateur
Décision du fondateur après l'essai 1 sur vrai téléphone : le choix « Liste / Carte » est inutile, le panneau du bas cachait la carte,
et Activité ressemblait à Gains (et répétait la barre du haut de Missions). Option A retenue. Remplace `FLOTTE_SPECIFICATIONS.md` §2 (Activité) et §3.1 (Liste / Carte).
- **Barre du bas : 4 onglets** — Missions · Gains · Retours · Aide. Missions est l'accueil (`/`) ; `/missions` redirige vers `/`
  (adresse gardée pour le SMS « Nouvelle mission »). L'onglet Activité et le choix Liste / Carte sont supprimés.
- **En service** : carte plein écran, missions en pastilles (désormais le **gain du livreur**, comme sur les fiches, et non plus les
  frais entiers). Panneau **baissé** : une mission compacte à la fois, qu'on fait glisser ; la pastille correspondante s'allume, et
  toucher une pastille affiche sa mission. « Tout voir » (ou tirer la poignée) : liste complète ; « Réduire » la rebaisse.
  Toucher une mission : fiche avec « Accepter la mission » (inchangée).
- **Hors service** : carte assombrie, « Passer en service » avec la vérification pas à pas (déplacée dans
  `components/PassageEnService.tsx`), bandeau d'installation.
- Barre du haut : livraison ou retour en cours (« Reprendre → »), colis à rapporter, son des alertes, Pause (masquée pendant une
  mission). Gain du jour dans la capsule lu dans `ledger_entries` (même source que Gains).
- L'argent est dans **Gains** seulement ; la jauge des espèces n'apparaît sur l'accueil qu'à partir de 80 % du plafond.
- Écrans d'entrée (pas livreur, dossier en validation, suspendu) : sur l'accueil, comme avant. Aucune modification de la base.

### 103.26 Laboratoire « Conakry vivante » — design de la carte (2026-12-06) — ❌ abandonné par le fondateur (« pas convaincu »), code retiré
Demande du fondateur : une carte « stylée » et une ville « vivante ». Page de démonstration **`/labo-carte`** dans Flotte, reliée à
aucun écran ni à la base (rien n'est lu ni écrit), pour juger sur un vrai téléphone avant d'appliquer quoi que ce soit.
- Style Hailand écrit dans le dépôt (`apps/flotte/src/lib/carteVivante.ts`, sur Mapbox Streets v8) avec **4 ambiances** (aube,
  jour, crépuscule, nuit) qui se fondent : sol, mer, routes, bâtiments, ciel et brume, lumière du soleil et ombres. « Heure
  réelle » suit l'heure de Conakry ; « 24 h en 1 min » fait défiler une journée.
- **Bâtiments en 3D** : Mapbox donne 3 m à presque tous les bâtiments de Conakry ; on leur donne une hauteur fixe tirée de leur
  identifiant (surtout 1 à 2 niveaux). La nuit, environ un bâtiment sur trois est « allumé ».
- **Ville vivante** : circulation animée sur les grands axes, 9 motos **simulées** sur de vraies routes (itinéraires Mapbox) avec
  traînée citron, commandes qui s'allument chez des boutiques (ambre) et livraisons qui éclatent chez le client (citron), pluie,
  survol lent de la caméra. Les compteurs (motos, commandes, livrées) sont simulés et l'écran le dit.
- ⚠️ À vérifier sur un téléphone d'entrée de gamme : fluidité (3D, ombres, pluie) et données consommées.
- 💡 Ensuite : choisir l'ambiance, puis l'appliquer à Flotte et au suivi du client (`@hailandx/ui`), avec nos propres bâtiments du
  cadastre en 3D.

### 103.27 Carte « Hailand Nuit » plus vivante (2026-12-06) — ❌ abandonné : décision du fondateur « on ne change plus rien », la carte Hailand Nuit reste telle quelle ; code retiré, jamais appliqué en production
Retour du fondateur sur le labo (§103.26) : « pas convaincu » ; garder l'ambiance sombre actuelle de Flotte et lui donner de la vie.
Modifications du style `packages/ui/src/carteNuit.ts` (Flotte et suivi du client HailandX) :
- **Ciel** quand la carte s'incline (navigation) : dégradé bleu nuit vers l'horizon, quelques étoiles (`fog`).
- **Bâtiments en relief** dès le zoom 15 : hauteurs variées (Mapbox donne 3 m partout à Conakry ; hauteur fixe tirée de
  l'identifiant), ombre au pied des murs, clair de lune sur les façades (éclairage des bâtiments seulement : l'itinéraire citron et
  le reste de la carte gardent leurs couleurs), environ un bâtiment sur six aux fenêtres allumées (lueur chaude).
- **Routes** : lueur bleue sous les grands axes, **circulation animée** (tirets qui avancent, ~8 images/s, arrêtée quand l'écran
  est caché) dans Flotte (`FlotteMap.tsx`) ; immobile sur HailandX.
- **Rivage** : un liseré bleu dessine la côte.

### 103.28 Nettoyage de l'activité de test (2026-12-07) — ✅ fait (accord du fondateur)
Demande : « nettoyer toute l'activité actuelle dans les boutiques et sur Flotte, reprendre les tests proprement ». Choix : copie de
secours, paiements effacés, portefeuilles à zéro, stock rendu. Une seule transaction sur la base de production :
- **Copie de secours** : schéma `sauvegarde_20261206` (accès retiré à `anon` / `authenticated`), copie de orders, order_items,
  parcels, delivery_events, payments, ledger_entries, sms_outbox, notifications, disputes, dispute_messages, retours, reviews,
  review_reports, promo_uses, payout_requests, wallets, wallet_movements, shop_scores, couriers, offer_variants.
- **Stock rendu** : quantités des articles des colis non annulés ajoutées à `offer_variants.stock` (667 → 715). Limite : une
  annulation du vendeur sans remise en stock n'est pas compensée.
- **Effacé** : 66 commandes, 68 colis, 240 événements de livraison, 20 paiements, 124 écritures, 229 SMS, 880 notifications,
  5 litiges, 7 avis, 3 usages de codes promo, 1 demande de retrait, 30 mouvements de portefeuille.
- **Remis à zéro** : soldes des portefeuilles, espèces du livreur (1 877 000 GNF), notes des boutiques (`fn_refresh_shop_score`).
- **Gardé** : boutiques, produits, offres, comptes, livreur, adresses, `deliveries`, `console_journal`, `product_questions`,
  `share_links`. Les photos du stockage (preuves, litiges) restent mais ne sont plus référencées.
- Contrôle après coup ✅ : 0 commande, 0 colis, 0 paiement, 0 écriture, soldes et espèces à 0, copie de 66 commandes présente.

## 104. Plan de travail : Économie, Console « centre de commandement », HailandX Vendeur, trajets et dernier kilomètre (2026-12-07) — 📄 plan validé par le fondateur ; ⏳ rien n'est codé

**Origine** : audits de ChatGPT (conversation partagée par le fondateur, 2026-12-06) sur HailandX Vendeur, l'économie de Hailand et la Console. Le fondateur demande de **suivre ce plan à la lettre** (« tu suis ce plan à la lettre, pour HailandX vendeur pareil »), puis ajoute deux pages manuscrites (Drive, 2026-12-07) : **dossier de chaque acteur**, **carte en direct dans la Console**, **historique des trajets**, et une nouvelle grande fonctionnalité, le **dernier kilomètre**. Référentiel économique : [`ECONOMIE_HAILAND.md`](./ECONOMIE_HAILAND.md) (Phase 0). Résumé écosystème : `ECOSYSTEME_HAILAND.md` §23.

### 104.1 Règles du plan (reprises de ChatGPT)
- **Fondations avant le design** : fiabiliser les données avant de redessiner les écrans.
- Chaque lot a : tâches, critères d'acceptation, tests, état d'avancement, **validation explicite du fondateur**. Un lot n'est pas terminé parce que son code est écrit.
- **Aucune écriture dans la base sans l'accord du fondateur, opération par opération** (🔒 dans les tableaux).
- Une PR et des captures par lot.

### 104.2 Ce qui a été vérifié avant le plan (2026-12-07, lecture du code et de la base)
| Constat de ChatGPT | État vérifié |
|---|---|
| Vendeur : une erreur réseau s'affiche comme « vide » ou « Commande introuvable » | ✅ vrai : `commandes/[id]/page.tsx` (toute erreur de `fn_seller_parcel` → « Commande introuvable »), `commandes/page.tsx` (erreur ignorée) |
| Vendeur : l'accueil compte « à préparer » des colis bloqués (paiement, appel Hailand) | ✅ vrai : `Dashboard.tsx` compte tous les `attente_vendeur` ; seule la fiche bloque |
| Vendeur : pas prévenu quand un livreur accepte ou retire | ✅ vrai : `notify_parcel_events` ne prévient que le client pour `accepte` et `retire` |
| Vendeur : création d'un produit en 3 écritures séparées | ✅ vrai : `ProductEditor.tsx` insère `catalog_products`, `offers`, `offer_variants` l'un après l'autre |
| Vendeur : recherche limitée aux 200 dernières commandes | ✅ vrai (`limit(200)`), sans effet au volume actuel |
| Vendeur : message « livreurs prévenus » trop affirmatif | ❌ déjà corrigé (« la mission est proposée aux livreurs proches ») |
| Console : « Ventes du jour » / « Commission du jour » comptent des colis non livrés | ✅ vrai : `fn_console_overview` additionne les colis créés aujourd'hui et non annulés × taux |
| Console : « Commission Hailand (cumul) » mélange commission et part de livraison | ✅ vrai : `argent/page.tsx` additionne tout le compte `platform` |
| Console : erreurs de la page Argent affichées comme 0 ; 20 000 mouvements au plus | ✅ vrai (`limit(20000)`) |
| Console : aucun registre des dépenses | ✅ vrai (aucune table) |
| Réglages économiques | ✅ commission 8 %, livreur 90 %, 4 500 + 1 500/km, minimum 6 000, annulation 50 % / 100 %, `chapchappay_test` |
| Positions des livreurs | ✅ seule la dernière position est gardée (`couriers.last_lat/last_lng/last_seen_at`) : **aucun historique de trajet** |

### 104.3 Phase 0 — Référentiel économique officiel (documentation + décisions)
`ECONOMIE_HAILAND.md`, chapitres E1 à E12 : modèle économique · sources de revenus · classification des dépenses · commissions · tarification des livraisons · rémunération des livreurs · argent des vendeurs · comptabilité des transactions · tableau de bord · budget prévisionnel · trésorerie et réserve · contrôle interne, juridique et fiscal ; plus la stratégie en 4 phases et les 10 erreurs à éviter. **Décisions attendues** : commission, part du livreur, tarification par zone, qui paie les frais de paiement, réserve, rôle « finance ».

### 104.4 Chantier Console — « le centre de commandement de toute l'entreprise »
| Lot | Contenu | Base |
|---|---|---|
| **C1** | Audit économique approfondi (lecture seule) : 32 sortes d'écritures et 7 comptes du grand livre, contenu réel du compte `platform`, remplissage de `payments.provider_fee_gnf`, rapport juste / faux / manquant | — |
| **C2** | Chiffres justes : Vue d'ensemble séparant commandes reçues, montant commandé, payé, **remis**, **commission réellement gagnée**, montants bloqués ; Argent séparant commission, revenus de livraison, frais de paiement, autres revenus ; erreurs visibles ; lecture page par page | 🔒 `fn_console_overview` |
| **C3** | Comptabilité de l'entreprise : **registre des dépenses** (8 catégories) et des investissements (usure) ; **trésorerie** (caisse, Orange Money, banque, apports, réserve, 5 catégories d'argent) ; **rapprochement quotidien** base ↔ prestataire ; plus aucune suppression d'écriture (contre-passation) | 🔒 nouvelles tables |
| **C4** | Pôle 1 Direction générale + Pôle 2 Finance et trésorerie : **tableau de bord des 5 questions**, 12 indicateurs, filtres (jour, semaine, mois, année, période), comparaison des périodes, objectifs, alertes ; chaque chiffre s'ouvre sur ses opérations | — |
| **C5** | Pôle 3 Commerce : volume des ventes, commandes, boutiques inscrites / certifiées / actives, commissions, produits les plus vendus, performance de chaque vendeur (ventes, délai de préparation, ruptures, annulations), litiges | — |
| **C6** | Pôle 4 Flotte et logistique : coût réel et revenus des livraisons, rémunération, carburant / entretien (dépenses), distance, temps moyen, réussites / échecs, incidents, par livreur (missions proposées / acceptées / terminées, espèces), **rentabilité par zone** | — |
| **C7** | Pôle 5 Croissance et marketing : nouveaux clients, clients récurrents, fréquence, **CAC**, **LTV**, coût des campagnes, performance des liens partagés (`share_links` : clics et commandes par réseau) | — |
| **C8** | Pôle 6 Administration et contrôle : équipe, journal, autorisations, **rôle « finance »**, **versement préparé par l'un et approuvé par l'autre** (cumul possible au début, tout est tracé), contrôle des dépenses, vérification des paiements, rapports financiers mensuels, audit interne | 🔒 rôle |
| **C9** | Prévisions : budget prévisionnel, seuil de rentabilité, simulations à 10 / 100 / 500 / 1 000 commandes par jour | — |
| **C10** | **Dossier de chaque acteur** (client, vendeur, livreur) — demande du fondateur : identité, adresses, commandes, argent (grand livre), litiges, avis, incidents, missions, trajets, journal ; tout ce qu'on sait d'un utilisateur, économie comprise | — |
| **C11** | **Carte en direct dans la Console** — demande du fondateur : tous les livreurs en même temps ou un seul (position, mission en cours, retrait, dépôt, itinéraire), **toutes les boutiques**, **domiciles des clients** ; un clic ouvre le dossier (C10). **Domiciles visibles par les fondateurs et les opérateurs** (décision du 2026-12-07), chaque consultation notée au journal | — |
| **C12** | **Historique des trajets** — demande du fondateur : choisir un livreur et une date (« le livreur X lundi dernier ») et rejouer ses trajets et toutes ses missions | dépend de T1 |

**Navigation** : les 15 rubriques actuelles sont regroupées dans les 6 pôles, rien n'est supprimé (Confirmations, SMS, Incidents dans l'opérationnel ; Paramètres dans Administration).

### 104.5 Chantier Vendeur — les 7 phases de ChatGPT (4 onglets gardés : Accueil, Commandes, Produits, Boutique)
| Lot | Contenu | Base |
|---|---|---|
| **V1** | Fiabilité : corriger les erreurs silencieuses (liste et fiche des commandes, produits, tableau de bord, `useMyShop`, Argent) ; toujours distinguer **chargement / vide / erreur (Réessayer)** ; signaler une donnée qui n'est plus à jour | — |
| **V2** | Accueil en 5 blocs (en-tête de boutique · **À traiter maintenant** : à confirmer par Hailand, paiements en attente, colis **réellement** à préparer, litiges, ruptures · commandes en cours · actions rapides · argent et ventes) ; Commandes : 4 catégories clarifiées, commandes bloquées visiblement à part, tri par urgence, cartes complètes (HX, produits, quantités, montant, paiement, statut, heure, date prévue), recherche au-delà de 200 ; fiche : suivi en 8 étapes, données du client toujours protégées | — |
| **V3** | Produits : disponible / stock faible / rupture / masqué, alertes de stock, bilan des modifications groupées, **publication en une seule opération** | 🔒 fonction de publication |
| **V4** | Ouverture (6 états : adresse enregistrée, certification en attente, refusée, adresse à corriger, suspendue, ouverte — « ce qui bloque, ce que je dois faire, ce qui dépend de Hailand ») et page Découverte ; Boutique en 4 groupes (Activité, Argent, Ma boutique, Mon compte), permissions des employés gardées ; **Argent = relevé** (commandé, remis, commission, disponible, bloqué, retraits, versements ; règle des 48 h expliquée) ; statistiques, avis et questions plus lisibles | — |
| **V5** | Notifications et actualisation : **vendeur prévenu quand un livreur accepte ou retire** ; une même règle partout (mise à jour au retour sur l'écran, rafraîchissement de secours, SMS seulement si justifié) | 🔒 `notify_parcel_events` |
| **V6** | Tests de bout en bout sur téléphone : A ouverture de boutique · B commande jusqu'au mouvement d'argent · C produits (réseau instable compris) · D argent (espèces, annulation, 48 h, retrait) · E fiabilité (coupure, session expirée, application installée, employé, deux appareils) | — |
| **V7** | Mise en production progressive, sur autorisation explicite | — |

### 104.6 Trajets et dernier kilomètre (pages manuscrites du fondateur, 2026-12-07)
**Idée du fondateur** : Google et Mapbox s'arrêtent au bout de la route. Chaque mission de livraison devient aussi une **mission de collecte** : quand le livreur quitte la route, son trajet jusqu'à la porte du client est enregistré puis remonté vers **HailandMap**, qui le visualise, l'affine et l'enregistre. À la livraison suivante, l'itinéraire est complet jusqu'à la porte (Mapbox + Hailand). Sur 100, 1 000 ou 1 000 000 de maisons, Hailand détient une donnée que personne n'a.

| Lot | Contenu | Application | Base |
|---|---|---|---|
| **T1** | Enregistrer le trajet GPS du livreur **pendant le service** (points envoyés par paquets, quelques kilo-octets par livraison) — fondation de C12 et du dernier kilomètre | Flotte | 🔒 nouvelle table |
| **DK1** | Collecte : détecter le moment où le livreur quitte la route de Mapbox, garder le chemin jusqu'au point de remise, le rattacher à l'adresse / au bâtiment, avec un **niveau de confiance** qui monte à chaque passage | Flotte | 🔒 nouvelle table |
| **DK2** | Vérification : afficher, superposer, affiner et **certifier** les chemins (seul HailandMap certifie, comme pour les adresses) | **HailandMap** | — |
| **DK3** | Utilisation : itinéraire Mapbox + chemin Hailand en pointillé jusqu'à la porte | Flotte, suivi client HailandX | — |

**Limites connues** : application web → la position n'est suivie que **écran allumé et application ouverte** (cas normal pendant la navigation, pas garanti si le téléphone est rangé) ; GPS imprécis de 5 à 15 m dans les ruelles → plusieurs passages nécessaires. **Vie privée** : enregistrement seulement en service, livreur informé.
**Décisions du fondateur (2026-12-07)** : T1 et DK1 lancés tôt (chaque jour sans enregistrement est perdu) ; **trajets et chemins gardés pour toujours** ; domiciles des clients visibles dans la Console par les **fondateurs et les opérateurs**.

### 104.7 Sécurité (lot séparé) — ✅ S1 fait le 2026-12-08 (§104.26)
**S1** : ⚠️ **constaté le 2026-12-07** : 38 tables et vues publiques donnent le droit `TRUNCATE` (vider la table, ce qui ignore la sécurité par ligne) aux rôles `anon` et `authenticated` (droits par défaut de Supabase), dont `buildings`, `agents`, `profiles`, `wallets`, `payouts` ; l'API publique ne permet pas de l'utiliser, mais ces droits sont à retirer ; table `spatial_ref_sys` sans RLS (propriété de PostGIS, alerte acceptée jusqu'ici — vérifier avant toute correction, sinon la carte peut casser) ; revoir une par une les fonctions à privilèges signalées par l'audit de sécurité Supabase.

### 104.8 Ordre de travail validé (2026-12-07)
| Étape | Lots |
|---|---|
| 1 | **Phase 0** (référentiel économique, décisions) + **C1** (audit) |
| 2 | **V1 + C2** (fiabilité), puis **T1 + DK1** (enregistrement des trajets et du dernier kilomètre) |
| 3 | **C3** (dépenses, trésorerie, rapprochement) |
| 4 | **V2 → V5** (Vendeur écran par écran) |
| 5 | **C4 → C12** (6 pôles, dossiers, carte en direct, historique des trajets) + **DK2, DK3** |
| 6 | **S1**, puis **V6 / V7** et tests de la Console |

### 104.9 Décisions de la Phase 0 (fondateur, 2026-12-07)
Commission 8 % **provisoire**, puis **taux par catégorie** ; abonnement plus tard · part du livreur **90 % gardée** (modifiable à tout moment) · tarification par zone et frais de paiement **à étudier réellement** · réserve de sécurité : **3 mois de charges fixes** (6 avant l'expansion), choix laissé à Claude · **rôle « finance » : le fondateur et son associé** (compte administrateur existant), validation croisée des versements (C8). Détail : `ECONOMIE_HAILAND.md` révision 2.

### 104.10 Rapport C1 — audit économique du grand livre (2026-12-07, lecture seule) — ✅ fait
Sources : fonctions de la base (`parcel_money_after`, `trancher_litige`, `refund_if_cancelled`, `payer_retour`, `fn_payment_confirm`, `fn_place_order`, `fn_payout_record`, `fn_shop_payout`, `fn_refund_paid`, `fn_courier_cash_settle`, `hailandpay_after_ledger`, `wallet_move`, `private.provider_fee_gnf`), index `ledger_once`, et la copie des 124 écritures de test (`sauvegarde_20261206`). Rien n'a été modifié.

**Ce qui est juste ✅**
1. À la remise, la répartition est **équilibrée** : la libération du séquestre égale exactement vendeur + livreur + Hailand (sur les 11 colis remis : 7 031 560 + 302 000 + 686 940 = 8 020 500 GNF).
2. Les écritures principales ne peuvent pas être passées deux fois (index unique `ledger_once`).
3. Annulations, remboursements et litiges passent par des **écritures inverses** ; rien n'est effacé par l'application.
4. Le séquestre suit l'argent payé en ligne et les espèces jusqu'à la remise ; l'argent du vendeur n'est disponible que 48 h après.

**Ce qui est faux ou trompeur ❌**
1. **Commission et part de livraison mélangées dès l'écriture** (pas seulement à l'affichage) : `parcel_money_after` écrit une seule ligne `platform / commission` = commission sur les articles + frais de livraison − gain du livreur.
2. **Les frais de paiement ne sont jamais enregistrés sur une commande payée.** Ils ne sont calculés qu'en cas d'annulation (`private.provider_fee_gnf` : Chap Chap Pay **2 % + 200 GNF**, carte 2,5 % ; Djomy : frais réels s'ils sont transmis). Ordre de grandeur : commande de 212 000 GNF payée en ligne → ≈ 4 440 GNF de frais, soit **≈ 26 % des 17 200 GNF que Hailand gagne** sur cette commande. Les revenus de Hailand paraissent donc d'environ un quart plus élevés qu'en réalité pour les paiements en ligne. `payments.provider_fee_gnf` est vide partout (aucun vrai paiement Djomy encore).
3. `frais_paiement_annulation` est rangé en **revenu** de Hailand, alors que cet argent repart chez le prestataire : il faut l'écrire face à la dépense correspondante.
4. Les chiffres de la Vue d'ensemble de la Console sont **estimés** (colis créés × taux) au lieu d'être lus dans le grand livre.

**Ce qui manque ⏳**
1. **Aucun compte de trésorerie réelle** (caisse, Orange Money, banque) : le grand livre dit qui doit quoi à qui, pas où se trouve réellement l'argent → C3.
2. **Aucune dépense ni investissement** → C3.
3. **Aucun rapprochement** avec les relevés des prestataires → C3.
4. Espèces des livreurs suivies **deux fois** (colonne `couriers.cash_balance_gnf` et compte `courier_cash`, commencé par un solde d'ouverture) : deux sources à garder identiques ; ⚠️ à vérifier par un essai réel.
5. **Sommes dues aux clients** (remboursements accordés mais pas encore versés) : existent au compte `buyer` mais ne sont affichées nulle part comme une dette (au nettoyage : 6,64 M GNF dus, essais) → C4.
6. Argent de test : `portefeuille_recharge_test` crée de l'argent sans contrepartie (5,4 M pendant les essais) ; ⚠️ vérifier qu'il est impossible hors du mode test.

**Constat à confirmer par le fondateur** : quand un litige est tranché pour le client après la remise, la boutique rend les frais de livraison en entier alors que le livreur et Hailand gardent leur part (règle H4 du 2026-10-24).

**Conséquences sur les lots**
- **C2** (🔒 accord nécessaire) : écrire séparément `commission` et `marge_livraison` ; enregistrer les **frais de paiement** à la confirmation de chaque paiement en ligne (sorte `frais_paiement`, en charge de Hailand) ; Vue d'ensemble lue dans le grand livre ; « dû aux clients » affiché.
- **C3** : comptes de trésorerie, dépenses, rapprochement ; une seule source pour les espèces des livreurs.

**Pour les deux études demandées par le fondateur**
- **Frais de paiement** : ils représentent environ un quart du gain de Hailand sur une commande en ligne. Options à comparer dans l'étude : Hailand les absorbe ; « frais de service » payés par le client ; intégrés au taux de commission. Il faut les **tarifs réels** de Chap Chap Pay et Djomy (Orange Money, MTN, carte) et les premiers vrais paiements.
- **Commission par catégorie** : la base connaît les 31 catégories et, avec les vraies commandes, le volume vendu par catégorie ; **elle ne connaît pas la marge des vendeurs**. Il faudra la demander aux premiers vendeurs (petit questionnaire) et la comparer aux prix du marché.

**Décisions du fondateur après C1 (2026-12-07)** : la règle H4 est **gardée** (litige tranché pour le client après la remise : la boutique rend les frais de livraison) ; **autorisation donnée pour toutes les migrations du plan**.

### 104.11 Lot V1 — fiabilité des données de Vendeur (2026-12-07) — ✅ code ; ⏳ validation du fondateur
**Règle** : une donnée qui n'a pas pu être lue n'est **jamais** affichée comme vide ou comme zéro ; on distingue toujours **chargement / réseau coupé / erreur du serveur** ; la dernière donnée reçue reste affichée avec « mis à jour il y a … » et un bouton **Réessayer**.
- **Commun** : `packages/kit/src/lecture.ts` (`EtatChargement`, `estReseau`, `etatDe`, `premiereErreur`, `depuis`, testés dans `lecture.test.ts`) — Flotte (`lib/erreurs.ts`, lot L0) s'en sert aussi désormais. Vendeur : `lib/lecture.ts` (`useSuiviLecture`) et, dans `components/ui.tsx`, `ErreurLecture` (rien encore reçu), `PasAJour` (bandeau au-dessus de la dernière donnée) et `EtatLecture` (choisit l'un ou l'autre).
- **Boutique** (`useMyShop`, `SellerGate`, accueil, `/ouvrir`, `/plus`) : une lecture ratée ne montre plus jamais « Ouvrez votre boutique » à un vendeur qui en a une (nouveaux états `hors_ligne` / `erreur`).
- **Commandes** : la liste garde la dernière liste reçue (avant : remplacée par une liste vide, « Rien à préparer ») ; la **fiche** n'affiche « Commande introuvable » que quand la base le dit (`colis introuvable`), sinon « Pas de connexion » ou « Impossible d'afficher cette commande ».
- **Tableau de bord** : plus de faux zéros (ventes, colis à préparer, litiges, solde) quand une lecture essentielle échoue ; **solde** (`SoldeCard`) : la dernière valeur reste, avec « Solde non mis à jour · Réessayer ».
- **Produits** (liste et éditeur) : le catalogue n'est jamais vidé par une erreur ; plus de « Produit introuvable » sur une coupure. **Argent** : les mouvements ne sont plus « aucun mouvement » sur une erreur, et un chargement s'affiche.
- Vérifié : `npm run lint`, 568 tests ✅ ; captures avec réseau coupé et serveur en panne simulés (6 écrans). Note : la bibliothèque Supabase réessaie seule les réponses 503 et 520 avant de signaler l'erreur.

### 104.12 Lot C2 — chiffres justes dans la Console (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-22_chiffres_justes.sql` **appliquée en production le 2026-12-07** (accord du fondateur), vérifiée (4 fonctions, déclencheur, index, droits) ; `BASE_DE_DONNEES.md` révision 66
- **Grand livre** (`parcel_money_after`) : à la remise, Hailand reçoit deux lignes, `commission` (8 % des articles) et **`marge_livraison`** (part des frais de livraison gardée) ; index `ledger_once` étendu.
- **Frais de paiement** : déclencheur `payments_frais` → ligne `frais_paiement` (négative, charge de Hailand) dès qu'un paiement en ligne est payé : frais réels du prestataire sinon tarif Chap Chap Pay (2 % + 200 GNF, carte 2,5 % + 200) ; un changement des frais réels ajoute une ligne `frais_paiement_ajustement` (aucune écriture modifiée). La `frais_paiement_annulation` existante compense désormais cette charge (acheteur qui annule : Hailand ni gagne ni perd sur le paiement). HailandPay et espèces : aucun frais.
- **`fn_console_chiffres(début, fin)`** (équipe) : commandes, montant commandé, payé en ligne, espèces encaissées, colis et montant **remis**, livraison facturée, commission, marge de livraison, frais de paiement, autres, **net gagné par Hailand**. **`fn_console_soldes()`** : soldes par compte et sorte, calculés par la base.
- **Console** : Vue d'ensemble — « Commandé aujourd'hui » (avec le remis) et « Gagné par Hailand aujourd'hui » (commission · livraison · frais) remplacent « Ventes du jour / Commission » estimées ; Argent — « Gagné par Hailand (cumul) » détaillé au lieu de « Commission Hailand », soldes sans limite de 20 000 lignes, lectures ratées signalées avec Réessayer (`apps/console/src/lib/chiffres.ts`, testé).
- **Correction du rapport C1** : les sommes dues aux clients étaient déjà affichées (tuile « À rembourser », `fn_refunds_due`).
- Vérifié : `npm run lint`, **578 tests** ✅ (dont `supabase/tests/chiffresJustes.test.ts`, 8 cas).

### 104.13 Lots T1 et DK1 — trajets des livreurs et dernier kilomètre (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-23_trajets_dernier_km.sql` appliquée en production (accord du fondateur)
- **T1 — trajets** : Flotte (`lib/trajet.ts`, `useTrajet`) garde un point **pendant le service seulement** — en mission : toutes les 4 s au plus, si 8 m parcourus ou 30 s ; hors mission : toutes les 15 s au plus, si 25 m ou 2 min ; précision > 50 m écartée. Phase `libre` / `vers_retrait` / `vers_client` et colis en cours. Les points attendent sur le téléphone (jusqu'à 3 000) et partent par paquets de 300 toutes les 30 s, au retour du réseau et quand l'écran se cache → table **`trajets_points`** par **`fn_trajet_points`** (livreurs validés, 500 points au plus, sans doublon, colis rattaché seulement s'il est confié au livreur). Lecture : le livreur les siens, l'équipe tout.
- **DK1 — dernier kilomètre** : la page de mission garde la **fin de l'itinéraire Mapbox vers le client** ; à la remise, Flotte envoie les derniers points puis appelle **`fn_dernier_km`** (n'empêche jamais la fin de la livraison). La base prend, parmi les points `vers_client`, le point le plus proche de la fin de route dans le **dernier passage à moins de 30 m** (sinon le plus proche à moins de 80 m) et garde le chemin jusqu'à la porte dans **`chemins_dernier_km`** (rattaché à l'adresse et au bâtiment certifié ; statut `a_verifier`, ou `bord_de_route` sous 15 m). Lecture : équipe et agents HailandMap. Données **gardées pour toujours**.
- **Livreur informé** : Flotte → Aide → « Mon trajet est-il enregistré ? ».
- **Sécurité** : les deux tables n'acceptent aucune écriture directe ; droits `TRUNCATE` et lecture des visiteurs retirés (migration complémentaire `2026_12_23b`).
- Scripts de remise à zéro des comptes (`supabase/maintenance/2026-10-*_reinitialisation_comptes*.sql`) mis à jour pour les deux tables.
- Vérifié : `npm run lint`, **589 tests** ✅ (dont `supabase/tests/trajets.test.ts`, 7 cas, et `apps/flotte/src/lib/trajet.test.ts`, 4 cas). Pas encore essayé sur un vrai téléphone.
- **Limite connue** : Flotte est une application web : la position n'est suivie qu'écran allumé et application ouverte.

### 104.14 Lot C3 — comptabilité de Hailand (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-24_comptabilite.sql` appliquée en production (accord du fondateur)
- **Rôle finance** (décision Phase 0 n° 6) : colonne `agents.finance`, `fn_is_finance()` ; donné aux deux comptes du fondateur et à l'associé (vérifié en base). Seul ce rôle écrit en comptabilité ; toute l'équipe lit.
- **Console → Comptabilité** (nouvelle page, `apps/console/src/app/comptabilite/page.tsx`, `lib/comptabilite.ts`) — en tête : **trésorerie réelle**, **argent des autres** (vendeurs, livreurs, clients, séquestre, portefeuilles), **argent libre de Hailand** (en rouge s'il est négatif), **réserve cible** (3 mois de charges fixes, atteinte ou ce qu'il manque), espèces à recevoir des livreurs, charges fixes et dépenses du mois. Trois onglets :
  - **Trésorerie** : comptes réels (caisse, Orange Money, MTN, banque, solde chez Chap Chap Pay / Djomy) avec solde d'ouverture ; mouvements saisis à la main (apport, encaissement, espèces d'un livreur, versements faits, remboursements, frais, retrait des associés, ajustement) ; virements entre comptes ; annulation avec motif (mouvement inverse).
  - **Dépenses** : par mois, total des charges et des investissements, détail par catégorie ; saisie charge fixe ou variable / investissement avec durée d'usure (usure mensuelle affichée) ; payée depuis un compte (sortie automatique) ou hors comptes ; annulation avec motif.
  - **Rapprochements** : prestataire et période → reçu − frais = attendu (base) ; net du relevé saisi → écart ; écart expliqué par une note ou « à traiter » ; historique.
- **Base** : tables `comptes_tresorerie`, `mouvements_tresorerie`, `depenses`, `rapprochements` (lecture équipe, aucune écriture directe, ni vidage), 11 fonctions ; journal de la Console (étiquette « Comptabilité »). `BASE_DE_DONNEES.md` révision 68.
- Vérifié : `npm run lint`, tests ✅ (dont `supabase/tests/comptabilite.test.ts`, 7 cas, et `apps/console/src/lib/comptabilite.test.ts`) ; captures des trois onglets avec données simulées.
- **À faire par le fondateur** : ajouter les comptes réels de Hailand avec leur solde du jour, puis saisir les dépenses fixes (hébergement, loyer…) pour que la réserve cible se calcule.

### 104.15 Lot V2 — accueil en 5 blocs, commandes par urgence, suivi en 8 étapes (2026-12-07) — ✅ code ; ⏳ validation du fondateur
- **Logique commune** (`apps/vendeur/src/lib/orders.ts`, testée) : `blocage` (Hailand confirme avec le client / paiement en ligne en attente), `etape` (à préparer, bloquée, attend un livreur, livreur en route, vers le client), `parUrgence`, `suivi` (8 étapes). Libellés de statut précisés : « prêt · attend un livreur », « livreur en route vers vous », « en route vers le client ».
- **Onglets** (`sellerTab`, `packages/commerce`) : « À préparer » = en attente du vendeur seulement ; **« En livraison » = préparé, mission proposée, livreur en route, colis retiré** (avant : tout restait dans « À préparer » jusqu'au retrait).
- **Accueil** (`Dashboard.tsx`) : 1. en-tête et notification ; 2. **À traiter maintenant** — le colis réellement à préparer en carte pleine, puis « Commande que Hailand confirme », « Paiement en ligne en attente », litiges, avis, questions, ruptures (avant : les commandes bloquées comptaient comme « à préparer ») ; 3. **commandes en cours** (à préparer · en attente · prêts · livreur en route · vers le client) ; 4. Nouveau produit / Partager ; 5. solde et ventes. Puis « Bien démarrer » et l'installation.
- **Commandes** : tri par urgence (le plus ancien à préparer d'abord) ; dans « À préparer », les commandes bloquées sont **à part** (« En attente · ne préparez pas encore », bordure en pointillé, motif) ; chaque carte montre numéro, **heure de réception**, montant, produits, étape, paiement, code promo, jour de livraison ; **recherche dans toute l'historique** (numéro HX ou nom de produit cherchés dans la base au-delà des 200 dernières commandes). Une seule lecture par actualisation (avant : trois).
- **Fiche** : suivi en **8 étapes** — commande reçue, paiement (en ligne confirmé / espèces à la remise), préparation autorisée (sinon « Hailand appelle le client »), colis prêt, mission proposée, livreur en route, colis retiré, remis — avec l'étape en cours en bleu.
- Vérifié : `npm run lint`, tests ✅ ; captures (accueil, À préparer, En livraison, fiche) avec données simulées. Aucune migration.

### 104.16 Lot V3 — produits fiables et lisibles (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-25_produit_en_une_operation.sql` appliquée en production (accord du fondateur)
- **Publication en une seule opération** : `fn_produit_publier` (fiche + offre + variantes) et `fn_produit_modifier` (offre, fiche commune si le vendeur en est le créateur, variantes modifiées, ajoutées, supprimées) — **tout ou rien** ; exécutées avec les droits du vendeur (`security invoker`), donc mêmes règles d'accès qu'avant. Messages clairs : produit déjà proposé, deux variantes du même nom, variante déjà commandée (mettre son stock à 0). Avant : jusqu'à 5 écritures successives depuis le téléphone, une coupure pouvait laisser un produit à moitié créé.
- **États visibles** (`apps/vendeur/src/lib/stock.ts`, testé) : pastille **en stock / stock faible (moins de 5 pièces) / rupture / masqué** sur chaque produit ; filtres « Rupture », « Stock faible », « Masqués » (lien direct `/produits?filtre=…`).
- **Alertes de stock** : l'accueil ajoute « X produits presque épuisés » (avec les quantités) après les ruptures, dans « À traiter maintenant ».
- **Bilan des modifications groupées** : « N modifiés · N sans changement (pas en promotion) : noms · N non modifiés, réessayez : noms ».
- Vérifié : `npm run lint`, tests ✅ (dont `supabase/tests/produits.test.ts`, 7 cas : tout ou rien, doublon, droits ; `lib/stock.test.ts`) ; captures (accueil, produits, filtre stock faible).

### 104.17 Lot V4 — ouverture, Boutique, Argent, statistiques (2026-12-07) — ✅ code ; ⏳ validation du fondateur
- **Ouverture de boutique** : carte **« Où j'en suis »** en tête — ce qui bloque, ce que le vendeur doit faire, ce qui dépend de Hailand — pour chaque situation : adresse à localiser, boutique à créer, adresse à rattacher, certification à demander, demande en vérification (sous 24 h), visite de l'agent, demande refusée (avec le motif), adresse certifiée (ouvrir la vente), boutique suspendue, boutique ouverte (`lib/ouverture.ts`, testé). Les étapes détaillées existantes restent dessous.
- **Onglet Boutique en 4 groupes** : Activité (ventes et visites, avis, questions) · **Argent** (solde et retrait avec le montant, relevé, où recevoir mon argent — propriétaire seulement) · Ma boutique · Mon compte. Les permissions des employés sont inchangées.
- **Argent = relevé** (`lib/argent.ts`, testé) : sur 7, 30 ou 90 jours — commandé par les clients, remis aux clients, commission Hailand, **reçu par la boutique**, repris après un litige, retraits demandés, versé sur le compte — et la règle des **48 h** expliquée ; ancres `#releve` et `#versement`.
- **Statistiques** : section **« Qualité de service »** — commandes reçues et remises, panier moyen, délai moyen de préparation (conseil sous 1 h), taux d'annulation (dont par la boutique) ; une lecture ratée est signalée.
- Vérifié : `npm run lint`, tests ✅ ; captures (ouverture en vérification, onglet Boutique, relevé, qualité). Aucune migration.

### 104.18 Lot V5 — vendeur prévenu, actualisation uniforme (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-26_vendeur_prevenu.sql` appliquée en production (accord du fondateur)
- **Vendeur prévenu** (`notify_parcel_events`, reprise à l'identique — empreinte vérifiée avant — plus deux notifications) : « **Un livreur arrive · HX-…** — <prénom> vient retirer le colis : gardez-le prêt et montrez le QR. » quand un livreur accepte ; « **Colis retiré · HX-…** — En route vers le client. » au retrait. Notification dans l'application seulement (pas de SMS). Avant : seul le client était prévenu.
- **Une seule règle d'actualisation** (`apps/vendeur/src/lib/actualisation.ts`, `useActualisation`) : tout de suite à l'ouverture, **dès le retour sur l'écran**, au retour du réseau, puis toutes les 15 s tant que l'écran est visible ; **rien quand l'écran est caché**. Appliquée à l'accueil, à la liste et à la fiche des commandes, et à la pastille de la barre du bas (60 s). Avant : 10 s, 15 s, 30 s ou 60 s selon l'écran, même écran caché.
- **Pastille « Commandes »** de la barre du bas : ne compte plus que les colis réellement à préparer (cohérente avec V2).
- Vérifié : `npm run lint`, **616 tests** ✅ (dont `supabase/tests/vendeurPrevenu.test.ts`). `BASE_DE_DONNEES.md` révision 70.
- **Chantier Vendeur V1 → V5 terminé** côté code ; restent V6 (tests de bout en bout sur téléphone) et V7 (mise en production), après le chantier Console.

### 104.19 Lot C4 — Direction : les 5 questions et les 12 indicateurs (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-27_direction.sql` appliquée en production (accord du fondateur)
- **Console → Direction** (nouvelle page en tête du menu, `apps/console/src/app/direction/page.tsx`, `lib/direction.ts` testé) : périodes **Aujourd'hui / Cette semaine / Ce mois / Cette année / Période au choix**, chaque chiffre **comparé à la période précédente** (variation en %).
- **Les 5 questions** : 1. généré (commission + marge de livraison) ; 2. dépensé (charges fixes + variables + **usure des investissements** + frais de paiement) ; 3. dû aux autres (vendeurs, livreurs, clients, séquestre) ; 4. possédé réellement (argent libre) ; 5. **gagne ou perd** (résultat, en vert ou en rouge).
- **Les 12 indicateurs** (ECONOMIE_HAILAND.md E9) : chiffre d'affaires, dépenses, résultat net, trésorerie, à recevoir (espèces chez les livreurs), dettes, volume des ventes, marge par commande, coût d'une livraison, coût d'un client (CAC), clients actifs, seuil de rentabilité (colis par mois et par jour).
- **Chaque chiffre s'ouvre** sur les opérations qui le composent (`fn_console_detail` : revenus du grand livre, dépenses, commandes, livraisons, clients) ou mène à la page qui les détaille (Argent, Comptabilité, Livreurs).
- **Alertes** : argent libre négatif, perte sur la période, réserve non atteinte, frais de paiement au-delà de 25 % de ce qui est généré, annulations au-delà de 15 %, rapprochements à traiter, espèces chez les livreurs.
- **Base** : `fn_console_direction(début, fin)` (tous les calculs dans la base, définitions en tête de la migration), `fn_console_detail(quoi, début, fin)` ; équipe seulement. `BASE_DE_DONNEES.md` révision 71.
- Vérifié : `npm run lint`, tests ✅ (dont `supabase/tests/direction.test.ts`) ; capture avec données simulées.

### 104.20 Lots C5, C6, C7 — pôles Commerce, Flotte et logistique, Croissance (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-28_poles.sql` appliquée en production (accord du fondateur)
- **Période commune** à Direction, Commerce, Logistique et Croissance (`components/Periode.tsx` : Aujourd'hui / semaine / mois / année / au choix, comparaison à la période précédente).
- **Commerce** (`/commerce`) : volume des ventes, colis, commandes, commission, boutiques inscrites / ouvertes / actives, litiges ; 10 produits les plus vendus ; ventes par catégorie ; **chaque boutique** : ventes, colis, annulations (dont par la boutique), délai moyen de préparation, litiges, produits actifs, ruptures, commission.
- **Flotte et logistique** (`/logistique`) : missions proposées / acceptées / remises / échouées, incidents par type, livraison facturée, part des livreurs, marge de livraison, dépenses de transport (charges + usure), distance, durée moyenne ; **chaque livreur** (missions, gains, distance, durée, espèces encaissées / reversées / en main) ; **rentabilité par quartier** (livraisons, frais moyens, distance, durée, marge).
- **Croissance** (`/croissance`) : nouveaux clients, clients actifs et récurrents, commandes par client, coût du marketing, **CAC**, **LTV** (marge Hailand par client depuis le début), campagnes (dépenses marketing), commandes et liens partagés par source (application, WhatsApp, TikTok, Facebook, autre).
- **Base** : `fn_console_commerce`, `fn_console_logistique`, `fn_console_croissance` (début, fin) — lecture seule, équipe seulement. `BASE_DE_DONNEES.md` révision 72.
- Vérifié : `npm run lint`, **625 tests** ✅ (dont `supabase/tests/poles.test.ts`).

### 104.21 Lot C9 — Prévisions (2026-12-07) — ✅ code et tests ; aucune migration
- **Console → Prévisions** (`/previsions`, `lib/prevision.ts` testé) : **seuil de rentabilité** (colis par jour et par mois), **marge par colis remis** (après livreur, frais de paiement et coûts variables), charges fixes du mois, **réserve de sécurité** (3 mois ; 6 avant une expansion).
- **Simulations sur un mois** à **10 / 100 / 500 / 1 000 colis par jour** (+ un palier au choix) : colis remis, ventes, commission, marge de livraison, frais de paiement, autres coûts, charges fixes, **résultat** (vert / rouge).
- **Hypothèses modifiables**, préremplies avec les réglages (`commission_bps`, `courier_share_bps`) et les moyennes des 90 derniers jours (`fn_console_direction` : panier, livraison, annulations, coûts variables, usure) ; part payée en ligne et frais du prestataire à saisir ; **charges en plus par tranche de 100 colis / jour** (la structure grandit avec le volume). Rien n'est enregistré, les réglages réels ne changent pas.
- Vérifié : `npm run lint`, tests ✅ (dont `apps/console/src/lib/prevision.test.ts`) ; capture avec données simulées.

### 104.22 Lot C8 — Administration et contrôle (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-29_controle.sql` appliquée en production (accord du fondateur) ; ✅ `2026-12-30_versement_direct_ferme.sql` appliquée le 2026-12-08 après la fusion (PR #144) et la mise en ligne de la Console
- **Versement en deux temps** (Console → Argent) : « Préparer le versement » (toute l'équipe) → panneau **Versements à approuver** : le **rôle finance** approuve après l'envoi réel (référence), ou refuse avec un motif ; celui qui a préparé peut retirer. Un seul versement en attente par destinataire ; **cumul permis au début** (même personne), marqué et signalé. Derniers versements traités visibles (qui a préparé, qui a décidé).
- **Contrôle et rapports** (`/controle`) : versements à approuver, approuvés par la même personne, **hors approbation** ; dépenses sans fournisseur ou sans compte ; paiements en ligne sans frais réels du prestataire ; rapprochements en écart ; **rapports financiers des 12 derniers mois** (généré, dépensé, résultat, colis, ventes, clients, marge par colis) ; réglages modifiés (avant → après, motif) ; équipe et rôle finance.
- **Menu regroupé en 6 pôles** : Direction générale · Finance et trésorerie · Commerce · Flotte et logistique · Croissance et marketing · Administration et contrôle (aucune rubrique supprimée ; le menu défile sur ordinateur).
- **Base** : table `versements_a_approuver`, `fn_versement_preparer`, `fn_versement_decider` (rôle finance), `fn_versement_annuler`, `fn_versements_liste`, `fn_console_controle`. `BASE_DE_DONNEES.md` révision 73.
- ⚠️ **À faire après la fusion et la mise en ligne de la Console** : appliquer `2026-12-30_versement_direct_ferme.sql` (l'ancienne Console appelle encore `fn_payout_record` directement ; le fermer avant casserait son bouton « Versé »). Les **demandes de retrait** des vendeurs (`fn_withdraw_done`) ne passent pas encore par l'approbation (💡 étape suivante si le fondateur le souhaite).
- Vérifié : `npm run lint`, tests ✅ (dont `supabase/tests/controle.test.ts`, `versements.test.ts` adapté, `apps/console/src/lib/controle.test.ts`) ; captures avec données simulées.

### 104.23 Lot C10 — Dossier de chaque acteur (2026-12-07) — ✅ code et tests ; ✅ migration `2026-12-31_dossier.sql` appliquée en production (accord du fondateur), vérifiée sur la vraie base (transaction annulée)
- **Console → Dossiers** (`/dossiers`) : recherche par numéro, nom ou nom de boutique ; **dossier** (`/dossiers/[id]`) en 6 parties : vue d'ensemble · commandes (adresses et domiciles avec coordonnées, fiche client et paiement à la livraison, 50 dernières commandes, boutiques) · argent (soldes et 100 dernières écritures du grand livre, versements reçus) · missions (statut, espèces en main, dernière position, missions, **jours de trajets** → C12, chemins du dernier kilomètre collectés) · litiges, incidents et avis · journal de l'équipe.
- Accès depuis la fiche client (« Ouvrir le dossier complet »), la liste des livreurs (nom) et des boutiques (« Dossier du vendeur »).
- **Chaque ouverture est notée au journal** (`dossier_consulte`), le dossier affiche combien de fois il a été ouvert (domiciles visibles par fondateurs et opérateurs, décision du 2026-12-07).
- **Base** : `fn_console_dossier(utilisateur)`, `fn_console_acteurs(recherche)` ; équipe seulement. Coordonnées lues avec `st_y`/`st_x` (géométrie PostGIS en production). `BASE_DE_DONNEES.md` révision 74.
- Vérifié : `npm run lint`, tests ✅ (dont `supabase/tests/dossier.test.ts`) ; capture avec données simulées.

### 104.24 Lots C11 et C12 — Carte en direct et historique des trajets (2026-12-08) — ✅ code et tests ; ✅ migration `2027-01-01_carte_trajets.sql` appliquée en production (accord du fondateur), vérifiée sur la vraie base (transaction annulée)
- **Carte en direct** (`/carte`, pôle Flotte et logistique) : tous les livreurs (bleu en mission, vert libre, gris foncé sans position depuis 10 min), les colis en cours (pointillé retrait → dépôt, point rouge au dépôt), les boutiques ; **domiciles des clients** sur demande (bouton) — visibles par les fondateurs et les opérateurs, **chaque affichage noté au journal**. Filtre « un seul livreur », « Tout voir », actualisation toutes les 20 s (onglet visible). Toucher un point ouvre son détail et le **dossier** (C10), les trajets du jour d'un livreur, ou « ne voir que lui ».
- **Historique des trajets** (`/trajets`) : choisir un livreur et un jour (ou un des jours enregistrés) → trajet sur la carte (bleu en mission, gris libre ; coupé aux trous de plus de 10 min), retraits et dépôts, **curseur pour rejouer** heure par heure, résumé (heures de service, distance sans les sauts de plus de 2 km, temps en mission / libre, missions, frais), tableau des missions (acceptée, retirée, remise) avec « Voir » pour isoler une mission. Accessible aussi depuis le dossier d'un livreur (jours de trajets).
- **Carte** : composant `components/CarteConsole.tsx` (Mapbox, fond clair « streets », points et tracés en couches GeoJSON — des milliers de domiciles restent fluides), `mapbox-gl` ajouté à la Console ; message de repli sans clé `NEXT_PUBLIC_MAPBOX_TOKEN`. Logique testée dans `lib/carte.ts`.
- **Base** : `fn_console_carte()`, `fn_console_carte_domiciles()`, `fn_console_trajet(livreur, jour)` ; équipe seulement. `BASE_DE_DONNEES.md` révision 75.
- Vérifié : `npm run lint`, tests ✅ (dont `supabase/tests/carte.test.ts`, `apps/console/src/lib/carte.test.ts`) ; captures avec données simulées sur fond Mapbox réel.

### 104.25 Lots DK2 et DK3 — chemins vérifiés dans HailandMap, réutilisés jusqu'à la porte (2026-12-08) — ✅ code et tests ; ✅ migration `2027-01-02_chemins_decision.sql` appliquée en production (accord du fondateur)
- **DK2 — HailandMap, Revue → Chemins** (dépôt HailandMap_EMC, `src/v2/views/CheminsPanel.tsx`, `src/lib/chemins.ts` testé) : chemins « À vérifier », « Bord de route », « Certifiés », « Rejetés » ; plan schématique (bâtiments du registre autour, chemin brut avec les points imprécis en rouge, **autres passages** vers la même adresse, fin de route, porte) ; **affiner** (retirer les points moins précis que N m, lisser le tracé, finir exactement à la porte) puis **Certifier ce chemin**, **Porte au bord de la route**, ou **Rejeter…** (motif de 10 caractères). Le chemin brut n'est jamais modifié. Banc e2e : parcours « Revue → Chemins » (31/31 contrôles, dont les corrections du banc : onglet Demandes, lectures `rpc`, journal de connexion §94).
- **DK3 — livraison suivante** : `fn_chemin_porte(colis)` rend le chemin certifié le plus récent de l'adresse ; **Flotte** (mission) dessine après l'itinéraire un **pointillé blanc jusqu'à la porte** (aperçu et guidage vers le client) et l'annonce (« Chemin Hailand jusqu'à la porte · 47 m · vérifié 2 fois ») ; le **suivi du client** dans HailandX fait de même. Partagé : `packages/kit/src/cheminPorte.ts` (testé).
- **Garde-fous** (base) : seuls les agents HailandMap et l'équipe décident ; un tracé affiné doit finir à moins de 40 m de la porte et ne pas dépasser 1,5 fois la longueur parcourue ; le livreur et le client ne lisent que le chemin de leur propre colis.
- **Base** : `chemins_dernier_km.points_certifies`, `longueur_certifiee_m` ; `fn_chemins`, `fn_chemin_decider`, `fn_chemin_porte`. `BASE_DE_DONNEES.md` révision 76.
- Vérifié : `npm run lint`, tests ✅ (dont `supabase/tests/trajets.test.ts` DK2/DK3, `packages/kit/src/cheminPorte.test.ts`) ; HailandMap : `npm run lint`, 92 tests, e2e 31/31, capture.

### 104.26 Lot S1 — sécurité de la base partagée (2026-12-08) — ✅ migration `2027-01-03_securite_truncate.sql` appliquée en production (accord du fondateur), vérifiée
- **Constat précis du 2026-12-08** : **29 tables** pouvaient être **vidées d'un coup** (`TRUNCATE`) par n'importe quel compte connecté et **27 par un visiteur anonyme** — dont `buildings`, `declarations`, `agents`, `payouts`, `wallets`, `profiles` ; `TRUNCATE` ignore les règles d'accès (RLS) et la base n'a pas de sauvegarde. 54 tables donnaient aussi `TRIGGER` / `REFERENCES` aux anonymes.
- **Corrigé** : `TRUNCATE`, `TRIGGER`, `REFERENCES` retirés à `anon` et `authenticated` sur toutes les tables des schémas `public` et `private` ; **privilèges par défaut** corrigés (les tables créées ensuite n'auront plus ces droits) ; `notify_new_parcel` (fonction de déclencheur) n'est plus appelable directement. Lecture et écriture normales inchangées ; les fonctions de la base (propriétaire, dont la remise à zéro) gardent leurs droits.
- **Vérifié en production** : plus aucune table vidable sauf `spatial_ref_sys` (table de référence de l'extension PostGIS, propriété de Supabase, hors de portée d'une migration ; aucune donnée Hailand). Fonctions privilégiées ouvertes aux anonymes passées en revue : toutes voulues (liens partagés, pages boutique, demande d'adresse par lien, reconnaissance du fondateur à la connexion).
- Test : `supabase/tests/securite.test.ts`. `BASE_DE_DONNEES.md` révision 77.

### 104.27 Lot C8 bis — demandes de retrait approuvées par le rôle finance (2026-12-08, demande du fondateur) — ✅ code et tests ; ✅ migration `2027-01-04_retrait_approbation.sql` appliquée en production
- **Console → Argent → Demandes de retrait** : « **Préparer l'envoi** » (toute l'équipe, avec la référence) → la demande affiche « Envoi préparé par X le … — attend l'approbation du rôle finance » → « **Approuver** » (rôle finance seulement, une fois l'argent réellement envoyé : versement enregistré, demandeur prévenu) ou « Retirer la préparation » ; « Refuser » reste possible pour toute l'équipe (motif montré au vendeur). Même circuit que les versements de la semaine (§104.22) ; cumul permis au début, marqué « même personne ».
- **Ce que voit le vendeur ne change pas** : sa demande reste « en cours » jusqu'à l'approbation.
- **Contrôle** : la tuile compte versements **et** retraits à approuver, et les retraits à préparer ; un retrait approuvé n'est pas compté « hors approbation » ; « même personne » compte aussi les retraits.
- **Base** : `payout_requests.prepare_par`, `prepare_le`, `prepare_ref`, `meme_personne` ; `fn_withdraw_preparer`, `fn_withdraw_approuver`, `fn_withdraw_preparation_retirer` ; `fn_withdraw_requests` (état de la préparation), `fn_console_controle`. `BASE_DE_DONNEES.md` révision 78. La migration d'après fusion `2026-12-30_versement_direct_ferme.sql` ferme aussi `fn_withdraw_done`.
- Vérifié : `npm run lint`, tests ✅ (`supabase/tests/retraits.test.ts` adapté : préparation, approbation, refus des non-finance, référence reportée) ; capture avec données simulées.

**Prochaine étape** : PR unique de tout le plan §104, puis tests sur téléphone (V6, V7) avec le fondateur ; après la fusion et la mise en ligne de la Console : appliquer `2026-12-30_versement_direct_ferme.sql` (§104.22).

## 105. Refonte de la Console (proposée le 2026-12-08, validée par le fondateur le 2026-12-08)

**Constat du fondateur** : pages éparpillées, pas de regroupement par catégorie, design peu convaincant, tableau de bord qui pose des questions au lieu de donner les réponses. **Proposition** (canevas Artifact, 10 écrans) validée avec une demande : la barre de gauche se **déplie au survol de la souris et se replie**, avec fluidité, « comme les logiciels pro ».

- **Architecture : 7 espaces** — Aujourd'hui, À traiter, Opérations, Commerce, Argent, Pilotage, Administration (en bas). Chaque page existante appartient à **un** espace ; ses autres pages s'affichent en onglets en haut. Rien n'est supprimé. Partout : recherche **Ctrl K**, fiches 360°, période commune, notifications.
- **7 règles** : une réponse plutôt qu'une question ; la couleur ne sert qu'à signaler (rouge urgent, orange attention, bleu information, vert réussi ; citron réservé à la marque et à l'élément actif) ; chaque chiffre s'ouvre sur son détail ; un problème = une action ; jamais « Aucune donnée » sur une erreur ; tout se retrouve en 2 gestes ; le téléphone sert à décider.
- **Lots** : **R1** socle (style, barre des 7 espaces, Ctrl K, gabarit de fiche) ; **R2** Aujourd'hui + À traiter (file unique par priorité et délai, « Je m'en occupe », ce qui a changé ; base : petite table des prises en charge) ; **R3** Opérations (colis en direct par étape avec barre de délai, fiche colis, carte, livreurs) ; **R4** Argent (position, « À payer » unifié, comptes, dépenses, rapprochements, grand livre) ; **R5** Pilotage (performance en onglets, prévisions, rapports, objectifs) ; **R6** partout (téléphone, santé du système, clôture de journée, résumé du soir par SMS à 20 h, anomalies détectées).

### 105.1 Lot R1 — socle (2026-12-08) — ✅ code et tests ; aucune migration
- **Style** : Geist (texte) et Geist Mono (chiffres, codes) ; fond `#f4f4f1`, encre `#14161d`, citron `#c8f25a` réservé à la marque et à l'élément actif ; couleurs de signal (rouge `#b42318`, orange `#b45309`, bleu `#1d4ed8`, vert `#15803d`) ; chiffres alignés partout. Valeurs propres à la Console (`apps/console/src/app/globals.css`), le reste de Hailand inchangé.
- **Barre latérale** (`components/Barre.tsx`) : rail de 68 px avec les icônes des 7 espaces ; **se déplie au survol** (court délai pour ne pas s'ouvrir quand la souris ne fait que passer, court délai à la fermeture pour éviter le clignotement), par-dessus la page avec une ombre, en 220 ms ; aussi au clavier ; bouton « **Garder ouverte** » (mémorisé sur cet appareil) qui pousse alors la page. Pastilles : point sur le rail, nombre une fois dépliée (À traiter : certifications + litiges + signalements ; Opérations : livreurs à valider + espèces au-dessus du plafond + colis bloqués). Mouvements réduits si le téléphone ou l'ordinateur le demande. Sur téléphone : menu en tiroir.
- **En-tête** : recherche (Ctrl K), date, cloche des notifications ; **onglets de l'espace** sous l'en-tête.
- **Recherche Ctrl K** (`components/Palette.tsx`, aussi ⌘K ou « / ») : pages (mots-clés, accents ignorés) et personnes ou boutiques (`fn_console_acteurs`) → dossier ; ↑ ↓, Entrée, Échap ; message clair si la recherche échoue.
- **Organisation** : `lib/espaces.ts` (espaces, onglets, `situer`, `chercherPages`) ; test `lib/espaces.test.ts` : 7 espaces, aucune page oubliée, sous-pages situées, recherche sans accents.
- Vérifié : `npm run lint`, tests ✅ (662), build de la Console ✅ ; captures avec données simulées (rail, barre dépliée, recherche, Direction).


### 105.2 Lot R2 — Aujourd'hui et À traiter, Console sur téléphone (2026-12-08) — ✅ code et tests ; ✅ migration `2027-01-05_file_a_traiter.sql` appliquée en production (accord du fondateur), vérifiée sur la vraie base (transaction annulée)
- **À traiter = une seule file** (`/a-traiter`, premier onglet de l'espace) : commandes à confirmer, colis bloqués, incidents de livraison, litiges, avis signalés, certifications, dossiers de livreurs, espèces au-dessus du plafond, retraits à préparer ou à approuver, versements à approuver, écarts de rapprochement. Chaque ligne : **urgence** (Urgent / Attention / Normal), quoi et pour qui, montant, **depuis quand et délai** (barre verte → orange → rouge ; « reste 20 min » ou « en retard de 1 h 10 »), qui s'en occupe, et le bouton de l'action (Appeler, Trancher, Approuver…) qui ouvre la bonne page. Filtres : Tout, Urgent, Sans personne, Les miens ; par sujet (Commandes et colis, Litiges et avis, Argent, Boutiques et livreurs).
- **Délais** (`lib/file.ts`) : commande à confirmer 30 min, colis bloqué 45 min, incident 1 h, litige, espèces, retraits et versements 24 h, avis, certification, dossier de livreur 48 h, écart de rapprochement 72 h. Un élément en retard **monte d'un cran**. Ordre : urgence, retard le plus grand, le plus ancien.
- **« Je m'en occupe »** : visible par toute l'équipe (« Mariam s'en occupe ») ; un collègue peut **reprendre** ; « Je m'en occupe ✓ » pour libérer. Évite que deux personnes appellent le même client.
- **Aujourd'hui** (accueil) : phrase-réponse en tête (« 8 éléments à traiter · 3 urgents · 4 en retard · 6 sans personne. ») ; 5 chiffres du jour qui ouvrent chacun leur détail ; **À faire maintenant** (le haut de la file) ; **Depuis votre visite de 12:47** (actions du journal nouvelles depuis la dernière visite sur cet appareil, marquées d'un point). Une lecture qui échoue est dite comme telle, jamais « rien à faire ».
- **Pastille « À traiter »** de la barre = taille de la file, rouge s'il y a un urgent.
- **Téléphone** : barre d'onglets **en bas** (Aujourd'hui, À traiter, Opérations, Argent, Menu) avec pastilles ; sur l'accueil, « À faire maintenant » passe **avant** les chiffres ; boutons de la file en pleine largeur, 44 px de haut. **Toutes les pages** (27) vérifiées à 390 px de large par un script qui cherche tout débordement : une seule page débordait (Comptabilité, listes déroulantes trop larges) — corrigée, et garde-fou global (listes, champs et éléments de grille ne peuvent plus élargir la page).
- Corrigé : « comparé à le mois dernier » → « comparé au mois dernier » (Direction).
- **Base** : table `prises_en_charge`, fonctions `fn_console_a_traiter`, `fn_console_prendre`, `fn_console_lacher` ; `BASE_DE_DONNEES.md` révision 80. NavigationX et HailandMap : rien à changer.
- Vérifié : `npm run lint`, tests ✅ (`supabase/tests/a-traiter.test.ts`, `lib/file.test.ts`), build de la Console ✅ ; captures ordinateur et téléphone avec données simulées.


### 105.3 Lot R3 — Opérations : colis en direct, fiche colis, livreurs (2026-12-08) — ✅ code et tests ; ✅ migration `2027-01-06_colis_direct.sql` appliquée en production (accord du fondateur ; lecture seule), vérifiée sur la vraie base (transaction annulée)
- **Colis en direct** (`/colis`, premier onglet d'Opérations, actualisé toutes les 30 s) : phrase-réponse (« 8 colis en cours · 3 en retard · 9 remis aujourd'hui · 74 min en moyenne de la commande à la remise. ») ; **5 étapes** avec leur délai normal — Chez le vendeur (2 h), Prêt sans livreur (20 min), Livreur en route vers la boutique (30 min), En livraison (1 h), Problème (litige ou incident, 24 h). Chaque colis : code, montant, boutique → quartier, livreur, **temps passé dans l'étape** avec barre verte → orange (75 %) → rouge (en retard) ; le plus en retard en haut. Ordinateur : 5 colonnes ; téléphone : une étape à la fois (par défaut celle qui a un retard), choisie en haut avec ses compteurs.
- **Fiche colis** (`/colis/<id>`) : où il en est et depuis quand ; **historique** étape par étape (qui, quand, temps avant l'étape suivante, photo), temps total de la commande à la remise ; **personnes** (boutique, client, livreur : numéro et lien vers le dossier) ; adresse (code, quartier, repère, distance) ; argent (articles, livraison, espèces à encaisser, paiement) ; bandeaux incident, litige, annulation ; **Annuler le colis** (motif obligatoire, règles habituelles d'annulation, `fn_parcel_cancel`).
- Dans la file **À traiter**, « Colis bloqué » et « Incident » ouvrent directement la fiche du colis ; la tuile « Colis bloqués » de l'accueil ouvre Colis en direct.
- **Livreurs** refait : phrase-réponse (« 2 en service sur 3 validés · 1 au-dessus du plafond d'espèces · 1 invitation en attente. »), formulaire d'ajout replié derrière « Ajouter un livreur », initiales avec point vert (en service) ou rouge (suspendu), **jauge des espèces en main par rapport au plafond** (rouge au-dessus : « à récupérer »), « Espèces reçues » aussi pour un livreur suspendu qui a encore des espèces.
- **Base** : `fn_console_colis_direct`, `fn_console_colis_fiche` (lecture seule) ; `BASE_DE_DONNEES.md` révision 81.
- Vérifié : `npm run lint`, tests ✅ (679 ; `supabase/tests/colis-direct.test.ts`, `lib/colis.test.ts`), build de la Console ✅ ; captures ordinateur et téléphone, aucun débordement à 390 px.


### 105.4 Lot R4 — Argent en 5 onglets (2026-12-08) — ✅ code et tests ; aucune migration
- **Avant** : 2 pages chargées (« Argent » avec tuiles et listes de paiements ; « Comptabilité » avec ses propres onglets internes et 4 tuiles). **Maintenant**, l'espace Argent a 5 onglets : **Position**, **À payer**, **Comptes**, **Dépenses**, **Rapprochements**.
- **Position** (`/argent`, nouvelle) : la réponse d'abord (`lib/position.ts`) — « Hailand détient 7 930 000 GNF sur ses comptes, dont 4 650 000 GNF appartiennent aux vendeurs, livreurs et clients. Argent libre : 3 280 000 GNF, soit 3,9 mois de charges fixes : réserve de 3 mois atteinte. » (ou ce qui manque pour la réserve, ou l'alerte si la trésorerie ne couvre pas l'argent des autres) ; **barre de la trésorerie partagée en parts** (vendeurs, livreurs, séquestre, clients, portefeuilles en nuances d'encre ; argent libre en citron ; manque en rouge) ; 4 chiffres qui ouvrent leur détail (gagné cumulé → Direction, espèces à recevoir → Livreurs, à payer → À payer, dépenses du mois → Dépenses) ; **décisions d'argent en attente** (tirées de la file « À traiter », avec « Je m'en occupe ») ; soldes des comptes.
- **À payer** (`/argent/payer`, ancienne page Argent) : phrase-réponse (« 1 460 000 GNF à payer : 1 retrait à préparer · 2 paiements à approuver par le rôle finance. ») ; demandes de retrait, versements à approuver, versements de la semaine, remboursements — même fonctionnement qu'avant.
- **Comptes, Dépenses, Rapprochements** (`/argent/comptes`, `/argent/depenses`, `/argent/rapprochements`) : les 3 rubriques de l'ancienne Comptabilité, chacune son onglet (`components/Comptabilite.tsx`). L'ancienne adresse `/comptabilite` renvoie vers Comptes (alias dans `lib/espaces.ts`).
- Liens mis à jour : file « À traiter » (retraits, versements → À payer ; écart → Rapprochements), Direction, Contrôle.
- **Langage visuel appliqué à toute la Console** : couleurs et graisses de l'ancien style remplacées par les jetons de la refonte (rouge, orange, gris, coins) sur 27 fichiers — classes seulement, aucune logique touchée ; montants en chiffres compacts sur téléphone.
- Vérifié : `npm run lint`, tests ✅ (682 ; `lib/position.test.ts`, `lib/espaces.test.ts`), build ✅ ; 16 pages contrôlées à 390 px, aucun débordement.


### 105.5 Lot R5 — Pilotage : une page qui répond (2026-12-08) — ✅ code et tests ; aucune migration
- **Synthèse** (ex-« Direction », `/direction`) : la page **répond** au lieu d'afficher les 5 questions (demande du fondateur). Phrase-verdict (`lib/synthese.ts`) — « Ce mois, Hailand perd 1 092 600 GNF : elle a généré 612 400 GNF (+49 % par rapport au mois dernier) et dépensé 1 705 000 GNF (stable par rapport au mois dernier). Elle est rentable à partir de 405 colis remis par mois (14 par jour). » ; **Généré − Dépensé = Résultat** en grand (résultat en vert ou rouge ; généré et dépensé s'ouvrent sur leurs opérations) ; **Objectif : couvrir les charges fixes** — jauge du rythme (colis remis par jour sur la période écoulée) face au seuil, avec ce qu'il manque par jour ; situation (argent libre, argent des autres, à recevoir) ; **points d'attention** ; « par commande et par client » (volume des ventes, colis remis, marge par commande, coût d'une livraison, clients actifs, coût d'un client). Les 5 questions restent la grille de lecture (ECONOMIE_HAILAND.md), mais la page donne les réponses.
- **Ventes, Livraison, Clients et marketing, Prévisions** : chaque page commence par sa phrase-réponse (ex. « Ce mois : 6 120 000 GNF de ventes sur 41 colis, 540 000 GNF de commissions pour Hailand · 6 boutiques actives sur 8 ouvertes · en tête : Kadi Wax. » ; « Hailand est rentable à partir de N colis remis par jour… »). Titres alignés sur les onglets (Ventes, Livraison, Clients et marketing).
- Tuiles de chiffres et tableaux partagés (`components/Periode.tsx`) au nouveau style ; un petit tableau ne défile plus inutilement (largeur minimale selon le nombre de colonnes).
- Vérifié : `npm run lint`, tests ✅ (685 ; `lib/synthese.test.ts`), build ✅ ; 5 pages contrôlées à 390 px.


### 105.6 Lot R6 — partout : santé, anomalies, clôture, notes, accueil selon le rôle (2026-12-08) — ✅ code et tests ; ✅ migration `2027-01-07_console_partout.sql` appliquée en production le 2026-12-08 (accord du fondateur), vérifiée sur la vraie base (essais annulés) — la page Santé a aussitôt signalé le téléphone SMS hors ligne depuis 15 h 26
- **Santé du système** (`/systeme`, Administration ; `lib/sante.ts`) : téléphone SMS (en ligne ou hors ligne depuis…), file des SMS (partis, échecs, en attente depuis…), paiement en ligne (mode réel ou test, dernier paiement), tâches automatiques (dernier passage de chacune : envoi des SMS, surveillance du téléphone, résumé du soir, commandes impayées, rappel des versements), résumé du soir — en vert, orange ou rouge avec une phrase ; phrase-réponse (« Tout fonctionne. » ou « À surveiller : paiement en ligne · 2 anomalies repérées. »). **Point de couleur dans l'en-tête** de toutes les pages (vert, orange, rouge qui clignote) et pastille sur Administration.
- **Anomalies repérées** par la base (`fn_console_sante`) : colis en livraison depuis plus de 3 h ; livreur avec un colis mais sans position depuis 30 min ; 2 codes de remise faux en 7 jours pour un livreur ; boutique qui annule 3 colis en 7 jours ; numéro client avec 3 commandes annulées en 7 jours. Chacune mène à la fiche ou au dossier. Affichées dans Santé du système et sur l'accueil.
- **Clôture de la journée** (`/cloture`, Aujourd'hui) : « Avant de partir » — colis en cours (et en retard), urgences, espèces chez les livreurs, paiements en attente, système — chacun ✓ ou ! avec un lien ; bilan du jour ; note pour demain ; **Clôturer la journée** (une fois par jour, inscrit au journal avec le bilan : `fn_console_cloturer`, action `journee_cloturee`). Après 17 h, l'accueil propose la clôture.
- **Résumé du soir par SMS** : existait déjà (§104, tâche de 20 h 03, `private.sms_resume_du_jour`) ; son état est maintenant suivi dans Santé du système.
- **Notes internes** (`components/Notes.tsx`) sur la fiche colis et le dossier d'une personne : invisibles des clients, vendeurs et livreurs ; ne s'effacent pas.
- **Accueil selon le rôle** : un opérateur ne voit pas les montants de Hailand (commandé, gagné) sur l'accueil ni la clôture ; il voit les colis remis.
- **Base** : table `notes_internes` ; `fn_console_note_ajouter`, `fn_console_notes`, `fn_console_sante`, `fn_console_cloturer` ; `BASE_DE_DONNEES.md` révision 82. **Sans la migration**, ces écrans disent que la lecture a échoué (jamais « tout va bien ») et le point de santé n'apparaît pas.
- Vérifié : `npm run lint`, tests ✅ (`supabase/tests/console-partout.test.ts`, `lib/sante.test.ts`), build ✅ ; captures ordinateur et téléphone, aucun débordement.

**Refonte de la Console (R1–R6) terminée** ; toutes ses migrations sont appliquées. Prochaine étape : PR unique de la refonte (fusion par le fondateur), puis tests sur téléphone.

## 106. Navigation et suivi en direct synchronisés (2026-12-08, constaté par le fondateur en testant) — ✅ code et tests ; aucune migration

**Constats** : 1) dans Flotte, la flèche du livreur suivait la position GPS brute (elle « flottait » à côté de la route) au lieu d'être verrouillée sur l'itinéraire comme dans les applications de navigation ; 2) le client voyait un itinéraire calculé une seule fois depuis la boutique : si le livreur prenait un autre chemin, rien ne changeait ; 3) quand le livreur rendait la mission, le client voyait toujours l'itinéraire ; 4) position envoyée toutes les 10 s et lue toutes les 10 s (jusqu'à 20 s de retard).

- **Flotte — flèche accrochée à l'itinéraire** (`lib/nav.ts` : `pointAt`, `bearingAt`, `displayed`, `DETACH_M`) : en guidage et en aperçu, la flèche est posée sur le tracé à l'endroit atteint et tournée comme la route (plus de tremblement du GPS ni de cap faux à l'arrêt) ; la caméra suit cette position. Elle **se détache** et suit la vraie position quand le livreur quitte l'itinéraire (plus de 40 m, ou la précision du GPS + 15 m : nouvel itinéraire) et **au bout de l'itinéraire (30 derniers mètres)**, là où commence le dernier kilomètre jusqu'à la porte (chemin DK3 en pointillé, relevé DK1).
- **Flotte — aperçu recalculé** : l'itinéraire de l'aperçu (sans guidage) est recalculé quand le livreur s'en écarte (au plus toutes les 8 s) ; avant, il restait celui du départ.
- **Flotte — position envoyée toutes les 3 s** quand le colis est en main (10 s vers la boutique).
- **HailandX — même itinéraire que le livreur** (`packages/kit/src/suiviLivreur.ts`) : calculé depuis la position du livreur jusqu'au client (avant le retrait : de la boutique), **recalculé dès que le livreur s'en écarte** ; flèche accrochée et tournée comme la route, détachée hors route et au bout du trajet ; partie parcourue en gris coupée à la position. Lecture **toutes les 3 s** quand la page est à l'écran (15 s sinon, et tout de suite au retour).
- **HailandX — mission rendue ou annulée** : la carte efface aussitôt l'itinéraire et la flèche (« Le livreur a rendu la mission. Hailand cherche un autre livreur… ») et la page de la commande se recharge tout de suite.
- Vérifié : `npm run lint`, tests ✅ (`lib/nav.test.ts` +4, `suiviLivreur.test.ts` 4), builds Flotte et HailandX ✅. ⏳ À valider sur téléphone par le fondateur (GPS réel).
- ✅ Les 3 propositions ont été faites le jour même (§106.2).

### 106.2 Itinéraire exact, temps réel, heure d'arrivée sur le trajet (2026-12-08, accord du fondateur) — ✅ code et tests ; ✅ migration `2027-01-08_suivi_temps_reel.sql` appliquée en production, vérifiée
- **Itinéraire exact** : Flotte publie l'itinéraire qu'elle suit vers le client (`fn_itineraire_publier`, table `itineraires_live`) à chaque calcul ou recalcul ; le client affiche **ce tracé-là** (lecture `fn_parcel_suivi`), sans recalcul de son côté (le recalcul du §106 reste en secours si rien n'est publié). L'itinéraire est effacé par la base dès que le colis change d'étape ou de livreur.
- **Temps réel** : canal privé Supabase Realtime « suivi:<colis> ». Flotte y diffuse la position du livreur **une fois par seconde** quand il a le colis, et signale un nouvel itinéraire, le retrait, la remise ou la mission rendue ; le client reçoit la position en moins d'une seconde et relit le suivi aussitôt sur un signal. Sécurité : règles sur `realtime.messages` — seul l'acheteur du colis écoute, seul son livreur diffuse. Quand le canal est ouvert, la lecture régulière passe à 15 s (filet de sécurité) ; sinon elle reste à 3 s. Un point vert « en direct » s'affiche à côté du livreur.
- **Heure d'arrivée** sur le vrai trajet restant (`secondesRestantes` : durée de l'itinéraire × part qui reste) : « Le livreur arrive vers 14 h 32 · dans 8 min » ; estimation à vol d'oiseau en secours.
- Coût : environ 1 message par seconde et par livraison en cours (≈ 1 800 pour une livraison de 30 min) — à surveiller dans le quota Realtime de Supabase quand le volume monte.
- Vérifié : tests ✅ (`supabase/tests/suivi-temps-reel.test.ts` 5, `suiviLivreur.test.ts` +1), builds Flotte et HailandX ✅ ; base vérifiée (règles, déclencheur, fonctions). ⏳ À valider sur téléphone (un livreur et un client réels : le canal privé ne s'essaie qu'avec de vrais comptes).

## 107. Cartes Hailand (Papier, Nuit, Navigation) et bâtiments enregistrés en 3D (2026-12-08, demandes et validation du fondateur) — ✅ code et tests ; ✅ migration `2027-01-09_batiments_3d.sql` appliquée en production le 2026-12-09 (accord du fondateur), vérifiée

**Demandes (2026-12-08)** : une carte « vivante » pour la Flotte ; une carte « papier » (maquette blanche, même éclairage que l'image de référence) ; une carte de nuit sobre (pas de bulles qui clignotent : réseau fin, itinéraire lumineux, comme les images de référence) ; en navigation, **seules les rues autour du curseur apparaissent, le reste s'estompe**, comme dans un jeu vidéo, avec le **vert citron** de Hailand pour l'itinéraire ; les bâtiments enregistrés (niveau 2 ou 3 : retrait, dépôt) **en 3D comme sur l'image** (verre, arêtes lumineuses, étiquette reliée au bâtiment) mais plus visibles ; une **3ᵉ vue de l'adresse** après la vue du ciel et la façade : le bâtiment en 3D ; ce style **aussi dans la Console**. Aperçus (images, vidéos) validés par le fondateur avant intégration.

**Ce qui est fait (`packages/ui/src/carteNuit.ts`, `packages/ui/src/batiments3d.ts`)**
- **« Hailand Nuit »** (refaite) : fond anthracite, réseau en traits gris fins (plus clairs pour les grands axes), ville **en fil de fer** (volumes sombres translucides, contour des toits en trait clair à partir du zoom 15,6), noms de quartiers en capitales grises. Couleurs `NUIT` remplacées (mêmes clés, `axeCentre` retiré).
- **« Hailand Papier »** (nouvelle) : maquette blanche, lumière du matin (ambiante + soleil avec ombres portées), arêtes arrondies, ombrage au pied des murs.
- **Jour / nuit** : `carteDuMoment()` — Papier de 6 h 30 à 18 h 30 (heure de Conakry), Nuit sinon — pour le **suivi du client** et la **Console**. **Flotte reste toujours en Nuit** (application sombre, plus lisible en roulant).
- **Projecteur de navigation** (`projecteur(carte, position)`) : les rues à moins de 200 m du livreur sont éclairées, puis s'éteignent jusqu'à 600 m ; le reste du réseau baisse ; recalculé tous les ~8 m (le cercle glisse sans saut, sobre pour la batterie). Éteint en vue d'ensemble.
- **Flotte** : curseur **vert citron lumineux, debout** face à l'écran (ne se couche plus avec l'inclinaison ; remplace la flèche blanche du §98), caméra moins inclinée (52°) et zoom de suivi abaissé (`followZoom` : 17 à l'arrêt → 15,4 vite, 16,5 sans vitesse) pour voir le cercle de lumière ; une **bande de lumière** parcourt l'itinéraire toutes les 3 s (arrêtée si le téléphone demande moins d'animations).
- **Bâtiments en 3D** (`installerBatiments3d`, `poserBatiments3d`) : volume de verre coloré (retrait **ambre**, dépôt **vert citron**), **un trait lumineux par étage enregistré** (`buildings.floor_count`, 3,2 m par étage, au moins 4 m), arêtes verticales et toit lumineux, lueur au sol ; **étiquette flottante** (repère rond R/D, tige jusqu'au bâtiment, nom ou Hailand Code dans un cartouche sombre lisible de jour comme de nuit). Sans contour enregistré (niveau 1) : le repère habituel, pas de faux volume.
  - **Flotte** : retrait et dépôt de la mission (accueil et mission) en 3D avec étiquette, qui remplace alors le repère au sol.
  - **Suivi du client** : la boutique et le bâtiment du client en 3D ; flèche du livreur vert citron cerclée de noir (lisible sur le papier).
  - **Console (carte en direct)** : bâtiments de retrait, de dépôt et des boutiques en 3D ; le colis ou la boutique choisis portent leurs étiquettes (`batimentsCarte`, `apps/console/src/lib/carte.ts`).
  - **Adresse** (« Livraison » et « Mes adresses ») : **3ᵉ vue « Bâtiment 3D · n niveaux »** (`Batiment3DVue`) — carte Nuit, bâtiment en verre vert citron, caméra qui tourne lentement ; chargée seulement quand la vue est à l'écran. Ce n'est pas une photo à prendre : elle est construite à partir du contour enregistré.
- **Base** (`2027-01-09_batiments_3d.sql`, lectures seulement) : `fn_declaration_outline` renvoie aussi `niveaux` (membre ajouté au GeoJSON, ignoré par les autres lecteurs) — donc toutes les lectures de Flotte qui renvoient un contour l'ont ; `fn_mes_adresses` + colonne `contour` (fonction recréée) ; `fn_parcel_suivi` + `shop_contour`, `dest_contour` ; `fn_console_carte` + `contour` du retrait, du dépôt et des boutiques. Les applications fonctionnent avant comme après la migration (sans contour : pas de volume).
- Vérifié : tests ✅ (`supabase/tests/batiments-3d.test.ts` 4, `packages/ui/src/batiments3d.test.ts` 5, `carte.test.ts` +2, `nav.test.ts` mis à jour ; suite complète 716 ✅), `npm run lint` ✅, builds Flotte, HailandX, Console ✅ ; rendu réel des styles intégrés vérifié dans un navigateur (Nuit avec projecteur, Papier, ville). ✅ Migration appliquée le 2026-12-09 et vérifiée (4 fonctions à jour, droits conservés : `fn_mes_adresses` réservée aux comptes connectés ; 14 adresses ont déjà un bâtiment certifié avec contour). ⏳ À valider sur téléphone.
- Détail technique retenu : dans Mapbox GL 3, `line-z-offset` (traits en hauteur) et `fill-extrusion-edge-radius` sont des propriétés de **mise en page** (`layout`), pas de peinture.

## 108. Fiche du lieu : retrouver une adresse vérifiée, relevé du livreur après la remise, arrivée pré-remplie dans HailandMap (2026-12-09, plan validé par le fondateur) — ✅ code et tests ; ✅ migration `2027-01-10_lieu_releve.sql` appliquée en production le 2026-12-09 (accord du fondateur), vérifiée

**Demandes du fondateur (2026-12-09)** : (1) la Flotte doit retrouver exactement un emplacement déjà enregistré et vérifié, même si **ce n'est pas le même livreur** qui y retourne : il consulte les images liées à l'emplacement (vue du ciel, façade, bâtiment 3D) ; (2) les informations que le livreur demande au client (prévues au §46) remontent à HailandMap ; (3) le relevé se fait **après la remise, si le client le veut** ; (4) le livreur indique vite, par des **pastilles numérotées** sur chaque bâtiment, la fiche de chacun, et délimite la **cour** s'il y en a une — simple, adaptable à tous les cas, conforme au formulaire d'enregistrement ; (5) le formulaire d'enregistrement de HailandMap devient plus intelligent avec un meilleur flux. Prime du livreur : « on verra ». Aperçus (écrans) validés avant de coder.

**Modèle commun « fiche du lieu »** (`packages/kit/src/lieu.ts`, copie identique dans HailandMap `src/lib/lieu.ts`) : `genre` (bâtiment seul · cour · grand immeuble — la seule question qui décide du parcours), `cour` (anneau), `portail`, `couleur` (8 couleurs), `batiments` [n, point touché, contour repris de la carte ou absent, usage (habitation, commerce, mixte, bureau, autre), occupation (une famille · logements séparés), étages au-dessus du RDC, appartements par étage (+ exceptions par niveau), client (niveau et porte gauche/milieu/droite, vue de face)]. Fonctions : `erreursFiche`, `nettoyerFiche`, `courProposee` (enveloppe des bâtiments élargie de 4 m), `resumeBatiment`, `lignesLieu`, `nouveauBatiment` (« Comme le n° 1 »). 7 tests.

**1. Fiche de l'emplacement pour le livreur suivant** (`apps/flotte/src/components/FicheLieu.tsx`) : dans la mission (aperçu, étape « Livrer le client », et à l'arrivée), trois vues à faire défiler — **vue du ciel**, **photo de la façade** du relevé approuvé (ou la photo de l'entrée donnée par le client), **bâtiment 3D** (vue partagée `Batiment3DVue`, déplacée dans `@hailandx/ui`) — puis « ✓ Emplacement vérifié par Hailand · date », repère, couleur du portail, le lieu, le bâtiment du client, son étage et sa porte.

**2. Relevé du lieu après la remise** (`apps/flotte/src/components/ReleveLieu.tsx`) : à « Livraison terminée », si l'adresse n'est pas encore vérifiée (« à guider par appel », ou niveau 1-2 sans relevé approuvé), « Enregistrer ce lieu ? » s'ouvre (« Pas maintenant » possible, et le bouton reste sur l'écran de fin) : accord du client (phrase à lui dire) → type de lieu → **vue du ciel** (toucher chaque bâtiment : pastille numérotée, contour repris de la carte quand elle le connaît ; la **cour est proposée** autour et se retrace en touchant les coins ; le **portail** est à la position du livreur et se replace d'un toucher) → **une petite fiche par pastille** (usage, qui l'occupe, étages, appartements par étage, « le client habite ici » avec étage et porte ; « Comme le n° 1 ») → **l'entrée** (photo du portail à l'appareil photo, couleur, repère, nom Domicile/Travail/Autre) → récapitulatif et envoi. Sans réseau, l'envoi repart tout seul dès que le réseau revient (écran ouvert). Avant la remise, pour une adresse « appel », il ne reste que « Je suis à la porte du client » (le contrôle de proximité de la remise en a besoin).

**3. HailandMap** (Revue → Relevés Flotte) : la fiche du lieu s'affiche avec un **plan schématique à l'échelle** (cour en pointillé, bâtiments numérotés, portail) et une ligne par bâtiment (« contour repris de la carte » ou « à tracer », le client) ; « Certifier ce bâtiment » est **pré-rempli** depuis la fiche (type, étages, repère, contour du bâtiment du client). L'approbation reporte l'étage et la porte du client sur son adresse.

**Base** (`2027-01-10_lieu_releve.sql`, ajouts et remplacements de fonctions, aucune donnée modifiée) : `field_surveys.fiche` + contrôle `private.fiche_lieu_valide` (mêmes règles que `erreursFiche`) ; `fn_releve_lieu` (dans l'heure qui suit la remise, adresse pas encore vérifiée, portail à moins de 80 m du livreur ou de la porte corrigée) ; `fn_proof_writable` (photo « lieu-… » permise 1 h après la remise) ; `fn_proof_readable` (le livreur d'une mission en cours lit la photo du relevé approuvé de l'adresse où il livre, seulement pendant la mission) ; `fn_mission_detail` (+ `dropoff.lieu`) ; `fn_releves` (+ `fiche`, recréée) ; `fn_releve_accepter` (étage et porte du client reportés, sans écraser). `fn_releve_emplacement` reste pour les anciennes versions de Flotte.

**Vérifié** : `supabase/tests/lieu-releve.test.ts` (2 scénarios : photo après remise, fiche invalide, portail trop loin, approbation avec étage et porte, adresse déjà vérifiée, lecture de la photo par le livreur suivant pendant sa mission seulement), `lieu.test.ts` (7, dans les deux dépôts), `releve-livreur.test.ts` inchangé ✅, `npm run lint` ✅ (HailandX, HailandMap) ; écrans capturés sur les vrais composants (données fictives).

**Suite (étape 4 du plan)** : nouveau formulaire d'enregistrement de HailandMap sur le même parcours (toucher les bâtiments au lieu de les compter, fiches adaptatives, « Comme le n° 1 », options rares dans « Plus », contrôle final) et pré-remplissage complet d'une concession depuis la fiche.

## 109. Flotte : carte de jour ou de nuit à volonté, vue 3D hors navigation, atelier des bâtiments (2026-12-09, demande du fondateur) — ✅ code ; aucune migration

**Demande** : « passer en mode jour ou nuit quand je veux … voir le style papier », « un bouton pour voir en 3D pas que vue de dessus lorsqu'on est pas en mode navigation », puis travailler l'apparence d'**un** bâtiment OSM et d'**un** bâtiment enregistré Hailand dans un artefact avant de généraliser.

**Flotte** (`apps/flotte/src/components/FlotteMap.tsx`) : deux boutons ronds à gauche de la carte — soleil / lune (Papier ↔ Nuit, choix gardé dans `localStorage` `hx.flotte.carte`, nuit par défaut) et « 3D » / « 2D » (inclinaison 55°, rotation −20° ; masqué pendant la navigation, qui garde sa propre caméra). Le changement de style recharge le style en entier (`setStyle(…, {diff:false})`) puis remet itinéraire, zones, repères et bâtiments Hailand (compteur `tick`). ✅ vérifié en aperçu : nuit 2D, nuit 3D, papier 3D, itinéraire et bâtiment Hailand présents après bascule.

**Atelier des bâtiments** (artefact privé du fondateur) : vrai quartier de Madina (578 bâtiments OSM, 47 rues), un **témoin ville** (bâtiment OSM ~190 m²) et un **témoin Hailand** (bâtiment enregistré, verre, étages, halo, étiquette) ; curseurs par type et par mode (nuit / papier), départ = valeurs en service (`packages/ui` `carteNuit.ts`, `batiments3d.ts`). « Enregistrer pour Claude » garde les réglages ; ils seront ensuite appliqués à **tous** les bâtiments du même type dans les trois cartes (Flotte, HailandX, Console). ⚠️ à faire après réglage par le fondateur.

## 110. Designs des bâtiments au choix, appartement du client, chantier autour du livreur (2026-12-09, demandes et choix du fondateur) — ✅ code et tests ; aucune migration

**Demandes** : après l'« Atelier des bâtiments » (artefact), le fondateur veut **tous** les designs tels quels (« je les veux exactement tous tels quels »), au choix depuis Flotte ; des **traits verticaux** séparant les appartements de chaque étage ; voir **l'appartement du client** (ex. bâtiment A, 2ᵉ étage, appartement 2) ; et en navigation, le principe du design « Projecteur » autour du **livreur**, avec une apparition « sorte de construction » : au loin le bâtiment est aplati au sol, dans le périmètre son contour se trace puis il s'élève à sa hauteur ; en sortant, l'inverse.

**Designs** (`packages/ui/src/designs3d.ts`, valeurs de l'atelier, nuit et papier) — ville : Fil de fer, Maquette, Empreintes, Projecteur, Terre de Conakry ; Hailand : Verre, Blocs, Ossature, Monolithe. `styleCarte(mode, ville)` construit la carte (les couches de la ville gardent les identifiants `bati`, `bati-relief`, `bati-toit`) ; `HAILAND_NUIT` / `HAILAND_PAPIER` restent les cartes par défaut (Fil de fer la nuit, Maquette le jour) pour HailandX et la Console. Vignettes SVG `vignetteDesign`. Hauteur des bâtiments sans hauteur Mapbox : tirée de l'**identifiant** du bâtiment (5 à 18 m) — l'ancienne expression lisait une propriété absente, tout faisait 7 m (✅ constaté : les bâtiments de Mapbox Streets n'ont pas de propriété `id`, seulement l'identifiant d'objet).

**Bâtiments Hailand** (`batiments3d.ts`) : `decouper` découpe le contour en niveaux et en **appartements** (tranches parallèles à la façade d'entrée — la plus proche du portail relevé, sinon la plus longue — numérotées de gauche à droite vu de face, comme « porte de gauche / milieu / droite ») ; cloisons verticales (poteaux fins aux façades) et traits sur chaque plancher ; l'appartement du client s'allume (orange, citron pour Blocs) et « respire » (sauf « moins d'animations ») ; l'étiquette se pose sur son appartement avec « 2ᵉ étage · appart 2 ». Données (Flotte, mission) : fiche du lieu approuvée (§108 : étages, appartements par niveau, étage et porte du client, portail), sinon l'étage donné par le client (étage entier allumé). ⚠️ Les appartements sont des parts égales le long de la façade (représentation, pas le plan réel). ⚠️ Au-delà de 3 appartements par étage, « gauche / milieu / droite » ne suffit pas : il faudra un numéro d'appartement dans le relevé (contrôle `private.fiche_lieu_valide` à étendre — migration, accord du fondateur requis). HailandX (suivi du client) n'affiche pas encore l'appartement : sa fonction de suivi ne renvoie ni étage ni porte (💡 à ajouter).

**Flotte** (`FlotteMap.tsx`) : bouton « Design des bâtiments » (icône immeubles, sous jour / nuit) → panneau avec les vignettes, « La ville » et « Bâtiments Hailand » ; choix gardé sur le téléphone (`hx.flotte.designs`), style rechargé en entier. En vue d'ensemble, le design « Projecteur » éclaire l'arrêt en cours.

**Chantier de navigation** (`chantier.ts`) : chaque bâtiment de la ville porte un état Mapbox (`feature-state` `k` = volume, `c` = contour). Dans un rayon de **90 m** autour de la caméra (qui suit le livreur), le contour se trace au sol (≈ 1 s) puis le volume **monte lentement** (≈ 2,6 s, chaque bâtiment avec un léger décalage de 0 à 0,7 s pour que les voisins ne montent pas d'un bloc) ; en sortant, le volume redescend (≈ 1,8 s) puis le contour s'efface (au-delà de 150 m). Réglages du fondateur après la 1ʳᵉ vidéo (« trop rapide et instantané », « réduis un peu le rayon ») : d'abord 120 m, 0,4 s et 0,9 s. ✅ Mesuré dans le navigateur de test (rendu logiciel) : 12,6 images/s contre 14,2 sans chantier, alors qu'une expression de distance recalculée à chaque pas faisait tomber à 6 images/s (toutes les tuiles recalculées) — abandonnée. ✅ Constaté : Mapbox ignore l'état d'un bâtiment mêlé au zoom dans une même expression ; en chantier, pas de montée au zoom.

**Vérifié** : `packages/ui/src/designs3d.test.ts` (designs, couches, chantier sans distance ni zoom, découpe en appartements, porte → appartement) ; aperçus sur la vraie carte Flotte : 4 designs Hailand avec l'appartement du client (nuit et papier), chantier en roulant (Fil de fer la nuit, Maquette le jour, Terre), panneau de choix. ⚠️ À tester sur un vrai téléphone (fluidité, lisibilité du rayon de 120 m).

### 110.1 Suites (2026-12-09, « complète par les suites ») — ✅ code et tests ; ✅ migration `2027-01-11_appartement.sql` appliquée en production, vérifiée

- **Même règle que HailandMap** : ✅ constaté dans HailandMap (`src/registration/floorDoors.ts`) — les portes sont numérotées selon la **Règle d'Or HailandCode**, de **droite à gauche** face au palier (RDC : 001, 002… ; 2ᵉ étage : 201, 202…). Les appartements des bâtiments 3D suivent désormais cette règle (l'appartement 1 est le plus à droite vu de face ; la première version les numérotait de gauche à droite) et l'étiquette dit « 2ᵉ étage · porte 202 ».
- **Relevé (Flotte)** : quand l'étage du client compte **plus de 3 appartements**, le livreur touche le numéro de sa porte (201 … 206) au lieu de « gauche / milieu / droite » ; la fiche porte `client.appt` (rang) et le côté le plus proche (pour les lecteurs qui ne connaissent que le côté). Modèle `packages/kit/src/lieu.ts` (`appartsAuNiveau`, `numeroPorte`, `porteDeAppt`, contrôle dans `erreursFiche`), copie identique dans HailandMap.
- **Base** : `private.fiche_lieu_valide` accepte `client.appt` (entier, 1 → appartements de son étage) ; `fn_releve_accepter` reporte le numéro de porte (`204`) sur l'adresse ; `fn_parcel_suivi` renvoie `dest_floor`, `dest_door`, `dest_fiche` (fiche approuvée, sans photo). Vérifié en production : 0 fiche existante invalide, rang accepté / refusé comme prévu, droits inchangés.
- **HailandX (suivi)** : le bâtiment de l'acheteur montre son appartement allumé (`logementsDepuisFiche`, règle commune avec Flotte : fiche approuvée, sinon étage et porte de l'adresse — un numéro « 202 » donne la 2ᵉ porte de son étage) ; le style des bâtiments suit le jour / la nuit.
- **Vérifié** : tests kit (rang, numéro de porte, côté), ui (Règle d'Or), base (`lieu-releve.test.ts` : forme du rang, suivi de l'acheteur sans la photo). ⚠️ Toujours à faire : mise en ligne (Vercel), test sur téléphone.

## 111. Flotte : la photo n'est plus perdue (2026-12-09, signalé par le fondateur) — ✅ code ; aucune migration

**Constat du fondateur** : « lors de la prise de photo du colis au dépôt, la page se recharge et la photo est perdue à chaque fois ».

**Cause** (⚠️ déduite, pas reproduite sur son téléphone) : les photos passaient par `<input type="file" capture>`, qui ouvre l'**application d'appareil photo** du téléphone. Flotte passe alors en arrière-plan et Android ferme souvent la page pour libérer de la mémoire (la carte 3D en prend beaucoup) ; au retour, la page se recharge : la photo, et les étapes déjà faites (produit vérifié, code, espèces), sont perdues.

**Correction** :
- `components/CameraPhoto.tsx` : **appareil photo intégré** (caméra arrière dans la page, déclencheur, image ≤ 1 600 px) — Flotte ne passe plus en arrière-plan. Repli « Appareil du téléphone » si la caméra est refusée ou indisponible. Utilisé pour les 4 photos de Flotte : remise au client, incident (colis refusé ou abîmé), relevé du lieu (portail), retour produit.
- `lib/memoPhoto.ts` : la photo de remise et les étapes faites sont **gardées sur le téléphone** (IndexedDB, clé `remise:<colis>`, 6 h au plus, lecture et écriture en une transaction) et reviennent si la page se recharge malgré tout ; effacées dès la remise confirmée.

**Vérifié** : navigateur de test avec caméra simulée — photo prise dans la page, puis page rechargée : photo (même taille) et code reviennent ; typage vert. ⚠️ À confirmer sur le téléphone du fondateur (Android : première ouverture = autorisation de la caméra à accepter).

## 112. Console : règlement de chaque mission (2026-12-13, demande du fondateur) — ✅ code et tests ; aucune migration

**Demande** : « le paiement, même par Chap Chap Pay, se fait manuellement : y a-t-il dans la Console le suivi exact pour chaque mission — part du livreur, part du vendeur, part de Hailand, commissions — que je peux voir réglé ou pas ? Pareil pour les espèces. »

**Avant** : ✅ constaté — la fiche colis ne montrait que les totaux (articles, livraison, espèces) ; Argent → Position et À payer montraient des **soldes par personne**, jamais la répartition d'une mission ni si elle est réglée.

**Maintenant** :
- **Argent → Par mission** (`apps/console/src/app/argent/missions`) : une ligne par colis remis — boutique, livreur, moyen de paiement (Espèces, Chap Chap Pay, Djomy, Orange Money…), ce que le client a payé, puis **vendeur**, **livreur** (« gardé sur les espèces » quand il s'est payé à la remise), **Hailand** (commission + marge de livraison) et **espèces à reverser** par le livreur — chaque part avec son état (Réglé, En partie + reste, À régler) et l'état de la mission. Filtres À régler / Réglées / Toutes, recherche, totaux en tête (espèces à reverser, à verser aux vendeurs, aux livreurs, part de Hailand reçue et attendue). Cartes sur téléphone.
- **Fiche colis** : bloc « Règlement » avec les mêmes parts.
- **Calcul** (`packages/commerce/src/reglements.ts`, testé) : les parts viennent du grand livre écrit à la remise ; les règlements sont écrits par personne (versement à une boutique ou un livreur via À payer, espèces reçues d'un livreur via Livreurs → Espèces) et répartis sur ses missions **de la plus ancienne à la plus récente** ; un solde d'ouverture passe avant. Pour les espèces, la part de Hailand est reçue au prorata de ce que le livreur a reversé ; en ligne, dès le paiement.
- ⚠️ **Limite** : un paiement fait directement (Chap Chap Pay, main propre) **sans l'enregistrer dans la Console** n'est pas connu et reste « à régler ». ✅ Constaté le 2026-12-13 : aucun versement ni aucune remise d'espèces n'est encore enregistré — les 2 missions remises montrent 31 850 GNF d'espèces à reverser et 25 760 GNF à verser à la boutique.
- Lecture seule (grand livre, colis, paiements lus par l'équipe) ; tout le grand livre est lu à chaque ouverture : 💡 à passer dans une fonction de la base quand le volume grandira.

**Vérifié** : `reglements.test.ts` (espèces non reversées, reversement partiel la plus ancienne d'abord, paiement en ligne, solde d'ouverture) ; aperçu avec les écritures réelles de production (ordinateur et téléphone), et avec un reversement simulé de 15 000 GNF.

## 113. Chap Chap Pay : vérification automatique des encaissements (2026-12-13, demande du fondateur) — ✅ code et tests ; aucune migration

**Contexte** : le fondateur a fourni la documentation API de Chap Chap Pay (`swagger-filtered.json`) en demandant d'automatiser les règlements. ✅ Lu : le **règlement** (`POST /payout/{code}/request`) verse toujours sur *le compte enregistré sur le portail* (celui de Hailand) — il vide notre solde, il ne paie pas un tiers ; l'**API PUSH** (envoi vers Orange Money, MTN, PayCard… : ce qu'il faut pour payer vendeurs et livreurs) existe (`can_do_push` des agents API) mais **n'est pas dans ce fichier**. Versements automatiques : **en attente** de Chap Chap Pay (activation PUSH, documentation, frais, plafonds ; message proposé au fondateur) ou de Djomy (`POST /v1/payout-orders`, frais et format des bénéficiaires manquants). Les espèces des livreurs ne s'automatisent pas.

**Fait — vérification automatique des encaissements** :
- `apps/hailandx/src/lib/rapprochementCcp.ts` (testé) : chaque opération du compte (`GET /account/transaction`, toutes les pages) rapprochée du paiement HailandX par sa référence de commande. Constats : **conforme** ; **reçu, pas enregistré** (argent reçu, commande non payée chez nous — notification perdue ?) ; **montant différent** ; **annulé chez Chap Chap Pay** mais payé chez nous ; **payé chez nous, absent chez Chap Chap Pay** (sur la période lue seulement, hors paiements de test) ; **opération inconnue**. Totaux : reçu, frais prélevés, net, attendu chez nous. Les autres opérations (règlements vers le compte de Hailand) sont comptées à part.
- Route `POST /api/paiement/rapprochement` (HailandX, seul serveur à détenir les clés) : réservée à l'équipe (`is_admin`) ; enregistre les **frais réels** de chaque paiement bien rapproché (`fn_pay_provider_fee` existante : le grand livre est ajusté par la base, `frais_paiement_ajustement`) ; ne confirme, n'annule ni ne rembourse rien.
- Console → Argent → **Rapprochements** : panneau « Chap Chap Pay · vérification automatique » lancé **à l'ouverture de la page** (et « Vérifier maintenant ») — verdict, totaux, écarts avec ce qu'ils veulent dire, « Tous » pour voir aussi les conformes.
- ⚠️ Non essayé contre le vrai compte (clés sur Vercel seulement) : le numéro de page (`?page=`) n'est pas documenté ; la route s'arrête d'elle-même si le fournisseur ne l'avance pas (30 pages au plus). À vérifier à la première ouverture après la mise en ligne.
- 💡 Ensuite : une vérification quotidienne sans ouvrir la Console (tâche planifiée Vercel, qui demande une variable `CRON_SECRET` à ajouter par le fondateur) avec alerte à l'équipe en cas d'écart.

**Vérifié** : `rapprochementCcp.test.ts` (4) ; typage vert ; aperçu du panneau (ordinateur, téléphone) avec un rapport simulé.

## 114. Flotte : navigation fluide et vue immersive (2026-12-13, demande du fondateur) — ✅ code ; aucune migration

**Demande** : « ça laguait un peu » en navigation ; « vraiment près du sol comme quand on est dans un véhicule », sans exclure la vue éloignée.

**Causes du ralentissement (constatées)** :
- l'éclairage des routes autour du livreur était une expression de distance réécrite environ tous les 8 m → Mapbox recalculait toutes les tuiles ;
- les **ombres portées** (mode papier) restaient actives en navigation, très coûteuses ;
- l'effet chantier relisait les bâtiments de la carte (`querySourceFeatures`) toutes les 250 ms ;
- animations secondaires trop fréquentes (respiration des bâtiments, lueur de l'itinéraire).

**Fait** :
- `packages/ui/src/carteNuit.ts` : `ambianceNavigation()` — en navigation, brouillard GPU (`setFog`, fondu des lointains sans recalcul), ombres coupées (`setLights`, rétablies à la sortie), plus d'expression de distance sur les routes ; `oublierAmbiance()` au changement de design.
- `packages/ui/src/chantier.ts` : centres des bâtiments mis en cache, relecture seulement quand de nouvelles tuiles arrivent (`sourcedata`) et au plus toutes les 500 ms ; bâtiments lointains jamais touchés ignorés ; entrées au repos retirées de la boucle.
- `packages/ui/src/batiments3d.ts` : respiration à ~10 images/s. `FlotteMap.tsx` : lueur de l'itinéraire toutes les 90 ms (au lieu de 50).
- **Vue immersive** (par défaut) : inclinaison 76°, zoom +2 (borné 17,6–19,3), livreur plus bas à l'écran — les bâtiments proches montent et descendent autour de lui. **Vue éloignée** : l'ancienne (52°). Bouton dans la colonne de gauche pendant le suivi ; choix gardé sur le téléphone (`hx.flotte.camera`).

**Vérifié** (navigateur logiciel, valeurs relatives) : Fil/nuit 14,5 → 17,4 images/s, 9 → 0 saccades ; Maquette/papier 7 → 13,4 images/s, 55 → 0 saccades. Typage et tests verts. ⚠️ À confirmer sur téléphone par le fondateur.

## 115. HailandShop : catalogue China Mall en achat pour le compte du client (2026-12-14, demande du fondateur) — ✅ données en base ; ⏳ activation après déploiement

**Modèle** : le client commande sur HailandX, la Flotte achète l'article au magasin puis le livre (achat pour le compte du client, sans stock). Décision du fondateur : **prix du rayon + 15 %** (arrondi au millier supérieur), livraison facturée à part comme d'habitude ; **mode discret** (le magasin n'est pas nommé, les étiquettes de prix sont floutées sur les photos).

**Fait** :
- 205 photos du Drive du fondateur lues ; 61 produits retenus (photos nettes, produit identifiable). Les photos floues ou sans produit net sont écartées.
- Photos : recadrées sur le produit, étiquettes jaunes floutées automatiquement, **sans détourage sur fond blanc** (refusé par le fondateur : « ça devient moche »). Hébergées dans `apps/hailandx/public/catalogue/hailandshop/` et servies par `https://hailandx-hdxk.vercel.app/catalogue/hailandshop/…` (`mediaUrl` rend une adresse `https://` telle quelle).
- Images officielles du web : seulement si elles correspondent **exactement** au produit (sinon le client recevrait autre chose que la photo). Une seule trouvée : M&G Micro Fineliner ASPT7971. FINDER, marque de la moitié des produits, n'a pas d'images officielles référencées en ligne.
- Base (HailandShop, 61 lignes chacune) : `catalog_products` (slug `hs-…`, description, `attributes` selon la fiche type de la catégorie, points forts), `offers` (« Le mot du vendeur » : disponibilité confirmée à la commande, remboursement si l'article manque ; **`active = false`**), `offer_variants` (stock 10). Rayons créés : Papeterie, Sport, Sécurité et protection, Outillage et bricolage (+ Maison existant).
- 35 offres ont leur prix (rayon + 15 %) ; 26 sont à **1 GNF** : prix à fixer par le fondateur dans HailandX Vendeur avant de les activer.

**Reste** : après déploiement de la PR, activer les 35 offres prix fixés (`update offers set active = true where price_gnf > 1 and product_id in (select id from catalog_products where slug like 'hs-%')`) ; le fondateur fixe les 26 autres prix.

## 116. Test complet du parcours client : résultats (2026-12-14, feu vert du fondateur) — ✅ corrections ; 💡 propositions

**Méthode (constaté).** HailandX lancé en local, téléphone 360 × 740. La vraie base est lue avec la clé publique ; **aucune écriture** : code SMS, connexion, création d'adresse, commande et annulation interceptés et simulés. Les écrans de suivi (attente vendeur, préparé, en route avec carte, remis, annulé, liste, reçu, annulation, signalement) sont rendus avec des données factices. Non couvert : SMS réels, Orange Money réel, scan du QR à la caméra, réseau faible réel (à faire sur le terrain, test P0).

**Parcours qui marchent bien.** Fiche produit (photos, caractéristiques, points forts, garantie, quartier de la boutique) ; panier ; numéro puis code SMS (mauvais code refusé avec un message clair, renvoi après 30 s, mise en garde « ne donnez jamais ce code ») ; livraison par « Ma position » ou « Un quartier » ; paiement avec récapitulatif et garanties ; animation « Commande lancée » ; suivi en 4 étapes avec code de remise, carte du livreur et heure d'arrivée ; annulation gratuite avant le départ du livreur, frais expliqués après ; reçu imprimable ; avis après la remise.

**Erreurs corrigées.**
1. **Impasse de paiement** : le paiement en ligne est encore en mode `chapchappay_test` en production (✅ constaté dans `settings.payment_mode`), donc seul « En espèces » est proposé aux clients, plafonné à 1 000 000 GNF pour une première commande. Au-delà (ex. téléphone à 1 290 000 GNF), le bouton « Lancer la commande » restait actif et l'erreur demandait de payer en ligne… « Bientôt disponible ». Désormais : bouton désactivé, explication, « Écrire à Hailand sur WhatsApp » (message prérempli avec le montant) et « Modifier mon panier » (`commande/paiement/page.tsx`).
2. **« À payer au livreur » après la remise** : affiche « Payé au livreur » quand tous les colis sont remis ou annulés (`commandes/[id]/page.tsx`).
3. **Hors zone** : la barre du bas affichait quand même un prix de livraison et le message « Livraison indisponible » restait caché sous elle ; désormais « Pas encore de livraison à {commune} » au-dessus du bouton et « — » au lieu du prix (`commande/page.tsx`).
4. **« Commande introuvable »** : page presque vide ; désormais une explication, « Mes commandes » et « Besoin d'aide ? ».

**Décision du fondateur (bloquant).** Tant que `payment_mode` reste en test, **aucune première commande au-delà de 1 000 000 GNF n'est possible** (beaucoup de produits de HailandShop). Choix : passer Chap Chap Pay en réel (§113, rapprochement prêt), ou relever le plafond des espèces (`settings.especes_premiere_max_gnf`).

**Gênes pour le client (💡 proposées, non codées).**
- Sur un petit écran (360 × 740), le **prix n'est pas visible sans faire défiler** : il est sous la photo, caché par la barre « Ajouter / Commander ». Proposition : rappeler le prix dans cette barre.
- **Panier vide** : seul bouton « Mes commandes » ; proposer « Retour à la boutique » (dernière boutique visitée).
- **Boutique sans avis** : « ★ 0,0 · 0 avis vérifiés » fait peur ; n'afficher que « Nouveau vendeur » tant qu'il n'y a pas d'avis.
- **Accueil** : un client arrivé sans lien ne voit que le discours aux vendeurs (choix du §49, à revoir quand le catalogue grandit).
- **Récapitulatif du paiement** : nom du produit coupé (« Realme C… ») et prix sur trois lignes à 360 px.

**Besoins nouveaux (💡 classés par utilité, à valider).** 1. « Commander à nouveau » en un geste après la remise. 2. Être prévenu quand le livreur est tout proche. 3. Partager le suivi avec la personne qui reçoit. 4. Pour l'achat pour le compte du client (§115) : prévenir le client tout de suite si l'article manque au magasin, avec un produit de remplacement proposé.

## 117. Chantier de navigation : bâtiments restés à plat pendant le trajet (2026-12-14, signalé par le fondateur) — ✅ corrigé

**Signalé** : « un souci avec l'extrusion des bâtiments lors de la navigation ».

**Cause (✅ constatée et reproduite par un test)** : au §114, la relecture des bâtiments (quand de nouvelles tuiles arrivent) et le calcul du cercle (toutes les 300 ms) partageaient la même horloge `dernierScan`. La relecture exigeait 500 ms depuis ce moment, que le calcul du cercle remettait à zéro toutes les 300 ms : **elle ne se faisait qu'une fois, au démarrage**. Les bâtiments déjà chargés s'élevaient ; dès que le livreur entrait dans un nouveau quartier, plus aucun bâtiment ne s'élevait. Second défaut : les bâtiments à moins de 550 m recevaient un état inutile toutes les 300 ms.

**Corrigé** (`packages/ui/src/chantier.ts`) : horloge séparée `dernierLu` pour la relecture ; seuls les bâtiments dans le cercle (ou en train de redescendre) reçoivent un état.

**Vérifié** : `chantier.test.ts` (carte factice, temps simulé) — un bâtiment d'une tuile chargée en route s'élève, l'ancien redescend, un bâtiment hors du cercle n'est pas touché ; les deux tests échouaient avant le correctif. ⚠️ À confirmer en navigation réelle par le fondateur après déploiement.

## 118. Sécurité des comptes : fin du passage de session par adresse (2026-12-14, signalé par le fondateur) — ✅ applications ; ✅ base coupée

**Constats du fondateur.** (1) En ouvrant sur son téléphone un lien de suivi reçu d'un client, il s'est retrouvé **dans le compte du client**. (2) Dans HailandX Vendeur, en passant par le panier, il s'est retrouvé **dans un autre compte**.

**Cause (✅ constaté dans le code).** Le « passage de session » du §31 : un lien vers une autre application Hailand (`LienHailand`, passerelles NavigationX) portait `?passage=CODE`. Ce code (usage unique, 2 min) valait **clé du compte** : quiconque ouvrait l'adresse le premier, sur n'importe quel appareil, était connecté au compte de celui qui l'avait créée (cas 1, adresse copiée ou partagée avant d'être nettoyée). À l'arrivée, `recevoirPassage` **déconnectait sans prévenir** la session déjà ouverte pour la remplacer (cas 2 : Vendeur → page boutique/panier de HailandX ouverte avec le compte de l'autre application). Usage réel en base (✅ lecture seule) : 24 codes créés, 18 échangés.

**Vérifié sain (✅ lecture seule).** Un lien `/commandes/<id>` seul ne donne rien : RLS de `orders` (acheteur, équipe, partie de la commande), `parcels`, `payments`, `notifications` réservés aux personnes concernées. Connexion par SMS (`ConnexionCode`), crochet `/api/auth/sms` signé, connexion fondateur (§94) : inchangés.

**Correction.**
- `packages/kit/src/passage.ts` (et `src/lib/compteHailand.ts` de NavigationX) : `adresseAvecSession` renvoie **toujours l'adresse simple** (aucun code créé) ; `recevoirPassage` **retire** un ancien `?passage=` de l'adresse et **l'ignore** — aucun échange, aucune déconnexion, la session en place est gardée.
- Règle désormais : **aucune session ne voyage dans une adresse, aucune session n'est remplacée sans action de la personne.** Passer d'une application à l'autre demande le numéro + code SMS (même compte partout ; HailandX garde la session 6 mois).
- Tests : `passage.test.ts` (kit) et `compteHailand.test.ts` (NavigationX) vérifient « adresse inchangée, aucun code » et « ancien code retiré, ni appel, ni déconnexion, ni connexion ».
- Côté serveur, **appliqué le 2026-12-14 avec l'accord du fondateur** (« Coupe le passage ») — vérifié : 0 code non utilisé, `fn_passage_consommer` renvoie vide, `fn_passage_creer` refuse, la fonction répond 410 : migration `supabase/migrations/2026-12-14_passage_desactive.sql` (`fn_passage_creer` refuse, `fn_passage_consommer` renvoie toujours vide, codes non utilisés effacés) et fonction `passage` qui répond 410. Utile contre les anciennes versions restées en cache sur les téléphones.

## 119. Fiche produit, formulaire vendeur et connexion Vendeur (2026-12-15, demande du fondateur, maquette validée) — ✅

**Demande.** « Fiche produit désordonnée, ce mot « En bref »… le client doit voir directement et par ordre ce qu'il doit voir ; la description et le reste ne doivent pas être obligatoires. » Maquette proposée puis validée, **sauf la connexion client : le fondateur garde l'ancienne page, avec son animation**.

**Fiche produit (`apps/hailandx/src/app/p/[slug]/page.tsx`).** Ordre de lecture : photo → marque, nom, **prix** (prix barré et remise) → une ligne d'état (« En stock · plus que 3 · Neuf ») au lieu de 4 pastilles → **un seul bloc « Livraison et garanties »** (quand et combien ; « Vous vérifiez avant de payer » ; retour possible N h), qui remplace les cases Paiement protégé / Équipe vérifiée / Garantie / Livraison (`Rassurance.tsx` supprimé) → « À propos de ce produit » (description + points forts) → **« Détails »**, un seul tableau (« En bref » répétait les mêmes lignes : supprimé ; la marque, déjà au-dessus du nom, n'y est plus) → « Le mot du vendeur » → **carte de la boutique** (nom, « Boutique certifiée Hailand », quartier, note **avec le nombre d'avis, seulement s'il y en a**, « Voir toute la boutique ») → souvent achetés ensemble → « Aussi chez … ». Toute rubrique vide est cachée. **Barre d'achat** (`BuyBar.tsx`) : le prix et la variante choisie restent affichés ; les pastilles de variante n'apparaissent que s'il y a vraiment un choix (2 variantes ou plus).

**Formulaire produit (`apps/vendeur/src/components/ProductEditor.tsx`).** Les champs de la catégorie (type de produit, contenance, etc.) ne bloquent plus la publication : bloc « Aidez le client à choisir · Facultatif », mention « obligatoire » retirée, bouton toujours « Publier le produit ». Restent exigés : nom, prix (500 GNF au moins), variantes nommées ; une publication sans photo demande toujours confirmation. `required` dans `fiche.ts` signifie désormais « montré en premier » (`missingRequired` n'est plus utilisé par l'éditeur). La base n'imposait rien : aucune migration.

**Connexion Vendeur (`apps/vendeur/src/app/connexion/page.tsx`).** Bandeau sombre (logo, « Votre boutique, dans votre poche »), puis « Votre numéro », le bouton **juste sous le champ** (le clavier ne le cache plus), la phrase « Nouveau ? Le même numéro crée votre compte, puis votre boutique », et en bas « Besoin d'aide ? Écrire à Hailand » (WhatsApp, si `NEXT_PUBLIC_SUPPORT_WHATSAPP` est réglé). Le kit reçoit deux options facultatives, `entete` et `pied` (`ConnexionCode`, `PhoneLogin`) : sans elles, rien ne change — **HailandX (clients), Flotte et Console gardent leur page**. Une personne qui se déconnecte de HailandX retrouve la même page de connexion qu'avant.

Vérifié : `npm run lint`, 746 tests ; captures locales de la fiche (produit HailandShop) et de la connexion Vendeur.

## 120. Niveaux d'adresse et photo de la façade (2026-12-16, demande du fondateur, maquette validée) — ✅ code et tests ; ✅ migration appliquée (2026-12-19)

**Demande.** Le client doit voir où en est son adresse, par niveaux ; la photo de façade prise par le livreur (avec l'accord du client) doit apparaître automatiquement dans « Mes adresses » ; à défaut, le client la prend lui-même, à partir du niveau 2 (bâtiment identifié), pour que le livreur trouve la maison sans appeler. Maquette : https://claude.ai/artifact/FSm81SKvGS4CxmxVgkrtfq (5 écrans).

**« Mes adresses »** (`apps/hailandx/src/components/NiveauAdresse.tsx`, `AdresseCarte.tsx`, `compte/adresses/page.tsx`, `lib/mesAdresses.ts`) : sous l'adresse, la jauge **Point GPS → Bâtiment trouvé → Certifiée** (« N sur 3 ») et une phrase qui dit où en est l'adresse et ce qui la fait monter. Niveau 1 : « la photo de votre façade se débloque au niveau 2 ». Niveau 2 sans photo : encadré « Ajoutez la photo de votre façade » → écran de prise de vue (cadre, 3 conseils : depuis la rue, de jour avec le portail, sans personne devant ; « Reprendre » / « Utiliser cette photo » ; qui la voit). Avec une photo : elle passe **en premier** dans le carrousel, avec qui l'a prise (« prise par le livreur le … » / « votre photo ») et « En vérification » tant qu'elle n'est pas vérifiée ; boutons « Remplacer la photo » et, pour une photo du livreur, « Ce n'est pas chez moi ». Niveau 3 : badge « Certifiée », « Mettre à jour la photo ».

**Flotte** (`FicheLieu.tsx`) : sans relevé approuvé ni photo d'entrée, la fiche du lieu montre la **photo du client** (« Façade · photo du client »), lisible seulement pendant la mission.

**Base** (`supabase/migrations/2027-01-12_facade_client.sql`, ✅ appliquée en production le 2026-12-16 avec l'accord du fondateur ; vérifié : table, sécurité au niveau des lignes, aucun accès direct, 4 fonctions, `fn_mes_adresses` et stockage à jour) : table `facades_client` (photos des clients et signalements, statut `a_verifier` / `acceptee` / `rejetee` / `remplacee`) ; `fn_facade_client_ajouter` (adresse du client, niveau ≥ 2, chemin `<client>/facade/<adresse>/…`, l'ancienne photo en attente est remplacée, équipe prévenue) ; `fn_facade_client_signaler` (la photo du livreur n'est plus montrée au client, équipe prévenue) ; `fn_facade_client_decider` (équipe ou agent) ; `fn_facade_client_mission` (le livreur de la mission en cours) ; `fn_proof_writable` / `fn_proof_readable` élargies au dossier `facade` ; `fn_mes_adresses` renvoie la photo **la plus récente**, du livreur (relevé « à vérifier » ou approuvé, sauf signalée) ou du client, avec `facade_source`, `facade_statut`, `facade_date`. Scripts de remise à zéro des comptes : `facades_client` sauvegardée et vidée avec le reste.

**Vérifié** : `supabase/tests/facade-client.test.ts` (5 scénarios : niveau 1 refusé, chemin ou adresse d'un autre refusés, stockage, ajout et remplacement, lecture par le livreur de la mission seulement, vérification par l'équipe, photo du livreur visible puis signalée), 751 tests, `npm run lint` ; captures locales (données simulées) des niveaux 1, 2, 2 avec photo du livreur et de l'écran de prise de vue.

**Suite** : vérification des photos des clients dans HailandMap (Revue) ou la Console — la fonction `fn_facade_client_decider` existe, l'écran reste à faire.

## 121. Paiement en espèces jamais bloquant (2026-12-16, demande du fondateur) — ✅ appliqué en production

**Constat (✅ base, lecture seule).** Le fondateur n'arrivait pas à payer en espèces : sa commande de **3 512 500 GNF** (16 décembre) dépassait le **plafond de 1 000 000 GNF** d'une première commande (§95) ; l'option « En espèces » était grisée et la page passait d'office sur Orange Money.

**Décision du fondateur** : « ça doit jamais être bloquant ».

**Correction** (`supabase/migrations/2027-01-13_especes_jamais_bloquant.sql`, remplacement de `private.client_historique`, ✅ appliquée le 2026-12-16 et vérifiée : 16 comptes sur 16 peuvent payer en espèces, aucun plafond) :
- plus de **plafond** de première commande ;
- plus de **coupure automatique** après 2 colis refusés ou absents, ni après 2 litiges perdus en 90 jours : la raison reste donnée à titre d'information et le client apparaît **« à surveiller »** dans la Console (l'équipe l'appelle à la confirmation) ;
- reste possible : une **coupure décidée par l'équipe** pour un client précis (Console, motif obligatoire au journal), parce que c'est une décision humaine explicite.

Aucun changement d'écran nécessaire : HailandX lit l'état des espèces à chaque paiement (`fn_especes_etat`), l'effet est immédiat. Les réglages `especes_premiere_max_gnf`, `especes_seuil_incidents`, `especes_seuil_litiges` ne bloquent plus rien (les deux derniers servent encore au signal « à surveiller »).

**Vérifié** : `supabase/tests/antiFraude.test.ts` mis à jour (première commande au-delà de l'ancien plafond acceptée ; litiges et refus signalés sans couper ; coupure manuelle de l'équipe toujours effective), 751 tests.

## 122. Adresse de la boutique comme celle du client (2026-12-16, demande du fondateur) — ✅ code et tests ; ✅ migration appliquée (2026-12-16)

**Demande.** « Le vendeur ne voit pas en détail ses adresses comme le client » : même principe — vue du ciel, façade, bâtiment 3D ; il ajoute la photo de sa façade s'il n'y en a pas ; **le livreur photographie la façade de la boutique, car là il agit en tant qu'agent Hailand**.

**HailandX Vendeur → Réglages → Adresse** (`apps/vendeur/src/app/reglages/page.tsx`, `lib/adresseBoutique.ts`) : la même carte que « Mes adresses » du client — façade en premier (avec qui l'a prise : « votre photo », « prise par le livreur le … », ou « Entrée · photo du repérage »), vue du ciel, bâtiment 3D, quartier, Hailand Code — puis la jauge **Point GPS → Bâtiment trouvé → Certifiée** avec des phrases propres à la boutique (« la vente s'ouvre au niveau 3 »), « Ajoutez la photo de votre façade » / « Remplacer la photo » (titulaire de l'adresse seulement) et « Ce n'est pas chez moi » sur une photo de livreur. « Changer » et « Vous déménagez ? » restent.

**Composants partagés** : `AdresseCarte`, `AdresseLigne`, `NiveauAdresse` (et l'écran de prise de vue) déplacés dans `packages/kit` (`AdresseCarte.tsx`, `NiveauAdresse.tsx`), avec `pour: 'client' | 'boutique'` ; HailandX les réexporte sans changement visible.

**Flotte** (`components/FacadeBoutique.tsx`, `FicheLieu.tsx`, mission) : au retrait, la **fiche de la boutique** (façade la plus récente du vendeur ou d'un livreur, sinon la photo de l'entrée du repérage ; vue du ciel ; 3D) et le bouton **« Photographier la façade de la boutique »** (« Mettre à jour… » s'il y en a déjà une), dossier `<livreur>/<colis>/boutique-…`.

**Base** (`supabase/migrations/2027-01-14_facade_boutique.sql`, ✅ appliquée en production le 2026-12-16 avec l'accord du fondateur ; vérifié : 4 fonctions, stockage élargi, fermé aux visiteurs ; aucune table nouvelle) : `private.facade_boutique` (photo la plus récente, non rejetée ni signalée) ; `fn_adresse_boutique` (membres de la boutique) ; `fn_facade_boutique_livreur` (livreur du colis accepté ou retiré) ; `fn_facade_boutique_mission` ; `fn_facade_client_signaler` élargie aux photos d'autrui rangées dans `facades_client` ; `fn_proof_writable` (+ `boutique-…` au retrait) et `fn_proof_readable` (photos de façade : agents, membres de la boutique, livreur d'un colis de la boutique en cours).

**Vérifié** : `supabase/tests/facade-boutique.test.ts` (4 scénarios : lecture réservée aux membres, photo du repérage à défaut, photo du vendeur, photo du livreur au retrait et lecture par le vendeur et le livreur en mission seulement, signalement), 755 tests, `npm run lint`. Pas de capture de l'écran Réglages (il faut une vraie boutique connectée) : la carte est celle des clients, déjà vérifiée au §120.

## 123. HailandMap : Revue → Façades (2026-12-19, demande du fondateur, maquette validée) — ✅ code et tests ; ⏳ migration à appliquer

**Demande.** « T'as pas des écrans à faire sur HailandMap ? » : les photos de façade (§120, §122) et leurs signalements n'avaient aucun écran de vérification. Maquette (2 écrans : photo à vérifier, signalement) validée : « Vas-y ça me va ».

**HailandMap → Revue → Façades** (`src/v2/views/FacadesPanel.tsx`, `src/lib/facades.ts` testé) : filtres « À vérifier », « Signalées », « Acceptées », « Rejetées » ; pour chaque photo, trois images côte à côte (la photo, la **vue du ciel** de l'adresse, la façade **déjà connue** ou, pour un signalement, la photo que le client conteste), l'auteur (client, vendeur ou livreur, téléphone masqué), le quartier, la commune, le Hailand Code et le niveau de l'adresse. Boutons : **Accepter la photo** / **Rejeter…** (motif d'au moins 5 caractères, envoyé à l'auteur) ; pour un signalement : **« Le client a raison : retirer la photo »** / **« La photo est juste : la remettre »** ; « Voir l'adresse sur la carte », « Agrandir la photo » ; raccourcis clavier a, r, ↑, ↓.

**Base** (`supabase/migrations/2027-01-15_revue_facades.sql`, ✅ **appliquée en production le 2026-12-19** avec l'accord du fondateur ; vérifié : colonne, 4 fonctions publiques fermées aux visiteurs, réponse pour un agent) : colonne `facades_client.note` (motif, 300 caractères au plus) ; `private.tel_masque` ; `fn_facades_revue(p_filtre)` (agents seulement, 200 au plus) ; `fn_facade_client_decider(p_id, p_accepter, p_motif)` remplace l'ancienne (motif exigé pour rejeter, auteur prévenu : « Photo de façade vérifiée » / « non retenue ») ; `fn_facade_signalement_decider(p_id, p_retirer, p_motif)` (retirer : la photo contestée est rejetée et son auteur prévenu « Photo de façade retirée » ; remettre : le signalement est clos) ; `private.facade_boutique` et `fn_mes_adresses` : une photo n'est plus cachée que par un signalement **en attente ou retenu** — un signalement écarté la fait réapparaître.

**Vérifié** : `supabase/tests/revue-facades.test.ts` (3 scénarios : réservé aux agents, rejet avec motif et prévenance, signalement retenu puis écarté), 758 tests, `npm run lint` ; HailandMap : 102 tests, `npm run lint`, banc e2e 35/35 (parcours « Revue → Façades » ajouté).
