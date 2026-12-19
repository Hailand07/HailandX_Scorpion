# ÉCOSYSTÈME HAILAND — Document de référence global

> **À lire en premier** avant toute tâche sur `Hailand07/Lynx` (NavigationX), `Hailand07/HailandMap_EMC` (HailandMap) ou `Hailand07/HailandX_Scorpion` (HailandX, Flotte, Scorpion).
> Ce fichier est **identique dans les trois dépôts** (copie, hors la ligne « Fichiers liés »). Quand on le modifie dans l'un, on le recopie dans les deux autres.
> Fichiers liés : [`HAILANDX.md`](./HAILANDX.md) (dépôt HailandX_Scorpion) · `NAVIGATIONX.md` (dépôt Lynx) · `HAILANDMAP.md` (dépôt HailandMap_EMC) · [`CLAUDE.md`](./CLAUDE.md) (règles de travail).
>
> **Révision : 228** — quand les deux copies diffèrent, celle dont la révision est la plus élevée fait foi (augmenter de 1 à chaque modification).
> **Dernière mise à jour :** 2026-10-12 · **État de la base observé :** 2026-10-02 (lecture seule via le connecteur Supabase : tables, politiques RLS, fonctions, triggers, vues, extensions, comptes, stockage, alertes de sécurité)

---

## Guide de lecture (pour ne pas tout relire à chaque session)

| Vous devez… | Lisez seulement |
|---|---|
| **Reprendre le travail** d'une session précédente | **§14** (où en est-on, prochaines étapes) |
| Comprendre le projet en 2 minutes | §1 (vision), §2 (carte des applications) |
| Toucher à **un code, un statut, une règle métier** | §3, puis §6.2 (règles de communication) |
| Toucher à la **base de données** | §4 (réel observé), §4.4–4.5 (sécurité, logique) |
| **Comprendre chaque table** (rôle, colonnes, ce qu'on peut modifier à la main, tables inutilisées) | [`BASE_DE_DONNEES.md`](./BASE_DE_DONNEES.md) (identique dans les 3 dépôts) |
| Comprendre un **flux** (enregistrement, réclamation, navigation) | §5 |
| Savoir **quoi corriger / par où commencer** | §7 (écarts), §8 (plan) |
| Ajouter une **fonctionnalité** | §12 (procédure), puis la fiche du projet concerné |
| Savoir ce qui **reste à synchroniser** entre dépôts | §13 |
| **Rattachement des personnes, certification officielle, HailandX** | §16 |
| **HailandX, Flotte Hailand, Scorpion** (vision détaillée du 2026-10-12, plan de travail) | §18, puis `HAILANDX.md` (dépôt HailandX_Scorpion) |
| **Comptes, administrateurs, un compte = son application** | §4.9 |
| **Stratégie de déploiement**, partenariats, niveau 3 payant, positionnement envers l'État | §17 |
| **Flotte : colis, repas, transport de personnes, scooters électriques, une appli ou plusieurs** | §20 |
| **Services d'intelligence artificielle pour les vendeurs** (fiches, photos, assistant, essayage, coûts, formules) | §21 |
| **Objectif final de HailandX** (tous les vendeurs des réseaux sur une même plateforme) et **règle « qui voit quels vendeurs »** | §22 |
| **Économie de Hailand** (revenus, dépenses, trésorerie, grand livre), **Console « centre de commandement »**, plan Vendeur, **trajets et dernier kilomètre** | §23, puis [`ECONOMIE_HAILAND.md`](./ECONOMIE_HAILAND.md) (identique dans les 3 dépôts) et `HAILANDX.md` §104 |

---

## 0. Règles d'usage de ce document

1. **Ce document est la mémoire du projet.** Il évite de refaire la phase de compréhension à chaque session. On le lit d'abord, on ne relit le code que pour ce qu'il ne couvre pas.
2. **Il doit rester à jour.** Toute modification qui change le comportement, la base de données, un flux, une règle de code, un statut, une API ou l'état d'avancement met à jour ce fichier **dans le même commit** (voir `CLAUDE.md`).
3. **Légende de fiabilité** utilisée partout :
   - ✅ **Constaté** : observé dans le code ou dans la base réelle.
   - 📄 **Documenté** : affirmé par les plans du projet ou par le fondateur, non revérifié dans le code.
   - ⚠️ **À vérifier** : non observable avec les accès actuels (voir §10).
   - 💡 **Proposé** : règle ou piste cible, **pas encore décidée**.
4. Aucun secret (clé, mot de passe, jeton) ne figure dans ce document ni dans le dépôt. Les clés sont dans les variables d'environnement.
5. **Hiérarchie des sources** : la **base réelle** et le **code** priment sur ce document ; ce document prime sur les anciennes notes et plans. En cas de contradiction constatée, corriger ce document (et le dire dans le journal).

---

## 1. Vision et modèle économique 📄

**Problème** : en Guinée (Conakry), les rues n'ont souvent pas de nom officiel et les maisons pas de numéro ; les habitations sont groupées en **concessions** (cour fermée, un portail, plusieurs bâtiments et familles). Les GPS classiques mènent au quartier, pas à la bonne porte : livraisons ratées, secours retardés, appels téléphoniques interminables.

**Réponse** : Hailand construit une **infrastructure du « où »** : chaque concession, bâtiment et porte reçoit un identifiant unique vérifié, le **Hailand-Code**, avec les informations de dernier mètre (portail, repères, consignes).

**Moteur économique (boucle fondamentale)** :
```
Vendeurs → HailandX → Commandes → Livraisons → Revenus
   → financement du terrain → plus de bâtiments vérifiés → plus de Hailand-Codes
   → meilleure couverture → meilleure logistique → plus de vendeurs …
```
- HailandX (e-commerce) est le **premier moteur de revenus** ; HailandMap est l'infrastructure coûteuse qu'il finance.
- Modèle visé : abonnement boutique (ordre de grandeur évoqué : 10 000 GNF/mois) + marge sur les livraisons. Livreurs indépendants au départ, pas de flotte propre.
- Expansion : petite zone → commune → Conakry → Guinée → pays similaires.
- **Priorité actuelle** : démontrer une petite boucle complète (quelques bâtiments vérifiés → quelques vendeurs → commandes → livraisons → revenus), pas « construire tout Hailand ».

**Vision élargie (fondateur, 2026-10-04)** 📄 : NavigationX est la **« Guinée en numérique »** — une carte publique qui se remplit (objectif lointain : ~90 % des bâtiments du pays), où chacun a son domicile, où boutiques, écoles, hôpitaux et services d'urgence ont leur vitrine, et qui sert de porte d'entrée à HailandX et à la flotte de livraison Hailand. Détail et plan par étapes : **§15** (rien n'est codé à ce jour).

**Niveaux de précision d'un lieu** 📄 (définition du fondateur, 2026-10-03 — voir §3.4) : *Niveau 1* le GPS n'identifie aucun bâtiment (précision faible) · *Niveau 2* le GPS identifie le polygone OSM du bâtiment (précision bonne, **non vérifiée**) · *Niveau 3* domicile **vérifié, enregistré et certifié par l'équipe Hailand** (très haute précision, très sûr). Le niveau 3 n'est **pas la suite** des niveaux 1 et 2.

---

## 2. Cartographie des applications

```
                           HAILAND
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
   ┌────▼─────┐         ┌─────▼──────┐        ┌─────▼─────┐
   │ HailandMap│        │ NavigationX │       │ HailandX   │
   │ ATELIER   │        │ VITRINE     │       │ E-COMMERCE │
   │ (agents)  │        │ (utilisateurs)│     │ + FLOTTE   │
   └────┬──────┘        └─────┬───────┘       └─────┬──────┘
        │ écrit               │ lit (+ réclame)     │ lira / écrira
        └──────────┬──────────┴──────────┬──────────┘
                   ▼                     ▼
          ┌──────────────────────────────────────┐
          │  SUPABASE « HX vs HM » (base partagée) │
          │  PostgreSQL + PostGIS · production     │
          └──────────────────────────────────────┘
                   ▲
                   └── Futur : API Hailand (Hailand-Code → destination → itinéraire)
```

| | **HailandMap** | **NavigationX** | **HailandX** |
|---|---|---|---|
| **Dépôt** | `Hailand07/HailandMap_EMC` | `Hailand07/Lynx` | `Hailand07/HailandX_Scorpion` (créé le 2026-10-12, cadrage seulement) |
| **Rôle** | **Atelier de construction** : relever, qualifier, valider le cadastre numérique | **Vitrine grand public** : trouver / être trouvé, navigation jusqu'au portail | **E-commerce** : boutiques de vendeurs, commandes, livraison |
| **Utilisateurs** | Agents recenseurs, géomètres, modérateurs, admin, État/communes | Résidents, particuliers, urgences (à terme) | Vendeurs, acheteurs ; livreurs (application Flotte, §18) |
| **Rapport à la donnée** | **Écrit** le cadastre (`buildings`, `zones`, `validations`…) | **Lit** le cadastre ; seule écriture voulue : **réclamer** un domicile / déposer une demande `en_attente` | Lira le cadastre via le Hailand-Code ; aura ses propres tables |
| **Stack** | React 19, Vite 6, Tailwind 4, Mapbox GL, Turf, Three, Supabase JS, Gemini | React 19, Vite 6, Tailwind 4, Mapbox GL, Turf, Three, Supabase JS, Gemini | à définir |
| **État** | Existant, riche (≈ 8 500 lignes dans `App.tsx`) ; **31 relevés réels** en base ; connexion des agents codée | **Refondu** (maquettes v5 validées : carte d'abord, 3 thèmes, parcours d'accueil, recherche, partage, enregistrement en 3 étapes) ; reste à brancher la base pour les déclarations | **Rien** : aucune table de commerce en base |

> **Distinction clé** : HailandMap *produit* la donnée ; NavigationX la *consomme et la présente*. Les deux partagent la **même base** mais n'ont **pas la même infrastructure ni le même public**. Les fichiers anciens (« bilan global ») parlent parfois des deux comme d'une même chose : ce n'est pas le cas.

**Brique future** 💡 : une **API Hailand** (Hailand-Code → destination précise → itinéraire) pour les partenaires (logistique, taxis, secours, e-commerce). NavigationX en est la démonstration grand public.

---

## 3. Concepts métier partagés

### 3.1 Vocabulaire
- **Concession** (cour mère) : enceinte fermée avec portail ; contient un ou plusieurs **bâtiments enfants**. Ligne `buildings` avec `has_courtyard = true`, `parent_building_id = null`.
- **Bâtiment enfant** : bâtiment dans une cour ; `parent_building_id` = id de la cour. **Bâtiment direct** : sans cour, autonome.
- **Carreau / zone** : maille de **200 m × 200 m** (≈ 0,001825° lng × 0,0018° lat), identifiée par `Z…`.
- **Unité** : porte / appartement / commerce dans un bâtiment (`floor_level`, `unit_code`).
- **Types de bâtiment** ✅ : `R` résidentiel, `C` commercial, `M` mixte, `A` administratif, `H` hôtel, `P` public, `T` temporaire/kiosque.
- **Statuts** ✅ (contrainte base) : `non_reclame`, `en_attente`, `actif`, `conteste`, `inactif`.

### 3.2 Double adressage ✅ (logique de HailandMap)
1. **Hailand-Code (métrique)** — navigation / logistique.
   - Cour mère : `GN-{ZONE}-CR{nnn}` (ex. `GN-Z4761-CR001`)
   - Bâtiment enfant : `GN-{ZONE}-CR{nnn}-{TYPE}{lettre|n}` (ex. `GN-Z4761-CR001-RL3`, `…-C1`, `…-RA`)
   - Bâtiment direct : `GN-{ZONE}-{TYPE}{nnn}` (ex. `GN-Z4531-R003`)
   - Porte précise : suffixe `-E{étage}-{porte}` (ex. `GN-Z014-M007-E1-101`, `GN-Z4761-CR001-RA-E2-202`)
   - **Règle d'or des portes** : numérotées de **droite à gauche** en faisant face au palier. RDC `001, 002…` · étage 1 `101, 102…` · étage 2 `201…` · sous-sol `SS01…` · mezzanine `MEZ01…` · commerce RDC `C01…`.
2. **Code administratif (régalien)** — administration, état civil.
   - `GN.{PRÉF/RÉGION}.{COMMUNE}.{QUARTIER}-C{lot}[-{bâtiment}]` (ex. `GN.CKY.RTM.KIP-C001-B01`).
   - Trigrammes de communes de Conakry : Ratoma `RTM`, Matam `MTM`, Dixinn `DXN`, Kaloum `KLM`, Matoto `MTT`. Trigramme de quartier **généré** par HailandMap (consonnes du nom nettoyé, 3 caractères).
   - Adresse textuelle : « Concession C001, Quartier Kipé, Commune de Ratoma, Ville de Conakry, République de Guinée ».
3. **Adresse visuelle terrain** (niveau 3) : `entry_point_geom`, `entry_point_note`, `door_color`, `intercom_code`, `landmark_note`, `access_note`, `internal_directions`.

> ⚠️ **Dans la base, seul le Hailand-Code métrique est stocké.** Le code administratif et l'adresse textuelle sont **recalculés à chaque chargement** côté client (colonnes absentes de la table, voir §4.3).

### 3.3 Géométrie 3D ✅ (règle commune)
- **Hauteur** = nombre de niveaux physiques × **3,2 m**, où `floor_count` suit la convention HailandMap : `0` = RDC (1 niveau), `1` = R+1 (2 niveaux)… soit `(floor_count + 1) × 3,2 m`.
- **Mur d'enceinte** : buffer de 20 cm autour du contour de la cour, hauteur **2,2 m**.
- ⚠️ **Écart actuel** : NavigationX calcule `max(floor_count, 1) × 3,2 m` (`getBuildingHeight`) → décalé d'un niveau dès `floor_count ≥ 1`. À aligner (voir §7).
- Les volumes sont **régénérés à partir de `buildings`** (pas stockés en base).

### 3.4 Niveaux de précision d'une adresse 📄 (fondateur, 2026-10-03) — décision de conception, rien d'implémenté
| Niveau | Condition | Précision | Ce que l'utilisateur obtient |
|---|---|---|---|
| **1** | le GPS ne permet d'identifier **aucun** polygone OSM | faible | position approximative : guidage vers une **zone** (cercle), maisonnette 3D provisoire marquée « Estimation » |
| **2** | le GPS tombe **dans** un polygone OSM | bonne, **non vérifiée** | guidage jusqu'au bon **bâtiment** (surbrillance) ; pas de tracé jusqu'à la porte |
| **3** | vérifié, enregistré et **certifié par l'équipe Hailand** | très haute, très sûre | entrée GPS précise (pointillés + distance), cour et bâtiment surlignés, index complet |

- Les niveaux 1 et 2 sont **détectés automatiquement** ; le niveau 3 est une **vérification humaine**, indépendante (un domicile en niveau 1 ou 2 peut être vérifié ; le résident peut le demander). L'utilisateur doit toujours voir **son niveau, la précision et ce qu'il implique**.
- Les informations facultatives que saisit le résident (type, étages, appartements) **ne changent pas le niveau** ; elles aident l'équipe lors de la vérification.
- Deux codes : **Hailand-Code général** (bâtiment ou cour) et **code d'emplacement** (étage / porte, `-E{n}-{porte}`), à ne pas confondre (voir §3.2).
- 💡 Correspondance base à décider : le niveau 3 ≈ `status = 'actif'` + `is_validated = true` (certifié HailandMap) ; les niveaux 1 et 2 relèvent d'une table de déclarations distincte de `buildings` (⚠️ à concevoir, absente aujourd'hui). Les maquettes sont dans `NAVIGATIONX.md` §6.

### 3.5 Adressage retenu pour NavigationX 📄 (fondateur, 2026-10-03)
- **NavigationX utilise l'adressage administratif** (région > préfecture > commune > quartier). Le **système de grille** (zones de 200 m) n'est pas mis en place côté NavigationX pour l'instant ; il reste celui de HailandMap (§3.2).
- Principe voulu : retrouver l'identifiant du bâtiment suffit à connaître sa structure administrative. ✅ Constat base (2026-10-02) : le référentiel territorial est complet (8 régions, 34 préfectures, 342 communes, 403 quartiers avec polygones PostGIS, liés par clés étrangères) **mais** `buildings.quartier_id` / `commune_id` sont **vides** pour les relevés existants et les 273 937 bâtiments OSM **ne sont pas en base**. Le lien « bâtiment → quartier » n'existe donc pas encore.
- 💡 Solution recommandée : déduire la hiérarchie par **intersection spatiale** (le point GPS ou le centroïde du bâtiment dans `quartiers.geom`, puis remonter par les clés étrangères). Cela fonctionne aussi au **niveau 1** (aucun polygone de bâtiment : le quartier est quand même reconnu) et sans importer les bâtiments OSM.
- ✅ **Test en lecture seule (2026-10-03)** de la déduction par polygone sur les 35 `buildings` : **22** points tombent dans **1** quartier, **10** dans **2 quartiers** (polygones qui se chevauchent, ex. `qtr-hafia` contient `qtr-osm-5567220` « Coleah Centre » et `qtr-camayenne`), **3** dans **aucun** quartier (Keïtayah, au nord ; ils tombent bien dans la commune `com-ratoma`). Au total **96 paires de quartiers se chevauchent** (surtout un quartier historique `qtr-*` qui recouvre un `qtr-osm-*`). Polygones tous valides, tous rattachés à une commune, index spatial (GIST) présent.
- 💡 **Règles à appliquer** pour que la méthode suffise : (1) en cas de chevauchement, retenir le **polygone le plus petit** (le plus précis) qui contient le point ; (2) si aucun quartier ne contient le point, retomber sur la **commune** (adresse « quartier non identifié ») ; (3) mettre cette logique dans **une seule fonction en base** (appelée par NavigationX et HailandMap) et **stocker le résultat** avec la déclaration. Un import partiel des bâtiments OSM déjà rattachés peut venir **en complément** (identifiants stables), pas à la place.
- ✅ **Règles validées par le fondateur (2026-10-03)** : plus petit polygone en cas de chevauchement ; repli sur la commune si aucun quartier. **Vérifiées en lecture seule** sur les 35 `buildings` : **32** retrouvent exactement le quartier saisi (ex. « Coleah Centre » au lieu de `qtr-hafia`), **3** (Keïtayah) retombent sur la commune Ratoma. ✅ **Fonction appliquée le 2026-10-03** (accord explicite du fondateur) : `public.fn_resolve_admin_address(p_lng, p_lat)` → région, préfecture, commune, quartier + `source` (`quartier` ou `commune`) ; lecture seule, `STABLE`, exécutable avec la clé publique. Testée sur 3 points (Coleah Centre → Matam ; Keïtayah → repli commune Ratoma ; point hors du pays → aucune ligne). Source : `migrations/2026-10-03_fn_resolve_admin_address.sql` (dépôt Lynx). Aucune donnée existante modifiée ; retour arrière : `drop function`. Reste à faire : stocker le résultat avec les déclarations (table à concevoir) et l'appeler depuis NavigationX.
- ✅ **Code Hailand administratif (fondateur, 2026-10-04)** : `GN-{RÉGION}-{PP}-{CC}-{QQQ}-{NNNN}` (ex. `GN-CKY-01-05-034-0002`) — région (3 lettres) · rang de la préfecture dans la région · rang de la commune dans la préfecture · rang du quartier dans la commune · n° d'ordre d'enregistrement du bâtiment dans le quartier. Rangs figés dans `admin_ordinals`, n° d'ordre jamais réutilisé, attribué par le serveur (§4.6). La chaîne est déduite directement du bâtiment OSM détecté. Ancienne note (remplacée) : un code **aléatoire** (ex. `GN-K7M2-48R9`) est utilisé dans les maquettes tant que le format du code administratif n'est pas défini (décision ouverte, §9). Ne pas le confondre avec le format de HailandMap (`GN.{CKY}.{COM}.{QTR}-C{lot}` calculé côté client, §3.2).

---

## 4. Base de données partagée (Supabase)

### 4.1 Projet ✅
- **Nom** : « HX vs HM » · organisation « HailandX Projects » · branche `main` marquée **PRODUCTION**.
- **URL** : `https://sffowxfozwynmuaesvdk.supabase.co` · région `eu-north-1` (Stockholm).
- **Moteur** : Postgres 17.6 · PostGIS 3.3.7 (installé dans le schéma `public`) · extensions `pgcrypto`, `uuid-ossp`, `supabase_vault`, `pg_stat_statements` · taille de la base : 24 Mo.
- **Offre** : Free · compute Nano · **aucune sauvegarde**, **aucune migration enregistrée** (`list_migrations` vide), aucun dépôt GitHub connecté, **aucune Edge Function**.
- **Auth** ✅ : email activé (confirmation requise) ; **téléphone désactivé** (fournisseur SMS configuré : Twilio) ; accès anonyme désactivé ; inscription ouverte ; aucun autre fournisseur ; **0 compte** dans `auth.users` (aucun vrai utilisateur).
- **Storage** ✅ : **aucun bucket**, 0 objet. La seule « façade » pointe vers une image externe.
- **Accès de travail** : connecteur Supabase (MCP) attaché à la session du fondateur, utilisé en **lecture seule** tant qu'aucun accord d'écriture n'est donné. Variables de session : `VITE_SUPABASE_URL`, `VITE_MAPBOX_TOKEN`, `VITE_MAPBOX_STYLE` (+ clé publique côté apps). **Aucune clé secrète ne doit être stockée dans la zone « variables d'environnement » (lisible par tous les utilisateurs de l'environnement)** : utiliser « Identifiants API » ou le connecteur. Les clés `sb_secret_…` et `service_role` ont circulé dans le chat/captures : **à faire pivoter**.

### 4.2 Contenu réel observé (2026-10-02) ✅

| Table / vue | Lignes | Remarque |
|---|---|---|
| `regions` / `prefectures` / `communes` | 8 / 34 / 342 | référentiel complet, polygones PostGIS |
| `quartiers` | **403** | 27 historiques (`qtr-kipe`, `qtr-hafia`…) + 376 `qtr-osm-*` ; polygones présents ; 5 communes de Conakry : `com-ratoma` 61, `com-matoto` 31, `com-dixinn` 26, `com-matam` 22, + Kaloum |
| `buildings` | **35** | statuts : 32 `actif`, 2 `en_attente`, 1 `non_reclame` ; ≈ 31 relevés réels HailandMap (≈ 12 concessions, Matam / Dixinn / Ratoma) + 3 lignes de démo (`b1`,`b2`,`b3`) + 1 ligne de test NavigationX (`bldg-tmp-mumof47d`) |
| `zones` | 9 | carreaux créés à la volée par HailandMap (`Z014`, `Z015`, `Z3955`, `Z4303`, `Z4530`, `Z4531`, `Z4646`, `Z4761`, `Z15438`) |
| `batiments_3d` | **4** | uniquement de la **démo** (`b3d-kipe-001..003`, `b3d-lambanyi-001`), surfaces incohérentes |
| `profiles` | 8 | **tous fictifs** (1 admin, 2 livreurs, 5 clients), `id` texte (`user-1`…) |
| `validations` / `deliveries` / `facades` | 1 / 1 / 1 | exemples fictifs |
| `concessions` | 0 | **table inconnue des deux dépôts** : `id` (uuid texte), `name`, `hailand_code_prefix` (unique), `gate_geom` (JSONB), `commune`, `quartier` ; écriture publique ouverte ; vestige d'un prototype à clarifier ou supprimer |
| `admin_pays`, `admin_capitals`, `populated_places`, `admin_points`, `admin_lines` | 0 | vides |
| `vue_quartiers_statistiques_3d` / `vue_communes_statistiques_3d` / `vue_prefectures_statistiques` | 403 / — / 34 | 3 vues (agrégats sur `batiments_3d`) ; `total_batiments_3d` > 0 seulement pour Kipé (3) et Lambanyi (1) ; **définies en SECURITY DEFINER** (alerte) |
| `spatial_ref_sys` | 8 500 | table PostGIS **sans RLS** (alerte) |
| Tables de commerce (`orders`, `products`, `vendors`…) | **n'existent pas** | HailandX n'a rien en base |

> 🔎 **Les 273 937 bâtiments OSM de Conakry ne sont pas dans la base.** Les 55 fichiers sources et 28 lots SQL existent dans le dépôt HailandMap, mais la migration n'a **jamais été appliquée** : `quartiers.total_batiments` n'existe pas et `batiments_3d` n'a que 4 lignes de démo. Les bâtiments OSM sont affichés **depuis les tuiles Mapbox** (source `composite`, couche `building`).

### 4.3 Schéma réel de `buildings` ✅ (colonnes observées)
`id` (texte), `hailand_code` (unique), `parent_building_id`, `zone_id`, `zone_code`, `building_type`, `has_courtyard`, `courtyard_geom` (JSONB), `floor_count`, `unit_count`, `floor_level`, `unit_code`, `physical_position`, `status`, `geom` (JSONB GeoJSON), `centroid` (JSONB), `altitude_m`, `commune`, `quartier`, `commune_id`, `quartier_id`, `entry_point_geom`, `entry_point_note`, `internal_directions`, `door_color`, `intercom_code`, `landmark_note`, `access_note`, `is_validated`, `validation_count`, `validated_by`, `validated_at`, `submitted_by`, `claimed_by`, `rejection_reason`, `modification_request`, `osm_id`, `created_at`, `updated_at`.

**Contraintes ✅** : `id` clé primaire (texte) ; `hailand_code` **unique** ; `building_type` ∈ {R,C,M,A,H,P,T} ; `status` ∈ {non_reclame, en_attente, actif, conteste, inactif} (défaut `non_reclame`) ; clés étrangères vers `zones(id)`, `quartiers(id)`, `communes(id)` et vers elle-même (`parent_building_id`). **Aucune clé étrangère** sur `claimed_by`, `submitted_by`, `validated_by` (texte libre). Autres tables : `profiles.role` ∈ {client, livreur, admin, proprietaire} ; `validations.status` ∈ {pending, approved, rejected} ; `deliveries.status` ∈ {pending, in_transit, delivered, failed, cancelled} ; `facades.direction` ∈ {nord, sud, est, ouest, autre} ; `batiments_3d.usage`, `type_toiture` bornés. Index sur `hailand_code`, `zone_code`, `status`, `parent_building_id`, `quartier_id`, `commune_id`, coordonnées du centroïde et du portail ; **aucun index spatial sur `buildings`** (géométries en JSONB).

**Suppressions en cascade ✅** : les clés étrangères `parent_building_id`, `zone_id`, `commune_id`, `quartier_id` de `buildings` sont `ON DELETE SET NULL` ; `validations` et `facades` → `buildings` sont en **`ON DELETE CASCADE`** (supprimer un bâtiment supprime son historique de validation et ses façades). Les index sur les centroïdes/portails sont des B-tree sur expressions JSONB. `concessions` n'a aucune clé étrangère ; intention probable : référentiel des cours (préfixe `GN-Z…-CR…`) — ⚠️ à confirmer avec le fondateur avant tout usage. Les comptages sont stables entre la 1ʳᵉ et la 2ᵉ relecture (`list_tables` affiche parfois `rows: 0` à tort : se fier aux `count(*)`).

**Absent de la base mais attendu par le code** : `admin_address_code`, `formatted_address`, `region`, `region_id`, `prefecture`, `prefecture_id`. Les deux apps les **calculent à la volée**.

**Observations sur les données réelles** :
- `quartier_id` et `commune_id` sont **vides pour tous les relevés HailandMap** (seul le texte `quartier` est rempli).
- `osm_id` est vide pour tous les relevés HailandMap ; certains `id` sont des identifiants Mapbox (ex. `584803771`) ou `custom-draw-…`.
- `zones.commune` est faux pour la plupart des zones réelles (ex. `Z4646` déclarée à Dixinn, bâtiments à Matam) : la commune des zones vient de l'estimation par bandes de longitude.
- Géométries : `buildings.geom` / `courtyard_geom` / `centroid` sont du **JSONB GeoJSON** ; `batiments_3d.geom`, `quartiers.geom`, `communes.geom`… sont du **PostGIS** (renvoyé en GeoJSON avec un champ `crs`).
- Les types `H` (hôtel) apparaissent parfois sous `C` en base (ex. code `…-H2-E1-102` typé `C`).

### 4.4 Sécurité ✅ (politiques RLS relevées le 2026-10-02)
La RLS est **activée** sur toutes les tables de données, mais **toutes les politiques sont ouvertes au rôle `public`** (donc à la clé publique) avec la condition `true` :

| Table | Lecture | Écriture publique |
|---|---|---|
| `buildings` | oui | **INSERT, UPDATE, DELETE** |
| `profiles` | oui (téléphones inclus) | **INSERT, UPDATE** |
| `validations` | oui | INSERT |
| `deliveries` | oui | INSERT, UPDATE |
| `facades` | oui | INSERT, DELETE |
| `zones` | oui | INSERT |
| `concessions` | oui | INSERT, UPDATE |
| `batiments_3d` | oui | **ALL** (y compris DELETE) |
| `regions`, `prefectures`, `communes`, `quartiers` | oui | **ALL** (modifier ou supprimer le référentiel territorial) |
| `admin_*`, `populated_places` | oui | — |

**Conséquence** : n'importe qui disposant de la clé publique (présente dans un dépôt GitHub public) peut **modifier ou supprimer le cadastre, les profils et le référentiel des 403 quartiers / 342 communes**. Il n'existe **aucune sauvegarde**.

**Autres alertes du linter Supabase** : 3 vues `SECURITY DEFINER` (contournent la RLS) ; `spatial_ref_sys` sans RLS ; 6 fonctions `public` sans `search_path` fixé ; PostGIS installé dans `public` ; 3 fonctions `st_estimatedextent` exécutables par `anon` ; 80 politiques permissives redondantes (doublons « Écriture » / « Écriture admin » sur le référentiel) ; 8 clés étrangères sans index ; 33 index jamais utilisés.

### 4.5 Logique côté base ✅
- **Triggers** : `trg_buildings_auto_fixed_centroid` (avant insert/update sur `buildings`) calcule `centroid` si absent ou si la géométrie change, par **moyenne des sommets** du contour (`fn_calculate_fixed_polygon_centroid`, ≠ centroïde géométrique exact) ; `trg_batiment_3d_enrich` (sur `batiments_3d`) calcule centroïde, `superficie_sol_m2` et **`quartier_id` par intersection spatiale**. ➜ **`buildings` n'a pas ce rattachement automatique au quartier**, d'où `quartier_id` vide.
- **Fonctions** : `fn_get_building_navigation_entry(p_building_id)` → renvoie le **point d'entrée** du bâtiment, sinon celui de la concession mère, sinon le centroïde (**déjà un pont de navigation** à utiliser côté NavigationX) ; `fn_fix_all_building_centroids()` (recalcule les centroïdes manquants) ; `handle_update_timestamp()`.
- ✅ **Ajoutée le 2026-10-03** : `fn_resolve_admin_address(p_lng, p_lat)` (déduction de la hiérarchie administrative, §3.5) — première fonction métier d'adressage en base.
- **Aucune fonction** de génération de code, de numérotation, de détection point-dans-polygone ni de réclamation. Aucune Edge Function.

### 4.8 Authentification des agents HailandMap ✅ codée (2026-10-04) ; table `agents` ✅ appliquée ; fermeture de l'écriture publique non appliquée
HailandMap exige une connexion (code par e-mail ou SMS) et signe chaque écriture avec l'identifiant d'authentification de l'agent (`submitted_by`, `validated_by`, `validator_id`). **Table `agents` créée en base le 2026-10-04** (accord explicite du fondateur, après exports CSV) avec les fonctions `is_agent()` et `is_admin()` ; aucune règle existante n'a été modifiée ; **2 admins déclarés le 2026-10-04** (comptes e-mail et téléphone du fondateur, accord explicite) ; tout autre compte non ajouté voit « Accès non autorisé » avec l'identifiant du compte à transmettre au fondateur (`insert into public.agents (id, full_name, role) values ('<id>', '<nom>', 'admin')`). Source : `migrations/2026-10-04_agents.sql` (dépôt HailandMap). **Partie 2 APPLIQUÉE le 2026-10-05** (accord explicite du fondateur : données de développement, export fait avant) — `migrations/2026-10-05_partie2_securite.sql` (dépôt HailandMap) : **plus aucune écriture publique** ; agents (`is_agent()`) écrivent dans buildings, batiments_3d, zones, validations, facades, concessions ; admins (`is_admin()`) suppriment dans buildings/batiments_3d et écrivent dans les référentiels, profiles et deliveries (comptes connectés) ; lecture publique inchangée (NavigationX) sauf **profiles** (téléphones : agents et personne concernée seulement) ; les agents lisent `declarations` ; vues en `security_invoker`, chemin de recherche figé, `export_all_tables_json` et le déclencheur de `declarations` plus appelables depuis Internet. ⚠️ Sur ce projet `DROP POLICY` se bloque : les règles sont réécrites avec `ALTER POLICY`. **Depuis le 2026-10-06** : un bâtiment certifié ne se modifie plus que par révision (`building_revisions`, `fn_building_propose_change` / `fn_building_decide_revision`, garde `buildings_guard_before`). Alertes Supabase restantes, acceptées : `spatial_ref_sys` (propriété de PostGIS), PostGIS dans `public`, fonctions PostGIS `st_estimatedextent`, `is_admin`/`is_agent`/`fn_resolve_hailand_code` (nécessaires), mots de passe divulgués (sans objet). ⚠️ Un test avec `curl` depuis la session cloud n'est PAS fiable (le proxy injecte des droits élevés) : tester en SQL avec `set local role anon` + `raise exception` pour annuler.

### 4.7 Authentification Supabase ✅ (relevée le 2026-10-03, lecture seule de `/auth/v1/settings`)
Activés : **e-mail**. **Désactivés** : téléphone (fournisseur SMS **Twilio** configuré mais méthode off), Google, Apple, connexion anonyme (invité). Inscription ouverte, e-mail à confirmer. À faire par le fondateur (tableau de bord Supabase › Authentication) : activer les méthodes voulues, autoriser l'URL du site et de redirection, adapter le modèle d'e-mail avec `{{ .Token }}` pour le code à 6 chiffres. NavigationX lit ces réglages au démarrage et grise les méthodes inactives. **2026-11-17 (`HAILANDX.md` §59)** : décision du fondateur — vérification du numéro par **WhatsApp** (plateforme Meta, crochet « Send SMS » de Supabase) ; en attendant, **numéro + mot de passe** (8 caractères min., lettres et chiffres) dans HailandX, Vendeur, Flotte, Console, et « mot de passe oublié » par code reçu sur l'e-mail. ⏳ Réglages fondateur : Phone activé sans « Confirm phone », règle de mot de passe, SMTP personnalisé, modèle « Reset password » avec `{{ .Token }}`. ⚠️ NavigationX ne connaît encore que le code par SMS.

### 4.6 Table des déclarations (NavigationX) ✅ créée le 2026-10-04
Migration `migrations/2026-10-04_declarations.sql` (dépôt Lynx), **appliquée avec l'accord explicite du fondateur** après un essai complet annulé. Objets **nouveaux** : tables `declarations` (une ligne par adresse déclarée, plusieurs par compte), `admin_ordinals` (rangs administratifs figés, 779 lignes), `quartier_counters` (compteur d'enregistrement par quartier) ; vue `v_declarations_niveau` (niveau 3 si le bâtiment lié est `actif` et `is_validated`, sinon le niveau détecté) ; fonctions `fn_admin_ordinal`, `trg_fn_declarations_before_insert/update`, `fn_resolve_hailand_code`. Aucune table existante modifiée. NavigationX n'écrit **jamais** dans `buildings`.
- **Remplissage serveur** : à l'insertion, un déclencheur déduit la chaîne administrative d'un point à l'intérieur du polygone détecté (sinon du GPS, niveau 1) via `fn_resolve_admin_address`, attribue le code (§3.5) et refuse (`ADRESSE_ADMINISTRATIVE_INTROUVABLE`) un point hors zones. Deux résidents du **même bâtiment** (même identifiant de polygone, ou contours recouverts à ≥ 60 %) partagent le code du bâtiment ; l'étage et la porte (`location_floor`, `location_door`) forment le code de placement. Après création, le code, l'adresse et la certification sont **figés** (déclencheur).
- **Sécurité** : RLS activée ; chaque résident ne voit et ne modifie que ses lignes ; aucun accès `anon` ; pas de DELETE (archivage). `fn_resolve_hailand_code` (lecture de l'emplacement d'un code) : **comptes connectés seulement**. Lecture globale et liaison au cadastre (`certified_building_id`) : rôle HailandMap, à définir.
- ⚠️ **Confidentialité** : les n° d'ordre se suivent, un code peut donc se deviner ; ouvrir la résolution aux visiteurs sans compte attend une protection (décision §9).
- Les identifiants de polygone viennent des tuiles Mapbox (instables) : le contour est conservé (`osm_polygon_geom`) et sert au recouvrement ; ils seront remplacés par les identifiants OSM stables à l'import des bâtiments.

---

### 4.9 Comptes : une application par compte, administrateurs officiels ✅ codé et appliqué (2026-10-12)
- **Administrateurs officiels ✅ (2026-10-12, accord explicite du fondateur, 3 lignes insérées dans `agents`)** : `agents` compte maintenant **5 admins actifs** — le fondateur (e-mail et téléphone) + **Elhaj Oumar Diogo Diallo** (…0419), **Mamadou Alimou Bah** (…1001), **Mamadou Hady Diallo** (…0166), comptes téléphone dont l'identifiant a été lu dans `auth.users` par numéro. Ils entrent donc dans HailandMap avec les droits d'administrateur (`is_admin()`). Pour ajouter quelqu'un : `insert into public.agents (id, full_name, role) values ('<id>', '<nom>', 'admin')`. Les codes de connexion de test restent dans la configuration Supabase, **jamais dans les dépôts**. ⚠️ Codes de test faciles à deviner + droits d'administrateur sur la production : à remplacer par de vrais SMS (fournisseur SMS) ou des codes plus longs avant tout usage réel.
- **Rôles de la console ✅ (2026-10-14)** : `agents.console_role` = `fondateur` (2 comptes du fondateur) ou `operateur` (les 3 autres) ; seul le fondateur modifie `settings` et l'équipe (`fn_console_team_set`) ; voir §14 et `HAILANDX.md` §29. Ajouter un membre se fait désormais dans Hailand Console (Comptes et équipe), plus par SQL.
- **Constat avant ajout (2026-10-12, lecture seule)** : `auth.users` = 10 comptes (6 téléphone, 4 e-mail) ; `agents` ne contenait que 2 lignes, toutes deux au fondateur : les 3 administrateurs verraient « Accès non autorisé ».
- **Règle** : *un compte = sa propre application*. **NavigationX** : toutes les données locales (adresses, favoris, lieux récents, avis d'arrivée, avis « bâtiment certifié » vus, demande de vérification, avatar, profil) sont rangées par compte (`hx.u.<compte>.<nom>`, module `src/lib/accountScope.ts`) ; un invité a sa propre portée (`invite`) et ne voit jamais un compte ; l'application est **reconstruite à chaque changement de compte** (`AccountBoundary`, clé = compte) ; les anciennes clés globales sans propriétaire sont purgées. **HailandMap** : l'atelier est reconstruit par agent (`AgentGate`, clé = compte) et la liste de masquage est rangée par agent (`hailandmap.u.<compte>.hidden_buildings`). Plusieurs comptes sur le même téléphone ne se voient donc plus. Le thème et le réglage jour/nuit restent propres à l'appareil.

## 5. Flux de données

### 5.1 Production du cadastre (HailandMap → base) ✅
```
Agent (carte satellite/3D)
  ① clique un carreau 200 m / un bâtiment OSM (tuiles Mapbox) / trace un polygone
  ② choisit : concession avec cour  OU  bâtiment direct
  ③ (cour) trace l'enceinte, puis chaque bâtiment enfant ; renseigne niveau 3
  ④ HailandMap calcule : zone (grille), commune/quartier (point-dans-polygone, données hors-ligne embarquées),
     numéro de cour/séquence (comptage côté navigateur), Hailand-Code, code admin (non stocké)
  ⑤ crée la zone si absente → upsert cour mère → upsert enfants (statut 'actif', is_validated = true, validated_by 'admin-auto')
  ⑥ masque dans SA vue les bâtiments OSM recouverts (liste dans localStorage de l'agent)
  ⑦ génère les volumes 3D (hauteur, mur 2,2 m) depuis les lignes de la base
```
- La **modération** (`en_attente`, `conteste`) traite ce qui vient d'ailleurs (résidents via NavigationX) : approuver (génère un code), rejeter (`inactif` + motif), modifier ; chaque décision écrit une ligne `validations`.

### 5.2 Consommation (base → NavigationX) ✅
```
Utilisateur ouvre NavigationX
  → charge TOUTE la table buildings (select *) + référentiel territorial
  → regénère 3D (bâtiments, murs, cours, portails) ; masque les polygones OSM qui se chevauchent
  → recherche par Hailand-Code / repère / adresse
  → itinéraire : Mapbox Directions → OSRM public → tracé synthétique (repli)
  → guidage (HUD) jusqu'au portail
```

### 5.3 Enregistrement d'un domicile (NavigationX → déclaration) ✅ (depuis la refonte du 2026-10-03)
```
Résident → GPS réel → le point est-il dans un polygone de bâtiment des tuiles Mapbox/OSM ?
  oui → niveau 2 (bonne précision, non vérifiée)      non → niveau 1 (précision faible, maisonnette provisoire « Estimation »)
→ informations facultatives (type, étages, appartements : ne changent pas le niveau)
→ adresse administrative par fn_resolve_admin_address (§3.5) + code provisoire aléatoire
→ déclaration : table `declarations` (§4.6), compte connecté obligatoire ; code attribué par le serveur
Niveau 3 : acte de HailandMap (vérification, enregistrement, certification), jamais produit par NavigationX.
```
**NavigationX n'écrit plus jamais dans `buildings`** (l'ancien assistant à 3 branches, qui réclamait, créait et auto-certifiait, a été supprimé).

### 5.4 Livraison (HailandX → carte) 💡
`deliveries` existe déjà en base (`building_id`, `hailand_code`, `livreur_id`, `client_id`, statuts `pending → in_transit → delivered / failed / cancelled`) : point d'ancrage naturel de HailandX.

---

## 6. Ponts, API et règles de communication entre les applications

### 6.1 Ce qui relie les apps aujourd'hui ✅
- **Uniquement la base Supabase** (même URL, mêmes tables). Il n'existe ni API intermédiaire, ni événements, ni contrat versionné. Seul pont « programmable » existant : la fonction SQL `fn_get_building_navigation_entry(p_building_id)` (point d'entrée → entrée de la cour mère → centroïde), **non utilisée** par les deux apps aujourd'hui.
- **Clés Supabase** : chaque app a la sienne dans son code (HailandMap en dur dans `src/lib/supabase.ts` ; NavigationX via `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` avec repli en dur). Elles ne sont pas identiques dans le code historique.
- **Identifiant pivot** : le **Hailand-Code** (`buildings.hailand_code`, unique).

### 6.2 Règles de communication cibles 💡 (à valider avant d'être appliquées)
1. **Propriété des données**
   - HailandMap est **propriétaire** de : `regions…quartiers`, `zones`, `buildings` (géométrie, codes, statut de certification), `validations`, `facades`.
   - NavigationX est **propriétaire** de : rien de cadastral. Il peut **écrire** uniquement `buildings.claimed_by` (sur un bâtiment `non_reclame` ou `actif` non déjà réclamé) et créer des demandes `en_attente` ; il ne modifie jamais type, étages, géométrie, codes, repères certifiés.
   - HailandX sera propriétaire de ses tables (`orders`, `vendors`, `products`…) et **référence** `buildings` par `hailand_code`.
2. **Codes** : générés **uniquement côté base** (séquences Postgres / fonctions), jamais côté navigateur ; un seul format officiel (celui de HailandMap, §3.2).
3. **Statuts** : un résident ne peut jamais produire `actif`/`is_validated = true` ; la certification est un acte HailandMap.
4. **Rôles** : alignés sur la base — `client`, `livreur`, `admin`, `proprietaire` (+ `agent` à ajouter pour les recenseurs si nécessaire) ; `guest` n'est **pas** un rôle de base mais l'absence de session.
5. **Authentification** : comptes Supabase Auth (email aujourd'hui ; téléphone si le SMS est activé) ; `profiles.id` = `auth.users.id` ; sécurité par RLS (écriture réservée selon le rôle).
   - ✅ **Compte Hailand (2026-10-14, phase 3 codée, base et fonction serveur pas encore en ligne)** : NavigationX, HailandX, HailandX Vendeur, Console et Flotte se connectent par **numéro seul** avec le même écran (« Ce numéro a déjà un compte Hailand » / « Compte Hailand créé », nom demandé une fois dans `user_metadata`, origine dans `user_metadata.origine`). HailandMap n'est pas concerné (agents par e-mail ou SMS). **Passage entre applications — ❌ SUPPRIMÉ le 2026-12-14 (§118 HailandX, faille de sécurité ; chaque application se connecte par numéro + code SMS)** — ancien fonctionnement : code à usage unique `fn_passage_creer(cible)` (2 min, lié à l'application d'arrivée, table `account_passages` inaccessible aux applications), échangé par la fonction serveur `passage` contre une **session neuve** (jamais de jeton de session dans une adresse). Les comptes sans e-mail reçoivent une adresse technique non distribuable `<id>@compte.hailand.invalid`, jamais affichée. Reconnexion après 30 jours d'inactivité sur l'appareil.
6. **Géométrie et 3D** : une seule règle de hauteur (§3.3) ; masquage des bâtiments OSM déduit **spatialement** des bâtiments enregistrés (pas d'état local).
7. **Routage** : Mapbox Directions (profil `driving`/`walking`, `language=fr`), repli OSRM puis tracé synthétique clairement signalé comme approximatif.
8. **Évolutions de schéma** : migrations SQL versionnées (dossier `migrations/` + table des migrations Supabase) ; toute évolution met à jour ce document.
9. **Futur API Hailand** : `GET /resolve?code=` → destination, `GET /route?from=&code=` → itinéraire ; NavigationX et HailandX seront les premiers clients.

---

## 7. Écarts, bugs et dettes constatés

Gravité : 🔴 critique · 🟠 important · 🟡 à corriger

### Données / base
- 🔴 **Écriture publique ouverte sur toutes les tables, y compris le référentiel territorial** (constaté, §4.4) et clé publique exposée dans un dépôt public. Aucune sauvegarde, aucune migration enregistrée.
- 🟠 **Table `concessions` orpheline** (vide, inconnue des deux dépôts, écriture publique) ; 3 vues `SECURITY DEFINER`, `spatial_ref_sys` sans RLS, 6 fonctions sans `search_path` fixé.
- 🟠 **Aucun lien automatique `buildings` → quartier/commune** (le trigger de rattachement n'existe que sur `batiments_3d`) ; centroïde = moyenne des sommets, pas le centroïde exact.
- 🟠 **Aucune clé étrangère** sur `claimed_by` / `submitted_by` / `validated_by` ; 0 compte Auth ; `profiles` lisible (téléphones) par tous.
- 🟠 **Migration OSM jamais appliquée** : plans et scripts décrivent 394 quartiers / 273 937 bâtiments ; la base a 403 quartiers et 4 `batiments_3d` de démo.
- 🟠 **Colonnes manquantes** (`admin_address_code`, `formatted_address`, `region`, `prefecture`) : adresses officielles non stockées, donc non requêtables ni garanties.
- 🟠 **Liens territoriaux vides** : `buildings.quartier_id` / `commune_id` non remplis ; `zones.commune` faux.
- 🟡 **Données de démo / test en production** : `b1…b3`, 8 profils fictifs, `bldg-tmp-mumof47d`, `b3d-*`, et `batiments_3d.b3d-lambanyi-001.building_id` pointant vers un bâtiment inexistant.

### Codes / adressage
- 🔴 **Unicité de l'adresse administrative non garantie** : le numéro de lot vient du numéro de cour *dans le carreau* (`CR001` répété) mais est placé *sous le quartier* → deux cours `CR001` dans le même quartier donneraient le même `GN.CKY.xxx.QQQ-C001`. Les trigrammes de quartier (3 consonnes) peuvent aussi entrer en collision (ex. « Koloma 2 » → `KLM` = Kaloum).
- 🔴 **Séquences calculées côté navigateur** (HailandMap) : `buildingsInZone.length + 1`, plus grand `CR` connu + 1 ; la validation en masse utilise `Math.random()`. Deux agents simultanés → doublons.
- 🔴 **NavigationX code en dur `GN-{zone}-{T}007-CR`** pour tout bâtiment certifié (« 007 » constant) : collisions garanties avec la contrainte d'unicité ; et retombe sur zone `Z014` / quartier « Kipé » dès qu'une résolution échoue.
- 🟠 **Grille de zones fragile** : `colonne × 115 + ligne + 1` fait collisionner des carreaux ; `Z014`/`Z015` codés en dur ; formats `Z014`, `Z4646`, `Z15438`, `Z00142` mélangés.
- 🟠 **Plusieurs portes** : l'UI génère toutes les portes d'un étage mais enregistre **une seule ligne** avec une porte ciblée ; le modèle « 1 immeuble = 1 ligne ou N lignes » n'est pas tranché.

### NavigationX
**Résolus par la refonte (2026-10-03)** : réclamation destructive, auto-certification, domicile inventé, faux profils/`claimed_by` fictif, repli silencieux du GPS sur Kipé, clé IA côté navigateur, `.env.example` avec identifiants réels, erreurs TypeScript.
- 🟠 **Clé Supabase de repli rejetée (✅ 2026-10-03)** — **corrigé dans le code le 2026-10-04** (clé de repli supprimée, clés publiques `sb_publishable_`/`anon` acceptées, clés secrètes refusées) ; reste à définir `VITE_SUPABASE_ANON_KEY` sur Vercel : : celle codée en dur dans `src/lib/hailandData.ts` renvoie « Invalid API key » ; sans `VITE_SUPABASE_ANON_KEY` NavigationX affiche des données de secours (désormais signalées par un bandeau). À corriger (variable obligatoire, plus de repli).
- 🟠 **Chargement complet de `buildings`** (`select *`) et recherche/détection côté navigateur : ne passera pas à l'échelle.
- 🟠 **Authentification partielle** : seul l'e-mail est activé (§4.7) ; table `declarations` et stockage des photos non créés.
- 🟠 **Types TypeScript divergents de la base** : statuts de validation (`approuve` vs `approved`), livraison, façades, statut `rejete` inexistant ; mappage `villa → H` (hôtel).
- 🟡 Hauteur décalée d'un niveau (§3.3).

### HailandMap
- 🟠 **Tout est dans `App.tsx`** (≈ 7 500 lignes depuis le nettoyage du 2026-10-05). ✅ `main.tsx` ne surcharge plus `JSON.stringify` (2026-10-05).
- 🟠 **Valeurs héritées d'un autre projet** : bâtiment OSM non encore enregistré créé avec `commune: 'Bamako'`, `quartier: 'Centre'`.
- 🟠 **Détection de commune par bandes de longitude** (avant correction par `computeDualAddressing`) ; données de frontières embarquées (≈ 7,8 Mo) au lieu d'être lues en base.
- 🟠 **État critique dans `localStorage`** : bâtiments OSM masqués. ✅ Tracés 3D manuels et modèles `.glb` supprimés (2026-10-05).
- ✅ *Retiré le 2026-10-05* : fausses statistiques (`agentHelper`), guidage simulé, validation en masse aléatoire, `ZonesView` (zones à polygone fixe). Reste : validateur codé en dur `admin-1` (à vérifier).
- 🟡 Repli silencieux sur `MOCK_BUILDINGS` si la base est vide/injoignable (même chose côté NavigationX avec `FALLBACK_ROWS`).

---

## 8. Pistes d'amélioration (plan proposé 💡)

**P0 — Sécurité et fiabilité de la base (avant tout nouveau chantier)**
1. **Sauvegarde** de la base (export SQL/CSV de `buildings`, `zones`, `profiles`, `validations`, `facades`, `deliveries`).
2. **Fermer l'écriture publique** (politiques relevées, §4.4) : plus aucune écriture pour `anon` ; référentiel territorial en lecture seule ; `buildings` écrit par les agents authentifiés ; résident limité à `claimed_by` ; supprimer les politiques redondantes ; passer les 3 vues en `SECURITY INVOKER`, activer la RLS sur `spatial_ref_sys`, fixer `search_path`. **À livrer sous forme de migration SQL relue, appliquée seulement après accord et après sauvegarde** — car HailandMap et NavigationX écrivent aujourd'hui avec la clé publique : il faut d'abord les faire passer par une authentification, sinon les deux apps cessent d'enregistrer.
3. **Nettoyer** les données de démo/test (après accord).
4. **Migrations versionnées** (dossier + historique Supabase) ; plan de montée de l'offre (sauvegardes quotidiennes, pause d'inactivité du plan Free).

**P1 — Contrat de données**
5. Décider **le format officiel des codes**, la **règle de lot par quartier**, le modèle **immeuble/portes** (§9).
5b. **Rattacher automatiquement** `buildings.quartier_id` / `commune_id` par trigger PostGIS (comme `batiments_3d`) et remplir les 31 relevés existants ; ajouter un **index spatial** (colonne `geometry` dérivée de `geom`) pour la détection du domicile ; utiliser `fn_get_building_navigation_entry` côté itinéraire ; décider du sort de `concessions`.
6. **Générer les codes en base** (séquences/fonctions Postgres, contraintes `UNIQUE`) ; ajouter `admin_address_code` et `formatted_address` en colonnes stockées ; renseigner `quartier_id`/`commune_id` par intersection spatiale (trigger PostGIS).
7. Corriger `zones.commune` et la formule de grille (identifiant de carreau unique et stable).
8. Aligner types, statuts et rôles dans les deux dépôts (package ou fichier de types partagé).

**P2 — NavigationX (refonte voulue par le fondateur)**
9. **Refonte UI/UX map-first** (3 onglets Explorer / Domicile / Moi, bottom sheet, flux recherche → fiche → itinéraire → guidage → dernier mètre → arrivée ; assistant d'enregistrement en 4 étapes). Maquettes publiées : voir `NAVIGATIONX.md`.
10. **Authentification réelle** (Supabase Auth, email puis téléphone), `profiles.id = auth.users.id`, suppression du sélecteur de rôles.
11. **Détection côté serveur** (fonction PostGIS `ST_Contains` sur `buildings`, puis tuiles Mapbox pour l'OSM) ; fin du chargement complet de la table.
12. Réclamation **non destructive** : plus d'écrasement, plus d'auto-certification ; suppression des valeurs de démonstration.
13. Photos de portail via **Supabase Storage** ; mode hors-ligne basique.

**P3 — HailandMap**
14. Découper `App.tsx` (carte, enregistrement, modération, 3D) ; stocker en base ce qui est aujourd'hui dans `localStorage` (masquage OSM → déduit spatialement).
15. Vraie **authentification agents** et traçabilité (`submitted_by`, `validated_by`).
16. Outil de **modération réel** pour les demandes venant de NavigationX.

**P4 — HailandX et API**
17. Schéma de commerce (boutiques, produits, commandes) référençant `buildings.hailand_code` ; réutiliser `deliveries`.
18. **API Hailand** documentée et versionnée (§6.2.9).

---

## 9. Décisions ouvertes (à trancher par le fondateur)

0. ~~Format du code administratif~~ : **tranché le 2026-10-04** (§3.5).
11. **Protection des codes** : les n° d'ordre se suivent (code devinable). Avant d'ouvrir la résolution aux visiteurs sans compte : suffixe de contrôle, limitation de débit, ou autre ?
12. **Même bâtiment, plusieurs résidents** : règle appliquée = même code de bâtiment (recouvrement ≥ 60 %), placement par étage/porte — à confirmer.
1. **Format officiel du Hailand-Code et de la zone** : garder celui de HailandMap (`GN-Z4761-CR001-RL3`) en corrigeant la grille ? 
2. **Numéro de lot** : unique **par quartier** (code admin garanti unique) ou par carreau ?
3. **Immeuble avec plusieurs portes** : 1 ligne `buildings` ou 1 ligne par porte ?
4. **Qui écrit quoi** : confirmer que NavigationX ne fait que `claimed_by` + demandes `en_attente`.
5. **Authentification** : email d'abord, téléphone/SMS (Twilio déjà configuré) ensuite ?
6. **Photos de portail** : obligatoires, optionnelles, modérées ?
7. **Nettoyage** des lignes de démo/test en production : accord ?
8. **Lien de partage** (`navigationx.app/<code>`) et page d'ouverture sans compte : format et hébergement à définir (NavigationX).
9. **Placement** (étage, porte) : où le stocker côté `buildings` pour que NavigationX l'affiche (`placement_code` / `unit_code` ?) — à décider avec HailandMap.
13. ~~Confidentialité par défaut d'un domicile~~ : **tranché le 2026-10-04** — visible de tous sans information confidentielle ; lieux publics faits pour être vus (§15.2).
14. ~~Qui vérifie les institutions~~ : **tranché le 2026-10-04** — l'équipe Hailand (§15.2).
15. ~~Voisinage~~ : **tranché le 2026-10-04** — demande ouverte à tous, voisinage numérique (§15.2). Date de HailandX : **aucune** pour l'instant.
16. **Modération** du fil, des avis et des lieux : qui, avec quels outils ? (§15.10)
17. **Foyer** : nombre de membres, droits de chacun, qui peut inviter/retirer ? (§15.4)
18. **Numéros d'urgence** : source de vérité et mise à jour (équipe Hailand ? services eux-mêmes ?) (§15.6)
10. **Table d'avis d'arrivée** (« l'adresse était-elle précise ? ») : création ? aujourd'hui les avis restent sur l'appareil.

---

## 10. Limites de vérification actuelles

- **Base Supabase** : relue le 2026-10-02 via le **connecteur Supabase en lecture seule** (tables, contraintes, politiques, fonctions, triggers, vues, extensions, index, comptes, stockage, migrations, Edge Functions, alertes). Reste ⚠️ à vérifier : les droits (`GRANT`) par rôle, les journaux, la planification de sauvegardes, la facturation. Les clés `sb_secret_…` (rejetée par la passerelle quand elle est injectée en `Authorization`) et `service_role` ne sont **pas** utilisées.
- **Code relu en détail** : `App.tsx` (HailandMap) à ~85 % ; formulaires d'enregistrement ; `supabase.ts` ; services d'adressage ; tous les services NavigationX. **Parcourus seulement** : `BuildingsView`, `InteractiveTerritoryTree`, `interactiveMapEngine`, modales 3D, `Dashboard`, `GridPanel`, `Edit3DMenu` (HailandMap) ; `DashboardPaper`, `Map3D`, `ConcessionViewer3D`, `NavigationHUD` (NavigationX).
- **Non ouverts** : données géographiques (`guineaBoundariesData.ts` 6,4 Mo, `guineaOfflineData.ts` 1,4 Mo, `.geojson`, 55 fichiers OSM, 28 lots SQL) ; `draw_way.js`, `lines.js`, `vertices.js` sont du code de l'éditeur OSM iD gardé comme référence de style.

---

## 12. Procédure pour ajouter une fonctionnalité (à suivre à chaque session)

1. **Classer la demande** :
   - **Un seul projet** (ex. un écran de NavigationX, un outil de tracé de HailandMap) → lire la fiche de ce projet (`NAVIGATIONX.md` ou `HAILANDMAP.md`) + les sections utiles ci-dessus.
   - **Ecosystème** (touche la base, un code, un statut, un rôle, une API, un flux entre apps) → lire en plus §3, §4, §6.2 et vérifier l'impact sur **l'autre** application.
2. **Vérifier le réel** avant de coder : si la fonctionnalité dépend de la base, relire les tables concernées (connecteur Supabase en lecture seule) et corriger ce document si l'état a changé.
3. **Respecter le contrat** (§6.2) : propriété des tables, génération des codes, statuts, rôles. Si la fonctionnalité exige de le changer, **le proposer au fondateur d'abord** (§9) — jamais en silence.
4. **Écrire la fonctionnalité** ; toute évolution de schéma passe par une **migration SQL versionnée**, relue, appliquée **seulement après accord explicite et sauvegarde**.
5. **Mettre à jour les fichiers dans le même commit** : `BASE_DE_DONNEES.md` si une table, une vue, une colonne ou une valeur autorisée change (+ augmenter sa révision, le recopier dans les 3 dépôts ; le contrôle automatique refuse une table non décrite), fiche du projet (état, flux, problèmes résolus ou ajoutés + journal), ce document si l'écosystème est touché (+ augmenter la révision), `CLAUDE.md` si une règle de travail change.
6. **Synchroniser les autres dépôts** (Lynx, HailandMap_EMC, HailandX_Scorpion) : si la session n'a pas accès à l'un d'eux, noter la modification à reporter dans le §13 ; la prochaine session qui y a accès la reporte puis vide la ligne.
7. **Fin de session** : mettre à jour le §14 (ce qui est fait, décidé, bloqué, prochaine étape).
8. **Vérifier** : `npm run lint`, build, puis `npm run check:docs -- --staged` (contrôle automatique : code modifié ⇒ fiche du projet + ligne de journal ; `ECOSYSTEME_HAILAND.md` modifié ⇒ révision augmentée ; aucun secret dans les `.md`). Un hook de commit (`git config core.hooksPath .githooks`) et un workflow GitHub (`.github/workflows/docs-check.yml`, sur les PR) font la même vérification. Dérogation : `[docs: n/a]` dans le message de commit (changement sans effet documentaire). Puis commit en français, format conventionnel.

**Modèle de ligne de journal** : `| AAAA-MM-JJ | <ce qui change> — impacte : NavigationX / HailandMap / base / HailandX |`

---

## 13. Synchronisation en attente entre les dépôts

| Date | Modification à reporter | Dépôt à mettre à jour | Fait |
|---|---|---|---|
| — | *(aucune pour l'instant)* | — | — |

---

## 14. Reprise de session (à mettre à jour en fin de chaque session)

**Dernière mise à jour de cette section : 2026-12-19 (révision 228).**

- **Fait (2026-12-19, `HAILANDX.md` §123)** : **HailandMap → Revue → Façades** (maquette validée) — les agents vérifient les photos de façade des clients, vendeurs et livreurs (accepter, rejeter avec motif envoyé à l'auteur) et tranchent les signalements (retirer ou remettre la photo). Base partagée : `facades_client.note`, `fn_facades_revue`, `fn_facade_signalement_decider`, `fn_facade_client_decider` avec motif (`BASE_DE_DONNEES.md` révision 92) ; migration `2027-01-15_revue_facades.sql` **⏳ à appliquer avec l'accord du fondateur** (l'onglet reste vide sans elle).
- **Fait (2026-12-16, `HAILANDX.md` §122)** : **adresse de la boutique comme celle du client** — HailandX Vendeur → Réglages (façade, vue du ciel, 3D, niveau, photo de façade par le vendeur) ; Flotte : fiche de la boutique au retrait et photo de la façade par le livreur (agent Hailand). Base partagée : `facades_client` étendue aux boutiques (`BASE_DE_DONNEES.md`) ; migration `2027-01-14_facade_boutique.sql` **appliquée en production le 2026-12-16** (accord du fondateur), vérifiée.

- **Fait (2026-12-16, `HAILANDX.md` §121)** : **paiement en espèces jamais bloquant** (décision du fondateur) — plus de plafond de première commande (1 000 000 GNF), plus de coupure automatique après refus ou litiges (signal « à surveiller » dans la Console) ; seule une coupure décidée par l'équipe reste possible. Appliqué en production, vérifié.

- **Fait (2026-12-16, `HAILANDX.md` §120)** : **niveaux d'adresse et photo de la façade** dans « Mes adresses » (jauge Point GPS → Bâtiment trouvé → Certifiée ; photo du livreur visible tout de suite, « En vérification » ; le client ajoute ou remplace sa photo à partir du niveau 2, ou signale celle du livreur ; le livreur en mission voit la photo du client). **Base partagée** : nouvelle table `facades_client` (`BASE_DE_DONNEES.md` révision 89) — migration `2027-01-12_facade_client.sql` **appliquée en production le 2026-12-16** (accord du fondateur), vérifiée ; reste l'écran de vérification des photos des clients (HailandMap ou Console). **Vérifié aussi (lecture seule)** : SMS au vendeur à chaque commande (après l'appel de confirmation — ⚠️ sans SMS si l'appel est coupé), SMS au client à ~1,5 km et devant la porte, relevé du lieu (§108), dernier kilomètre (DK1–DK3), point GPS seul pour un nouveau client (§100), fiche du lieu pour le livreur.

- **À faire — trois filets de sécurité (relevés le 2026-12-15, notés à la demande du fondateur, « on s'en occupera »)** :
  1. **Sauvegarde de la base** — ✅ constaté : aucune sauvegarde, alors que la base porte désormais argent réel, commandes, comptes, grand livre et cadastre. Prévoir une sauvegarde quotidienne hors de Supabase + un essai de restauration ; ou l'offre payante Supabase (sauvegardes automatiques), décision du fondateur. **Priorité 1** (seul point irrattrapable).
  2. **Remboursement des paiements en ligne** — ✅ constaté : une commande payée par Orange Money puis annulée (refus du vendeur, rupture, litige gagné) affiche seulement « remboursement à effectuer (page Argent) » : remboursement **manuel**. Le paiement en ligne étant ouvert à tous depuis le 2026-12-15, prévoir le remboursement automatique par l'API Chap Chap Pay, le SMS au client et l'écriture au grand livre.
  3. **Conditions d'utilisation et confidentialité** — ✅ constaté : la connexion dit « vous acceptez les conditions d'utilisation de Hailand », mais aucune page n'existe. Rédiger les deux pages (numéros, adresses, positions des livreurs), relecture par un juriste en Guinée (⚠️ loi sur les données personnelles non vérifiée).
  - 💡 Ensuite, fidélisation : « Commander à nouveau », message « le livreur arrive dans 5 minutes », avis demandé après la remise.
- **État au 2026-12-15 (✅ base)** : 9 boutiques (8 avec des produits en ligne), 156 offres actives, **1 livreur**, 16 comptes, 6 commandes dont 2 colis remis ; livraison **Ratoma seulement**, du lundi au samedi. **Selon le fondateur, tous ces comptes (boutiques et clients) sont des comptes de test** : avant le lancement, les purger (après une sauvegarde) et repartir de zéro. Sauvegarde : l'offre Free de Supabase n'en fait **aucune** (📄 documentation Supabase : sauvegardes quotidiennes à partir de l'offre Pro) ; en Free, export régulier `supabase db dump` conservé hors de Supabase ; les photos (Storage) ne sont pas dans cet export.

- **Fait (2026-12-15, `HAILANDX.md` §119 et journal)** : **paiement en ligne ouvert à tous les clients** (`settings.payment_mode = chapchappay`, accord du fondateur ; avant : réservé à l'équipe) — le blocage d'une première commande au-delà de 1 000 000 GNF est levé. Fiche produit client réordonnée, champs de catégorie **facultatifs** chez le vendeur, nouvelle connexion Vendeur (connexion client inchangée). **À vérifier** : un seul paiement en ligne en base (7 décembre, 32 000 GNF, annulé) alors que le fondateur dit avoir payé avec succès — reçu demandé.

- **Fait (2026-12-14, `HAILANDX.md` §118) — sécurité des comptes** : le **passage de session entre applications est supprimé** (signalé par le fondateur : un lien de suivi reçu d'un client l'a connecté au compte du client ; un passage Vendeur → panier l'a mis dans un autre compte). Cause : le code `?passage=` d'une adresse valait clé du compte pour qui l'ouvrait en premier, et l'arrivée remplaçait sans prévenir la session ouverte. **Règle de communication désormais : aucune session ne voyage dans une adresse, aucune session n'est remplacée sans action de la personne** ; d'une application à l'autre, numéro + code SMS (même compte partout). Applications corrigées (kit `passage.ts`, Lynx `compteHailand.ts`, tests). **Serveur coupé le 2026-12-14 (accord du fondateur)** : migration `2026-12-14_passage_desactive.sql` **appliquée** (`fn_passage_creer` refuse, `fn_passage_consommer` renvoie toujours vide, codes non utilisés effacés : 0 restant) et fonction `passage` **redéployée** (répond 410) — vérifié ; les anciennes versions en cache ne peuvent plus rien échanger. Aussi le 2026-12-14 : §115 catalogue HailandShop (offres inactives, activation sur « active-les »), §116 test du parcours client (bloquant : `payment_mode = chapchappay_test` empêche une 1re commande > 1 000 000 GNF — décision du fondateur), §117 chantier de navigation corrigé (PR #155).

- **Fait (2026-12-09, `HAILANDX.md` §110.1)** : suites — appartements numérotés selon la **Règle d'Or HailandCode** (de droite à gauche, comme HailandMap : porte 202) ; rang de la porte du client dans le relevé au-delà de 3 appartements par étage ; appartement du client allumé aussi dans le **suivi HailandX**. Migration `2027-01-11_appartement.sql` **appliquée** (accord du fondateur) et vérifiée ; `BASE_DE_DONNEES.md` révision 87. **Reste** : mise en ligne Vercel (limite quotidienne, et branche à fusionner), test sur téléphone.

- **Fait (2026-12-09, `HAILANDX.md` §110)** : **designs des bâtiments en production** (choisis par le fondateur dans l'atelier) — 5 pour la ville, 4 pour Hailand, au choix du livreur dans Flotte ; étages, appartements séparés par des cloisons verticales, **appartement du client allumé** (fiche du lieu §108 ou étage du client) ; **chantier de navigation** : bâtiments construits autour du livreur (120 m), aplatis au loin, animés bâtiment par bâtiment. Aucune migration. **Prochaines étapes** : test sur téléphone ; numéro d'appartement dans le relevé au-delà de 3 par étage (migration, accord requis) ; appartement visible aussi dans HailandX (suivi du client : étage et porte à renvoyer). Déploiements Vercel toujours à relancer.

- **Fait (2026-12-09, `HAILANDX.md` §109)** : Flotte — bouton **jour / nuit** (Papier ↔ Nuit, gardé sur le téléphone) et bouton **3D / 2D** hors navigation. **En cours** : « Atelier des bâtiments » (artefact privé) pour régler un témoin OSM et un témoin Hailand, nuit et papier ; **prochaine étape** : lire les réglages enregistrés par le fondateur et les généraliser dans `packages/ui` (`carteNuit.ts`, `batiments3d.ts`). **Bloqué (externe)** : déploiements Vercel de production après la PR #148 refusés (limite de 100 déploiements par jour) — à relancer.

- **Fait (2026-12-09, `HAILANDX.md` §108)** : **fiche du lieu** (plan validé par le fondateur) — le livreur suivant voit la fiche de l'emplacement vérifié (vue du ciel, façade, 3D, repère, couleur, étage et porte) ; relevé du lieu **après la remise, si le client l'accepte** (type de lieu, bâtiments touchés en pastilles numérotées, cour proposée, portail, fiche par bâtiment) ; HailandMap (Relevés Flotte) affiche la fiche et un plan, et pré-remplit la certification. Modèle commun `lieu.ts` (copie identique HailandX_Scorpion `packages/kit` ↔ HailandMap `src/lib`). **Base partagée** : `2027-01-10_lieu_releve.sql` (`field_surveys.fiche`, `fn_releve_lieu`, fonctions de mission, de photos et de relevés) — ✅ **appliquée le 2026-12-09** (accord du fondateur) et vérifiée. **Prochaine étape** : fusion de la PR, essai sur téléphone, puis étape 4 (nouveau formulaire d'enregistrement de HailandMap sur le même parcours).

- **Fait (2026-12-08 → 09, `HAILANDX.md` §107)** : **cartes Hailand** validées par le fondateur sur aperçus — « Nuit » refaite (anthracite, réseau fin, ville en fil de fer), « Papier » le jour (client, Console), **projecteur de navigation** dans Flotte (rues éclairées autour du curseur, le reste s'éteint ; curseur vert citron debout ; bande de lumière sur l'itinéraire) ; **bâtiments enregistrés en 3D** (verre ambre/vert citron, un trait par étage lu dans `buildings.floor_count`, étiquette flottante) dans Flotte, le suivi du client, la Console et une **3ᵉ vue « Bâtiment 3D »** des adresses. **Base partagée** : `2027-01-09_batiments_3d.sql` (lectures seulement : `fn_declaration_outline` + `niveaux`, `fn_mes_adresses` + `contour`, `fn_parcel_suivi` + contours, `fn_console_carte` + contours) — ✅ **appliquée le 2026-12-09** (accord du fondateur) et vérifiée. HailandMap : le **nombre d'étages** saisi au relevé (`floor_count`) devient visible partout (hauteur du volume). PR [Hailand07/HailandX_Scorpion#147](https://github.com/Hailand07/HailandX_Scorpion/pull/147) ouverte. **Prochaine étape** : fusion, puis test sur téléphone.

- **Fait (2026-12-08, `HAILANDX.md` §106.2)** : suivi du livreur — itinéraire exact publié par Flotte et affiché tel quel au client, **temps réel** (canal privé Supabase Realtime, position chaque seconde), heure d'arrivée sur le vrai trajet. **Base partagée** : table `itineraires_live`, fonctions `fn_itineraire_publier`, `fn_parcel_suivi`, `fn_suivi_peut_ecouter`, `fn_suivi_peut_diffuser`, règles sur `realtime.messages` (migration `2027-01-08_suivi_temps_reel.sql` ✅ appliquée, accord du fondateur ; `BASE_DE_DONNEES.md` révision 84). NavigationX et HailandMap : rien à changer. Dans la PR #146 (avec §106). **Prochaine étape** : fusion, test sur téléphone avec un livreur et un client réels.

- **Fait (2026-12-08, `HAILANDX.md` §106)** : PR #145 (refonte de la Console) **fusionnée**. Corrigé après les tests du fondateur : flèche du livreur accrochée à l'itinéraire dans Flotte (détachée hors route et au bout du trajet, dernier kilomètre), suivi client synchronisé (même itinéraire que le livreur, recalculé dès qu'il change de chemin ; carte effacée quand la mission est rendue ; positions toutes les 3 s). Aucune migration. **Proposé** : publication de l'itinéraire exact et temps réel (Supabase Realtime) — demande un accord pour la base.

- **Fait (2026-12-08)** : `2027-01-07_console_partout.sql` ✅ appliquée (accord du fondateur) et vérifiée ; `BASE_DE_DONNEES.md` révision 83. **Refonte de la Console R1–R6 terminée**, PR unique ouverte sur HailandX_Scorpion (à fusionner par le fondateur). Constat réel : téléphone SMS hors ligne depuis 15 h 26 (signalé par la nouvelle page Santé). **Prochaine étape** : fusion, tests sur téléphone (V6), étude économique, mise en ligne progressive (V7).

- **Fait (2026-12-08, `HAILANDX.md` §105.6)** : **R6** — Console : santé du système (point de couleur dans l'en-tête), anomalies repérées, clôture de la journée, notes internes, accueil selon le rôle. **Refonte de la Console R1–R6 terminée côté code** (branche `claude/busy-cerf-cd22ke`, pas encore de PR). **Bloqué** : `2027-01-07_console_partout.sql` (table `notes_internes`, fonctions de santé, de clôture et de notes ; `BASE_DE_DONNEES.md` révision 82) **attend l'accord du fondateur** avant d'être appliquée. **Prochaine étape** : accord → appliquer la migration → PR unique de la refonte → tests sur téléphone (V6), étude économique, mise en ligne progressive (V7).

- **Fait (2026-12-08, `HAILANDX.md` §105.5)** : **R5** — Console, Pilotage : « Direction » devient **Synthèse** et répond (phrase-verdict, généré − dépensé = résultat, objectif de rentabilité en jauge) ; phrase-réponse en tête de Ventes, Livraison, Clients et marketing, Prévisions. Aucune migration. Branche `claude/busy-cerf-cd22ke`, pas encore de PR. **Prochaine étape** : R6 (santé du système, clôture de journée, résumé du soir, anomalies, accueil selon le rôle).

- **Fait (2026-12-08, `HAILANDX.md` §105.4)** : **R4** — Console, espace **Argent en 5 onglets** (Position : phrase-réponse et barre de la trésorerie ; À payer ; Comptes ; Dépenses ; Rapprochements), nouveau langage visuel sur toute la Console. Aucune migration. Branche `claude/busy-cerf-cd22ke`, pas encore de PR. **Prochaine étape** : R5 (Pilotage), puis R6 (partout : santé du système, clôture de journée, résumé du soir, anomalies).

- **Fait (2026-12-08, `HAILANDX.md` §105.3)** : **R3** — Console, espace Opérations : **Colis en direct** (5 étapes avec délai, retards en rouge), **fiche colis** (historique, personnes, adresse, argent, annulation), page **Livreurs** refaite. **Base partagée** : `fn_console_colis_direct`, `fn_console_colis_fiche` (lecture seule, migration `2027-01-06_colis_direct.sql` ✅ appliquée ; `BASE_DE_DONNEES.md` révision 81). NavigationX et HailandMap : rien à changer. Branche `claude/busy-cerf-cd22ke`, pas encore de PR. **Prochaine étape** : R4 (Argent), puis R5 (Pilotage), R6 (partout).

- **Fait (2026-12-08, `HAILANDX.md` §105.2)** : **R2** — file unique « À traiter » de la Console (urgence, délai, « Je m'en occupe »), accueil « Aujourd'hui » refait, **Console optimisée pour le téléphone** (barre d'onglets en bas, 27 pages vérifiées à 390 px). **Base partagée** : table `prises_en_charge` + `fn_console_a_traiter` / `fn_console_prendre` / `fn_console_lacher` (migration `2027-01-05_file_a_traiter.sql` ✅ appliquée, accord du fondateur ; `BASE_DE_DONNEES.md` révision 80). NavigationX et HailandMap : rien à changer. Branche `claude/busy-cerf-cd22ke`, pas encore de PR (la Console en ligne lit déjà la nouvelle fonction sans risque : l'ancienne Console ne l'appelle pas). **Prochaine étape** : R3 (Opérations), puis R4–R6.

- **Fait (2026-12-08, `HAILANDX.md` §105)** : **refonte de la Console** proposée (canevas Artifact) et **validée par le fondateur** : 7 espaces (Aujourd'hui, À traiter, Opérations, Commerce, Argent, Pilotage, Administration), 7 règles, plan R1–R6. **R1 fait** (branche `claude/busy-cerf-cd22ke`, pas encore de PR) : nouveau style (Geist, citron réservé à la marque), barre latérale qui se déplie au survol et peut rester ouverte, onglets par espace, recherche Ctrl K. Aucune migration. **Prochaine étape** : R2 (Aujourd'hui + À traiter, avec une petite table des prises en charge « Je m'en occupe » — migration à faire valider), puis R3–R6. Ensuite : tests sur téléphone (V6), étude économique, mise en ligne progressive (V7).

- **Fait (2026-12-08)** : PR HailandX_Scorpion#144 **fusionnée par le fondateur**, les 4 applications (HailandX, Vendeur, Flotte, Console) **en ligne** ; `2026-12-30_versement_direct_ferme.sql` ✅ appliquée et vérifiée (versements et retraits seulement après approbation du rôle finance ; `BASE_DE_DONNEES.md` révision 79). PR **HailandMap_EMC#135** ouverte (Revue → Chemins, DK2). **Prochaines étapes, dans l'ordre du fondateur** : tests sur téléphone (V6), étude des points économiques (tarification par zone, frais de paiement, commission par catégorie), mise en ligne progressive (V7).

- **Fait (2026-12-08, `HAILANDX.md` §104.27)** : PR [Hailand07/HailandX_Scorpion#144](https://github.com/Hailand07/HailandX_Scorpion/pull/144) ouverte (tout le plan §104) et surveillée. **Demandes de retrait** des vendeurs et livreurs désormais **préparées par l'équipe puis approuvées par le rôle finance** (comme les versements). **Base partagée** : `payout_requests.prepare_par` / `prepare_le` / `prepare_ref` / `meme_personne`, fonctions `fn_withdraw_preparer`, `fn_withdraw_approuver`, `fn_withdraw_preparation_retirer` (migration `2027-01-04_retrait_approbation.sql` ✅ appliquée ; `BASE_DE_DONNEES.md` révision 78). ⏳ Après fusion et mise en ligne de la Console : `2026-12-30_versement_direct_ferme.sql` (ferme `fn_payout_record` et `fn_withdraw_done` aux applications).

- **Fait (2026-12-07 → 08, `HAILANDX.md` §104.19–§104.26) — plan §23 terminé côté code** : **Console** — Direction (5 questions, 12 indicateurs, périodes comparées, détail de chaque chiffre), pôles **Commerce**, **Flotte et logistique**, **Croissance**, **Prévisions** (seuil, simulations 10 → 1 000 colis/jour), **Administration et contrôle** (versement préparé par l'équipe puis **approuvé par le rôle finance**, contrôles, 12 rapports mensuels), **Dossiers** de chaque acteur, **carte en direct** (domiciles sur demande, notés au journal), **historique des trajets** ; menu en 6 pôles. **HailandMap** — **Revue → Chemins** (DK2 : affiner, certifier, rejeter les chemins du dernier kilomètre ; `HAILANDMAP.md` §13). **Flotte et suivi HailandX** — chemin certifié en pointillé jusqu'à la porte (DK3). **Sécurité S1** — 29 tables pouvaient être vidées par n'importe quel compte connecté (`TRUNCATE`) : corrigé.
  - **Base partagée** (accord du fondateur pour toutes les migrations du plan) : `2026-12-27_direction` → `2027-01-03_securite_truncate` ✅ appliquées et vérifiées sur la vraie base ; nouvelle table `versements_a_approuver`, colonnes `chemins_dernier_km.points_certifies` / `longueur_certifiee_m` ; `BASE_DE_DONNEES.md` révision 77. NavigationX : rien à changer.
  - ⏳ **Après la fusion et la mise en ligne de la Console** : appliquer `2026-12-30_versement_direct_ferme.sql` (ferme le versement direct ; avant, il casserait le bouton « Versé » de l'ancienne Console).
  - **Rien n'est encore en ligne côté applications** : une seule PR (HailandX_Scorpion) + les branches de HailandMap_EMC et Lynx. **Prochaine étape** : fusion, puis **tests sur téléphone** avec le fondateur (V6, V7). **À faire par le fondateur** : saisir comptes et charges fixes (Comptabilité), rôle finance de l'associé à vérifier dans Contrôle → Équipe.

- **Fait (2026-12-07, `HAILANDX.md` §104.17–§104.18)** : **V4** (ouverture « Où j'en suis », Boutique en 4 groupes, relevé de l'argent, qualité de service) et **V5** (boutique prévenue quand un livreur accepte ou retire ; actualisation uniforme). **Chantier Vendeur V1–V5 terminé côté code.** **Base partagée** : `notify_parcel_events` (migration `2026-12-26_vendeur_prevenu.sql` ✅ appliquée ; `BASE_DE_DONNEES.md` révision 70). **Rien n'est encore en production côté applications** : tout est sur la branche `claude/busy-cerf-cd22ke` de HailandX_Scorpion (une PR à ouvrir sur demande du fondateur) ; les migrations, elles, sont appliquées. **Prochaine étape** : C4 → C12 (Console), DK2 (HailandMap), DK3, puis S1, V6, V7.

- **Fait (2026-12-07, `HAILANDX.md` §104.15–§104.16)** : **V2** (accueil Vendeur en 5 blocs, commandes par urgence, suivi en 8 étapes) et **V3** (produits : états et alertes de stock, bilan groupé, publication en une seule opération). **Base partagée** : fonctions `fn_produit_publier`, `fn_produit_modifier` (migration `2026-12-25_produit_en_une_operation.sql` ✅ appliquée ; `BASE_DE_DONNEES.md` révision 69), aucune table changée. **Prochaine étape** : V4 (ouverture, Boutique, Argent en relevé, statistiques).

- **Fait (2026-12-07, `HAILANDX.md` §104.14)** : **C3** — comptabilité de l'entreprise dans la Console (trésorerie, dépenses, rapprochements) et **rôle finance** (fondateur et associé). **Base partagée** : colonne `agents.finance`, tables `comptes_tresorerie`, `mouvements_tresorerie`, `depenses`, `rapprochements`, 11 fonctions (migration `2026-12-24_comptabilite.sql` ✅ appliquée ; `BASE_DE_DONNEES.md` révision 68). Rien à changer dans HailandMap et NavigationX (la colonne `agents.finance` a une valeur par défaut). **À faire par le fondateur** : saisir les comptes réels et les charges fixes. **Prochaine étape** : V2 → V5.

- **Fait (2026-12-07, `HAILANDX.md` §104.13)** : **T1 + DK1** — Flotte enregistre le trajet des livreurs pendant le service et collecte le **chemin du dernier kilomètre** à chaque remise. **Base partagée** : nouvelles tables `trajets_points` et `chemins_dernier_km`, fonctions `fn_trajet_points`, `fn_dernier_km`, `private.distance_m` (migration `2026-12-23_trajets_dernier_km.sql` ✅ appliquée, accord du fondateur ; `BASE_DE_DONNEES.md` révision 67). **HailandMap** : les agents peuvent déjà lire `chemins_dernier_km` ; l'écran de vérification (DK2) reste à faire. **Sécurité (S1)** : 38 tables donnent `TRUNCATE` à `anon` / `authenticated` (droits par défaut de Supabase), à retirer. **Prochaine étape** : C3 (dépenses, trésorerie, rapprochement).

- **Fait (2026-12-07, `HAILANDX.md` §104.9–§104.12)** : Phase 0 décidée (`ECONOMIE_HAILAND.md` révision 2) ; **C1** rapport d'audit du grand livre ; **V1** Vendeur fiable (erreurs jamais affichées comme vide) ; **C2** chiffres justes de la Console. **Base partagée** : migration `2026-12-22_chiffres_justes.sql` ✅ appliquée (accord du fondateur pour toutes les migrations du plan) — `ledger_entries` : sortes `marge_livraison`, `frais_paiement`, `frais_paiement_ajustement`, déclencheur `payments_frais`, fonctions `fn_console_chiffres` / `fn_console_soldes` (`BASE_DE_DONNEES.md` révision 66). Rien à changer dans HailandMap et NavigationX. **Prochaine étape** : T1 + DK1 (trajets et dernier kilomètre).

- **Fait (2026-12-07, `HAILANDX.md` §103.28)** : **nettoyage de toute l'activité de test** (accord du fondateur) — commandes, colis, paiements, grand livre, SMS, notifications, litiges, avis effacés ; stock rendu ; portefeuilles et espèces à 0 ; copie de secours dans le schéma `sauvegarde_20261206`. Boutiques, produits, comptes et adresses gardés.
- **Décidé (2026-12-07, fondateur) — §23** : **plan de travail Économie + Console + Vendeur + dernier kilomètre**, d'après les audits de ChatGPT suivis « à la lettre » et deux pages manuscrites du fondateur. Nouveau document partagé **`ECONOMIE_HAILAND.md`** (révision 1, Phase 0). Lots et ordre : `HAILANDX.md` §104. Décisions : trajets et chemins gardés pour toujours ; domiciles des clients visibles dans la Console par les fondateurs et les opérateurs ; T1 + DK1 lancés tôt. **Prochaine étape** : décisions du fondateur sur `ECONOMIE_HAILAND.md` (commission, part du livreur, tarification par zone, frais de paiement, réserve, rôle « finance ») et lot C1 (audit du grand livre, lecture seule). **HailandMap** : lot DK2 (vérifier et certifier les chemins du dernier kilomètre) à venir.

- **Fait (2026-12-06) — refonte de Flotte, lots L0 et L1 (`HAILANDX.md` §103.16–§103.17)** : décisions du fondateur (une seule mission, SMS « Nouvelle mission », déplacement payé compté dans les gains). L0 (code) : erreurs des missions et coupures de réseau enfin distinguées. L1 : **base partagée** — `private.mission_en_cours`, `fn_courier_accept` et `fn_retour_accepter` refusent une 2ᵉ mission (`UNE_SEULE_MISSION`) ; migration `2026-12-19_une_seule_mission.sql` ✅ appliquée et vérifiée. ⚠️ Un compte livreur d'essai a 9 colis en cours en production (nettoyage à décider). **Prochaine étape** : L2 (squelette et Activité), maquettes d'abord.

- **Décidé (2026-12-06, fondateur) — `HAILANDX.md` §103** : **refonte UX/UI de Hailand Flotte selon le plan de ChatGPT, adopté tel quel** (« nous allons l'appliquer ») : Flotte organisée autour de l'activité du livreur (Activité · Missions · Gains · Retours · Aide), états clairs (jamais une liste vide pour une erreur), une seule mission active (à confirmer), notifications de nouvelle mission. 4 anomalies vérifiées dans le code (message vendeur « livreurs prévenus », erreur affichée « aucune mission », missions simultanées possibles, coupure réseau affichée « mission plus à vous »). **Rien n'est codé. Prochaine étape** : spécifications écran par écran, validées par le fondateur, puis P0 → P3.
- **Fait (2026-12-06)** : production remise à jour (Flotte, Console, Vendeur sur la PR #136, HailandX sur la #138). ⚠️ Vercel annule le déploiement d'un commit qui ne touche que la documentation (« Ignored Build Step ») et « Redeploy » d'un ancien déploiement remet l'ancien code : déployer le dernier commit qui touche l'application.

- **Décidé (2026-12-03, fondateur) — §22** : objectif final de HailandX = **tous les vendeurs des réseaux sur une même plateforme** (Amazon + Shopify). **Règle** : client venu **par le lien d'un vendeur → il ne voit que ce vendeur** ; client venu **par l'application → il voit tous les vendeurs**. Place de marché pas encore ouverte (mode « lien seulement » pour le début).
- **Fait (2026-12-03, `HAILANDX.md` §97–§101)** : carte de suivi au design de Flotte, curseur « C », page « Votre commande » réorganisée, « Où livrer ? » (Mon adresse · Ma position · Un quartier), aperçu WhatsApp des produits neufs corrigé. PR #136–#138 fusionnées ; ⚠️ Flotte, Console, HailandMap à redéployer (limite Vercel). **Prochaine étape** : grand test du parcours client (`HAILANDX.md` §99), sur feu vert du fondateur.

- **Décidé (2026-12-03, fondateur)** : **NavigationX est mis à l'écart pour le moment** — il n'est concerné par aucun chantier en cours ; on ne touche plus à son code. Seule sa documentation partagée (ce document, `BASE_DE_DONNEES.md`) continue d'être recopiée dans `Hailand07/Lynx` quand HailandX ou HailandMap changent.
- **Fait (2026-12-03)** : PR #130 (HailandX) fusionnée : phases 1 et 2 des comptes en ligne ; migration `2026-12-16_code_secret.sql` appliquée. **HailandMap** reconnaît aussi les fondateurs (accueil à leur prénom, code d'accès personnel, sans SMS ; `HAILANDMAP.md` §9 bis).

- **Fait (2026-12-02, `HAILANDX.md` §93–§94)** : **garantie réglable par catégorie et par produit** (Console → Garanties ; aucune, 1 h, 24 h, 48 h, 7 jours ; « non ouvert seulement » ; figée à la commande) et **signalement après remise** limité à 3 motifs, un article, 1 à 3 photos, pendant la garantie ; preuves livreur et client côte à côte (Console, Vendeur).
  - **Base partagée** : migration `2026-12-15_garanties.sql` ✅ **appliquée en production le 2026-12-02 par le fondateur** (éditeur SQL : la confirmation du connecteur Supabase ne lui parvenait pas), vérifiée (fonctions identiques au dépôt, droits). `BASE_DE_DONNEES.md` révision 58.
  - **Comptes (§94)** : plan validé ; phase 0 faite (texte du code SMS, réglages Supabase par le fondateur, **essai réel réussi** : le code part par la passerelle Android du fondateur, pas de Twilio).
  - **Plan de référence des comptes** (phases 0 à 4, à suivre tel quel) : `HAILANDX.md` §94. Secours Twilio reporté (décision du fondateur).
  - **Phase 1 faite** (clients sans mot de passe, écrans validés). ⚠️ Commun à toutes les applications : le SMS du code de connexion finit désormais par `@hailandx-hdxk.vercel.app #123456` (remplissage automatique dans HailandX ; ignoré ailleurs).
  - **Phase 2 faite côté code** (code secret vendeurs/livreurs, mots de passe supprimés) ; **fondateurs reconnus au numéro partout, sans SMS** (accueil à leur prénom, code d'accès Supabase). Base partagée : `codes_secrets`, `fn_connexion_fondateur` (migration `2026-12-16_code_secret.sql`, ✅ appliquée le 2026-12-03 avec l'accord du fondateur ; `BASE_DE_DONNEES.md` révision 59). HailandMap et NavigationX devront appeler `fn_connexion_fondateur` pour le même accueil.
  - **Fait** : SMS « Nouvelle connexion » (vendeurs, livreurs, équipe) et Journal des connexions de l'équipe. Base partagée : table `appareils_connus`, `fn_connexion_appareil`, sorte de SMS `connexion` (migration `2026-12-17_nouvelle_connexion.sql`, ✅ appliquée le 2026-12-03 avec l'accord du fondateur ; `BASE_DE_DONNEES.md` révision 61). HailandMap l'appelle aussi (application `hailandmap`).
  - **Anti-fraude étape 4 (`HAILANDX.md` §95)** : code et tests faits (remboursement après retour par un livreur Hailand, historique du client et page Clients, paiement à la livraison selon l'historique). Base partagée : tables `retours`, `clients_especes`, statut de litige `retour` (migration `2026-12-18_anti_fraude.sql`, ✅ appliquée le 2026-12-03 avec l'accord du fondateur ; `BASE_DE_DONNEES.md` révision 63). Rien à changer dans HailandMap.
  - **Prochaine étape** : fusion de la PR §95 et essai par le fondateur.

- **Fait / décidé (2026-12-02, `HAILANDX.md` §90–§91)** : « Mes commandes » refaite ; **vérification du produit à la porte** (le code vaut accord sur l'état visible ; photo du produit à la remise). SMS « en route » mis à jour (`2026-12-14_sms_verifier.sql`, ✅ appliquée, accord du fondateur ; `BASE_DE_DONNEES.md` révision 57).
  - **Décidé, à faire** : signalement avec photos et motifs limités ; **garantie réglable par catégorie et par produit** (aucune, 1 h, 24 h, 48 h…) ; remboursement après retour du produit ; historique des litiges par client et paiement à la livraison retiré au-delà d'un seuil. Chaque modification de base avec l'accord du fondateur.

- **Fait (2026-12-01 → 02, `HAILANDX.md` §87–§89)** : nouveau chargement « taquin » (losanges citron) dans les 3 applications ; commande en 3 étapes avec une page « Livraison » dédiée ; cartes d'adresse avec vue du ciel et façade, adresse de livraison actuelle en premier, « Livrer à un autre endroit ».
  - **Base partagée** : `fn_releve_accepter` (approbation HailandMap) nomme le quartier dans la notification et le SMS ; le nom Domicile / Travail reste en base pour HailandMap mais n'est plus montré au client (migration `2026-12-13_sms_adresse_quartier.sql`, ✅ **appliquée le 2026-12-02** avec l'accord du fondateur). `BASE_DE_DONNEES.md` révision 56.
  - **Prochaine étape** : fusion, puis essai réel de bout en bout par le fondateur.

- **Fait (2026-12-01, `HAILANDX.md` §86)** : **« Mon espace »** pour le client venu par un lien (bouton sur la fiche et la boutique ; page avec Mes commandes, Mes adresses, Mes informations ; aucun lien vers l'accueil). Écrans validés par le fondateur.
  - **Base partagée** : `sms_outbox.kind` accepte `adresse` ; `fn_releve_accepter` (approbation dans HailandMap) met en file un SMS « adresse enregistrée » au client avec le lien de « Mes adresses » (accord du fondateur pour le SMS). Migration `2026-12-12_sms_adresse.sql` ✅ **appliquée en production le 2026-12-01** avec l'accord du fondateur. `BASE_DE_DONNEES.md` révision 55.
  - **Prochaine étape** : fusion des PR, puis essai réel de bout en bout.

- **Fait (2026-12-01, `HAILANDX.md` §85, lot 4)** : page **« Mes adresses »** dans HailandX (façade relevée par le livreur, vue du ciel, quartier, Hailand Code, badge « Certifiée »). **Base partagée** : fonction de lecture `fn_mes_adresses` (migration `2026-12-11_mes_adresses.sql`, ✅ **appliquée en production le 2026-12-01** avec l'accord du fondateur). Le nouveau parcours §82–§85 est complet : commande sans adresse → appel du livreur → relevé à la porte → approbation HailandMap → adresse visible et proposée au paiement.
  - **Prochaine étape** : essai réel de bout en bout par le fondateur (commande, livraison avec relevé, approbation, « Mes adresses »).

- **Fait (2026-12-01, `HAILANDX.md` §84, lot 3)** : **HailandMap → Revue → « Relevés Flotte »** — l'agent voit chaque relevé (façade, porte, nom, repère, livreur) et l'approuve (adresse du client créée à la porte ; niveau 3 si la porte est dans un bâtiment certifié, sinon « Certifier ce bâtiment ») ou le refuse avec un motif.
  - **Base partagée** : `field_surveys.address_id`, `fn_releves`, `fn_releve_accepter`, `fn_releve_refuser`, `fn_proof_readable` élargie aux agents pour les façades (migration `2026-12-10_releve_decision.sql`, ✅ **appliquée en production le 2026-12-01** avec l'accord du fondateur).
  - Les points « appel » ne sont plus montrés comme adresses dans NavigationX ni comme demandes dans HailandMap.
  - **Prochaine étape** : lot 4 (« Mes adresses » dans HailandX).

- **Fait (2026-12-01, `HAILANDX.md` §83, lot 2)** : Flotte — pour une commande « à guider par appel », le livreur appelle le client pour les indications, puis à la porte **relève l'emplacement** (position, photo de façade, nom de l'adresse) avec la remise.
  - **Base partagée** : nouvelle table `field_surveys` (relevés à vérifier) et `fn_releve_emplacement` (migration `2026-12-09_releve_livreur.sql`, ✅ **appliquée en production le 2026-12-01** avec l'accord du fondateur). `BASE_DE_DONNEES.md` révision 49.
  - **Prochaine étape** : lot 3 dans **HailandMap** (onglet des relevés : approuver ou refuser ; approuvé = adresse niveau 3 rattachée au client), puis lot 4 (« Mes adresses » dans HailandX).

- **Décidé / fait (2026-12-08, `HAILANDX.md` §82, lot 1)** : **plus d'étape « adresse »** dans HailandX.
  - Le client n'indique plus chez lui sur la vue satellite ; **le livreur l'appelle pour les indications, la première fois seulement**, puis relève l'emplacement sur place (lot 2) ; HailandMap l'approuve (lot 3) ; le client le voit dans « Mes adresses » (lot 4).
  - **Base partagée** : `declarations.located_by` accepte `appel` ; `fn_point_appel`, `fn_delivery_quote_at` (migration `2026-12-08_guidage_appel.sql`, ✅ **appliquée en production le 2026-12-01** avec l'accord du fondateur, avant la fusion). `BASE_DE_DONNEES.md` révision 47.
  - **Prochaine étape** : validation du lot 1, puis lots 2 (Flotte), 3 (HailandMap), 4 (« Mes adresses »).

- **Fait (2026-12-07, `HAILANDX.md` §78)** : **parcours client refait écran par écran** à la demande du fondateur.
  - Fiche épurée : WhatsApp toujours présent, prix en grand, 2 garanties, quartier de la boutique.
  - Panier, Adresse et Paiement sont 3 étapes séparées.
  - Animation « commande lancée » en plein écran.
  - Aperçu : l'état en grand et le code de remise.
  - **Écrans validés par le fondateur.**
  - **Base partagée** : nouvelle fonction en lecture `fn_shop_quartier` (migration `2026-12-07_quartier_boutique.sql`), **appliquée en production le 2026-12-07** avec l'accord du fondateur.
  - **Prochaine étape** : fusionner les PR (HailandX_Scorpion #111, Lynx #125, HailandMap_EMC #115), puis essayer le parcours sur téléphone.

- **Fait (2026-12-06, `HAILANDX.md` §77)** : **alertes SMS de l'équipe** vers le numéro spécial du fondateur et ceux des admins (gérés par le fondateur dans Console → SMS) : commande à confirmer depuis 15 min, colis sans livreur 45 min, litige, colis abîmé, demande de retrait, livreur au plafond d'espèces, téléphone SMS hors ligne (Twilio si configuré, sinon Console), bilan du soir à 20 h ; SMS livreur « plafond atteint » et vendeur/livreur « versement envoyé » ; la base déclenche elle-même l'envoi chaque minute (pg_cron + pg_net). **Base partagée** : table `team_alert_phones`, colonnes `sms_outbox.audience`/`dedupe_key`, 3 réglages, extension `pg_net` (migration `2026-12-06_alertes_equipe.sql`, ✅ appliquée ; `BASE_DE_DONNEES.md` révision 45) — rien à changer dans HailandMap et NavigationX. **Bloqué** : déploiements Vercel suspendus 24 h (limite atteinte par le fondateur) : nouvelle page Console et route de veille en attente. **Prochaine étape** : ajouter le numéro du fondateur (Console → SMS après le déploiement, ou directement en base sur sa demande), crochet « Send SMS » de Supabase.
- **Fait (2026-12-05, `HAILANDX.md` §76)** : page Console « SMS » refaite (état du téléphone passerelle, chiffres sur 24 h, filtres, numéros et codes masqués, relance) ; nouveaux SMS client « commande reçue » (espèces, lien du suivi) et « colis annulé ». **Base partagée** : `sms_outbox.kind` + `commande`, `annule`, déclencheur sur `delivery_events`, `fn_console_sms_retry` (migration `2026-12-05_sms_console.sql`, ✅ appliquée ; `BASE_DE_DONNEES.md` révision 43) — rien à changer dans HailandMap et NavigationX. **Proposé (à décider)** : SMS « colis remis + avis », vendeur « livreur en route pour retirer », alertes au fondateur. **En cours chez le fondateur** : crochet « Send SMS » de Supabase pour le code de connexion.
- **Fait (2026-12-04, `HAILANDX.md` §75, suite)** : **la passerelle SMS est en service** (téléphone Samsung du fondateur, puce guinéenne) : SMS d'essai remis, confirmations de remise branchées. Cause des premiers échecs : Android bloquait la permission SMS (application installée par APK, « paramètres restreints »). **Prochaine étape** : activer le code de connexion par SMS (crochet « Send SMS » de Supabase + `SUPABASE_SMS_HOOK_SECRET`), vérifier qu'un vrai SMS de livraison passe à « Remis au téléphone » dans la Console.
- **Fait (2026-12-04, `HAILANDX.md` §75)** : **décidé** — les SMS partent d'un téléphone Android avec une puce guinéenne du fondateur (application SMS Gateway for Android, sms-gate.app), Twilio en secours. Branché : envoi, confirmations de remise (Console « Remis au téléphone »), code de connexion par SMS via le crochet « Send SMS » de Supabase. **Base partagée** : `sms_outbox.status` accepte `remis`, colonne `delivered_at`, fonction `fn_sms_delivery` (migration `2026-12-04_sms_remise.sql`, ✅ appliquée ; `BASE_DE_DONNEES.md` révision 42) — rien à changer dans HailandMap et NavigationX. **Bloqué** : le fondateur installe l'application sur un téléphone avec une puce dédiée, puis ajoute dans Vercel `SMSGATE_USERNAME`, `SMSGATE_PASSWORD`, `SMSGATE_SIGNING_KEY` (et `SUPABASE_SMS_HOOK_SECRET` après avoir activé le crochet dans Supabase). **Prochaine étape** : premier essai d'envoi, vérifier que la remise remonte, puis le code de connexion.
- **Fait (2026-12-03, `HAILANDX.md` §74)** : migration du lot F appliquée (incidents à la porte ; colis abîmé : l'équipe décide, choix laissé à Claude). **Lot G** : une fiche produit pour chacune des 31 catégories, 1 à 3 champs obligatoires par catégorie sous le prix dans Vendeur (publication bloquée tant qu'ils manquent), règles de retour étendues aux nouvelles catégories. Aucune migration ; `BASE_DE_DONNEES.md` révision 40. **Les 7 lots du flux client cible (A → G) sont faits.** **Bloqué** : SMS (variables Twilio absentes de Vercel) ; connexion par code SMS à vérifier ; captures iPhone (fondateur). **Prochaine étape** : essais sur téléphone (client, livreur, vendeur), puis brancher Twilio.
- **Fait (2026-12-03, `HAILANDX.md` §73)** : migration du lot E appliquée (SMS de livraison). **Lot F** (Flotte autonome) : alerte son + vibration des nouvelles missions, écran allumé en service, jauge des espèces à reverser, position filtrée et lissée, incidents à la porte (client absent avec 10 min d'attente et SMS, colis refusé ou abîmé avec motif et photo, retour à la boutique), Console « Incidents de livraison ». **Base partagée** : colonnes d'incident sur `parcels`, réglage `absent_attente_min`, sorte de SMS `attente` (migration `2026-12-03_incidents_livraison.sql`, ⏳ à appliquer ; `BASE_DE_DONNEES.md` révision 39) — rien à changer dans HailandMap et NavigationX. **Décidé (à confirmer)** : un colis abîmé est remboursé en entier au client, sans indemnité automatique du livreur ; l'équipe décide avec la photo. **Bloqué** : SMS (variables Twilio absentes de Vercel). **Prochaine étape** : appliquer la migration du lot F, essayer sur téléphone, puis lot G (catégories de produits pour la publication des vendeurs).
- **Fait (2026-12-02, `HAILANDX.md` §71–§72)** : PR du lot C fusionnée. **Lot D** (récapitulatif, reçu, règles d'annulation et de retour) et **lot E** (SMS de livraison : code de remise au départ du colis, « livreur à 10 min », vendeur prévenu à la confirmation ; arrivée du livreur dans le suivi). **Base partagée** : nouvelle table `sms_outbox` (migration `2026-12-02_sms_suivi.sql`, ✅ appliquée le 2026-11-29 ; `BASE_DE_DONNEES.md` révision 38) — rien à changer dans HailandMap et NavigationX. **Bloqué** : aucun SMS ne part tant que les variables Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`) ne sont pas dans le projet Vercel `hailandx-scorpion` (constaté : absentes). **Prochaine étape** : lot F (Flotte autonome : alertes, espèces, client absent, colis refusé).

- **Fait (2026-12-01)** : migration du lot C (`2026-12-01_appel_confirmation.sql`) **appliquée en production** (accord du fondateur ; `BASE_DE_DONNEES.md` révision 36). ⚠️ **Urgent** : fusionner la PR du lot C — sans elle, la Console n'a pas « Commandes à confirmer » et les nouvelles commandes attendent sans que le vendeur soit prévenu.

- **Fait (2026-12-01, `HAILANDX.md` §70)** : migration du lot B (`declarations.contact_phone`) **appliquée en production** (accord du fondateur). **Lot C** (code) : compte créé avec le nom et le numéro (mot de passe choisi plus tard, rappel) ; **appel de confirmation Hailand** — chaque nouvelle commande attend l'appel de l'équipe (Console « Commandes à confirmer ») avant que le vendeur soit prévenu. **Base partagée** : colonnes d'appel sur `orders`, réglage `confirmation_appel` (migration `2026-12-01_appel_confirmation.sql`, ⏳ à appliquer ; `BASE_DE_DONNEES.md` révision 35) — rien à changer dans HailandMap et NavigationX. **À vérifier** : la connexion par code SMS en production (seul retour d'un client sans mot de passe). **Prochaine étape** : lot D (récapitulatif, reçu, textes d'annulation et de retour).

- **Fait (2026-11-30, `HAILANDX.md` §69)** : **lot B, nouvelle étape adresse** (code) — question unique, aide en 2 pages une fois par téléphone, mesure avec l'animation et une jauge, recherche du quartier avec ses limites pour placer le point soi-même + numéro d'une personne sur place, page « Adresse prête » avec vue satellite et partage du Hailand Code. **Base partagée** : nouvelle colonne `declarations.contact_phone` (migration `2026-11-30_contact_sur_place.sql`, ⏳ à appliquer avec l'accord du fondateur ; `BASE_DE_DONNEES.md` révision 34) — HailandMap et NavigationX ne la lisent pas et n'ont rien à changer. **Bloqué** : captures iPhone d'autorisation et numéro de service Hailand (fondateur). **Prochaine étape** : lot C (identité légère + appel de confirmation depuis la Console).

- **Décidé / fait (2026-11-29, `HAILANDX.md` §68)** : **flux client cible validé** par le fondateur (ses 12 pages manuscrites + avis de Claude) : lien → fiche produit directement (bandeau « Nouveau ? » au lieu de pages de bienvenue) → nom + téléphone sans code (l'appel de confirmation Hailand vérifie le numéro) → **adresse demandée une seule fois** (« Êtes-vous à l'endroit où vous recevrez le colis ? » ; sinon lien à un proche, point sur la carte + numéro d'un proche, ou rappel par SMS sans payer) → paiement → appel de confirmation depuis la Console avant que le vendeur prépare → suivi, SMS à 10 min → remise par code. Espèces à la livraison gardées. Documents (Claude Docs, privés) : « Audit du parcours client et de la Flotte », « Flux client HailandX — version cible ». **Plan en 7 lots** : A informations justes → B nouvelle étape adresse → C identité légère + appel de confirmation → D récapitulatif, reçu, textes d'annulation et de retour → E suivi et SMS → F Flotte autonome → G publication vendeur par catégorie. **Lot A fait** (code) : gain du livreur = frais × part (la Flotte affichait le frais entier), jour de livraison sur les missions, vrai créneau sur la fiche et l'aperçu du lien, 3 garanties en icônes, animations Lottie du fondateur. **Fait** : migration `2026-11-29_missions_jour_livraison.sql` appliquée en production (accord du fondateur) ; `courier_share_bps` vérifié à 9000 (90 %). **Bloqué / à faire** : fusionner la PR du lot A ; captures iPhone d'autorisation (fondateur) pour le lot B ; compte d'envoi de SMS pour le lot E. **Prochaine étape** : lot B (étape adresse).

- **Fait (2026-11-26)** : migration du **créneau et de la zone de livraison appliquée en production** (accord du fondateur, `HAILANDX.md` §64, `BASE_DE_DONNEES.md` révision 33) : lundi–samedi 14 h–18 h, commande avant 13 h livrée le jour même, zone Ratoma — à ajuster dans Console → Paramètres selon le livreur partenaire. **Accord de livraison** du livreur partenaire rédigé (document Claude Docs « Accord de livraison — livreur partenaire Hailand », https://claude.ai/artifact/HE4HcsUx9QgBv6beBSxDTZ, privé). Prochaine étape : recruter le livreur (annonce, entretien, essai), l'ajouter dans Console → Livreurs ; le fondateur livre en attendant et note temps, distances, paniers et paiements pour refaire le prévisionnel.

- **Changement (2026-11-26)** : l'ami du fondateur **ne pourra pas livrer**. **Décidé** : marche 1 avec un **livreur partenaire qui a déjà sa moto ou son scooter**, payé à la course (90 % des frais de livraison), à recruter maintenant ; en attendant, **le fondateur livre lui-même** les premiers jours. Scooter de 12 M : même condition (≥ 8 commandes/jour pendant 4 semaines). Ajout d'un livreur : Console → Livreurs (pas de candidature publique). Créneau et zone (`HAILANDX.md` §64) à régler selon les horaires et la zone du futur livreur, après application de la migration (accord du fondateur).

- **Fait (2026-11-26)** : **plan d'affaires et prévisionnel** pour les investisseurs familiaux (Chérif, les oncles), document « Hailand — Plan d'affaires et prévisionnel » (Claude Docs : https://claude.ai/artifact/CLbyffcxcDvTzhUSQHFwWd, privé tant que le fondateur ne le partage pas). Points clés : commission 8 % seule au début, abonnement + commission réduite plus tard ; ≈ 8 100 GNF par commande (scooter du livreur) ou ≈ 11 100 GNF (scooter de Hailand, livreur à 50 % des frais) ; charges ≈ 850 000 GNF/mois + 420 000 par scooter ; seuil ≈ 4 commandes/jour ; scooter de 12 M à la **marche 2** seulement (≥ 8 commandes/jour pendant 4 semaines), remboursé en ≈ 14 mois à 8/jour, 6,5 mois à 12/jour ; besoin marche 2 ≈ 19,3 M GNF ; règle de partage des gains (réserve, 50 % investisseurs, 40 % croissance, 10 % fondateur). Hypothèses à vérifier pendant la marche 1 (panier moyen, frais réels, part en ligne, assurance, électricité).

- **Noté (2026-11-26, §21)** : idée d'Elhaj — **services d'IA pour les vendeurs** (fiche produit depuis une photo, photo propre, textes, assistant client, mise en situation, essayage virtuel), coûts estimés, formules Gratuit / Pro / Business / crédits proposées. Pas pour maintenant (règle de l'escalier). Fait le même jour : position à l'étape « adresse » corrigée (`HAILANDX.md` §66).

- **Décidé (2026-11-23, §20.4)** : **règle de l'escalier** — on ne passe à la marche suivante que si la précédente marche vraiment ; **première marche : l'e-commerce** (boutiques HailandX, 3 vendeurs, un livreur, Ratoma, 14 h–18 h). Colis, repas et transport de personnes attendent. Critères « la marche marche » proposés, à fixer par le fondateur.

- **Décidé / proposé (2026-11-23, §20)** : vision « livreur de référence » — boutiques, **colis**, **repas**, plus tard **transport de personnes**, Flotte 100 % électrique. Avis de Claude : ordre boutiques → colis → repas en essai → transport de personnes ; **une seule application client** (HailandX avec onglets), une application par métier côté professionnels (Vendeur avec mode restaurant, Flotte pour tous les livreurs, Console). **Prochaine étape** : réussir l'e-commerce (première marche) ; « Envoyer un colis » ensuite seulement.

- **Fait / à faire (2026-11-22, `HAILANDMAP.md` §11)** : HailandMap, chantier « relevé sur le terrain » — outils réduits à Sélection et Tracer ; GPS en suivi continu avec précision réelle ; recherche de quartiers, lieux et coordonnées ; commune et quartier par les vraies limites. **À faire** : ajuster le contour et le point d'entrée ; 🗄️ déplacer un contour, corriger quartier et commune, compléter une concession (migration, accord du fondateur). Le fondateur ajoutera d'autres demandes.

- **Décidé / fait (2026-11-22, `HAILANDX.md` §64)** : la **Flotte Hailand roulera en scooters et motos électriques** ; au départ, un livreur (ami du fondateur, son scooter) **du lundi au samedi, 14 h–18 h**, basé à Kobaya ; **zone : Ratoma**. Créneau et zone réglables dans la Console ; jour promis affiché au client et au vendeur ; commande hors zone refusée. Base : `orders.delivery_date` + 5 réglages (`BASE_DE_DONNEES.md` révision 32) — ⏳ migration à appliquer avec l'accord du fondateur. Prochaine étape : le fondateur recrute trois vendeurs e-commerce qui ont déjà des clients.

- **Fait / décidé (2026-11-20, `HAILANDX.md` §63)** : **HailandPay retiré des applications** (décision du fondateur ; tables et fonctions gardées en base) ; partage d'un produit corrigé sur iPhone ; « Retirer » pour les livreurs (Flotte) ; pages « Mes informations » (adresses du compte avec quartier). Reste : étape 2 des retraits (PUSH API Chap Chap Pay), SMTP + modèle d'e-mail de réinitialisation.

- **Fait (2026-11-20)** : migration `2026-11-18_retraits.sql` **appliquée en production** (retraits des vendeurs, `HAILANDX.md` §62). Reste : étape 2 (PUSH API Chap Chap Pay), écran « Retirer » côté livreur (Flotte).

- **Fait / décidé (2026-11-18, `HAILANDX.md` §61–§62)** : photos de produit dans Vendeur installé (envoi immédiat, brouillon, appareil photo intégré, conversion HEIC) ; **solde et retraits à la demande** des vendeurs, étape 1 manuelle (minimum 10 000 GNF, l'équipe envoie depuis Chap Chap Pay puis marque « Envoyé » dans la Console). **Bloqué** : étape 2 (PUSH API Chap Chap Pay) en attente de l'activation et de la documentation par Chap Chap Pay. Flotte reste installable (confirmé par le fondateur).

- **Corrigé (2026-11-18)** : l'installation sur l'écran d'accueil ne concerne **que les vendeurs** (HailandX Vendeur) et les livreurs (Flotte, confirmé) ; HailandX et la Console ne sont plus installables.

- **Décidé / fait (2026-11-18, `HAILANDX.md` §60)** : passage au mobile sans réécriture. Maintenant : **installation sur l'écran d'accueil** (PWA) guidée dans Vendeur et Flotte (bandeau, ligne de menu, guide Android / iPhone / WhatsApp, page « Pas de connexion »). Plus tard : HailandX reste un site installable ; Vendeur, Flotte et NavigationX en applications Android emballées (Capacitor), iPhone ensuite ; HailandMap installable sur ordinateur, puis logiciel (Tauri) si besoin ; Console reste un site. NavigationX et HailandMap : rien pour l'instant (décision du fondateur). Supabase (§59) : téléphone sans confirmation et règle de mot de passe **appliqués** ; SMTP Brevo branché par le fondateur ; modèle « Reset password » avec `{{ .Token }}` à poser ensuite.

- **Fait / décidé (2026-11-17, `HAILANDX.md` §56–§59)** : commandes du client (page de commande vide en production corrigée — 403 sur deux colonnes non accordées, droit de lecture ajouté avec l'accord du fondateur ; « Mes commandes », Aperçu détaillé, annulation discrète) ; adresse à la commande en carte quartier + code Hailand ; **connexion par numéro + mot de passe** et « mot de passe oublié » par e-mail, en attendant la vérification par **WhatsApp** (décision du fondateur ; il crée le compte Meta / WhatsApp Business). **Bloqué** : réglages Supabase de §59 (fondateur) ; validation Meta. **Prochaine étape** : service d'envoi du code par WhatsApp (crochet « Send SMS ») ; mot de passe dans NavigationX.

- **Fait / décidé (2026-11-14, `HAILANDX.md` §52–§53)** : design de HailandX Vendeur repris (composants communs, accueil et onglet Boutique) ; retours d'essai corrigés (photo de l'entrée envoyée tout de suite, appareil photo direct, « Confirmer ce bâtiment » toujours proposé, suivi de commande retrouvable). **Décidé avec le fondateur** : l'adresse d'un client se repère **toujours sur place** ; un client hors de chez lui est livré là où il est avec une **adresse temporaire** (nouvelle colonne de la table partagée `declarations.temporary_until`, 30 jours, jamais traitée comme un domicile ; NavigationX l'écarte de ses adresses). `2026-11-11_adresse_temporaire.sql` ✅ **appliquée** (accord du fondateur). **Règle commune (décision du fondateur)** : une adresse se repère **toujours sur place**, dans HailandX comme dans NavigationX (« Je ne suis pas sur place » retiré des deux). **En attente du fondateur** : fusion des PR du jour ; variables Twilio. **Prochaine étape** : essai réel sur téléphone.

- **Fait (2026-11-12 → 13, refonte de lancement, `HAILANDX.md` §51)** : localisation renforcée (tentatives GPS cumulées, consignes selon la tentative, « Mon bâtiment n'est pas dans le cercle », désignation sans GPS, « Je ne suis pas sur place » pour les clients, photo du portail) ; ajout de produit en mode rapide ; HailandX Vendeur à 4 onglets (Marketing, Clients, Équipe retirés) ; SMS au vendeur à chaque commande payée. **Décidé** : certification de l'adresse du vendeur obligatoire avant de vendre. **Base (2026-11-13, accord du fondateur)** : `2026-11-09_adresse_designee.sql` ✅ appliquée (`declarations.located_by`, `gate_photo_path` — table partagée, ajout seulement ; déclencheurs d'insertion et de mise à jour de `declarations` remplacés : comportement inchangé quand `located_by = 'gps'`) ; frais de livraison ✅ remis (4 500 / 1 500 / 6 000). Frais de livraison visibles dès la fiche, WhatsApp du vendeur dans le suivi. **Ajouté (2026-11-13)** : lien de localisation envoyé au destinataire (table `address_requests` ; l'adresse est écrite dans la table partagée `declarations` par `fn_address_request_fulfil`, au compte du demandeur, mêmes déclencheurs) ; correction du point de remise par le livreur (`parcels.dropoff_fix_*`) ; ⚠️ **règle à connaître des trois applications** : `declarations.declared_label` n'admet que `Domicile`, `Travail`, `Autre` (HailandX Vendeur envoyait « Boutique » : corrigé). `2026-11-10_lien_adresse_correction.sql` ✅ appliquée le 2026-11-13 (accord du fondateur). NavigationX : tentatives GPS cumulées et consignes adaptées reprises de HailandX puis, sur décision du fondateur, la désignation sans GPS aussi (« hors du cercle », « pas sur place » : NavigationX écrit maintenant `declarations.located_by`). **En attente du fondateur** : poser `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` dans Vercel (HailandX) pour le SMS au vendeur. **Prochaine étape** : essai réel complet sur téléphone, lien de localisation envoyé au destinataire, report de la localisation dans NavigationX.

- **Décidé / fait (2026-10-30 → 11-01, `HAILANDX.md` §49–§50)** : Chap Chap Pay **clés de production** posées par le fondateur ; premier essai réel : la page de paiement ne s'ouvrait pas (corrigé : ouverture directe depuis la commande) ; le paiement de 95 000 GNF est parti avec la clé **Test** (⚠️ en mode test un vrai numéro est débité de 1 000 GNF). Parcours client **fermé** (pas de menu ni de lien vers l'accueil). Modèle d'argent : l'argent arrive chez Hailand, versé au vendeur **48 h minimum après la remise** ; réclamation client **48 h** avec motif et preuve ; litige ouvert = part du vendeur retenue (migration `2026-11-08_reclamation_48h.sql`, ⏳ à appliquer). Distribution : à la main au début, puis PUSH API Chap Chap Pay avec confirmation (référence PUSH et frais à demander à Chap Chap Pay). **Bloqué** : vérifier dans Vercel que les clés de production sont bien en environnement Production (accès Vercel refusé à Claude) ; frais de livraison encore à 0 depuis le 27/10 (essai), à remettre à 4 500 / 1 500 / 6 000.

- **Fait (2026-10-27, `HAILANDX.md` §49 étapes 1 à 4, aucune table touchée)** : HailandX **sans vitrine** — fiche produit propre au vendeur du lien (plus de comparaison entre vendeurs ni de produits d'autres boutiques), page boutique (ses seuls produits), accueil `/` pour les commerçants, recherche/favoris retirés ; **panier d'une seule boutique** et connexion SMS dans la commande ; **parcours d'adresse de NavigationX recopié** dans `packages/scorpion/src/parcours/` (guide → GPS → bâtiment sur la vue satellite → infos → prête ; écrit `declarations`, jamais `buildings`) et branché dans la commande HailandX et dans HailandX Vendeur (adresse de la boutique, déménagement) : **plus de renvoi vers NavigationX** depuis HailandX et Vendeur (NavigationX garde son propre parcours et peut toujours envoyer vers Vendeur). ⚠️ **Écart** : le parcours existe en deux copies (NavigationX et Scorpion) — toute correction se fait des deux côtés ; ajout côté Scorpion d'un **repli sans vue satellite** (💡 à reporter dans NavigationX). ⚠️ À essayer en ligne : vue satellite (jeton Mapbox limité aux domaines de production), enregistrement réel, SMS dans la commande. **Bloqué / à décider par le fondateur** : « Pas sur place ? Montrer le bâtiment sur la carte » (adresse sans mesure GPS) ; Next.js à mettre à jour (avertissement de sécurité). **Mis en attente par le fondateur** : §49 étape 5 (assistant de fiche + Console « Fiches à compléter ») après présentation du coût (≈ 0,05 $ par fiche avec Opus 5.5, ≈ 0,025 $ Sonnet 5.5, ≈ 0,0015 $ Haiku 5.5 ; détail `HAILANDX.md` §49). **Prochaine étape** : essais en ligne des étapes 1 à 4 (vue satellite, SMS, enregistrement réel), puis les choix ouverts ci-dessus.

- **Décidé (2026-10-26, `HAILANDX.md` §49)** : **phase de lancement « strict nécessaire »** — HailandX devient l'outil des vendeurs (modèle Shopify) : le client arrive seulement par un lien vers une fiche produit, plus de vitrine globale ni de comparaison entre vendeurs ; page boutique gardée (ce vendeur seulement) ; panier d'une seule boutique ; **NavigationX mis de côté temporairement** : son parcours d'enregistrement d'adresse est recopié tel quel dans HailandX (client à la commande, vendeur pour sa boutique), toujours dans `declarations`. ✅ Maquettes v9 faites (19 écrans : + fiche riche par catégorie, + assistant de fiche pour le vendeur, + Console « fiches à compléter »). Décidé aussi : assistant de fiche (photos + quelques mots, API d'Anthropic, le vendeur valide, prix et stock toujours par lui), pas de note vocale pour l'instant, l'équipe peut compléter les fiches. **Prochaine étape** : validation des maquettes par le fondateur, puis étapes 1 à 5 (+ assistant).

- **Fait, ⏳ à appliquer (2026-10-26, `HAILANDX.md` §48)** : **versements** — chaque boutique et chaque livreur enregistre son moyen de versement (Orange Money, MTN MoMo, Kulu, Soutra Money, PayCard, banque ; changement utilisable après 48 h) ; argent disponible 48 h après la remise ; versement chaque semaine, frais payés par Hailand (Console → Argent, rappel le lundi) ; sur les espèces, le livreur garde son gain. Tables `payout_methods`, `payouts` (`BASE_DE_DONNEES.md` révision 21). **Prochaine étape** : le fondateur accepte d'appliquer `2026-11-07_versements.sql` ; demander à Djomy ses moyens et frais de versement pour l'envoi automatique.

- **Fait (2026-10-25/26, `HAILANDX.md` §47, migration appliquée, clés posées)** : **Djomy** branché à côté de Chap Chap Pay (compte au nom de Loura Voyage SARL, aucune pièce demandée à l'ouverture) — modes `djomy_test` / `djomy` dans Console → Paramètres, webhook signé, frais réels gardés (`payments.provider_fee_gnf`, `BASE_DE_DONNEES.md` révision 20). **Prochaine étape** : déclarer l'adresse du webhook chez Djomy, passer la Console en « Djomy — test, équipe » et faire l'essai en sandbox. Plan du relevé Flotte (§46) toujours en attente.

- **Décidé (2026-10-25, `HAILANDX.md` §46)** : **la Flotte certifie** — à chaque livraison chez un client de niveau 1 ou 2, le livreur fait un **relevé** (nature de l'occupation demandée au client : maison familiale ou logements séparés ; bâtiments touchés et numérotés sur la vue satellite, fiche par bâtiment, sans tracé) ; HailandMap trace et certifie avec ces fiches → **niveau 3**. **Prime de 3 000 GNF payée par Hailand** ; certification **offerte**, **niveau 3 payant abandonné** (§17.3 remplacé). Plan **validé** (maquettes d'abord, photo de l'entrée obligatoire, questions au client **après** la remise) puis **mis en attente par le fondateur** : ne rien coder avant sa demande ; reprendre par l'étape 0 (maquettes).

- **Fait (2026-10-25, `HAILANDX.md` §45, migration appliquée)** : **annulation tardive** — l'acheteur peut annuler jusqu'au colis en route ; après le départ du livreur, il est remboursé moins l'indemnité du livreur (50 % des frais de livraison s'il allait à la boutique, 100 % si le colis était en route) et moins les frais réels de Chap Chap Pay ; Hailand ne prend pas de commission ; espèces : Hailand paie le livreur, paiement à la livraison suspendu 30 jours ; colis à rapporter visible dans Flotte. Nouvelles colonnes `parcels.cancel_*`, `return_courier_id`, `returned_at` et réglages `cancel_fee_*_bps` (`BASE_DE_DONNEES.md` révision 19). **Prix stratégique en service** : 4 500 + 1 500 GNF/km, minimum 6 000, livreur 90 % (T8 → Samatran : 9 000 payés, 8 100 au livreur contre 7 000 en moto-taxi). **Prochaine étape** : vérifier le prix sur un trajet court et un long ; plus tard, refus à la porte signalé par le livreur.

- **Fait (2026-10-25, `HAILANDX.md` §44)** : **frais de livraison réglables** dans Console → Paramètres (prise en charge, prix par km, minimum ; aperçu ; journal), réglages `delivery_*_gnf` (`BASE_DE_DONNEES.md` révision 18), calcul unique `private.delivery_fee`, **en service**. **Grille du fondateur : 4 000 + 1 100 GNF/km, minimum 6 000** (T8 → sa maison certifiée à Samatran : 2 877 m à vol d'oiseau → 7 000 GNF, comme le moto-taxi). Part du livreur portée à **90 %** par le fondateur (6 300 sur 7 000 ; Hailand garde 10 % des frais de livraison + 8 % des articles). **Prochaine étape** : versements aux vendeurs et remboursements par l'API Chap Chap Pay ; passage en production après le KYC.

- **Fait (2026-10-25, `HAILANDX.md` §43)** : Chap Chap Pay **en service en mode test** (migration appliquée, clés dans Vercel) ; **premier paiement de test réussi** (argent bloqué au séquestre, vérifié). Annulation automatique des commandes en ligne impayées après 72 h, stock rendu (⏳ migration `2026-11-03_annulation_impayes.sql` à coller : active `pg_cron`) ; `BASE_DE_DONNEES.md` révision 15. **À faire par le fondateur** : RCCM (APIP) pour le KYC ; avis juridique sur la garde de l'argent des clients (séquestre) ; tarifs Chap Chap Pay. **Pas encore branché** : versements aux vendeurs et remboursements par API (faits à la main par l'équipe, Console → Argent).

- **Fait, ⏳ à appliquer (2026-10-25, `HAILANDX.md` §43)** : compte marchand **Chap Chap Pay** ouvert par le fondateur (KYC en cours, RCCM à fournir) ; paiement en ligne branché dans HailandX (Orange Money, MTN MoMo, PayCard, carte… sur la page Chap Chap Pay ; notification signée HMAC ; argent bloqué jusqu'à la remise comme avant) ; `BASE_DE_DONNEES.md` révision 14. **Bloqué** : le fondateur (1) régénère les clés de test, (2) colle `HailandX_Scorpion/supabase/migrations/2026-11-02_chapchappay.sql` dans l'éditeur SQL, (3) pose `CCP_API_KEY` et `CCP_ENCRYPTION_KEY` dans Vercel (HailandX), (4) passe le mode à « Chap Chap Pay — test, équipe ». **Prochaine étape** : essai complet avec les comptes de test, puis production après le KYC. Secrets : jamais dans le dépôt ni dans une conversation.

- **Fait (2026-10-24, `HAILANDMAP.md` §9 ter « Tracé des contours façon OpenStreetMap »)** : demande du fondateur — tracé des bâtiments et enceintes dans HailandMap refait d'après l'éditeur iD d'OpenStreetMap (dépôt public, licence ISC, mention reprise) : surface élastique, bande intérieure, sommets, milieux de murs, halo, aimantation sur les bâtiments voisins, angle droit (Maj), phase « ajuster » (glisser, ajouter, retirer, déplacer), **équerrer (Q)**, **arrondir (O)**, annuler / rétablir, longueurs, contour croisé refusé. Aucun changement de base. Vérifié sur un banc sans jeton (`tests/e2e/draw.mjs`, 11 ✅). **Prochaine étape** : le fondateur l'essaie sur la vraie carte satellite (non vu par Claude : pas de jeton Mapbox dans la session). **En attente** : idée « boutiques sur la carte de NavigationX » discutée, mise de côté par le fondateur.

- **Fait (2026-10-24, `HAILANDX.md` §42 étapes 1 à 4)** : HailandPay et le Syli **en production** — base appliquée (`wallets`, `wallet_movements`, compte `wallet` au grand livre ; `BASE_DE_DONNEES.md` révision 13) ; écrans HailandX (portefeuille, recharge, envoi, réception, retrait simulé, paiement à la commande), Vendeur, Flotte, Console ; **essai complet joué en production** (accord du fondateur) : montants et équilibre justes, 8 refus attendus ; données gardées, recette de retrait `HailandX_Scorpion/supabase/maintenance/2026-10-24_essai_syli.md`. Corrections H1 à H5 **appliquées en production** (`2026-11-01_hailandpay_corrections_essai.sql`) ; **règle décidée** : un litige tranché pour l'acheteur avec remboursement total rend aussi les **frais de livraison** (repris à la boutique) et **remet les articles en stock**, quel que soit le moyen de paiement. **Prochaine étape** : le fondateur essaie les écrans avec ses comptes ; plus tard, brancher un vrai moyen de paiement.

- **Décidé (2026-10-24, `HAILANDX.md` §42)** : **HailandPay**, l'opérateur de paiement de Hailand, avec le **Syli** comme argent de test (1 Syli = 1 GNF, sans valeur, marqué TEST) : portefeuilles (comptes et boutiques), recharge libre jusqu'à 50 000 000 Syli par compte, crédit par l'équipe avec motif, paiement des commandes bloqué jusqu'à la remise, règlement automatique des boutiques et des livreurs, remboursement immédiat, envois entre comptes par numéro, retrait simulé, contrôle d'équilibre dans la Console. **Étape 0 faite** : plan et maquettes v8 (canevas HailandX — Maquettes). **Prochaine étape** : validation des maquettes par le fondateur, puis base et tests. ⚠️ Argent réel : agrément BCRG probablement nécessaire (à vérifier).

- **Fait (2026-10-24, `HAILANDX.md` §41)** : corrections A1 à A14 de la simulation, accord du fondateur ; migration `2026-10-30_hailandx_corrections_simulation.sql` **appliquée en production et vérifiée** (partie 1 par Claude, le reste par le fondateur dans l'éditeur SQL : les questions de confirmation du connecteur Supabase expirent au bout de 60 s — pour les migrations qui retirent un objet, passer directement par l'éditeur SQL). NavigationX : bâtiment à toucher sur la carte au-delà de ±50 m. Décisions : plafond d'espèces 15 M (aussi par défaut) ; un frais de livraison par boutique, affiché avant de commander ; rôle administrateur des comptes vendeurs gardé. `BASE_DE_DONNEES.md` révision 12. **Prochaine étape** : le fondateur fusionne les PR et essaie en ligne (commande sur 2 boutiques, annulation, litige partiel dans la Console).

- **Fait (2026-10-23, `HAILANDX.md` §40)** : **simulation complète acheteur ↔ vendeur en production** (accord du fondateur ; acheteurs 610 01 04 19 et 623 77 01 66, adresses enregistrées par le fondateur dans NavigationX) : 12 commandes en espèces, livraisons, avis, litige, annulations, codes promo, versements — données décrites et retirables (`HailandX_Scorpion/supabase/maintenance/2026-10-23_simulation_achats.md`). **Constaté** : les 4 comptes d'essai sont administrateurs (`agents`) ; adresses NavigationX acceptées à 500 m de précision. **En attente d'accord** : corrections A1 (annulation attribuée à l'équipe) et A2 (notifications de litige du vendeur dans la mauvaise application) en priorité, puis A3 à A14.

- **Fait (2026-10-23, `HAILANDX.md` §39)** : **concurrence par les prix** — un produit vendu par plusieurs boutiques n'a plus qu'une carte (« dès … · N vendeurs ») ; page produit « Meilleur prix », « Moins cher chez … » et comparateur trié par prix ; offre recommandée 45 % confiance / 40 % prix / 15 % délai ; repère de prix (meilleur prix, prix habituel, alerte au-delà de +15 %) dans HailandX Vendeur. **Données** : 25 offres de démonstration pour HailandShop (+224 612 74 63 42) sur les fiches de Djigo Shop, accord du fondateur. **Chargement « HX » commun** (H puis X tracés au milieu de l'écran) dans les 4 applications du monorepo, copié dans NavigationX et HailandMap — les trois copies se modifient ensemble. Aucune migration. **Prochaine étape** : le fondateur essaie en ligne (accueil, fiche Jordan 1, miel chez HailandShop dans Vendeur) ; avant l'ouverture, retirer les offres et fiches de démonstration.

- **En attente (2026-10-23, §19)** : plan « Urgences et Hailand Secours » **approuvé**, maquettes v7 faites (étape 0) ; **le fondateur demandera lui-même quand appliquer la suite** — ne rien coder ni créer en base avant sa demande. Point de départ le moment venu : étape 1 (annuaire des secours vérifiés, nouvelle table à faire valider).

- **Décidé (2026-10-23, §19)** : **urgences et « Hailand Secours »** — NavigationX garde les habitants et reçoit une couche Urgence (SOS, secours proches, envoyer ma position) ; nouvelle application **Hailand Secours** (Centrale sur ordinateur, Équipage sur téléphone) pour les services vérifiés ; les secours voient toujours les bâtiments certifiés, jamais les personnes hors alerte (journalisé). **En cours** : étape 0 (maquettes v7). **Prochaine étape** : validation des maquettes, puis étape 1 (annuaire vérifié, nouvelle table à valider).

- **Décidé (2026-10-23, `HAILANDX.md` §38)** : vidéos publicitaires automatiques des produits — prototype validé (`HailandX_Scorpion/tools/videos-pub`), **intégration reportée** par le fondateur (« on y va par étape »). À la reprise : décider de la taille de l'équipe (licence Remotion), de l'hébergement du rendu et du quota par vendeur ; une migration (table des demandes de vidéo) sera nécessaire. Aucune modification de la base pour l'instant.

- **Fait (2026-10-23, `HAILANDX.md` §37, fin du plan côté code)** : accueil « Bien démarrer » et conseil du jour ; sélection groupée et duplication de produits ; **Clients** pseudonymes ; **Boutique en ligne** (horaires, mode vacances, échanges et garantie, produits mis en avant) visible sur HailandX ; statistiques (plus vendus, clic → commande par réseau) ; **Équipe** (employés ajoutés par numéro). **Base partagée** : migration `HailandX_Scorpion/supabase/migrations/2026-10-29_hailandx_vendeur_boutique_clients_equipe.sql` — colonnes `shops.hours`, `vacation_until`, `vacation_note`, `policy`, `offers.featured` ; fonctions `fn_is_shop_owner`, `fn_shop_clients`, `fn_shop_members`, `fn_shop_member_add`, `fn_shop_member_remove` ; `fn_place_order` refuse pendant les congés. **Règle** : seul le **propriétaire** d'une boutique modifie la boutique et voit son argent (politiques `shops_update` et `ledger_read` resserrées) ; un employé gère commandes, produits, marketing. ✅ **Migration appliquée en production le 2026-10-23** (accord du fondateur) et vérifiée. **Prochaine étape** : fusion de la PR, puis essais en ligne (vendeur, employé, acheteur) ; plus tard, comptage des visites des pages produit, appel par numéro masqué (fournisseur à choisir).

- **Fait (2026-10-23, `HAILANDX.md` §37)** : plan « HailandX Vendeur niveau Shopify » **validé** (maquettes v6). Codé : barre du bas Accueil · Commandes · Produits · Marketing · Menu ; **Commandes** (recherche, fiche d'une commande avec client pseudonyme, suivi, QR, **annulation avec motif obligatoire** transmis au client) ; **Marketing** (codes promo, promotions à prix barré, visuel prêt à publier avec lien suivi, affiche QR) ; HailandX affiche le prix barré et accepte un code promo à la commande. **Base partagée** : migration `HailandX_Scorpion/supabase/migrations/2026-10-28_hailandx_vendeur_commandes_marketing.sql` — tables `promo_codes`, `promo_uses` ; colonnes `offers.compare_at_gnf`, `parcels.discount_gnf`, `promo_code`, `cancel_reason`, `cancelled_by` ; fonctions `fn_seller_parcel`, `fn_promo_check` ; `fn_place_order` et `fn_parcel_cancel` remplacées (paramètre facultatif en plus). **Règle** : le vendeur ne voit jamais le numéro ni l'adresse exacte du client (pseudonyme « Client 7F3A », quartier, niveau) ; une réduction de code promo est prise sur la part du vendeur, la commission se calcule après. ✅ **Migration appliquée en production le 2026-10-23** (accord du fondateur) et vérifiée. **Bloqué** : appel par numéro masqué : il faut un fournisseur de téléphonie (à décider). **Prochaine étape** : accueil (guide de démarrage), Clients, Boutique en ligne (horaires, vacances), Équipe.

- **Fait (2026-10-22, `HAILANDX.md` §36)** : panier de HailandX refait ; lien direct suivi vers chaque produit dans HailandX Vendeur (et `/s/<code>` ouvre l'offre de la boutique qui partage) ; tableau de bord vendeur sans doublon. **Proposé, à valider (§37)** : plan « HailandX Vendeur niveau Shopify » (maquettes d'abord ; clients, marketing avec codes promo, détail de commande, boutique en ligne, équipe).

- **Fait (2026-10-22, `HAILANDX.md` §35)** : filtres de catégorie (marque, prix, état), « Vus récemment » (gardé sur le téléphone), « Souvent achetés ensemble » (nombres agrégés, à partir de 2 commandes), questions-réponses publiques sur les produits (HailandX ; réponses dans HailandX Vendeur ; modération dans la Console). **Base** : nouvelle table `product_questions` + 5 fonctions, migration `2026-10-27_hailandx_questions_achats.sql` ✅ **appliquée par le fondateur** (éditeur SQL) et vérifiée. **Recommandé** : passer Next.js de 16.4.0 à la dernière version corrective 16.4.x (l'outil de build signale une faille de sécurité connue).

- **Décidé et codé (2026-10-22, `HAILANDX.md` §34)** : **règle** — HailandX met **tous les produits** en ligne, rangés par catégorie (rangées sur l'accueil, grille triable par catégorie), et recommande des **produits similaires** (même catégorie et même nature) en bas de chaque produit ; l'ancienne règle « un échantillon par vendeur et par catégorie » est abandonnée. **Fait** : catalogue de démonstration de **50 produits** dans Djigo Shop (`demo-…`, photos externes dummyjson / Wikimedia Commons ; retrait : `HailandX_Scorpion/supabase/maintenance/2026-10-22_catalogue_demo_djigo.md`). **Bloqué / à faire par le fondateur** : supprimer la fonction neutralisée `demo-photos` (Supabase → Edge Functions). **Prochaine étape** : retirer ou remplacer la démonstration avant l'ouverture publique.

- **Fait (2026-10-22, fiche produit détaillée — `HAILANDX.md` §33)** : la page produit de HailandX affiche désormais galerie, « En bref », points forts, description, caractéristiques propres à la catégorie (fiche type des 10 catégories, `packages/commerce/src/fiche.ts`), mot du vendeur, livraison et garanties, carte du vendeur ; HailandX Vendeur fait remplir ces informations (indicateur « Complète à N % »). **Règle** : seule la boutique qui a créé une fiche commune (ou l'équipe) la modifie (`fn_product_update_details`) ; les autres vendeurs écrivent dans leur offre (`offers.description`, `offers.condition`). Migration `2026-10-26_hailandx_fiche_produit.sql` ✅ appliquée en production avec l'accord du fondateur. **Prochaine étape** : les vendeurs complètent les 3 fiches existantes ; essai en ligne ; puis API Orange Money (via le contact du fondateur) et essais avec les autres administrateurs (carnet de tests partagé). 💡 Plus tard : filtres de recherche par caractéristique, questions-réponses sur la fiche.

- **Décidé et codé (2026-10-21, essai réel de Flotte — `HAILANDX.md` §32)** : **règle** — les points de retrait et de dépôt d'une mission sont **le bâtiment certifié lui-même** (plus d'arrondi du dépôt à ≈ 300 m avant l'acceptation ; téléphone, code, étage, porte et repère restent cachés jusqu'à l'acceptation) ; bâtiments **surlignés** (retrait ambre, dépôt vert) ; itinéraire par les routes sur la mission proposée ; refus au-delà du plafond d'espèces expliqué exactement et plafond réglable par le fondateur dans la Console. ✅ Migration `HailandX_Scorpion/supabase/migrations/2026-10-25_flotte_batiments_exacts.sql` appliquée en production le 2026-10-21 (accord du fondateur) et vérifiée (retrait et dépôt à 0 m de leurs bâtiments certifiés). ⚠️ À décider : plafond d'espèces par défaut (500 000 GNF).

- **Fait (2026-10-20, plan « Flotte Nuit » étapes 2 à 4 — `HAILANDX.md` §32)** : carte « Hailand Nuit » de Flotte écrite dans le code (Mapbox Streets v8, itinéraire vert lumineux, trajet parcouru éteint, relief sombre) ; parcours refait (hors service, en service, mission proposée, retrait, remise, fin, menu, Mes livraisons, Aide ; panneau à gauche sur ordinateur) ; navigation avancée (bandeau de manœuvre, caméra inclinée avec zoom selon la vitesse, flèche animée orientée, vue d'ensemble, vitesse, progression). Aucune modification de la base. **Prochaine étape** : essai réel de Flotte sur un téléphone en roulant (fondateur), puis retouches.

- **Fait (2026-10-20, plan « Flotte Nuit » étapes 0 et 1 — `HAILANDX.md` §32)** : maquettes v5 validées (logo **Flotte** : carré bleu nuit, itinéraire vert ; logo **HailandX Vendeur** : devanture à auvent verte sur fond sombre) ; logos à source unique (`HailandX_Scorpion/packages/ui/src/marks.ts`), icônes d'onglet et d'installation des 4 applications, écran d'ouverture commun (une fois par onglet, CSS seulement). **Prochaine étape** : 2. carte « Hailand Nuit » dans Flotte, puis 3. parcours et mise en page de Flotte, 4. navigation avancée.

- **Décidé (2026-10-20, plan « Flotte Nuit, écrans d'ouverture, logos » — détail `HAILANDX.md` §32)** : carte sombre « Hailand Nuit » (itinéraire vert citron) pour Hailand Flotte seulement ; refonte du parcours et de l'interface de Flotte (téléphone d'abord, version PC seulement propre : Flotte n'est jamais utilisée sur ordinateur) ; navigation avancée ; **écran d'ouverture** commun dans HailandX, HailandX Vendeur, Flotte et Console (NavigationX et HailandMap en ont déjà un) ; **logos à créer pour Hailand Flotte et HailandX Vendeur** (HailandMap, HailandX, Console et NavigationX gardent le leur) + icônes d'installation. Étape 0 (maquettes) en cours. Fait le même jour : jeton Mapbox de Flotte corrigé sur Vercel (un caractère faux), carte de nouveau affichée.

- **Fait (2026-10-16)** : `BASE_DE_DONNEES.md` (révision 1, identique dans les 3 dépôts) explique table par table la base partagée (rôle, qui écrit/lit, colonnes, ce que le fondateur peut modifier à la main, recettes SQL). Tenu à jour automatiquement : test `supabase/tests/schema-doc.test.ts` (HailandX_Scorpion) et règle 6 de `check:docs` (Lynx, HailandMap) refusent une table créée sans description. Tables **inutilisées** repérées (`admin_pays`, `admin_capitals`, `admin_points`, `admin_lines`, `populated_places`, `concessions`, `deliveries`, `facades`) : script de ménage `HailandX_Scorpion/supabase/maintenance/2026-10-16_menage_tables_inutilisees.sql` (sauvegarde puis suppression) — ⏳ à exécuter par le fondateur, puis retirer ces tables du fichier (révision 2). `batiments_3d` + 3 vues `vue_*` : facultatives, gardées.

- **Décidé (2026-10-14, plan « Compte Hailand unique et passerelles » — détail `HAILANDX.md` §31, à suivre dans l'ordre)** : **Décisions du fondateur (2026-10-14)** : un **Compte Hailand unique** pour tout l'écosystème (le compte créé dans n'importe quelle application sert partout) ; **numéro de téléphone seul** (plus d'e-mail, Google ni Apple dans NavigationX) ; **l'enregistrement d'un emplacement se fait uniquement dans NavigationX** ; NavigationX propose **« Vendre depuis mon emplacement »** ; **Flotte n'est proposée à personne** (livreurs recrutés et ajoutés par l'équipe) ; les demandes de certification des **résidents** (NavigationX) restent directes vers HailandMap, celles des **vendeurs** passent par la console ; **remise à zéro des comptes** pour reprendre les essais proprement. **Pas de nom de domaine pour l'instant** : solution provisoire de passage de session (voir phase 3) ; quand un domaine sera acheté (ex. `hailand.app` : `carte.`, `vendeur.`, `console.`, `flotte.`), la session sera partagée par cookie de domaine (connecté et déconnecté partout sur l'appareil). | Phase | Contenu | État | |---|---|---| | 1. Comptes propres | Toute lecture « mes données » filtre explicitement le compte (un agent ou un administrateur peut LIRE toutes les déclarations : NavigationX lui montrait les adresses de tout le monde comme les siennes) ; déconnexion réelle (révocation côté serveur, puis appareil vidé : session, adresses, favoris, panier, recherches) ; script de remise à zéro (sauvegarde puis purge) **exécuté par le fondateur** | ✅ code et script (2026-10-14) ; ⏳ script à exécuter | | 2. Maquettes | Page de connexion commune « Compte Hailand », bandeau « vous venez de… » + bouton de retour, carte « Vendre depuis mon emplacement », écran Flotte « livreur non enregistré » | à faire | | 3. Compte Hailand unique | Module de connexion commun (numéro seul ; après le code : « Ce numéro a déjà un compte Hailand : vous êtes connecté » ou « Compte Hailand créé », sans révéler avant le code si un numéro existe ; nom et prénom demandés une fois ; reconnexion après 30 jours d'inactivité). **Passage de session provisoire** : à chaque redirection, l'application de départ crée un code à usage unique (2 min, lié à l'application d'arrivée) ; l'application d'arrivée l'échange contre une session (fonction serveur) ; hors redirection, connexion normale. Déconnexion = révocation de toutes les sessions du compte | à faire | | 4. Passerelles NavigationX | Adresse profonde vers le **parcours d'enregistrement** de NavigationX avec adresse de retour (liste blanche des applications Hailand) ; à la fin (niveau 1, 2 ou 3) bouton « Revenir à … pour continuer », **seulement après une redirection** ; retour sur la page d'origine avec l'adresse choisie (le panier reste sur l'appareil) ; HailandX (adresse de livraison, commande) et HailandX Vendeur (étape 1) redirigent vers NavigationX ; **l'enregistrement d'adresse de HailandX est retiré** ; « Vendre depuis mon emplacement » ouvre HailandX Vendeur sur la création de boutique, adresse choisie (aucune boutique créée d'office) | à faire | | 5. Flotte et flux | Liens vers Flotte retirés (accueil de HailandX), candidature publique remplacée par « numéro non enregistré comme livreur », livreurs ajoutés par la console ; **notification « adresse certifiée, vous pouvez ouvrir la vente »** quand HailandMap certifie (absente aujourd'hui) ; tests SQL de chaque aller-retour ; liste d'essais en ligne | à faire | 
- **Règle de communication (2026-10-14)** : toute lecture de « mes données » (adresses, boutiques, commandes, favoris…) **filtre explicitement le compte connecté** (`user_id = <compte>`) dans le code des applications : les agents et administrateurs ont le droit de LIRE davantage (vérification HailandMap, console), la base seule ne suffit donc pas à séparer les comptes à l'écran. La déconnexion révoque toutes les sessions du compte et vide l'appareil.
- **Fait (2026-10-16)** : seconde remise à zéro des comptes préparée et testée (`HailandX_Scorpion/supabase/maintenance/2026-10-16_reinitialisation_comptes_2.sql`, sauvegarde `sauvegarde_20261016`, comptes agents gardés, invitations et codes de passage vidés) — ⏳ à exécuter par le fondateur, puis vider à la main les fichiers de `hx-media`. Constat : Console, Flotte et l'accueil de HailandX n'ont pas encore la phase 5 en ligne (limite de déploiements Vercel du 2026-10-14) : redéployer `main` depuis Vercel.
- **Fait (2026-10-14, phase 5 du plan « Compte Hailand » ; migration ✅ appliquée en production avec l'accord du fondateur)** : Flotte n'est plus proposée (lien retiré de HailandX, candidature publique fermée en base, écran « numéro non enregistré ») ; livreurs ajoutés par Hailand Console (`fn_console_courier_add`, table `courier_invitations`, `fn_flotte_rejoindre` à la première connexion) ; **nouveau déclencheur sur la table partagée `declarations`** (`declarations_certified_notify`, après mise à jour de `certified_building_id`) : quand HailandMap certifie un bâtiment et que la base y rattache l'adresse d'une boutique en attente, le vendeur reçoit « Adresse certifiée : vous pouvez ouvrir la vente » — ajout seulement, aucun effet sur les écritures de HailandMap. Essai réel de la phase 4 réussi jusqu'à l'enregistrement dans NavigationX. **Prochaine étape** : fusion des PR de la phase 5 ; le plan « Compte Hailand unique » est alors terminé. ⚠️ Vercel (forfait gratuit) a atteint sa limite quotidienne de déploiements le 2026-10-14 : Console, Vendeur et HailandX se redéploieront après 24 h (relancer un déploiement si besoin). Restent à faire en réel : un aller-retour complet Vendeur → enregistrement NavigationX → retour, l'ajout d'un livreur depuis la console, un fournisseur de SMS pour les vrais numéros.
- **Fait (2026-10-14, phase 4 du plan « Compte Hailand » + essai réel de la phase 3)** : essai réel réussi (HailandX Vendeur → NavigationX connecté au même compte, sans code). **Règle de communication** : l'enregistrement d'un emplacement se fait **uniquement dans NavigationX** ; HailandX (adresse de livraison) et HailandX Vendeur (emplacement de la boutique) y envoient par `<NavigationX>/?enregistrer=1&retour=<vendeur|hailandx>&chemin=<page>` et reçoivent au retour `?adresse=<identifiant de declarations>` (bouton « Revenir à … » seulement après une redirection ; retour limité aux applications Hailand et à un chemin interne). NavigationX propose « Vendre depuis mon emplacement » → HailandX Vendeur `/ouvrir?adresse=<id>&depuis=navigationx` (aucune boutique créée d'office). L'enregistrement d'adresse de HailandX (carte Scorpion) est **retiré**. **Prochaine étape** : fusion et essai réel de la phase 4, puis **phase 5** (Flotte : liens retirés, livreurs ajoutés par la console, écran « numéro non enregistré » ; notification « adresse certifiée » ; tests des allers-retours).
- **Fait (2026-10-14, phases 2 et 3 du plan « Compte Hailand »)** : maquettes v4 **validées** ; **phase 3 codée** dans les 5 applications (HailandX_Scorpion : kit `PhoneLogin`, `passage.ts`, `compte.ts`, `LienHailand`, Flotte branchée sur le kit ; Lynx : `compteHailand.ts`, accueil par numéro seul, correctif « un invité qui se connecte ne perd plus son parcours ») ; migration `HailandX_Scorpion/supabase/migrations/2026-10-23_compte_hailand.sql` (`account_passages`, `fn_passage_creer`, `fn_passage_consommer`, `fn_compte_resume`) et fonction serveur `supabase/functions/passage` ✅ **mises en ligne le 2026-10-14** (accord du fondateur ; droits vérifiés ; la fonction répond 410 à un code inconnu). **Prochaine étape** : fusion et déploiement des PR, essai réel d'un aller-retour (numéro de test), puis **phase 4** (passerelles NavigationX : parcours d'enregistrement avec retour, « Vendre depuis mon emplacement », retrait de l'enregistrement d'adresse de HailandX). Sans la mise en ligne, les applications fonctionnent comme avant (un lien sans passage valide ouvre la connexion normale).
- **Fait (2026-10-14, phase 1)** — ✅ script exécuté par le fondateur et vérifié (5 comptes agents gardés, 0 session, 0 donnée d'usage, 43 bâtiments intacts) : NavigationX ne montre plus aux agents et administrateurs les adresses des autres ; déconnexion réelle dans les 5 applications ; script de remise à zéro des comptes prêt et vérifié (`HailandX_Scorpion/supabase/maintenance/2026-10-22_reinitialisation_comptes.sql`). **Prochaine étape** : le fondateur exécute le script (puis vide les fichiers de `hx-media` et `hx-preuves`) ; Claude enchaîne la phase 2 (maquettes).
- **Fait (2026-10-14, étape 3 du plan)** : **Hailand Flotte, navigation plein écran** — carte Mapbox au style Hailand (celui de NavigationX) dès l'acceptation, fiche retrait / dépôt (quartier, commune, code Hailand, repère, appel), guidage virage par virage avec voix française et recalcul hors route, écran maintenu allumé, arrivée à moins de 50 m ou dans le contour du bâtiment (contour **certifié par HailandMap** s'il existe, sinon celui de la déclaration NavigationX), carte des missions disponibles ; **plus aucun lien Google**. **Base partagée** (migration `flotte_navigation` appliquée en production, ajouts seulement) : `fn_mission_detail` (fiche réservée au livreur attribué) et `fn_missions_carte` (dépôt arrondi à ≈ 300 m avant acceptation) ; lisent `declarations` (quartier, commune, code, `osm_polygon_geom`) et `buildings.geom_pg`, sans rien écrire. Détail `HAILANDX.md` §30. ⚠️ À essayer en ligne sur un vrai téléphone (style Hailand non vérifiable depuis la session). **Étape 4 (technique) faite** : les 4 projets Vercel (HailandX, HailandX Vendeur, Hailand Console, Flotte) se déploient depuis `main` et ne se reconstruisent que si leur code change. **Prochaine étape (fondateur)** : (fait : PR #24 et #25 fusionnées) essayer en ligne de bout en bout — vendeur (demande de certification) → console (confirmer) → HailandMap (visite) → vendeur (ouvrir la vente) → acheteur (commande) → Flotte (accepter, guidage, retrait, remise) ; vérifier le style de carte Hailand dans Flotte et repasser `payment_mode` en « essai » dans la console tant qu'Orange Money n'est pas branché.
- **Fait (2026-10-14, étape 2 du plan)** : **Hailand Console** (`apps/console` du dépôt HailandX_Scorpion, Vercel `hailand-console`, https://hailand-console-gn.vercel.app) remplace `/admin` de HailandX (supprimée). **Base partagée (migration `hailand_console` appliquée en production, ajouts seulement)** : `agents.console_role` (`fondateur` pour les 2 comptes du fondateur, `operateur` pour les 3 autres admins) ; table `console_journal` (lecture équipe, aucune écriture depuis les applications, remplie par déclencheurs sur `shops`, `couriers`, `disputes`, `review_reports`, `ledger_entries`, `settings`) ; **`settings` ne se modifie plus que par le fondateur via `fn_console_setting_update` (motif obligatoire)** — un opérateur ou une mise à jour directe sont refusés ; `certification_priorities.status` (`a_verifier` / `transmise` / `refusee`) + `console_note`, `decided_by`, `decided_at`. **Règle de communication** : une demande de certification venant de HailandX Vendeur ne passe plus `declarations.certification_status = 'demandee'` d'elle-même ; elle attend la console (`fn_console_certification_decide`) ; **HailandMap ne voit donc que les demandes confirmées, sans modification de son code**. Une demande déjà faite par le résident dans NavigationX reste directement chez HailandMap. Détail `HAILANDX.md` §29. ⚠️ À essayer en ligne.
- **Fait (2026-10-14, étapes 0 et 1 du plan)** : maquettes v3 (Flotte, vendeur, console) dans l'artefact ; **HailandX Vendeur** séparé (`apps/vendeur`, Vercel `hailandx-vendeur`, https://hailandx-vendeur-gn.vercel.app) ; HailandX acheteurs à 3 onglets ; notifications séparées par application ; lien console retiré. Détail `HAILANDX.md` §28. 
- **Décidé (2026-10-14, plan de travail validé — à suivre dans l'ordre, détail `HAILANDX.md` §27)** : 0. maquettes Console et navigation Flotte ; 1. **HailandX Vendeur** (`apps/vendeur`) séparé de **HailandX** (acheteurs, 3 onglets) — une identité par numéro, chaque application ne montre que son rôle ; 2. **Hailand Console** (`apps/console`, remplace `/admin`) : rôles `fondateur` / `operateur`, journal des actions, paramètres sensibles réservés au fondateur, **circuit des certifications : vendeur → console (confirmer / refuser) → HailandMap** (HailandMap ne verra plus que les demandes confirmées) ; 3. **Flotte** : carte Mapbox plein écran dès l'acceptation, fiche retrait / dépôt (quartier, commune, code), navigation guidée, plus de lien Google ; 4. mise en ligne (2 nouveaux projets Vercel). Tout reste dans le dépôt `HailandX_Scorpion`. Migrations des étapes 2 et 3 autorisées (ajouts seulement).
- **Fait (2026-10-14, HailandX : interface v2)** : le fondateur trouvait l'espace vendeur en désordre, l'onglet « Chercher » inutile et « Mon compte » confus. Proposition dessinée dans l'artefact des maquettes (page « Proposition v2 »), **validée telle quelle**, puis codée (`HAILANDX.md` §26) : 4 onglets (Accueil, Commandes, Vendre → Ma boutique, Compte) ; recherche ouverte depuis l'accueil ; ouverture de boutique en trois étapes sur un écran (adresse, boutique, certification, sans produits) ; tableau de bord vendeur court (ventes, « À faire maintenant », argent, confiance) et six pages rangées (Commandes, Produits, Argent, Statistiques, Avis, Réglages) ; ajout de produit plein écran ; Compte en trois groupes, suppression du compte et aide. Aucune modification de la base. **Prochaine étape** : le fondateur essaie en ligne (après fusion de la PR HailandX_Scorpion et déploiement), exécute si ce n'est fait `2026-10-19_hailandx_compte_suppression.sql`, supprime son compte de test et refait le parcours vendeur de zéro.
- **Fait (2026-10-13, HailandX : parcours vendeur et suppression de compte)** : retour du fondateur. Parcours vendeur en quatre étapes (compte et bâtiment → boutique → certification → tableau de bord) : **produits, commandes, ventes seulement boutique ouverte**, imposé par la base (déclencheur sur `offers`). **Suppression de compte** dans `/parametres` : vérifie ce qui empêche (commande en cours, achats livrés, argent, litiges, dernier admin), puis purge les données du compte et libère le numéro ; compte commun à tout l'écosystème. ⚠️ **La fonction `fn_delete_my_account` doit être exécutée par le fondateur** dans l'éditeur SQL (`supabase/migrations/2026-10-19_hailandx_compte_suppression.sql` du dépôt HailandX_Scorpion) : le connecteur bloque les `DELETE`. Le compte de test du fondateur est aussi administrateur (droits retirés si supprimé). Détail : `HAILANDX.md` §25.
- **Fait (2026-10-13, HailandX : détection du bâtiment et photo de remise)** : « Où livrer ? » détecte le bâtiment (certifié Hailand, contour OSM, ou zone) et le fait confirmer ; modules `osmDetection`, `certifiedBuildings`, `addressDecision` **extraits dans `packages/scorpion`** (NavigationX garde sa copie : corriger des deux côtés). **Photo de remise exigée** dans Flotte (remise par code impossible sans photo ; stockage privé `hx-preuves` ; preuve visible de l'acheteur, du vendeur et de l'équipe). Migrations `2026-10-18_hailandx_preuves*.sql` **appliquées** ; ✅ **le retrait de l'ancienne fonction `fn_parcel_handover` aux comptes connectés a été appliqué après le déploiement** (`HAILANDX.md` §24) : la remise par code sans photo est impossible. ⚠️ Lecture des contours OSM et des bâtiments certifiés **non essayée en ligne** (tests sur polygones simulés). Détail : `HAILANDX.md` §24.
- **Fait (2026-10-13, HailandX compléments au plan)** : **certification prioritaire** (le vendeur la demande depuis HailandX ; **HailandMap** → Revue → Demandes les met en tête avec un badge, table `certification_priorities`), favoris de produits, **modération des avis** (signalement vendeur, décision équipe, avis masqués exclus de l'indice), **messages de litige**, **notifications** (centre dans l'application + alertes navigateur page ouverte), page Compte, **guidage dans Flotte** (itinéraire Mapbox), boutiques triées par distance. Migration `2026-10-17_hailandx_complements.sql` **appliquée à la base partagée** (11 tests SQL, 155 tests au total). Détail : `HAILANDX.md` §23. **Reste dans le code** : détection du bâtiment (niveau 2) et rattachement certifié dans HailandX, photo de remise exigée, notifications hors application ; **hors code (fondateur)** : SMS réel, Orange Money, domaine, validations. ⚠️ **À essayer en ligne par le fondateur** (non rejoué avec un vrai compte).
- **Fait (2026-10-13, HailandX blocs 1 à 6, reprise des écarts avec les maquettes)** : « Où livrer ? » (adresse créée dans HailandX : position GPS moyennée par Scorpion + carte, niveau 1) ; boutique : Suivre, WhatsApp, rayons ; recherche : filtres et tri ; avertissement « ouvrir dans le navigateur » pour les liens sociaux ; variantes de produit ; carte de suivi, étiquette de colis imprimable, ventes par période et par source, adresse en en-tête. **Trois migrations appliquées à la base** (`boutique`, `variantes`, `suivi_ventes`), 144 tests. Détail : `HAILANDX.md` §21 (tableau mis à jour) et §22. **Reste** : détection du bâtiment (niveau 2) et rattachement certifié dans HailandX (extraction de `osmDetection` / `certifiedBuildings`), certification prioritaire vers HailandMap, favoris, modération des avis, messages de litige, guidage dans Flotte, notifications ; **hors code** : SMS réel, Orange Money, domaine, validations. ⚠️ **À essayer par le fondateur en ligne** (non rejoué avec un vrai compte).
- **Fait (2026-10-13, HailandX interface, retour du fondateur après test en ligne)** : il ne trouvait pas comment créer une boutique (aucun lien vers `/vendeur`). Ajout : écran d'ouverture (première visite, `/bienvenue`), barre de navigation du bas avec **Vendre**, bandeau vendeur sur l'accueil, parcours vendeur en 4 étapes ; détail dans `HAILANDX.md` §20. **À valider par le fondateur** après fusion de la PR (production = `main`).
- **Fait (2026-10-13, déploiement Vercel de HailandX et Flotte)** : deux projets Vercel (compte personnel `hailand07's projects`, plan Hobby) reliés à `HailandX_Scorpion`, branche de production `main` : **`hailandx-scorpion`** (racine `apps/hailandx`, https://hailandx-scorpion-hailand07s-projects.vercel.app ; créé sous le nom `hailandx-boutiques`, renommé par le fondateur) et **`hailandx-flotte`** (racine `apps/flotte`, https://hailandx-flotte-hailand07s-projects.vercel.app), variables publiques `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` posées, protection Vercel désactivée (accès public). Deux échecs de build corrigés (`typescript` et types déclarés dans chaque application ; tests exclus du `tsconfig` de HailandX car Vercel installe sans les dépendances de développement de la racine). Pages vérifiées en ligne (HTTP 200, boutiques réelles lues dans la base). **Cause du blocage du connecteur Vercel** : l'appel doit se faire **sans `teamId`** (avec, 403). **Fait ensuite par le fondateur** : doublons supprimés, `SUPABASE_SERVICE_ROLE_KEY` posée (sensible, production) et projet redéployé, données de test nettoyées (script `nettoyage-test.sql` corrigé : il oubliait litiges, paiements et grand livre) ; vérifié en ligne : plus aucune boutique « Test Claude », route de notification de paiement répond 503 (normal : `OM_WEBHOOK_SECRET` absent). **Reste** : `OM_WEBHOOK_SECRET` (avec le compte marchand Orange Money), choix du domaine, Vercel Pro avant usage commercial, fournisseur SMS, validation des taux et juridique.
- **Fait (2026-10-15, HailandX phase 6)** : **paiement numérique en séquestre** : `settings` (taux provisoires : commission 8 %, livreur 80 % des frais ; mode `simulation`/`orange_money`), `payments`, `ledger_entries` ; une commande Orange Money ne se prépare qu'une fois l'argent bloqué (`fn_payment_confirm`, clé de service ou équipe) ; règlement à la remise (vendeur, livreur, plateforme) ; remboursements (annulation, litige) ; reversements (`fn_shop_payout`, `fn_refund_paid`, `fn_refunds_due`) ; route `/api/paiement/orange/notify` signée (inactive sans secrets) ; soldes vendeur ; console équipe. Migrations `2026-10-15_hailandx_paiement*.sql` appliquées en production (accord du fondateur). Parcours réel vérifié en mode simulation. ⚠️ **Orange Money réel non branché** : compte marchand et accès API à obtenir (voir `HAILANDX.md` §19), validation juridique, taux à valider. **Reste** : appel Orange de création de paiement, versements automatiques, fournisseur de SMS, hébergement et domaine, notifications.
- **Fait (2026-10-14, HailandX phase 5)** : plusieurs vendeurs sur une même fiche produit (offre recommandée, classement par confiance/prix/délai) ; recherche et catégories ; **litiges** (table `disputes`, `fn_open_dispute` : acheteur, colis en route ou remis < 72 h ; `fn_resolve_dispute` : équipe ; effet sur la fiabilité du vendeur) ; chiffres clés de la console équipe. Migration `2026-10-14_hailandx_litiges.sql` appliquée en production (accord du fondateur). Parcours réel vérifié avec le numéro de test. **Reste** : fournisseur de SMS, hébergement et domaine, Orange Money et remboursement automatique (phase 6), notifications, tarifs à valider. Voir `HAILANDX.md` §18.
- **Fait (2026-10-13, HailandX phase 4)** : application **Hailand Flotte** (candidature, disponibilité, missions proches, acceptation, retrait par scan du QR, remise par code à 4 chiffres avec contrôle de position, espèces) ; indice de confiance calculé par la base (`fn_refresh_shop_score`) ; `fn_mission_info` (téléphone et point exact de l'acheteur réservés au livreur attribué) ; règlement des espèces (`fn_courier_cash_settle`, administrateurs) ; vendeur : logo, bandeau, modification de produit, liens suivis (`fn_open_share_link`) ; console équipe `/admin`. **Parcours réel de bout en bout vérifié sur la vraie base** avec le numéro de test du fondateur. ⚠️ Pièges : le proxy du bac à sable remplace le jeton par une clé de service pour les requêtes du **navigateur** (tests de droits à faire via Node) ; le connecteur Supabase du bac à sable **ne mène pas à terme `DELETE`/`DROP`** (« timed out », rien n'est supprimé : vérifier par un `select`, ne pas relancer ; nettoyage des données de test par le fondateur avec `supabase/tests/nettoyage-test.sql`). **Reste** : hébergement et domaine, fournisseur de SMS, notifications, Orange Money (phase 6), tarifs à valider. Voir `HAILANDX.md` §17.
- **Fait (2026-10-13, HailandX photos et phase 3)** : photos des produits (bucket public `hx-media`, écriture limitée au dossier du compte, réduction côté navigateur) ; acheteur : panier, commande (`fn_place_order`), suivi, code de remise à 4 chiffres, avis vérifié ; vendeur : commandes, « Colis prêt », QR signé. **4 migrations appliquées en production** (accord du fondateur) : catégories, bucket, **téléphone de l'acheteur masqué** (colonne `orders.buyer_phone` non lisible), **vitrine lisible par les visiteurs** (défaut corrigé : `is_admin()` n'est pas exécutable par `anon`, les règles de lecture publiques ne doivent pas l'appeler). Flux complet rejoué sur la vraie base en transaction annulée. **Reste** : application Flotte (phase 4 : missions, scan, remise, téléphone du livreur par fonction), indice de confiance recalculé (phase 5), SMS réel, domaine. Voir `HAILANDX.md` §16.
- **Fait (2026-10-13, HailandX phase 2)** : vitrine HailandX lue dans la base (repli sur exemples tant qu'aucune boutique n'est ouverte), connexion par téléphone (`/connexion`), espace vendeur (`/vendeur` : boutique, produits, liens à partager, ouverture de la vente au niveau 3) ; 10 catégories de départ créées en production (ajout seulement, accord du fondateur) ; flux vendeur vérifié sur la vraie base en transaction annulée (rien conservé). **Reste** : photos (stockage), modification de produits, extraction de l'enregistrement d'adresse dans Scorpion, liens suivis, test du SMS réel (fournisseur à choisir). Voir `HAILANDX.md` §15.
- **Fait (2026-10-12, HailandX phase 1)** : maquettes validées par le fondateur ; dépôt HailandX_Scorpion devient un monorepo (apps `hailandx` Next.js et `flotte`, paquets `ui`, `commerce`, `scorpion`), 68 tests de règles métier, build et lint OK ; migration SQL de commerce et de flotte testée sur Postgres embarqué (28 scénarios, RLS comprise) puis **APPLIQUÉE à la base de production le 2026-10-13** (accord explicite du fondateur ; `supabase/migrations/2026-10-12_hailandx_commerce.sql` dans HailandX_Scorpion) ; comparaison des fournisseurs de SMS (HAILANDX.md §7 bis). **En attente du fondateur** : choix du fournisseur de SMS après devis, domaine et projets Vercel, validation des tarifs de livraison provisoires, du plafond d'espèces et de la distance de remise. **Prochaine étape** : connexion par téléphone et lecture réelle des boutiques (phase 2).
- **Décidé (2026-10-12, HailandX, suite)** : le fondateur accepte toutes les propositions (fiche commune et offres, remise par scan + code, boutique avant certification, Flotte séparée, Next.js, comparaison des SMS) ; nom et domaine laissés à Claude (HailandX, Hailand Flotte, Scorpion, `hx.gn`) ; zone pilote plus tard. **Phase 0 en cours** : canevas de maquettes (§18.3 bis) à valider. **Prochaine étape** : reprendre les commentaires du fondateur sur le canevas, puis phase 1 (monorepo, connexion par téléphone, Scorpion partagé, migration des tables avec accord).
- **Décidé / cadré (2026-10-12, HailandX)** : le fondateur a détaillé HailandX (vitrine globale « la rue », liens sociaux, Flotte avec QR, vendeur niveau 3, acheteur niveau 1 minimum) et nommé **Scorpion** la fonction de localisation commune. Dépôt `Hailand07/HailandX_Scorpion` créé (vide jusque-là) : cadrage et plan dans `HAILANDX.md`, résumé au **§18**. **Rien n'est codé, aucune table créée.** **Prochaine étape** : le fondateur tranche les décisions de `HAILANDX.md` §11 (nom et domaine, fiche commune et offres, remise par scan + code, flotte séparée, Next.js, fournisseur SMS…), puis phase 0 = maquettes des écrans clés à valider.

- **Décidé / constaté (2026-10-12)** : la localisation ne marchait pas parce que le lien était **ouvert depuis WhatsApp** (navigateur intégré, localisation bloquée). NavigationX et HailandMap affichent maintenant un avertissement dès l'ouverture (ouvrir dans Safari, copier le lien). 💡 À retenir pour les liens partagés par WhatsApp (stratégie §17 : vendeurs, livreurs, lien de partage sans compte).

- **Fait (2026-10-12, localisation sur iPhone)** : NavigationX — le bouton « Me localiser » restait grisé après un refus et aucune erreur n'était montrée ; aide guidée (réglages iPhone, navigateur intégré à WhatsApp/Facebook), délai de 20 s et repli en précision réduite. HailandMap — le bouton GPS reprend le même repli et les mêmes consignes. Voir `NAVIGATIONX.md`. **À confirmer** sur un vrai iPhone : le lien a-t-il été ouvert depuis WhatsApp ou dans Safari ?

- **Fait (2026-10-12, HailandMap sur téléphone, suite)** : sur Samsung Internet l'en-tête et le haut des outils étaient coupés sous la barre d'adresse (hauteur `100vh`/`100dvh` supérieure à la zone visible) ; l'application est maintenant ancrée à la zone visible (`fixed inset-0`). Voir `HAILANDMAP.md`. **À confirmer** sur le vrai téléphone après déploiement.

- **Fait (2026-10-12, HailandMap sur téléphone)** : l'enregistrement d'un bâtiment et d'une concession est utilisable sur téléphone (panneau à trois hauteurs, tâches sur la carte avec barre réduite, en-tête compact, cibles tactiles) ; bug corrigé : poser l'entrée / le portail s'annulait au moindre déplacement de la carte (aussi sur ordinateur). Voir `HAILANDMAP.md`. **Prochaine étape** : essai sur un vrai téléphone (clavier, gestes), puis Revue → Demandes et fiche du bâtiment sur téléphone.

- **Fait (2026-10-12, comptes)** : isolation par compte dans NavigationX et HailandMap, et **3 administrateurs officiels ajoutés dans `agents`** (5 admins au total, §4.9). **Prochaine étape** : le fondateur vérifie que chacun entre dans HailandMap avec son numéro ; renforcer les codes de connexion (SMS réels) ; reste possible : sélecteur de comptes sans rechargement, lier un numéro à un compte e-mail.

- **Fait (2026-10-08, conseil, aucun code)** : le fondateur a demandé comment déployer l'écosystème (partenariats secours / banques / entreprises, niveau 3 payant et plaque, inscription de vendeurs avant lancement, positionnement envers l'État). Avis consigné au **§17**. **Prochaine étape** : le fondateur tranche les décisions du §17.8 ; produit éventuel : lien de partage sans compte (§17.7).

- **Fait (2026-10-06, NavigationX — phase F)** : enregistrement guidé terminé — croix de la vue satellite réparée, feuille du bas réduite par défaut, **tests de bout en bout** (`npm run test:e2e`, 20 vérifications). **Prochaine étape** : essai complet sur un vrai téléphone après déploiement ; recherche spatiale des bâtiments certifiés en base quand le registre grandira ; puis HailandX.

- **Fait (2026-10-06, NavigationX — enregistrement guidé)** : nouveau parcours d'enregistrement d'un bâtiment (guide → récupération GPS par mesures multiples avec animation plein écran et vrais calculs → vue satellite d'analyse → bâtiment certifié / OSM / le plus proche verrouillé et confirmé → sinon l'utilisateur touche son bâtiment). **Décision 5 du §16.6** : rattachement à un bâtiment certifié approuvé sur confirmation visuelle — **appliqué en base** (accord du fondateur) et vérifié par 5 essais annulés. Testé par le fondateur sur son téléphone (avant les derniers ajustements). **Prochaine étape** : phase F (tests de bout en bout, finitions) ; recherche spatiale des bâtiments certifiés en base quand le registre grandira.

- **Fait (2026-10-06, suite)** : contour et unités d'un bâtiment existant modifiables par révision justifiée ; refus motivé d'une demande de certification (visible par le résident dans NavigationX, qui peut redemander) ; **NavigationX envoie désormais la demande de vérification** (avant : aucune demande n'existait). Unités retirées = désactivées (`building_units.active`). Plus rien de la liste « reste à faire » du 2026-10-06. **Reste possible** : notification poussée hors application (SMS), tests sur un vrai téléphone, sauvegarde automatique de la base, décision sur les 273 937 bâtiments OSM.
- **Fait (2026-10-06, HailandMap)** : certification demandée par un résident = parcours distinct (bandeau, pré-remplissage, rattachement garanti) ; bâtiments enregistrés reconnus sur la carte (« Voir la fiche ») ; masquage OSM automatique sous tout bâtiment ou concession enregistré ; fiche du bâtiment avec historique ; **modifications contrôlées** en base (`building_revisions`, un bâtiment certifié ne se modifie plus que par révision justifiée ; agent = proposition, administrateur = décision). Voir `HAILANDMAP.md`. **Reste** : modifier le contour et les unités d'un bâtiment existant par révision ; refuser une demande de certification (motif au résident).
- **Fait (2026-10-05)** : NavigationX affiche l'avis « votre bâtiment vient d'être certifié » et un style propre au niveau 3 sur la carte (vert, anneau, ✓). Reste côté rattachement : notification hors application (SMS/téléphone), test sur un vrai téléphone. **Prochaine étape : HailandX.**
- **Fait (2026-10-05, étape 2 du §16.5)** : NavigationX lit le rattachement (niveau effectif, choix du bâtiment dans une concession, choix de l'unité). **Prochaine étape : HailandX** (application séparée, paiement à la livraison + Orange Money) — ou, avant, le test sur un vrai téléphone et la notification « votre bâtiment vient d'être certifié ».
- **Fait (2026-10-05, étape 1 du §16.5)** : rattachement des personnes aux bâtiments en base et dans HailandMap (§16.7). **Prochaine étape : étape 2 = NavigationX** (lire le rattachement, choisir l'unité, afficher le niveau du bâtiment), puis HailandX.
- **Décidé (2026-10-05)** : les 4 décisions du §16.6 sont tranchées (code public administratif, règle des niveaux et du rattachement officiel, HailandX séparé, paiement à la livraison + Orange Money). **Prochaine étape : étape 1 du §16.5** (rattachement dans HailandMap), qui demandera des changements en base (table des unités, colonne géométrique, fonctions de rattachement).
- **Décidé / proposé (2026-10-05)** : modèle de rattachement des personnes aux bâtiments (bâtiment / unité / rattachement, bâtiments « sur écoute »), certification officielle (adresse ≠ propriété) et HailandX — **§16**. Trou principal relevé : les déclarations de NavigationX n'arrivent jamais dans HailandMap. **Prochaine étape : le fondateur tranche les 4 décisions du §16.6, puis étape 1 du §16.5.**
- **Fait (2026-10-05, partie 2 APPLIQUÉE)** : fermeture de l'écriture publique, lecture de `declarations` par les agents, téléphones de `profiles` restreints, alertes Supabase traitées (voir §4.4 et `migrations/2026-10-05_partie2_securite.sql`). Vérifié sous les rôles `anon`/`authenticated` (écritures refusées, lecture publique intacte) et en agent (écriture OK) ; une fiche créée depuis la nouvelle appli à 06:00 est bien signée par l'agent. **Conséquence NavigationX** : la création d'un profil `user-…` en base est désormais refusée (profil gardé sur l'appareil) et le sélecteur de profils de démonstration n'affiche que l'invité. **Prochaine étape = partie 3** (codes attribués par le serveur, `quartier_id`/`commune_id` enregistrés, brouillon « Reprendre », journal d'audit, certification des déclarations par fonction dédiée) puis partie 4 (273 937 bâtiments OSM).
- **Fait (2026-10-05, préparation partie 2, lecture seule)** : export de sécurité des 11 tables métier (hors référentiels territoriaux) + script de retour arrière des règles ; plan en 3 étapes A (alertes sans effet sur les apps) / B (fermeture de l'écriture publique, corrigée pour l'upsert de `zones`/`validations`) / C (lecture de `declarations` par les agents) + D optionnelle (téléphones de `profiles` lisibles par tous) — voir `HailandMap_EMC/migrations/proposed/PLAN_PARTIE2.md`. **Rien appliqué : attend l'accord explicite du fondateur, étape par étape.** Constat : NavigationX crée ses profils avec un identifiant `user-…` ≠ compte ; ils seront refusés après l'étape B (profil gardé sur l'appareil).
- **Fait (2026-10-05, fin de la partie 1 « nettoyage sans base »)** : `App.tsx` 8 570 → ≈2 930 lignes (gestionnaires de la carte dans `src/map/handlers/`), restes du tracé 3D retirés. **Reste volontairement non fait** : le masquage OSM vit toujours dans `localStorage` (le déplacer en base demande une table : partie 3). **Prochaine étape = partie 2, qui touche la base de production : accord explicite + export préalable du fondateur requis** (fermer les écritures publiques, corriger les alertes Supabase, lecture de `declarations` pour les agents).
- **Fait (2026-10-05, tests)** : tests automatiques HailandMap (35 unitaires + 21 de bout en bout). Le test a révélé que les fiches créées par l'assistant étaient signées `admin` au lieu de l'agent : corrigé ; les fiches existantes restent signées `admin` (à rattacher plus tard). Défaut connu : un point hors de Guinée reçoit l'adresse du quartier le plus proche. Prochaine étape : fermer l'écriture publique en base (accord requis).
- **Fait (2026-10-05, découpage)** : `App.tsx` 8 570 → 4 400 lignes ; modules `src/map/`, hook `useRegistry` ; guidage simulé, journal d'appels et validation en masse aléatoire supprimés. Prochaine étape : tests automatiques.
- **Fait (2026-10-05, nettoyage)** : ancienne interface et ~12 000 lignes de code mort retirées de HailandMap ; **fin d'une écriture automatique en production** (recalage des communes lancé à chaque ouverture) ; fausses données de démonstration supprimées. Prochaine étape : découper `App.tsx`, tests, puis (avec accord) fermeture de l'écriture publique en base.
- **Fait (2026-10-05)** : HailandMap v3 codée (écran d'ouverture, connexion par téléphone d'abord, Atelier sans panneau de droite avec fiche flottante, dock d'outils) — voir `HAILANDMAP.md` § « Version 3 ». Prochaine étape : brouillon de création (« Reprendre »), puis lecture des déclarations NavigationX dans la Revue (règle RLS, accord requis).
- **Fait (2026-10-04)** : deux comptes `admin` (e-mail, téléphone) ajoutés dans `agents` (accord explicite) ; projet Vercel `hailand-map-emc` vérifié : relié à HailandMap_EMC et sert bien HailandMap (⚠️ le fondateur a vu l'interface NavigationX : adresse visitée à confirmer ; jeton Mapbox absent des variables Vercel). **Prochaine étape** : la Revue ne montre pas encore les déclarations NavigationX (nécessite une règle de lecture sur `declarations` pour les agents : accord requis).

**Fait**
- **HailandMap** : authentification des agents (connexion par code, auteur réel des écritures) fusionnée ; table **`agents`** + fonctions `is_agent()` / `is_admin()` **créées en base** (accord du fondateur, exports faits) — 2 admins déclarés (fondateur : e-mail et téléphone, 2026-10-04), les autres agents restent à ajouter ; l'écriture publique n'est pas encore fermée (§4.8).
- **Base** : seules écritures de production à ce jour = fonction `fn_resolve_admin_address` et table `agents` (toutes deux avec accord explicite).
- **NavigationX** — refonte v5 **validée par le fondateur** (maquettes : https://claude.ai/artifact/2EVqLhCJ5PXrGks8mswPmL, lien privé) et codée : thèmes (Atlantique / Nuit / Terre au choix, mémorisés) ; parcours d'accueil (profil, méthodes de connexion, invité, SMS, position) ; carte d'abord avec panneau du bas ; recherche (code copié détecté, résultats groupés, « Vouliez-vous dire ? ») ; fiche lieu réduite/détaillée et favoris ; feuille de partage (WhatsApp, SMS, copier, QR) ; arrivée avec avis ; enregistrement en 3 étapes avec connexion au moment de sauvegarder ; style de carte par thème. Détail et vérifications : `NAVIGATIONX.md` §6 (phases A à H). Phase A fusionnée sur `main` (Lynx#11) ; **phases B à H sur la branche `claude/busy-cerf-cd22ke`, en attente de PR et de fusion**.
- **NavigationX, phases K–O (2026-10-04)** : bâtiment généré identique sur la carte et dans « Mon adresse » (type maison/immeuble/commerce, niveaux déclarés), masquage fiable du bâtiment OSM, repère « Chez moi » discret, panneau du bas qui se réduit, heure de Conakry, thème et éclairage automatiques jour/nuit, ciel animé et bascule soleil/lune (détail : `NAVIGATIONX.md` §6). **Vision « Guinée numérique » consignée en §15 : rien de codé.**

**Décisions du fondateur déjà prises**
- HailandMap = atelier ; NavigationX = vitrine ; HailandX = e-commerce, pas débuté.
- Base de production en lecture seule sans accord explicite pour chaque opération ; NavigationX ne certifie jamais.
- Niveaux 1/2/3 ; deux codes (bâtiment, placement) ; plusieurs adresses par compte ; adressage administratif avec code provisoire aléatoire.
- Flux v5 validé ; **les trois thèmes sont conservés, au choix de l'utilisateur** ; un invité doit créer un compte au moment d'enregistrer une adresse.
- **Vision 2026-10-04** (§15.2) : domiciles visibles de tous sans information confidentielle, lieux publics faits pour être vus ; institutions vérifiées par l'équipe Hailand ; voisinage = demande ouverte à tous (numérique) ; HailandX sans date.
- **Refonte HailandMap « Atelier v2 »** : maquettes (thème gris façon Blender, bleu d'action, 5 modules Atelier/Revue/Registre/Territoire/Pilotage, assistant de création en 5 étapes) **validées par le fondateur** le 2026-10-04 ; reconstruction par phases, **rien codé** (détail : `HAILANDMAP.md` §9 ter).

**En cours / non commencé** : table `declarations` **créée le 2026-10-04** (code administratif attribué par le serveur) ; favoris et avis d'arrivée restent sur l'appareil ; pas de stockage de photos ; catégories de lieux (pharmacie, santé…) sans données ; plusieurs adresses **certifiées** par compte non gérées côté lecture ; surbrillances du cadastre à ajuster en thème Nuit ; clé Supabase de repli de NavigationX invalide (définir `VITE_SUPABASE_ANON_KEY` sur Vercel) ; dépendances inutilisées (`@google/genai`, `express`, `dotenv`) à retirer ; ⚠️ position GPS de l'enregistrement à confirmer sur un vrai téléphone.

**Prochaines étapes recommandées (dans l'ordre)**
1. Créer la PR des phases B–H de NavigationX, relire sur un vrai téléphone (GPS, partage WhatsApp/SMS, thèmes) puis fusionner.
2. Fournir l'identifiant « Accès non autorisé » de HailandMap pour déclarer le premier admin dans `agents`, déclarer les agents, vérifier la connexion de HailandMap, ✅ fait ; la fermeture de l'écriture publique est appliquée (2026-10-05).
3. Définir `VITE_SUPABASE_ANON_KEY` (clé **publique**, Production + Aperçu) et `VITE_MAPBOX_TOKEN` sur Vercel puis redéployer : sans elle, la connexion (e-mail/SMS) est indisponible et la carte affiche des données de secours (la clé de repli en dur a été supprimée).
4. Trancher §9 (lien de partage, protection des codes, table d'avis) ; accord pour créer la table d'avis et le stockage des photos ; tester l'enregistrement sur téléphone avec un vrai compte.
5. Importer les bâtiments OSM en base (stabilité des identifiants de polygone) ; catégories de lieux.
6. Faire pivoter les clés exposées ; protéger `main` dans les deux dépôts.
7. **Plus tard (à la demande du fondateur, rien n'est lancé)** : plan §15.9 — d'abord l'étape 0 (conception des tables à valider avant toute écriture en base), puis foyer/voisinage, lieux, urgences.
8. **HailandMap** : démarrer la phase 0 de la refonte (socle de design et coque, découpage de `App.tsx` sans changement de comportement) sur demande du fondateur ; ne remplacer le formulaire d'enregistrement qu'après comparaison champ par champ.

**Bloqué par le fondateur** : identifiant admin ; accord pour écrire en base (avis, photos, fermeture de l'écriture publique) ; décisions §9 ; protection de `main` ; variables d'environnement Vercel.

---

## 15. Vision « Guinée numérique » et plan par étapes 📄💡 (fondateur, 2026-10-04 — **rien n'est codé ni créé en base**)

> Statut : idées du fondateur remises en ordre et complétées par Claude (💡 = proposition de Claude, 📄 = décision/idée du fondateur). À reprendre étape par étape ; toute création de table en production exige l'**accord explicite** du fondateur (`CLAUDE.md`).

### 15.1 Idée en une phrase
Une **personne** (compte) gère des **lieux** (domicile, boutique, école, service). Chaque lieu repose sur un **bâtiment** du cadastre (HailandMap). Les personnes sont reliées par des **liens** : foyer, voisinage numérique, abonnement, gestion. 📄 NavigationX = la vitrine de tout le monde **et** la navigation la plus précise possible.

### 15.2 Décisions du fondateur (2026-10-04) 📄
1. **Visibilité publique** : un bâtiment enregistré comme **domicile** est visible de tous **sans aucune information confidentielle** (ni nom, ni contact, ni détail). Les **lieux publics** (boutiques, écoles, services…) sont au contraire **faits pour être vus** : nom, description, images, contact publics.
2. **Vérification des institutions** (hôpitaux, pompiers, gendarmerie, écoles…) : faite par **l'équipe Hailand** (via HailandMap) ; badge « vérifié ».
3. **Voisinage** : demande **ouverte à tous** ; « voisinage » = voisinage **numérique** (comme une relation d'amitié), pas une condition de distance.
4. **HailandX** : **pas de date** de démarrage (l'étape 6 du plan n'a donc pas de date).

### 15.3 Visibilité d'un domicile selon le lien 💡
| Qui regarde | Ce qu'il voit |
|---|---|
| Public (n'importe qui) 📄 | Bâtiment enregistré (forme/emplacement), niveau de précision, quartier — **rien de confidentiel** |
| Voisin accepté 📄 | Ce que le propriétaire autorise : pseudo, photo du portail, point d'entrée, contact… (réglages par l'utilisateur) 💡 |
| Membre du foyer 💡 | Tout, plus les livraisons et notifications du domicile |
| Visiteur avec un code partagé 💡 | Le chemin jusqu'au portail, pour une durée limitée |

### 15.4 Foyer et colis 💡
Un domicile peut avoir des **membres** (invités par le propriétaire). À l'arrivée d'un colis, tous les membres sont prévenus ; celui qui le réceptionne le confirme (« colis reçu, posé au salon ») — scénario du fondateur : commander, faire la sieste, être prévenu par son frère.

### 15.5 Lieux et fil « Découvrir » 📄💡
- Types : boutique, école, hôpital, pharmacie, pompiers, gendarmerie, mairie, lieu de culte, restaurant… ; chaque lieu a une **page** (description, photos, horaires, contact, liens Facebook/TikTok/WhatsApp) 📄.
- **Fil** dédié (en plus de la carte) : nouveaux lieux, boutiques, écoles ; consulter, contacter, suivre, commenter 📄 ; filtres catégorie/distance 💡. Une interface qui s'ajoute aux onglets : **Carte · Découvrir · Mon domicile · Profil** 💡.
- Création de lieu : un utilisateur peut transformer son domicile ou enregistrer une boutique/école ; l'équipe Hailand vérifie les institutions (§15.2).

### 15.6 Urgences (priorité du fondateur) 📄💡
- « Les plus proches de moi » : hôpital, pompiers, gendarmerie, avec bouton **Appeler** et trajet 📄 ; les services peuvent **voir** l'utilisateur et venir jusqu'à lui 📄.
- 💡 Partage de position exacte (code/lien) vers les secours ; console pour services partenaires ; recherche d'un code **par SMS** (sans internet).
- Prérequis : institutions **vérifiées** (jamais de faux numéro d'urgence).

### 15.7 Commerce et HailandX 📄💡
- Depuis NavigationX : « Lancer mon activité » → vitrine (description, images, produits, liens réseaux sociaux) publiée dans le fil ; le domicile/la boutique devient **point de retrait** pour la flotte Hailand.
- « Voir la boutique » / « Commander » redirige vers **HailandX** (catalogue, panier, paiement). Inversement, un bâtiment enregistré depuis HailandX apparaît dans NavigationX. **Compte unique** : même base, même `auth.users` 💡.

### 15.8 Livraison et API 📄💡
Missions de la flotte Hailand avec un Hailand-Code (destination exacte, guidage jusqu'au portail) ; `deliveries` existe déjà en base (§5.4). 💡 Une **API Hailand** permettrait à toute plateforme e-commerce de créer une livraison à partir d'un code.

### 15.9 Plan par étapes 💡
| Étape | Contenu | Dépend de |
|---|---|---|
| 0. Fondations | Tables proposées (noms provisoires) : `places`, `place_members`, `relationships` (voisinage/foyer/abonnement), règles de visibilité (RLS/vues publiques anonymisées) | **Accord du fondateur** pour la création en base |
| 1. Guinée numérique visible | Domiciles enregistrés visibles de tous sans donnée confidentielle ; compteurs par quartier/commune | Étape 0 ; protection des codes (§9 n°11) |
| 2. Foyer et voisinage | Inviter les membres, demandes de voisinage (ouvertes à tous), réglages de visibilité | Étape 0 |
| 3. Lieux | Créer boutique/école/service, page de lieu, catégories, badge « vérifié » (validation côté HailandMap) | Étape 0 |
| 4. Découvrir | Fil, filtres, suivre, avis et commentaires, signalement | Étape 3 ; **modération** |
| 5. Urgences | Annuaire des services vérifiés les plus proches, appel, partage de position ; puis code par SMS | Étape 3 ; institutions vérifiées |
| 6. Commerce et HailandX | « Lancer mon activité », vitrine, point de retrait, redirection, compte unique | Démarrage de HailandX (**sans date**) |
| 7. Livraison et API | Missions flotte, notifications au foyer, preuve de remise, API externe | Étapes 2 et 6 |

Ordre recommandé 💡 : **0 → 2 → 3 → 5**, puis 1 selon la décision de protection des codes ; fil, commerce et livraison ensuite. Le flux et l'interface de NavigationX seront **ajustés au fil de l'eau** (prévu par le fondateur).

### 15.10 Risques et points à traiter 💡
- **Vie privée** : l'anonymat des domiciles en public suppose une **vue publique** qui n'expose ni nom, ni contact, ni code complet pouvant être deviné ; les n° d'ordre se suivent (§9 n°11).
- **Modération** (fil, avis, faux lieux) et **vérification des institutions** : processus et outils côté équipe Hailand/HailandMap à définir.
- **Propriété des données** : ces tables sont propres à NavigationX (§6.2 à compléter à la création) ; HailandMap ne fait que vérifier/badger les institutions.
- **Lecture publique des polygones** : nécessaire pour restyler les maisons de tous (aujourd'hui seul le domicile de l'utilisateur est restylé) — dépend de la décision de visibilité ci-dessus.

---

## 16. Rattachement des personnes, certification officielle et HailandX 📄💡 (fondateur, 2026-10-05 — **étape 1 codée le 2026-10-05**, voir §16.7)

### 16.1 Constat sur la logique actuelle ✅ (relevé du code et de la base, 2026-10-05)
- HailandMap enregistre des **bâtiments** (`buildings`), avec ou sans demande ; `claimed_by` (une seule personne) est toujours `null` et le statut `non_reclame`/`en_attente` n'est plus alimenté par personne.
- NavigationX enregistre des **déclarations** (`declarations`, une par adresse et par compte) avec un lien prévu vers le bâtiment certifié (`certified_building_id`) — mais ce lien **n'est jamais posé** : le déclencheur le remet à vide et **HailandMap ne lit pas `declarations`**. La demande « faire certifier mon domicile » n'arrive donc nulle part. **C'est le trou principal.**
- L'assistant de HailandMap décrit déjà les niveaux et les unités par niveau (« une seule unité » / « plusieurs unités ») mais vise **une porte** (« étage visé / porte visée ») : il pense « un bâtiment = un demandeur ».
- Deux familles de codes coexistent : code de grille HailandMap (`GN-Z4530-R008`) et code administratif des déclarations (`GN-CKY-01-05-034-0002`).

### 16.2 Modèle cible 💡 (trois objets distincts)
| Objet | Rôle | Table |
|---|---|---|
| **Bâtiment** | le lieu physique vérifié (contour, entrée, niveaux) ; existe **avec ou sans** personne | `buildings` (existante) |
| **Unité** | une porte / un logement / un commerce du bâtiment ; « maison familiale » = **une seule unité** couvrant tout | `building_units` (nouvelle) |
| **Rattachement** | « telle personne se trouve dans tel bâtiment (et telle unité) » ; **plusieurs personnes par bâtiment et par unité** | `declarations` (existante, + `unit_id`, `link_method`, `linked_at`) |
- Le rattachement dit **où trouver la personne**, jamais à qui appartient le lieu (décision du fondateur).
- Deux façons de créer un bâtiment, même objet à la fin : **sur demande** (une déclaration demande le niveau 3 → file « Demandes » dans la Revue de HailandMap) ; **d'avance** (relevé sans personne).
- **Bâtiment « sur écoute »** : (a) à chaque nouvelle déclaration, le serveur cherche un bâtiment certifié qui contient le point GPS (ou recouvre le polygone OSM) et pose le rattachement automatiquement ; (b) à chaque bâtiment créé ou modifié dans HailandMap, le serveur rattache les déclarations déjà présentes dedans (effet rétroactif). Cour sans bâtiment précis → rattachement à la concession, la personne choisit son bâtiment ensuite.
- Le statut du bâtiment ne parle plus de réclamation : cycle de vie (`brouillon`, `actif`, `inactif`, `conteste`) + **nombre de personnes rattachées** calculé. `claimed_by` et `non_reclame` deviennent obsolètes.
- **Niveaux et rattachement (règle du fondateur, 2026-10-05)** ✅ décidé : le niveau est celui du **bâtiment trouvé**, pas de la personne. **Niveau 3** = bâtiment certifié par Hailand (il existe bien, à cet endroit, avec ce type et cette structure) → le rattachement est **officiel** et la personne choisit son emplacement (étage/porte) dans la liste des unités connues. **Niveau 2** = le GPS tombe dans un polygone OSM non vérifié → on sait seulement que la personne est **dans ce bâtiment**, sans emplacement exigé ; rattachement **non officiel**, simple indice pour les agents, **non compté**. **Niveau 1** = aucun bâtiment, simple point. Quand un bâtiment de niveau 2 est certifié, les personnes qui s'y étaient déclarées sont invitées à choisir leur emplacement et leur rattachement devient officiel. Le nombre de personnes d'un bâtiment = rattachements officiels seulement (les indices de niveau 2 sont affichés à part). Codes stables : à la certification, le bâtiment reprend le code déjà attribué aux déclarations de niveau 2 de ce polygone (personne ne change de code).
- Prérequis technique : une colonne géométrique PostGIS (avec index) sur `buildings` (aujourd'hui `geom` est du JSON).

### 16.3 Certification officielle (propriété) 📄 — ce qui est possible
- **Adresse ≠ propriété.** Hailand certifie **où** ; la **propriété** relève de l'État : le **titre foncier**, délivré par la **Conservation foncière** après **immatriculation** (demande au maire et au directeur de la Conservation foncière avec acte de vente/donation, bornage, publicité légale, inscription au livre foncier ; Code foncier et domanial de 1992). Hailand **ne peut pas** délivrer de certificat de propriété.
- Ce que Hailand peut faire, dans l'ordre : (1) **attestation d'adresse Hailand** (document privé avec QR code et page de vérification : niveau, bâtiment, date) — faisable seul ; (2) **certificat de résidence** officiel délivré par la commune ou le quartier en s'appuyant sur le code Hailand — partenariat avec une commune ⚠️ procédure à vérifier ; (3) **outil au service de la procédure de titre foncier** (dossier technique pré-rempli, plan, historique), avec géomètres agréés et le ministère — à rapprocher des projets publics existants (adressage des rues lancé à Kaloum ; modernisation du cadastre foncier, échanges avec l'IGN France International en 2024) ⚠️ à vérifier.
- Prérequis avant tout code : avis d'un juriste/notaire guinéen et rencontre avec la commune ou le ministère ; vérification d'identité (pièce d'identité) ; stockage de documents ; journal d'audit.

### 16.4 HailandX (« Shopify guinéen » fondé sur l'adresse) 📄💡
- Parcours vendeur : compte → lieu enregistré (code Hailand) → « Ouvrir ma boutique » → vitrine publique avec **lien partageable** (WhatsApp, Facebook, TikTok) → produits (photos, description, prix, stock) → commandes → paiement → livraison → tableau de bord.
- Force : l'acheteur a aussi un code Hailand → livraison jusqu'à la porte ; le vendeur n'a plus à expliquer où il est.
- Lancement : **paiement à la livraison et Orange Money** (décision du fondateur), automatisation et fidélisation dès le départ ; MTN MoMo plus tard ⚠️ agrément à vérifier si Hailand encaisse pour le compte des vendeurs ; livraison par le vendeur ou un livreur partenaire.
- Revenus : abonnement boutique (10 000 GNF/mois évoqué, avec une offre gratuite pour démarrer) + marge sur les livraisons.
- Nouvelles tables (noms provisoires) : `shops`, `products`, `orders`, `order_items`, `payments` ; `deliveries` existe.

### 16.5 Ordre proposé 💡
1. **Rattachement dans HailandMap** (file « Demandes », unités, rattachement par l'agent, rattachement automatique « sur écoute », nombre de personnes, code unique attribué par le serveur) — corrige le trou principal ; inclut la partie 3 déjà prévue.
2. **NavigationX** : afficher le niveau du bâtiment trouvé ; dans un bâtiment de niveau 3, faire choisir l'emplacement (rattachement officiel) ; prévenir quand un bâtiment de niveau 2 vient d'être certifié.
3. **HailandX, version minimale** (vitrine + lien + commandes + paiement à la livraison).
4. **Attestation d'adresse** (PDF + QR + page de vérification).
5. **En parallèle, hors code (fondateur)** : juriste, commune, ministère pour la certification officielle.

### 16.7 Étape 1 réalisée ✅ (2026-10-05)
- **Base** (migration `HailandMap_EMC/migrations/2026-10-05_rattachement.sql`, appliquée avec l'accord du fondateur) : table `building_units` (lecture publique, écriture agents) ; `buildings.geom_pg` (PostGIS, index), `admin_code` (code public), `admin_seq` ; `declarations.unit_id`, `link_method` (`gps_auto` / `retroactif` / `agent` / `resident`), `linked_at`, `anchor_point` ; déclencheurs `buildings_admin_before` (code public à la certification, partagé dans une concession, reprise du n° d'ordre des déclarations contenues) et `buildings_relink_after` (rattachement rétroactif) ; déclencheurs de `declarations` **remplacés** (rattachement automatique si le point tombe dans un bâtiment certifié, le code devient celui du bâtiment ; le résident peut seulement choisir son unité ou passer de la cour à un bâtiment de la cour) ; fonctions `fn_agent_link_declaration`, `fn_sync_building_units`, `fn_find_certified_building` ; vue `v_building_occupancy`. 36 bâtiments certifiés ont reçu leur code public.
- **HailandMap** : Revue → **Demandes**, unités générées à l'enregistrement, code public et nombre de personnes sur la fiche.
- **Pour NavigationX (étape 2 — ✅ codée le 2026-10-05, voir `NAVIGATIONX.md`)** : après l'insertion d'une déclaration, relire `certified_building_id` et `hailand_code` (le code peut être celui du bâtiment certifié) ; si rattachée, proposer les unités (`building_units` du bâtiment, lecture publique) et enregistrer `unit_id` par une mise à jour de la déclaration ; dans une cour, proposer les bâtiments de la cour ; afficher « niveau 3, rattachement officiel » seulement si `certified_building_id` est renseigné.
- ⚠️ Sur ce projet, une requête SQL contenant `DELETE`/`DROP` attend une confirmation manuelle et expire.

### 16.6 Décisions du fondateur ✅ (2026-10-05)
1. **Code public = code administratif** (`GN-CKY-01-05-034-0002`) : la capitale est déjà structurée et délimitée administrativement. Le **code de grille** (`GN-Z…`) reste **interne** (HailandMap, logistique).
2. **Niveaux** : règle ci-dessus (§16.2) — le rattachement par GPS à un bâtiment non certifié est de **niveau 2, non officiel** ; il devient officiel seulement dans un bâtiment de **niveau 3**, avec choix de l'emplacement.
3. **HailandX = application séparée** (vitrines rapides et partageables).
4. **Paiement au lancement : à la livraison ET Orange Money**, avec automatisation et fidélisation dès le début (confirmations automatiques, suivi de commande, rappels, clients récurrents). ⚠️ À vérifier : compte marchand et accès API Orange Money auprès d'Orange Guinée, conditions si Hailand encaisse pour le compte des vendeurs.

5. **Rattachement par confirmation visuelle (2026-10-06)** : la certification niveau 3 atteste que le **bâtiment existe** à tel endroit (selon telles informations), **pas qui l'occupe** ; plusieurs personnes peuvent s'y rattacher. Quand un utilisateur de NavigationX **confirme** qu'il identifie visuellement un bâtiment certifié (le plus proche de sa position, ou celui qu'il touche sur la vue satellite), le rattachement officiel est **approuvé automatiquement**, même si son point GPS tombe à côté. Garde-fou en base : bâtiment certifié (actif, validé) et à moins de max(100 m, précision GPS) de la position mesurée ; `link_method = 'resident'`. Appliqué en base le 2026-10-06 (`Lynx/migrations/2026-10-06_rattachement_visuel.sql`, déclencheur d'insertion des déclarations ; la position GPS mesurée reste dans `gps_point`, le point touché devient `anchor_point`).

---

## 17. Stratégie de déploiement, partenariats et positionnement envers l'État 💡 (avis de Claude demandé par le fondateur, 2026-10-08 — **conseil, rien n'est décidé ni codé**)

> Légende : 💡 proposé · ⚠️ à vérifier. Les exemples d'autres pays viennent de connaissances générales (pas vérifiées en session) : **vérifier chiffres et dates avant de les citer devant un partenaire**. Les points à décider par le fondateur sont repris en §17.8.

### 17.1 Constat de départ
- Les projets d'adressage qui ont échoué avaient souvent une bonne technologie dans un pays sans adresses : ce qui a manqué, c'est **l'usage quotidien**. Une adresse ne sert que le jour où quelqu'un doit vous trouver ; si ce jour est rare, personne ne revient sur l'application.
- Précédents (⚠️ à vérifier) : **GhanaPostGPS** (Ghana, 2017 — fort soutien de l'État et campagne nationale, mais usage réel faible et polémiques sur le contrat) ; **what3words** (beaucoup de partenariats d'urgence et de postes nationales, mais modèle économique longtemps fragile) ; **Plus Codes** (gratuit et solide, jamais adopté par le grand public) ; projets de plaques de rues financés par des bailleurs en Afrique de l'Ouest, souvent mal entretenus ensuite. ⚠️ L'état des projets d'adressage existants à Conakry est inconnu : un projet existant est un concurrent **ou** un allié, à identifier.
- **Conclusion** : les mêmes questions se posent ; l'avantage possible de Hailand est de **commencer par l'usage** (livraison, se faire trouver) plutôt que par le prestige (État, télévision).

### 17.2 Partenariats — comment ils fonctionneraient vraiment
- **Entreprises (livraison, e-commerce, factures à domicile)** : premier marché, le plus rapide. Livreurs, VTC, vendeurs WhatsApp/Facebook, pharmacies, distributeurs d'eau ou de gaz, fournisseurs d'énergie perdent du temps et de l'argent en appels « vous êtes où exactement ? ». **Potentiel réel : dans l'usage quotidien, pas dans l'adresse « officielle »** ; l'officiel vient ensuite comme une conséquence.
- **Secours et sécurité** : faisable, mais pas en premier. Un service public a besoin d'une centrale d'appels, d'un opérateur qui saisit l'adresse et de véhicules qui s'en servent ; ⚠️ ces maillons sont probablement faibles en Guinée, une convention sans changement de pratique n'apporte ni vies sauvées ni utilisateurs. Commencer par les **acteurs privés** : cliniques et ambulances privées, sociétés de gardiennage, assureurs santé (problème réel « on ne trouve pas le patient », décision rapide, capacité à payer). Mécanique : le client partage son code → le partenaire l'ouvre dans un **lien NavigationX sans compte** → le chauffeur est guidé jusqu'à la porte (aucune intégration informatique lourde au départ). Avec le public (protection civile, police) : **un pilote dans une seule commune**, mesuré par « temps pour trouver l'adresse, avant / après ».
- **Banques** : besoin réel (vérification d'adresse du client, le KYC, avec justificatif de domicile difficile à obtenir). Le blocage est **juridique, pas technique** : la banque n'acceptera l'attestation que si la réglementation de la **BCRG** le permet ou si elle l'accepte sous sa propre responsabilité comme élément supplémentaire (⚠️ à vérifier). Commencer par les **microfinances** et le **mobile money** (Orange Money, MTN MoMo : contrôles plus souples, clients souvent sans adresse). Se présenter comme « vérification d'adresse sur le terrain », pas comme « adresse officielle ». **Modèle : la banque paie** la vérification niveau 3 de ses clients (elle paie déjà des agents pour cela ; Hailand coûte moins cher).

### 17.3 Niveau 3 payant et plaque
> ⚠️ **Remplacé le 2026-10-25 par décision du fondateur** : le niveau 3 n'est plus payant ; il est **offert** et obtenu par le **relevé de la Flotte** lors d'une livraison (`HAILANDX.md` §46). Le texte ci-dessous reste pour l'historique ; la plaque et une attestation officielle pourront rester des options payantes.
- **Logique retenue : le niveau 3 coûte cher (agent, déplacement, plaque), il est normal qu'il soit payant**, avec deux garde-fous :
  1. **Ne jamais mettre l'accès aux secours derrière un paiement.** Indéfendable moralement et commercialement (l'État et les ONG refuseraient, la presse attaquerait). Tous les niveaux peuvent être partagés aux secours avec l'accord de l'utilisateur ; le niveau 3 apporte **la précision et la preuve**, pas l'accès.
  2. **Faire payer le service rendu, pas l'existence de l'adresse** : visite de l'agent, attestation, plaque, code reconnu par les partenaires, priorité au support.
- **Réduire le coût** : campagnes **par quartier** (un agent certifie 30 à 50 bâtiments par jour dans une même zone) ; **payer par bâtiment** (propriétaire ou bailleur une fois, tous les occupants en profitent — cohérent avec la règle « le niveau 3 certifie le bâtiment, pas l'occupant », §16.6 décision 5) ; **faire payer un tiers** (banque, assureur, énergie, ONG, mairie) ; tarifs différents commerce / résidence ; **plaque en option** au départ (l'attestation numérique et le code suffisent à la plupart des usages).

### 17.4 Avant le lancement : inscrire des vendeurs
- **Bonne idée, à condition de la concentrer** : une seule **zone pilote** (une commune, quelques quartiers de Ratoma ou Kaloum). Mieux vaut 300 vendeurs et 2 000 clients dans 3 km² que 1 000 inscrits dispersés : ce qui compte est la **densité** (un livreur trouve des adresses Hailand à chaque course).
- **Geste viral** : le vendeur affiche son code Hailand (statut WhatsApp, publications) et demande le code du client pour livrer. Il faut un **lien qui marche sans application ni compte** — c'est le point le plus important (le client ne doit rien installer pour être trouvé).
- **Les livreurs sont les meilleurs ambassadeurs** (ce sont eux qui gagnent du temps) : les recruter tôt, éventuellement avec une petite prime.
- **Risque** : annoncer trop tôt un produit pas fiable (adresse fausse, lenteur sur téléphone d'entrée de gamme, consommation de données) : une mauvaise première expérience se répète vite. Communiquer **après** vérification sur le terrain.
- **À mesurer** : % de livraisons trouvées **sans appel téléphonique** ; temps gagné par course. Ces chiffres convaincront ensuite banques, secours et État.
- Partenariats avant lancement : oui pour les **lettres d'intention** et les pilotes ; viser peu de partenaires réellement actifs plutôt que beaucoup de logos.

### 17.5 Se positionner envers l'État
- **L'intérêt de l'État est réel** : impôts locaux, recensement, planification, sécurité, élections, foncier ; sujet que les bailleurs financent volontiers. Mais l'État peut **soutenir, imposer ses conditions ou confier le marché à un autre**.
- **Ne pas dire « adresse officielle du pays » tant qu'aucun texte ne le dit** : une campagne télévisée avec ce slogan sans base légale expose à un démenti public, voire une interdiction, et à un ennemi dans l'administration.
- **Se positionner en partenaire technique, pas en remplaçant** : les **communes** gardent le nom des rues et des numéros ; La Poste guinéenne et le ministère chargé du numérique ou de la ville (⚠️ intitulés à vérifier) restent les autorités ; Hailand fournit l'outil, les relevés et les données.
- **Commencer par un pilote avec une mairie**, par protocole d'accord : Hailand fournit gratuitement la carte des bâtiments certifiés de la zone ; la commune reconnaît l'attestation comme justificatif et facilite l'accès des agents.
- **Préparer la question de la souveraineté des données** (hébergement, propriété, récupération) : réponse claire = copie remise à l'État + règles d'accès écrites.
- **Ensuite seulement** : arrêté ou décret reconnaissant le système, puis campagne nationale (télévision, ce peut être l'État qui la fait avec Hailand).
- **Risques** : dépendre d'un seul interlocuteur politique (un remaniement peut tout arrêter) ; se voir exiger les données sans contrepartie. **Garder un modèle qui vit sans l'État** (entreprises, livraison) : l'État est un accélérateur, pas la survie.

### 17.6 Séquence recommandée
| Phase | Durée indicative | Objectif | Preuve à obtenir |
|---|---|---|---|
| 1. Pilote terrain | 3 à 6 mois | 1 zone dense : vendeurs + livreurs + premières certifications niveau 3 par campagne de quartier | % de livraisons sans appel, temps gagné |
| 2. Premiers payeurs | en parallèle | 2 ou 3 partenaires privés (livraison, clinique ou sécurité privée, une microfinance) | premier revenu récurrent |
| 3. Convention communale | après ~3 mois de chiffres | protocole d'accord avec la mairie de la zone pilote | attestation reconnue localement |
| 4. Extension | 6 à 12 mois | autres communes, banques plus importantes, pilote secours public | modèle reproductible, coût par certification maîtrisé |
| 5. Reconnaissance nationale | ensuite | texte officiel, puis campagne « adresse numérique » avec l'État | — |

### 17.7 Conséquences possibles pour le produit 💡 (non codées)
- **Lien de partage sans compte** (ouvrir une adresse par son code, guidage jusqu'à la porte) : prérequis de la livraison, des secours privés et de la viralité.
- **Attestation de niveau 3** (numérique, vérifiable par code) et **plaque en option**.
- **Accès partenaires / API pro** (vérifier un code, obtenir le point d'accès) ; **partage aux secours** avec accord de l'utilisateur.
- **Mesure** : événements « livraison trouvée sans appel » pour produire les chiffres du pilote.
- Lien avec HailandX (§16, vitrines et commandes) : les vendeurs de la zone pilote en sont les premiers utilisateurs.

### 17.8 Décisions ouvertes pour le fondateur
1. Zone pilote (commune / quartiers) et premier type de partenaire payeur (livraison, clinique, microfinance).
2. Qui paie le niveau 3 (particulier, bailleur, tiers) et grille de prix ; plaque incluse ou en option.
3. Vérifier les projets d'adressage déjà existants à Conakry (concurrent ou allié) et les textes en vigueur (BCRG pour les banques, autorité de l'adressage) avant tout discours « officiel ».
4. Moment de l'approche de l'État : après les chiffres du pilote (recommandé) ou avant.

---

## 18. HailandX, Flotte Hailand et Scorpion 📄💡 (fondateur, 2026-10-12 — **cadrage, rien n'est codé**)

Détail complet : `HAILANDX.md` (dépôt `Hailand07/HailandX_Scorpion`). Résumé :

### 18.1 Vocabulaire
- **Scorpion** 📄 : nom donné par le fondateur à la **fonction de localisation et d'adresse** de l'écosystème. C'est celle de NavigationX : récupération GPS par mesures multiples, identification du bâtiment sur la vue satellite, confirmation ou désignation au doigt, niveaux 1/2/3, rattachement officiel. Elle est **commune** à NavigationX, HailandX et la Flotte.
- **Flotte Hailand** 📄 : les livreurs Hailand ; **toute commande HailandX devient une mission** de livraison.

### 18.2 Ce que le fondateur veut 📄
- **Application HailandX = vitrine globale** (« la rue commerçante ») :
  - on fait défiler les produits ; ~~un échantillon par catégorie et par vendeur~~ → **depuis le 2026-10-22 : tous les produits, rangés par catégorie, avec « Produits similaires » sur chaque produit** (`HAILANDX.md` §34) ;
  - on entre dans la boutique d'un vendeur pour tout voir ;
  - le même produit peut être vendu par plusieurs vendeurs ; **les mieux notés et les plus fiables sont mis en avant** ;
  - panier, commande, détails : toutes les fonctions de base.
- **Liens pour les réseaux sociaux** (TikTok, Facebook, WhatsApp) : lien vers un produit ou une sélection (mis en avant, avec le reste de la boutique visible) et lien vers la boutique. On regarde partout, on achète dans HailandX : modèle **Shopify** (chaque vendeur a sa boutique en ligne et ses liens, diffusés sur ses réseaux ; HailandX encaisse et livre).
- **Flotte** : chaque commande est proposée à un livreur (mission : retrait, destination). **Code QR** scanné par le livreur au retrait (l'acheteur est prévenu), puis par l'acheteur à la réception (confirmation, déblocage du paiement numérique).
- **Adresses** : **vendeur obligatoirement au niveau 3** ; **acheteur au minimum au niveau 1** (dans l'application comme depuis un lien social), toujours avec Scorpion.
- Application **très esthétique, épurée, fluide, simple**, digne d'une grande entreprise.

### 18.3 Propositions principales ✅ acceptées par le fondateur le 2026-10-12 (voir `HAILANDX.md` §3 et §11 ; zone pilote : plus tard)
1. **Fiche produit commune + offres des vendeurs** (comparaison prix / confiance / délai sur une seule fiche).
2. **Indice de confiance** affiché en badges, avec **avis vérifiés par la flotte** (seul un acheteur dont la remise est confirmée peut noter).
3. Fil : diversité, mise en avant temporaire des nouveaux vendeurs, **délai de livraison estimé** grâce aux vendeurs localisés au niveau 3.
4. **Un code QR par colis** (un colis par vendeur et par commande). À la remise : scan par l'acheteur **depuis son compte**, avec **repli par code à 4 chiffres** ; codes signés par le serveur ; contrôle de proximité ; journal des scans.
5. **Paiement** : à la livraison d'abord (réconciliation quotidienne de l'argent liquide des livreurs) ; paiement numérique bloqué jusqu'à la remise ⚠️ cadre légal à vérifier (BCRG, partenaire agréé).
6. **Commande sans géolocalisation possible** (navigateur intégré de WhatsApp) : adresse Hailand existante, ou maison touchée sur la vue satellite.
7. **Vendeur** : il prépare sa boutique dès l'inscription ; une **demande de certification prioritaire** part vers HailandMap ; **la vente s'ouvre au niveau 3**.
8. **Flotte = application séparée « Hailand Flotte »**, dans le dépôt HailandX_Scorpion (outil professionnel), qui réutilise Scorpion et le guidage de NavigationX ; application Android native seulement si nécessaire plus tard.
9. **Scorpion extrait en module partagé** (`packages/scorpion`) ; les adresses restent dans `declarations` (une adresse créée dans HailandX existe aussi dans NavigationX, compte unique).
10. **Architecture** : monorepo (`apps/hailandx`, `apps/flotte`, `packages/scorpion`, `packages/ui`, `packages/commerce`). **Next.js** pour HailandX : rendu serveur, nécessaire aux **aperçus riches** des liens dans WhatsApp, TikTok et Facebook, et rapide en 3G.

### 18.3 bis Nom, liens et maquettes 📄 (2026-10-12)
- Nom et domaine laissés à Claude : **HailandX** (place du marché), **Hailand Flotte** (livreurs), **Scorpion** (localisation) ; liens courts proposés `hx.gn/p/…`, `hx.gn/s/…`, `hx.gn/b/…` ⚠️ domaine à vérifier (repli `hailandx.com`).
- **Phase 0 en cours** : canevas de maquettes « HailandX — Maquettes » (14 écrans téléphone : acheteur, lien social, vendeur, Flotte ; pages architecture, flux et design) à **valider par le fondateur avant toute exécution**. Lien et contenu : `HAILANDX.md` §11.1.
- Identité visuelle : même famille que NavigationX (Sora, encre, bleu Hailand `#3346F0`), accent citron `#C8F25A` pour les moments forts et la Flotte.

### 18.4 Données ✅ créées le 2026-10-13 (migration appliquée avec l'accord du fondateur)
Tables créées en production, propriété de HailandX : `categories`, `shops`, `shop_members`, `catalog_products`, `offers`, `offer_variants`, `share_links`, `couriers`, `orders`, `parcels`, `order_items`, `delivery_events`, `reviews`, `shop_scores` (sécurité par ligne partout ; écritures sensibles uniquement par fonctions `fn_*`) ; schéma privé `private` (clé de signature des QR, jamais exposée). Elles **lisent** `declarations`, `buildings`, `quartiers` sans les modifier. Détail : `HAILANDX.md` §8 et §14.
- Tables proposées : `shops`, `shop_members`, `catalog_products`, `offers`, `offer_variants`, `categories`, `share_links`, `carts`, `cart_items`, `orders`, `parcels`, `order_items`, `couriers`, `delivery_events`, `payments`, `payouts`, `cash_settlements`, `reviews`, `shop_scores`, `disputes`.
- `deliveries` ✅ existe déjà ; elle est à relier à `parcels`.
- HailandX est **propriétaire** de ces tables et **lit seulement** `buildings`, `declarations`, `building_units` (contrat §6.2).
- Migration relue, **appliquée seulement avec l'accord explicite du fondateur**.

### 18.5 Plan de travail 💡 (chaque phase validée par le fondateur)
| Phase | Contenu |
|---|---|
| 0 | Cadrage, maquettes des écrans clés, décisions |
| 1 | Fondations : monorepo, design, connexion par téléphone (⚠️ fournisseur SMS réel), Scorpion partagé, tables, stockage des images |
| 2 | Vendeur : inscription, Scorpion, certification prioritaire, boutique, produits, liens partagés |
| 3 | Acheteur : fil, recherche, boutique, fiche et offres, panier multi-vendeurs, commande, suivi |
| 4 | Flotte : application livreur, missions, QR et code de remise, guidage, argent liquide |
| 5 | Confiance : avis vérifiés, indice, classement, litiges, console d'administration |
| 6 | Paiement numérique (Orange Money, puis paiement bloqué jusqu'à la remise) ⚠️ |
| 7 | Croissance : abonnement, mise en avant payante, promotions, langues locales, API |

Pilote dans une zone dense (10 à 20 vendeurs, 3 à 5 livreurs) avant toute ouverture large (§17).

---

## 19. Urgences et « Hailand Secours » 📄💡 (fondateur, 2026-10-23 — **plan approuvé, maquettes v7 faites ; application en attente de la demande du fondateur ; rien n'est codé ni créé en base**)

**Demande du fondateur** : permettre à un habitant d'envoyer son code Hailand aux pompiers, ambulances, services de sécurité et d'intervention, pour qu'ils viennent **jusqu'à la porte** ; voir sur la carte les services les plus proches ; donner aux services une carte des domiciles certifiés. Précise et prolonge §15.6 et §17.2.

### 19.1 Décisions (validées le 2026-10-23)
1. **NavigationX reste l'application des habitants** : on n'en fait pas une refonte, on ajoute une **couche « Urgence »** (bouton SOS, secours proches, « Envoyer ma position »).
2. **Nouvelle application « Hailand Secours »** pour les services, comme Flotte pour les livreurs : une **Centrale** (ordinateur : alertes, envoi d'une équipe, saisie d'un code reçu par téléphone) et un écran **Équipage** (téléphone, dans le véhicule : guidage jusqu'au bâtiment, statuts). Réservée aux comptes des organisations vérifiées par l'équipe Hailand.
3. **Ce que voient les secours** :
   - **toujours** : les **bâtiments** certifiés (forme, entrée, étages, logements, code Hailand) — données du cadastre, sans nom ;
   - **jamais hors alerte** : qui habite où, noms, numéros. Ces données ne sont transmises **que pour l'alerte en cours**, envoyée par la personne (ou avec son accord), pour une durée limitée, et **inscrites au journal**.
4. **Jamais payant pour l'habitant** (rappel §17.3) ; **l'appel téléphonique reste toujours proposé** (l'application ne remplace jamais l'appel) ; **seuls des numéros vérifiés** par l'équipe sont affichés.
5. **Partenaires** : d'abord des **privés** (ambulances et cliniques privées, gardiennage, assureurs santé), puis **un pilote public dans une seule commune**, mesuré par « temps pour trouver l'adresse, avant / après » (§17.2).

### 19.2 Comment une urgence se passe (quatre canaux)
1. **Par téléphone, sans application** : l'habitant donne son code au service ; l'opérateur le saisit dans la Centrale ; l'équipe est guidée jusqu'à la porte. Premier pilote.
2. **« Envoyer ma position »** (NavigationX) : lien + code partagés par WhatsApp/SMS à n'importe quel service, même non partenaire ; ouverture sans compte, guidage jusqu'à la porte.
3. **SOS** (NavigationX) : type (incendie, santé, sécurité, accident) → adresse (domicile certifié ou position actuelle) → alerte au partenaire le plus proche → suivi « secours en route » (position de l'équipe, temps d'arrivée).
4. **Plus tard** : code par **SMS** sans internet (accord des opérateurs nécessaire).

### 19.3 Plan
| Étape | Contenu | État |
|---|---|---|
| 0. Maquettes | NavigationX (carte + SOS, secours proches, SOS, suivi, envoyer ma position) ; Hailand Secours Centrale (PC) et Équipage (téléphone) | ✅ faites (page v7 du canevas « HailandX — Maquettes », 2026-10-23) |
| 1. Annuaire vérifié | Services sur la carte de NavigationX, « les plus proches », Appeler, itinéraire ; ajoutés et vérifiés par l'équipe (Console) — **nouvelle table des lieux/institutions** (migration à valider) | à faire |
| 2. Envoyer ma position | Lien et code partageables, sans compte | à faire |
| 3. Hailand Secours | Centrale + Équipage, saisie de code, envoi d'équipe, guidage, statuts, journal ; 1–2 partenaires privés pilotes | à faire |
| 4. SOS direct et suivi | Alerte depuis NavigationX, suivi en direct ; pilote public ; SMS | à faire |

### 19.4 Risques
Fausses alertes (compte vérifié, limites, rappel de confirmation, sanctions) ; responsabilité (Hailand transmet et guide, il n'est pas le service de secours) ; réseau faible (carte de la zone gardée sur le téléphone de l'équipage) ; ⚠️ loi guinéenne sur la protection des données personnelles à vérifier avant tout lancement ; ⚠️ numéros d'urgence officiels à confirmer auprès des autorités (décision ouverte §9, point 18).

## 20. Flotte Hailand : colis, repas et transport de personnes 📄💡 (fondateur, 2026-11-23 — **vision ; règle de l'escalier et première marche décidées ; rien d'autre n'est codé ni créé en base**)

### 20.1 La vision du fondateur
- Hailand devient **le livreur de référence** en Guinée : livraisons des boutiques en ligne, **courses de colis** (récupérer quelque chose et le remettre ailleurs), **livraison de repas** des restaurants, et à terme **transport de personnes** (« le Uber de la Guinée »).
- **Flotte 100 % électrique** : scooters et motos électriques (recharge sur une prise, coût par course bien plus bas que l'essence) pour **casser le prix des moto-taxis**.
- L'atout de Hailand : **la localisation précise** (codes d'adresse, bâtiments relevés, lien de localisation envoyé au destinataire, suivi en direct, QR et code de remise, photo de preuve). À Conakry, trouver la bonne porte est le vrai problème ; Hailand le résout.
- Départ (2026-11-22, `HAILANDX.md` §64) : un livreur (ami du fondateur, son scooter), du lundi au samedi de 14 h à 18 h, basé à Kobaya, zone Ratoma ; trois vendeurs e-commerce qui ont déjà des clients. **Mise à jour 2026-11-26** : l'ami ne pourra pas livrer ; un livreur partenaire avec sa propre moto ou son scooter est recherché, le fondateur livre en attendant.

### 20.2 Les quatre services
| Service | Ce que c'est | Difficulté | Ce qui existe déjà ✅ | Ce qu'il manque |
|---|---|---|---|---|
| **Boutiques** (en cours) | commande HailandX → le livreur récupère chez le vendeur et remet au client | faible | tout (commande, colis, missions, QR, code de remise, suivi, prix au km, créneau et zone) | les premiers vendeurs |
| **Colis** (« Envoyer un colis ») | n'importe qui demande une course : récupérer ici, remettre là-bas (documents, clés, produit vendu sur WhatsApp…) | moyenne | Flotte, missions, prix au km, QR, code de remise, suivi, adresses, lien de localisation | écran « Envoyer un colis » ; en base, un **colis sans commande ni boutique** (migration) ; règle de paiement (💡 l'expéditeur paie avant le départ, Mobile Money, ou en espèces à la récupération) |
| **Repas** (type livraison de restaurants) | le client commande au restaurant, le livreur apporte le repas chaud | élevée | boutiques, produits, variantes, horaires d'ouverture, commande, paiement, Flotte, suivi | 30–45 min de bout en bout ; pointes 12 h–14 h et 19 h–21 h (hors du créneau actuel 14 h–18 h) ; zone de 3–5 km par restaurant ; sac isotherme ; temps de préparation, acceptation par le restaurant, heure d'arrivée estimée ; missions **urgentes** (livreur le plus proche) ; options de plat ; règle des réclamations (plat froid, manquant) ; commission (15–30 % ailleurs, à fixer) |
| **Transport de personnes** | le client commande un scooter qui le prend et le dépose, prix connu d'avance | très élevée | carte, adresses, suivi, prix au km | assurance passager, casques, conducteurs vérifiés et formés, **cadre légal** du transport de personnes à moto (⚠️ à vérifier auprès des autorités), scooters adaptés à deux personnes, beaucoup de conducteurs disponibles en même temps (attente < 10 min) |

⚠️ À vérifier : les services de livraison de repas et de transport déjà présents à Conakry, leurs prix et leur qualité.

### 20.3 Le scooter électrique (tous les services)
- **Recharge et délestages** : batteries de rechange chargées d'avance ; point de recharge ou d'**échange de batterie** (solaire ou groupe) — 💡.
- **Financement** 💡 : **location-vente** — le livreur paie son scooter chaque semaine sur ses gains et en devient propriétaire ; Hailand n'avance pas tout, le livreur en prend soin.
- **Vol et entretien** : antivol, traceur GPS par scooter, mécanicien qui connaît l'électrique.
- **Argent liquide** : remise quotidienne de l'argent encaissé (déjà prévu : plafond d'espèces par livreur, Console) ; rémunération fixe par course décidée d'avance.

### 20.4 Ordre et règle de l'escalier — ✅ **décidé par le fondateur (2026-11-23)**
**Règle** : Hailand avance **marche par marche**. On ne passe à la marche suivante que lorsque la précédente **marche vraiment**. **Première marche : l'e-commerce** (livraison des boutiques en ligne HailandX). Les colis, les repas et le transport de personnes attendent.
**« La marche marche » — critères proposés** 💡 (à fixer par le fondateur) : des commandes régulières chaque semaine chez les vendeurs partenaires ; la grande majorité des colis livrés dans le créneau promis ; peu de réclamations et d'annulations ; des vendeurs qui reviennent d'eux-mêmes ; chaque livraison rapporte plus qu'elle ne coûte (livreur, recharge, frais de paiement).
Les marches, dans l'ordre (avis de Claude, ordre accepté) :
1. **Maintenant** : boutiques — 3 vendeurs, un livreur, Ratoma, 14 h–18 h ; mesurer temps de course, prix et problèmes réels.
2. **Ensuite** : **« Envoyer un colis »** — même Flotte, même zone, mêmes horaires. Plan détaillé (écrans, prix, paiement, base) à faire valider avant de coder.
3. **Puis** : plus de livreurs (location-vente), plus de communes, horaires plus larges.
4. **Repas en essai** : 1 ou 2 restaurants près de Kobaya, le déjeuner seulement (12 h–14 h), un livreur dédié, 3 km ; élargir si l'essai marche.
5. **Plus tard** : transport de personnes, une fois l'assurance, le cadre légal et assez de scooters réunis. Les colis et les repas construisent d'abord la Flotte, la recharge, la confiance et la marque.
Raison : les repas en premier, avec une Flotte pas rodée, donneraient des repas froids et en retard et abîmeraient la réputation de Hailand.

### 20.5 Une application ou plusieurs ? (question du fondateur, avis de Claude 💡 — noté à la demande du fondateur, 2026-11-23)
- **Côté client : une seule application, HailandX**, avec des onglets par service — Boutiques, Colis, Repas, plus tard Trajets. Un seul compte, une seule adresse enregistrée (Hailand), un seul paiement, un seul historique ; un client qui vient pour un colis découvre les repas. En Guinée, beaucoup de téléphones ont peu de place et les données coûtent cher : une seule application installée (ou un seul lien) vaut mieux que quatre. Les grandes applications de la région qui réussissent regroupent souvent plusieurs services dans une seule.
- **Côté professionnels : une application par métier**, parce que leur travail est différent :
  - **HailandX Vendeur** pour les boutiques **et les restaurants** (un restaurant est une boutique avec un « mode restaurant » : plats, options, temps de préparation, accepter / refuser une commande, « épuisé ») ;
  - **Flotte Hailand** pour **tous les livreurs** : une seule liste de missions (colis de boutique, course de colis, repas), avec des badges selon ce que le livreur a le droit de faire (sac isotherme, plus tard passagers) ;
  - **Console** pour l'équipe Hailand.
- **Exception possible plus tard** : le transport de personnes pourrait avoir sa propre application conducteur si la loi impose des règles très différentes (licence, assurance, contrôle) ; côté client, il resterait dans HailandX.
- Techniquement, c'est déjà la forme du monorepo `HailandX_Scorpion` (une application par métier, composants communs, une seule base) : ajouter un service, c'est un onglet chez le client, un mode chez le vendeur et un type de mission dans la Flotte.

## 21. Services d'intelligence artificielle pour les vendeurs 📄💡 (idée d'Elhaj, 2026-11-26 — **piste pour une marche future ; rien n'est codé**)

### 21.1 L'idée
Sur les grandes plateformes de boutiques en ligne (ex. Shopify), des entreprises vendent des **modules** qui font **une tâche précise avec l'IA** (essayage virtuel de vêtements, photos de produits, descriptions, assistant client…) ; le vendeur s'**abonne** (ou paie à l'usage). HailandX étant la plateforme des vendeurs guinéens, **Hailand peut proposer ces services à ses propres vendeurs**. (Elhaj peut aussi, de son côté, créer de tels modules pour Shopify et autres : un business séparé, vendu dans le monde entier.)
**Règle de l'escalier (§20.4)** : ce n'est **pas pour maintenant** ; la première marche reste l'e-commerce et la livraison.

### 21.2 Les services possibles
| Service | Ce qu'il fait pour le vendeur | Outil | Difficulté |
|---|---|---|---|
| **Fiche produit automatique** | photo du produit → titre, description, catégorie, variantes (tailles, couleurs) proposés ; le vendeur corrige et publie | IA de texte capable de lire une image (ex. Claude) | faible |
| **Traduction / réécriture** | description en français, anglais ; langues nationales (pular, malinké, soussou ⚠️ qualité à tester) | IA de texte | faible |
| **Textes de vente** | posts Facebook / TikTok / WhatsApp, promotions, réponses aux avis | IA de texte | faible |
| **Résumé des avis, conseils de vente** | « ce que les clients aiment », « vos produits qui marchent », prix conseillés | IA de texte + données HailandX | moyenne |
| **Assistant client** | répond aux questions fréquentes (prix, tailles, livraison, disponibilité) sur la fiche produit, puis sur WhatsApp | IA de texte + catalogue ; WhatsApp : API WhatsApp Business (Meta) | moyenne |
| **Photo propre** | fond retiré, fond blanc ou coloré, lumière et netteté corrigées | détourage (outil libre sur notre serveur, quasi gratuit) ou service d'images | faible |
| **Mise en situation** | produit posé sur un mannequin, dans un salon, sur une table | service de génération d'images (pas Claude) | moyenne |
| **Essayage virtuel** | le client voit le vêtement porté sur sa propre photo | service spécialisé de génération d'images | élevée (coût, qualité, photos personnelles) |
| **Recherche intelligente, recommandations** | « robe rouge pour un mariage » ; « les clients ont aussi acheté » | IA de texte / vecteurs | moyenne |
| **Contrôle des annonces** (interne) | repérer produits interdits, arnaques, photos volées | IA de texte et d'image | moyenne |

### 21.3 Comment ça marche concrètement
1. Le vendeur touche un bouton (« Écrire la fiche avec l'IA », « Nettoyer la photo »).
2. L'application envoie la photo ou le texte **au serveur de Hailand** (jamais directement au fournisseur : la clé secrète du fournisseur reste sur le serveur, comme les clés Chap Chap Pay).
3. Le serveur appelle le fournisseur d'IA (API), reçoit le résultat, **décompte le crédit** du vendeur et note l'usage (table d'usage — migration à faire le moment venu).
4. Le vendeur **voit, corrige et valide** avant publication : l'IA propose, le vendeur décide (elle peut se tromper sur un prix, une taille, une matière).
5. Photos de clients (essayage) : utilisées seulement pour l'essai, **effacées ensuite**, et dit clairement au client.

### 21.4 Ce que ça coûte à Hailand (ordres de grandeur ⚠️ à mesurer)
Les fournisseurs facturent **à l'usage, en dollars** : pour le texte, au nombre de « jetons » (≈ morceaux de mots) lus et écrits ; pour les images, à l'image produite. Prix publics Anthropic (novembre 2026, par million de jetons lus / écrits) : Claude Haiku 5.5 0,10 $ / 0,50 $ ; Claude Sonnet 5.5 2 $ / 10 $ ; Claude Opus 5.5 4 $ / 20 $. Conversion supposée : 1 $ ≈ 8 600 GNF ⚠️.
| Tâche | Hypothèse | Coût estimé |
|---|---|---|
| Fiche produit (photo + texte) | ≈ 1 500 jetons lus, 300 écrits | Haiku ≈ 0,0003 $ (≈ 3 GNF) ; Sonnet ≈ 0,006 $ (≈ 50 GNF) ; Opus ≈ 0,012 $ (≈ 100 GNF) |
| Conversation de l'assistant client | ≈ 5 échanges, catalogue gardé en mémoire (cache) | Haiku ≈ 0,002 $ (≈ 20 GNF) ; Sonnet ≈ 0,04 $ (≈ 350 GNF) |
| Photo détourée | outil libre sur notre serveur | ≈ 0 (temps de serveur) |
| Image générée (mise en situation, essayage) | service d'images | ≈ 0,01 à 0,10 $ par image ⚠️ selon le fournisseur (≈ 90 à 900 GNF) |
À retenir : **le texte coûte très peu**, les **images générées coûtent nettement plus** ; il faut **mesurer** sur de vrais produits avant de fixer les prix, et choisir le modèle par tâche (le plus économique qui donne une qualité suffisante).

### 21.5 Facturation et plan pour rentabiliser 💡 (proposition de Claude, à valider)
**Principe** : un service IA rapporte de deux façons — **directement** (abonnement, crédits) et **indirectement** : de meilleures fiches et des réponses rapides font **plus de ventes**, donc plus de commission (8 %) et de livraisons pour Hailand. D'où un niveau gratuit généreux sur ce qui coûte peu.
| Formule | Contenu (exemple) | Prix (exemple ⚠️) |
|---|---|---|
| **Gratuit** (tous les vendeurs) | 20 fiches automatiques / mois, 20 photos détourées / mois | 0 GNF — coûte quelques centaines de GNF par vendeur |
| **Pro** | fiches et traductions sans compter (usage raisonnable), 200 photos propres, assistant client sur la fiche produit, textes de vente | ≈ 50 000 GNF / mois |
| **Business** | Pro + assistant WhatsApp, 50 mises en situation / mois, conseils de vente | ≈ 150 000 GNF / mois |
| **Crédits** (à l'unité) | images générées, essayage virtuel, au-delà du forfait | prix ≥ 3 à 5 fois le coût réel |
Paiement : Orange Money / Mobile Money (Chap Chap Pay), ou **prélevé sur le solde** du vendeur (ses ventes) — le plus simple pour lui.
**Règles de rentabilité** : prix toujours ≥ 3 à 5 fois le coût mesuré (le dollar peut monter) ; plafonds par formule (pas d'abus) ; modèle économique par tâche, le plus cher seulement si la qualité l'exige ; tableau de bord dans la Console (coût réel par vendeur et par service, marge) ; commencer petit et mesurer.

### 21.6 Ordre conseillé, le moment venu (avis de Claude)
1. **Fiche produit automatique** + **photo propre** : coût presque nul, effet immédiat sur la qualité du catalogue (les vendeurs guinéens prennent leurs photos au téléphone et écrivent peu).
2. **Textes de vente** et **traductions**.
3. **Assistant client** sur la fiche produit, puis sur WhatsApp (API WhatsApp Business à mettre en place).
4. **Mise en situation**, puis **essayage virtuel** (le plus coûteux et le plus délicat), seulement si les vendeurs de vêtements le demandent et paient.

## 22. Objectif final de HailandX : tous les vendeurs des réseaux sur une même plateforme 📄✅ (fondateur, 2026-12-03 — **vision et règle décidées ; la place de marché n'est pas encore ouverte**)

### 22.1 L'objectif 📄
Aujourd'hui (décision du fondateur pour le tout début) : chaque vendeur est **séparé**, et un client n'arrive **que par le lien** d'un
vendeur. Le **vrai objectif** de HailandX est de **regrouper tous les vendeurs e-commerce sur la même plateforme** :
- **les réseaux sociaux sont l'endroit où les vendeurs vont « pêcher » leurs clients** (chacun a déjà sa communauté : WhatsApp, TikTok,
  Facebook, Instagram), puis les **redirigent vers leur espace professionnel : HailandX** (comme Shopify : boutique, liens, commandes, argent) ;
- **côté client**, une seule plateforme où trouver **tous les vendeurs** (comme Amazon) : grande variété de produits, boutiques favorites,
  recherche ailleurs, concurrence ;
- en commun pour tous : **livraison par la Flotte Hailand, adresse certifiée (Hailand Code), argent protégé jusqu'à la remise**.
En résumé : **Amazon + Shopify fusionnés, avec la livraison et l'adresse qui marchent à Conakry**.

### 22.2 Règle décidée ✅ — qui voit quels vendeurs (fondateur, 2026-12-03, sur proposition de Claude)
| Le client arrive… | Il voit | Pourquoi |
|---|---|---|
| **par le lien d'un vendeur** (réseaux sociaux, lien `/s/…`, `/p/…?b=`, `/b/…`) | **seulement ce vendeur** (sa boutique, ses produits), jamais un concurrent | le vendeur a amené ce client : il reste le sien |
| **par l'application HailandX** (accueil, recherche, catégories) | **tous les vendeurs**, la concurrence joue | c'est le trafic de Hailand |
« Là tout est respecté et l'équilibre est bien » (fondateur). Le vendeur garde les clients qu'il amène et reçoit en plus ceux que la
plateforme lui apporte : c'est ce qui le pousse à partager ses liens.

### 22.3 Pistes associées 💡 (proposées par Claude, non décidées)
- Commission plus faible sur les ventes venues du lien du vendeur (il a amené le client), normale sur celles venues de la plateforme.
- La qualité avant le nombre : certification, avis, historique et sanctions deviennent essentiels quand tous les vendeurs sont au même endroit.
- Un même produit chez plusieurs vendeurs : la base le permet déjà (produits communs `catalog_products`, offres par boutique `offers` ;
  le lien choisit toujours l'offre du vendeur qui a partagé — `HAILANDX.md` §49).
- Se distinguer autrement que par le prix : rapidité, avis, garantie, service.
- **Moment d'ouverture** : quand chaque catégorie importante a plusieurs vendeurs fiables et que la livraison est rodée ; avant, le mode
  « lien seulement » actuel reste le bon.
- Repères ailleurs (connaissance de Claude, non vérifiée le 2026-12-03 ⚠️) : l'application Shop de Shopify regroupe ses boutiques ; Meesho
  (Inde) est né des vendeurs WhatsApp ; Bumpa ou Catlog (Nigeria) équipent les vendeurs des réseaux. Aucun connu ne réunit liens des
  vendeurs + place de marché + flotte propre + adresses certifiées + argent protégé ; rien de comparable connu en Guinée.

---

## 11. Journal des mises à jour

| Date | Changement |
|---|---|
| 2026-10-02 | Création : synthèse de la vision (bilan global), des deux dépôts, de la base réelle (lecture seule) et des écarts ; plan d'amélioration proposé. |
| 2026-10-02 | Hook de démarrage de session (dépendances + rappel du contexte), contrôle des liens `.md`, §14 « Reprise de session » — impacte : NavigationX / HailandMap. |
| 2026-10-02 | Contrôle automatique de la documentation (`scripts/check-docs.mjs`, hook de commit, workflow GitHub) dans les deux dépôts — impacte : NavigationX / HailandMap. |
| 2026-10-02 | Guide de lecture, procédure de fonctionnalité (§12), file de synchronisation (§13), numéro de révision ; suppression des anciens plans (contenu utile conservé dans les fiches). |
| 2026-10-02 | Relecture complète de la base via le connecteur Supabase : politiques RLS (écriture publique partout), fonctions/triggers/vues, table `concessions` orpheline, 0 compte Auth, aucun bucket, aucune migration ; §4.4 passé en « constaté », ajout §4.5, plan P0 précisé. |
| 2026-10-02 | Réconciliation avec la version déjà fusionnée sur `main` (PR #1, « 2ᵉ relecture ») : conservation de la structure/§12–§14, ajout des suppressions en cascade (`ON DELETE`) et de la note sur `concessions` — révision 8. |
| 2026-10-02 | Révision 9 : §14 mis à jour (documentation fusionnée sur `main`), règle 5 de `check-docs` (synchro des deux copies) — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 10 : définition des niveaux de précision 1/2/3 donnée par le fondateur (§3.4, ligne §1) — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 11 : adressage administratif retenu pour NavigationX, grille écartée pour l'instant, code provisoire aléatoire, lien bâtiment → quartier à créer (§3.5) — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 12 : test réel de la déduction quartier par polygone (22/35 nets, 10 chevauchements, 3 hors quartier) et règles proposées (§3.5) — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 13 : règles de déduction du quartier validées et vérifiées (32/35 exacts, 3 en repli commune) ; fonction SQL proposée, non appliquée — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 14 : `fn_resolve_admin_address` créée en base (première migration, accord du fondateur) ; §4.5 : la base a désormais une fonction d'adressage — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 15 : schéma proposé de la table `declarations` (§4.6), non appliqué — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 16 : décision « plusieurs domiciles par compte » (§4.6) ; maquettes revues pour la cohérence (niveau de la destination sur la fiche lieu, flux guidage → dernier mètre) — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 17 : clé Supabase de repli de NavigationX rejetée (§7) ; refonte phases 1-2 codées (fiche NAVIGATIONX.md) — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 18 : §14 mis à jour (refonte NavigationX phases 1 à 3 codées, déclarations locales en attendant la table et l'authentification) — impacte : NavigationX / HailandMap. |
| 2026-10-03 | Révision 19 : réglages d'authentification Supabase relevés (§4.7), refonte NavigationX phase 4 codée (§14) — impacte : NavigationX / HailandMap. |
| 2026-10-04 | Révision 22 : table `agents` et fonctions `is_agent()` / `is_admin()` appliquées en base (§4.8) — impacte : HailandMap / NavigationX. |
| 2026-10-04 | Révision 21 : authentification des agents HailandMap codée, règles de sécurité proposées et non appliquées (§4.8) — impacte : HailandMap / NavigationX. |
| 2026-10-03 | Révision 20 : refonte NavigationX terminée (phase 5) — ancien assistant d'enregistrement supprimé (NavigationX n'écrit plus dans `buildings`), §5.3 réécrit, §7 NavigationX mis à jour — impacte : NavigationX / HailandMap. |
| 2026-10-04 | Révision 23 : point de situation — refonte NavigationX v5 codée (phases A à H), §2 état de NavigationX, §9 décisions 8 à 10 (lien de partage, placement, table d'avis), §14 réécrit — impacte : NavigationX / HailandMap. |
| 2026-10-04 | Révision 24 : connexion NavigationX « indisponible » diagnostiquée (clé publique Supabase absente sur Vercel + clé de repli invalide) ; clé de repli supprimée, clés secrètes refusées (§7, §14) — impacte : NavigationX. |
| 2026-10-04 | Révision 25 : code Hailand administratif `GN-REG-PP-CC-QQQ-NNNN` décidé (§3.5) et table `declarations` créée en base avec ses fonctions (§4.6, accord du fondateur) ; décisions ouvertes 11-12 (protection des codes, même bâtiment) — impacte : NavigationX / HailandMap / base. |
| 2026-10-04 | Révision 26 : vision « Guinée numérique » (§15) — visibilité publique des domiciles/lieux, foyer, voisinage numérique, fil Découvrir, urgences, commerce/HailandX, livraison/API, plan en 8 étapes ; décisions §9 n°13–15 tranchées, n°16–18 ouvertes ; rien codé ni créé en base — impacte : NavigationX / HailandMap (vérification des institutions) / HailandX. |
| 2026-10-04 | Révision 27 : refonte HailandMap « Atelier v2 » — maquettes validées par le fondateur, plan de reconstruction en 8 phases (`HAILANDMAP.md` §9 ter) ; rien codé — impacte : HailandMap. |
| 2026-10-05 | Révision 37 : §16 (rattachement des personnes aux bâtiments, certification officielle, HailandX) — plan proposé, rien codé. |
| 2026-10-05 | Révision 38 : décisions du fondateur sur le §16 (code public administratif, niveau = celui du bâtiment, rattachement officiel seulement en niveau 3, HailandX séparé, paiement à la livraison + Orange Money). |
| 2026-10-05 | Révision 39 : étape 1 du §16.5 codée (rattachement en base et dans HailandMap, §16.7) ; consignes pour NavigationX (étape 2). |
| 2026-10-05 | Révision 40 : étape 2 du §16.5 codée dans NavigationX (§16.7). |
| 2026-10-05 | Révision 41 : avis de certification et style niveau 3 dans NavigationX. |
| 2026-10-06 | Révision 42 : parcours de certification distinct, masquage OSM automatique, modifications contrôlées des bâtiments (`building_revisions`). |
| 2026-10-06 | Révision 43 : contour et unités par révision, refus motivé, demande de vérification dans NavigationX. |
| 2026-10-06 | Révision 44 : décision 5 du §16.6 (rattachement à un bâtiment certifié sur confirmation visuelle, appliqué en base) ; enregistrement guidé de NavigationX (§14). |
| 2026-10-06 | Révision 45 : §14 — enregistrement guidé de NavigationX terminé (phase F, tests de bout en bout). |
| 2026-10-08 | Révision 46 : §17 — stratégie de déploiement, partenariats (secours, banques, entreprises), niveau 3 payant et plaque, vendeurs avant lancement, positionnement envers l'État (avis, rien de codé). |
| 2026-10-12 | Révision 47 : §4.9 — comptes isolés (une application par compte dans NavigationX et HailandMap), constat des administrateurs absents de `agents` (ajout en attente de confirmation). |
| 2026-10-12 | Révision 48 : 3 administrateurs officiels ajoutés dans `agents` (5 admins), accord du fondateur (§4.9). |
| 2026-10-12 | Révision 49 : HailandMap — enregistrement complet d'un bâtiment et d'une concession sur téléphone (voir `HAILANDMAP.md`). |
| 2026-10-12 | Révision 50 : HailandMap — application ancrée à la zone visible sur téléphone (en-tête non coupé par la barre du navigateur). |
| 2026-10-12 | Révision 51 : localisation sur iPhone (bouton réactivé après refus, aide guidée, repli en précision réduite) dans NavigationX et HailandMap. |
| 2026-10-12 | Révision 52 : cause confirmée de la localisation défaillante sur iPhone (lien ouvert depuis WhatsApp) ; avertissement dès l'ouverture dans NavigationX et HailandMap. |
| 2026-10-12 | Révision 53 : §18 — HailandX, Flotte Hailand et Scorpion (vision détaillée du fondateur, propositions, plan en 8 phases) ; troisième dépôt `Hailand07/HailandX_Scorpion` ; ce document est désormais copié dans trois dépôts. |
| 2026-10-12 | Révision 54 : §18 — rectification du fondateur : le modèle de référence de HailandX est Shopify (et non Spotify). |
| 2026-10-12 | Révision 55 : §18 — propositions HailandX acceptées par le fondateur, nom et liens, phase 0 (canevas de maquettes à valider). |
| 2026-10-12 | Révision 56 : §14 — phase 1 de HailandX (monorepo, règles métier testées, migration SQL proposée non appliquée, comparaison SMS). |
| 2026-10-13 | Révision 57 : §4 base — migration de commerce et de Flotte de HailandX appliquée à la production (14 tables, 14 fonctions), §14 et §18.4 à jour. |
| 2026-10-13 | Révision 58 : §14 — phase 2 de HailandX commencée (vitrine, connexion par téléphone, espace vendeur, catégories de départ). |
| 2026-10-13 | Révision 59 : §14 — photos, phase 3 de HailandX, 4 migrations appliquées, vitrine visiteurs corrigée, téléphone acheteur masqué. |
| 2026-10-13 | Révision 60 : §14 — phase 4 de HailandX (Flotte, indice de confiance en base, liens suivis, console équipe), parcours réel vérifié, pièges du bac à sable. |
| 2026-10-14 | Révision 61 : §14 — phase 5 de HailandX (offres multi-vendeurs, recherche, litiges, chiffres clés) . |
| 2026-10-14 | Révision 62 : correction — le connecteur Supabase du bac à sable ne mène pas à terme `DELETE`/`DROP` (nettoyage des données de test par le fondateur). |
| 2026-10-15 | Révision 63 : §14 — phase 6 de HailandX (paiement en séquestre, règlement à la remise, remboursements, grand livre, reversements, soldes) ; Orange Money réel non branché. |
| 2026-10-13 | Révision 64 : §14 — HailandX et Flotte déployés sur Vercel (projets, adresses, correctifs de build, reste à faire du fondateur). |
| 2026-10-13 | Révision 65 : §14 — projet HailandX renommé `hailandx-scorpion`, clé de service posée, données de test nettoyées, vérification en ligne. |
| 2026-10-13 | Révision 66 : §14 — HailandX : écran d'ouverture, navigation du bas, parcours vendeur (retour du fondateur). |
| 2026-10-13 | Révision 67 : §14 — audit de HailandX contre les maquettes validées (écarts listés, `HAILANDX.md` §21). |
| 2026-10-13 | Révision 68 : §14 — HailandX blocs 1 à 6 (écarts avec les maquettes repris), trois migrations appliquées. |
| 2026-10-13 | Révision 69 : §14 — HailandX compléments (certification prioritaire vers HailandMap, favoris, modération, messages de litige, notifications, guidage Flotte, boutiques proches). |
| 2026-10-13 | Révision 70 : §14 — HailandX : détection du bâtiment (Scorpion) et photo de remise exigée (Flotte). |
| 2026-10-13 | Révision 71 : §14 — retrait de l'ancienne fonction de remise appliqué en production (photo de remise désormais impossible à contourner). |
| 2026-10-13 | Révision 72 : §14 — HailandX : parcours vendeur recentré et suppression de compte (fonction à exécuter par le fondateur). |
| 2026-10-14 | Révision 76 : §4.9 et §14 — Hailand Console (étape 2) : rôles fondateur / opérateur, journal `console_journal`, `settings` réservé au fondateur, circuit des certifications vendeur → console → HailandMap (`certification_priorities.status`) ; migration appliquée — impacte : HailandMap (ne voit que les demandes confirmées, sans changement de code) / HailandX. |
| 2026-10-14 | Révision 77 : §14 — Hailand Flotte, navigation plein écran (étape 3) : `fn_mission_detail` et `fn_missions_carte` (lecture des contours de `buildings` et `declarations`) ; migration appliquée — impacte : HailandMap (ses contours certifiés guident les livreurs) / NavigationX (contours des déclarations) / HailandX. |
| 2026-10-14 | Révision 78 : §14 — étape 4 (technique) : reconstruction sélective des 4 projets Vercel ; prochaine étape = essais en ligne par le fondateur. |
| 2026-10-14 | Révision 79 : §14 — plan « Compte Hailand unique et passerelles » (5 phases), règle « mes données = filtre explicite sur le compte », phase 1 faite (comptes propres, script de remise à zéro) — impacte : NavigationX / HailandX / HailandMap (comptes agents gardés) / base. |
| 2026-10-14 | Révision 80 : Compte Hailand, phases 2 et 3 (§6.2 règle 5, §14) — maquettes v4 validées ; connexion par numéro seul commune aux 5 applications ; passage de session par code à usage unique (table `account_passages`, fonctions `fn_passage_creer` / `fn_passage_consommer` / `fn_compte_resume`, fonction serveur `passage`) **non mis en ligne** ; phase 1 vérifiée en base. |
| 2026-10-14 | Révision 81 : Compte Hailand — migration (`account_passages`, `fn_passage_creer`, `fn_passage_consommer`, `fn_compte_resume`) appliquée en production et fonction serveur `passage` déployée, avec l'accord du fondateur (§6.2 règle 5, §14). |
| 2026-10-14 | Révision 82 : §14 — phase 4 « Compte Hailand » (passerelles NavigationX : adresse profonde d'enregistrement, retour `?adresse=`, « Vendre depuis mon emplacement », enregistrement d'adresse retiré de HailandX) ; essai réel de la phase 3 réussi. |
| 2026-10-14 | Révision 83 : §14 — phase 5 « Compte Hailand » (livreurs recrutés par la console, candidature publique fermée, notification « adresse certifiée » par déclencheur sur `declarations`) ; essai réel de la phase 4. |
| 2026-10-14 | Révision 84 : migration de la phase 5 appliquée en production (`courier_invitations`, `fn_console_courier_add`, `fn_flotte_rejoindre`, déclencheur `declarations_certified_notify`, candidature publique fermée) ; limite de déploiements Vercel atteinte (§14). |
| 2026-10-16 | Révision 85 : §14 — seconde remise à zéro des comptes préparée (script + test) ; constat de déploiement de la phase 5. |
| 2026-10-22 | Révision 92 : §14 — fiche produit détaillée de HailandX (règle : seul le créateur d'une fiche commune ou l'équipe la modifie), migration appliquée — impacte : HailandX / Vendeur. |
| 2026-10-22 | Révision 93 : tous les produits en ligne par catégorie (fin de la règle des échantillons), produits similaires, catalogue de démonstration Djigo Shop (§14, §18.2) — impacte : HailandX. |
| 2026-10-22 | Révision 94 : §14 — filtres, vus récemment, souvent achetés ensemble, questions-réponses ; table `product_questions` (base partagée) — impacte : HailandX. |
| 2026-10-22 | Révision 95 : §14 — migration des questions-réponses appliquée (table `product_questions` en production) — impacte : HailandX. |
| 2026-10-22 | Révision 96 : §14 — panier refait, partage par produit, plan HailandX Vendeur niveau Shopify proposé — impacte : HailandX. |
| 2026-10-23 | Révision 97 : §14 — HailandX Vendeur : Commandes et Marketing ; codes promo, prix barré, motif d'annulation (base partagée : `promo_codes`, `promo_uses`, colonnes `offers` / `parcels`) — impacte : HailandX. |
| 2026-10-23 | Révision 98 : §14 — migration HailandX Vendeur (codes promo, prix barré, motif d'annulation) appliquée en production — impacte : HailandX. |
| 2026-10-23 | Révision 99 : §14 — fin du plan HailandX Vendeur : boutique en ligne, clients, équipe (base partagée : colonnes `shops` / `offers`, fonctions d'équipe et de clients, politiques propriétaire) — impacte : HailandX. |
| 2026-10-23 | Révision 100 : §14 — migration boutique en ligne, clients, équipe appliquée en production — impacte : HailandX. |
| 2026-10-23 | Révision 101 : §14 — vidéos publicitaires automatiques : prototype gardé, intégration reportée — impacte : HailandX. |
| 2026-10-23 | Révision 102 : §19 — urgences et application « Hailand Secours » (plan validé, règles de visibilité, quatre canaux, étapes) ; §14 — impacte : NavigationX / HailandMap / HailandX. |
| 2026-10-23 | Révision 103 : §19 et §14 — maquettes v7 faites, plan approuvé ; application en attente de la demande du fondateur — impacte : NavigationX / HailandMap / HailandX. |
| 2026-11-23 | Révision 146 : §20 — Flotte : colis, repas, transport de personnes, scooters électriques ; ordre conseillé ; une application client, une par métier — impacte : HailandX / NavigationX / HailandMap. |
| 2026-11-23 | Révision 147 : §20.4 — règle de l'escalier décidée (marche par marche, première marche : l'e-commerce), critères proposés ; §20.5 noté à la demande du fondateur ; §14 — impacte : HailandX / NavigationX / HailandMap. |
| 2026-11-26 | Révision 148 : §21 — services d'intelligence artificielle pour les vendeurs (liste, fonctionnement, coûts, formules, ordre) ; §14 — impacte : HailandX / NavigationX / HailandMap. |
| 2026-11-26 | Révision 149 : §14 — plan d'affaires et prévisionnel (document Claude Docs) : modèle de facturation, rentabilité par commande, seuil, retour du scooter, escalier financier, partage des gains — impacte : HailandX / NavigationX / HailandMap. |
| 2026-11-26 | Révision 150 : §14, §20.1 — l'ami ne livrera pas ; marche 1 avec un livreur partenaire (sa moto, payé à la course), le fondateur livre en attendant — impacte : HailandX / NavigationX / HailandMap. |
| 2026-11-26 | Révision 151 : §14 — créneau et zone de livraison en production ; accord du livreur partenaire rédigé — impacte : HailandX / NavigationX / HailandMap. |
| 2026-12-03 | Révision 190 : §22 — objectif final de HailandX (tous les vendeurs des réseaux sur une même plateforme, Amazon + Shopify) et règle décidée : client venu par le lien d'un vendeur → seulement ce vendeur ; client venu par l'application → tous les vendeurs — impacte : HailandX / NavigationX / HailandMap. |
| 2026-12-06 | Révision 191 : §14 — plan de refonte de Hailand Flotte (ChatGPT) adopté par le fondateur (`HAILANDX.md` §103) ; production remise à jour ; piège Vercel noté — impacte : HailandX / NavigationX / HailandMap. |
| 2026-12-06 | Révision 192 : §14 — refonte de Flotte, lots L0 et L1 ; règle « une seule mission » dans la base partagée (`fn_courier_accept`, `fn_retour_accepter`) — impacte : HailandX / NavigationX / HailandMap. |
| 2026-12-08 | Révision 199 : §14 — plan §23 terminé côté code (Console C4 → C12, HailandMap DK2, chemin jusqu'à la porte DK3, sécurité S1 : `TRUNCATE` retiré aux visiteurs et comptes connectés) ; nouvelle table `versements_a_approuver` ; `BASE_DE_DONNEES.md` révision 77 — impacte : HailandMap (Revue → Chemins) / NavigationX (rien). |
| 2026-12-08 | Révision 200 : §14 — PR #144 ouverte ; demandes de retrait approuvées par le rôle finance (`payout_requests` : 4 colonnes) ; `BASE_DE_DONNEES.md` révision 78 — impacte : HailandMap / NavigationX (rien). |
| 2026-12-08 | Révision 201 : §14 — PR #144 fusionnée et en ligne, versement/retrait directs fermés (`BASE_DE_DONNEES.md` révision 79), PR HailandMap_EMC#135 ouverte — impacte : HailandMap (PR à fusionner) / NavigationX (rien). |

---

## 23. Économie de Hailand, Console « centre de commandement », Vendeur et dernier kilomètre 📄 (fondateur, 2026-12-07 — **plan validé ; rien n'est codé**)

**Origine** : audits de ChatGPT (HailandX Vendeur, économie, Console) adoptés « à la lettre » par le fondateur, complétés par deux pages manuscrites (dossier de chaque acteur, carte en direct, historique des trajets, dernier kilomètre). Détail des lots : `HAILANDX.md` §104. Référentiel économique : [`ECONOMIE_HAILAND.md`](./ECONOMIE_HAILAND.md).

**Principes économiques retenus** : chaque franc a une destination ; ne jamais confondre volume des ventes, chiffre d'affaires de Hailand, marge et bénéfice ; l'argent des vendeurs et des livreurs n'est jamais de la trésorerie libre ; on ne supprime jamais une écriture d'argent (écriture inverse) ; rapprochement quotidien avec les prestataires de paiement. Réglages constatés le 2026-12-07 : commission 8 %, livreur 90 % des frais de livraison, 4 500 + 1 500 GNF/km (minimum 6 000) — Hailand vit surtout de la commission.

**Console** : devient le centre de commandement de toute l'entreprise, en 6 pôles (Direction générale, Finance et trésorerie, Commerce, Flotte et logistique, Croissance et marketing, Administration et contrôle) ; tableau de bord des **5 questions** (généré, dépensé, dû, possédé, gagne ou perd) ; registre des dépenses ; **dossier de chaque acteur** (client, vendeur, livreur) ; **carte en direct** (livreurs, missions, boutiques, domiciles des clients — visibles par les fondateurs et les opérateurs, consultations journalisées) ; **historique des trajets** d'un livreur par date.

**Dernier kilomètre (nouvelle grande fonctionnalité)** : Google et Mapbox s'arrêtent au bout de la route. Chaque livraison devient une mission de collecte : Flotte enregistre le chemin du livreur entre la fin de la route et la porte du client ; **HailandMap** le visualise, l'affine et le **certifie** (Flotte collecte, seul HailandMap certifie, comme pour les adresses) ; la livraison suivante suit l'itinéraire complet (Mapbox + Hailand). Trajets et chemins **gardés pour toujours**. Effets sur la base partagée : nouvelles tables de trajets et de chemins (🔒 accord du fondateur), décrites dans `BASE_DE_DONNEES.md` le moment venu. Effet sur HailandMap : un écran de vérification des chemins (lot DK2). NavigationX : non concerné (mis à l'écart).
