# BASE_DE_DONNEES.md — La base de données de l'écosystème Hailand, expliquée table par table

> Ce fichier est **identique dans les trois dépôts** (HailandX_Scorpion, Lynx/NavigationX, HailandMap_EMC) : on le recopie quand il change.
> **Révision : 93** (2026-12-19) — quand deux copies diffèrent, celle dont la révision est la plus élevée fait foi (augmenter de 1 à chaque modification).
> Base : projet Supabase `sffowxfozwynmuaesvdk`, schéma `public`. État des chiffres : **2026-10-16, juste après la seconde remise à zéro des comptes**.

**À quoi sert ce fichier.** Vous expliquer, sans jargon, ce que contient chaque table, qui l'utilise, ce que vous pouvez modifier vous-même (et comment) et ce qu'il vaut mieux ne jamais toucher. Il est tenu à jour à chaque changement de la base (voir la dernière section).

**Pour aller plus loin** : `ECOSYSTEME_HAILAND.md` (vision, flux entre les applications), `HAILANDX.md` (commerce, Flotte, Console), `NAVIGATIONX.md`, `HAILANDMAP.md` (fiches de chaque application).

---

## 0. Comment lire ce document

**Les cinq applications** et ce qu'elles font de la base :

| Application | Rôle | Utilise surtout |
|---|---|---|
| **NavigationX** | l'habitant enregistre et retrouve son adresse | `declarations`, `buildings`, `building_units` |
| **HailandMap** | l'équipe de terrain (agents) relève et certifie les bâtiments | `buildings`, `building_revisions`, `validations`, `zones`, `declarations` |
| **HailandX** | l'acheteur commande | boutiques, offres, commandes, avis, favoris |
| **HailandX Vendeur** | le vendeur tient sa boutique | boutiques, offres, colis, argent |
| **Hailand Flotte** | le livreur prend et remet les colis | `couriers`, `parcels`, `delivery_events` |
| **Hailand Console** | l'équipe pilote tout (certifications, litiges, argent, livreurs) | presque tout, **par des fonctions** |

**Les pastilles « Modifier à la main ? »** (dans l'éditeur de tableau de Supabase, *Table Editor*, ou dans l'éditeur SQL) :

- 🟢 **Oui, sans risque** : donnée de référence ou réglage que vous pouvez changer directement.
- 🟠 **Avec précaution** : possible, mais passez de préférence par la Console ou une fonction, et lisez l'avertissement.
- 🔴 **Non** : cette table est gérée par des fonctions et des règles automatiques. Y toucher à la main peut casser l'argent, les codes d'adresse ou la sécurité.

**Trois idées à retenir**

1. **La sécurité est dans la base.** Chaque table a des règles d'accès (*RLS*, « sécurité par ligne ») : un acheteur ne lit que ses commandes, un vendeur que celles de sa boutique, etc. Le tableau de bord Supabase et l'éditeur SQL contournent ces règles : **vous voyez tout et vous pouvez tout casser**. Réfléchissez avant d'écrire.
2. **Les écritures sensibles passent par des fonctions** (`fn_…`) : passer une commande, remettre un colis, certifier un bâtiment… Elles vérifient les droits, calculent les montants et tiennent le journal. Dans les tables « 🔴 », **ne contournez pas ces fonctions**.
3. **Il n'y a aucune sauvegarde automatique** de la base (décision actuelle). Avant une modification importante : copiez la table (`create table sauvegarde_xxx.ma_table as table public.ma_table;`) ou demandez-moi.

**Légende des types** : `uuid` = identifiant unique généré ; `text` = texte ; `GNF` = francs guinéens (montants **entiers**, sans centimes) ; `bps` = centièmes de pour cent (800 bps = 8 %) ; `jsonb` = données structurées ; « géométrie » = forme sur la carte (point, contour) ; **NN** = obligatoire.

---

## 1. Vue d'ensemble : les 9 familles de tables

```
COMPTES                    CARTE ADMINISTRATIVE          CADASTRE (bâtiments)
auth.users (Supabase)      regions → prefectures         buildings ──► building_revisions
 ├ agents (équipe)                   → communes          │   │  └───► building_units
 ├ account_passages                  → quartiers         │   └─────► validations
 ├ courier_invitations     admin_ordinals + quartier_counters
 └ profiles (ancien)       zones (zones de relevé)       ADRESSES DES HABITANTS
                                                          declarations ──► buildings (certifiée = niveau 3)
BOUTIQUES                  COMMANDES ET LIVRAISON         PLATEFORME
categories                 orders ─► order_items          settings
catalog_products           parcels (1 colis / boutique)   notifications
shops ─► shop_members      delivery_events                console_journal
      ├► shop_sections     couriers                       certification_priorities
      │                    address_requests (liens de localisation)
      ├► shop_scores       disputes ─► dispute_messages
      ├► shop_follows      payments, ledger_entries (argent)
      ├► offers ─► offer_variants
      └► share_links, reviews ─► review_reports, product_favorites
```

**Le fil conducteur :** une personne (`auth.users`) enregistre une **adresse** (`declarations`) rattachée à un **bâtiment** (`buildings`). Un vendeur ouvre une **boutique** (`shops`) à cette adresse. Un acheteur passe une **commande** (`orders`) à sa propre adresse ; elle est découpée en **colis** (`parcels`), un par boutique ; un **livreur** (`couriers`) le remet ; l'argent suit dans `payments` et `ledger_entries`.

---

## 2. Comptes et équipe

### `auth.users` (schéma `auth`, géré par Supabase) 🔴
**À quoi ça sert** : le **Compte Hailand**. Un compte par numéro de téléphone, commun aux cinq applications. Vous le voyez dans Supabase → *Authentication → Users*.
**Ce qu'on y trouve** : `id` (l'identifiant utilisé partout ailleurs sous le nom `user_id`, `owner_id`, `buyer_id`…), `phone` (format `2246XXXXXXXX`, sans « + »), `user_metadata` (`full_name`, `first_name`, `last_name`, `origine` = application où le compte a été créé), `last_sign_in_at`. Les comptes qui n'avaient qu'un téléphone reçoivent une adresse e-mail technique `…@compte.hailand.invalid` (jamais utilisée pour écrire, jamais affichée).
**Modifier à la main** : 🔴 ne créez/supprimez pas de compte à la main (des tables en dépendent). Pour supprimer un compte de test : l'application le fait (« Supprimer mon compte », fonction `fn_delete_my_account`) ou le script de remise à zéro (`supabase/maintenance/`).
**Retrouver l'identifiant d'un compte** : `select id, phone, raw_user_meta_data->>'full_name' from auth.users where phone = '224622112233';`

### `agents` — l'équipe Hailand (5 lignes) 🟠
**À quoi ça sert** : la liste des comptes qui font partie de l'équipe. Un compte présent ici (et `active`) est reconnu comme **agent** (HailandMap) ou **administrateur** (Console).
**Qui l'écrit / la lit** : la Console (« Comptes et équipe », fonction `fn_console_team_set`) ; les fonctions `is_agent()` et `is_admin()` la lisent à chaque requête pour décider des droits ; HailandMap la lit.
**Colonnes** : `id` (= `auth.users.id`) ; `full_name` ; `role` — `agent` (relevé de terrain) ou `admin` (administration) ; `active` (false = accès coupé sans effacer) ; `finance` (depuis le 2026-12-07, HailandX §104.14 : **rôle finance**, seul autorisé à écrire en comptabilité ; le fondateur et son associé, décision du fondateur) ; `console_role` — vide, `operateur` ou `fondateur` (droits dans la Console : le fondateur peut en plus changer les paramètres et l'équipe).
**Modifier à la main** : 🟠 préférez la Console. Pour désactiver quelqu'un : `update agents set active = false where id = '…';`. ⚠️ **Ne supprimez pas** un agent qui a relevé des bâtiments (ses relevés lui sont rattachés) ; ⚠️ gardez toujours au moins un `fondateur` actif, sinon plus personne ne peut changer les paramètres.

### `profiles` — anciens profils (8 lignes fictives) 🟠
**À quoi ça sert** : vestige du premier système de rôles de HailandMap/NavigationX (`client`, `livreur`, `admin`, `proprietaire`). **L'identité réelle d'une personne est dans `auth.users`.** Cette table reste lue par HailandMap (équipe) et NavigationX (liste de profils), et `validations`/`facades`/`deliveries` y renvoient.
**Colonnes** : `id` (**texte**, pas un uuid), `full_name`, `phone`, `role`, `agent_code`, `commune`, `quartier`, `avatar_url`.
**Modifier à la main** : 🟠 ne la supprimez pas tant que HailandMap/NavigationX la lisent. Les 8 lignes actuelles sont des données de démonstration : on peut les supprimer **avec** les lignes des tables qui y renvoient (`validations`, `facades`, `deliveries`).

### `account_passages` — codes de passage entre applications (0 ligne en moyenne) 🔴
**À quoi ça sert** : quand vous passez d'une application Hailand à une autre, un **code à usage unique** (2 minutes, lié à l'application d'arrivée) vous y connecte sans ressaisir de code SMS. On ne garde que l'**empreinte** du code (jamais le code lui-même).
**Qui l'écrit** : `fn_passage_creer` (application de départ) ; `fn_passage_consommer` (réservée à la fonction serveur `passage`). Aucune application ne lit cette table.
**Colonnes** : `code_hash` (empreinte), `user_id`, `cible` (`navigationx`, `hailandx`, `vendeur`, `console`, `flotte`), `cree_le`, `expire_le`, `utilise_le`.
**Modifier à la main** : 🔴 ne rien changer. **Ménage possible** (les lignes utilisées ou expirées sont inutiles) : `delete from account_passages where expire_le < now() - interval '1 day';`

---

## 3. Carte administrative de la Guinée

Données de **référence**, chargées une fois. Elles servent à fabriquer les **codes Hailand** (`GN-RÉGION-PRÉFECTURE-COMMUNE-QUARTIER-N°`) et à dire dans quel quartier se trouve une adresse. Lecture publique (tout le monde) ; écriture réservée aux administrateurs.

| Table | Contenu | Lignes |
|---|---|---|
| `regions` | les 8 régions | 8 |
| `prefectures` | les préfectures | 34 |
| `communes` | communes urbaines, rurales et préfectures | 342 |
| `quartiers` | les quartiers (`secteur` pour les secteurs ruraux) | 403 |

### `regions`, `prefectures`, `communes`, `quartiers` 🟢/🟠
**Colonnes communes** : `id` (texte stable), `code` (court, entre dans le code Hailand), `nom`, `geom` (contour, géométrie PostGIS), `centroid` (point central), `superficie_km2`. Chaque niveau renvoie au niveau supérieur (`region_id`, `prefecture_id`, `commune_id`). `communes.type` ∈ `commune_urbaine`, `commune_rurale`, `prefecture`. `regions.population`, `prefectures.chef_lieu`.
**Qui les lit** : toutes les applications (résolution d'adresse `fn_resolve_admin_address`, codes `fn_resolve_hailand_code`), HailandMap (affichage, statistiques).
**Modifier à la main** : 🟢 corriger un **nom** (`update quartiers set nom = '…' where id = '…';`). 🔴 **ne changez jamais `id` ni `code`** d'une ligne existante : ils sont déjà dans des codes Hailand distribués et dans `buildings`/`declarations`. Ajouter un quartier : 🟠 (voir recette « Ajouter un quartier »).

### `admin_ordinals` — numéros d'ordre administratifs (779 lignes) 🔴
**À quoi ça sert** : donne à chaque préfecture, commune et quartier un **numéro d'ordre stable** (ex. « commune n° 014 ») utilisé dans le code Hailand. Rempli automatiquement par `fn_admin_ordinal` à la première utilisation. Lecture réservée aux administrateurs.
**Colonnes** : `unit_type` (`prefecture`, `commune`, `quartier`), `unit_id`, `parent_id`, `ordinal` (>0).
**Modifier à la main** : 🔴 jamais : changer un numéro changerait des codes déjà distribués.

### `quartier_counters` — compteurs de numéros d'adresse (7 lignes) 🔴
**À quoi ça sert** : retient le **dernier numéro d'ordre attribué** dans chaque quartier (le « 0021 » final de `GN-CKY-MAT-014-0021`). Incrémenté par un déclencheur à chaque nouvelle adresse ou nouveau bâtiment.
**Colonnes** : `scope_id` (quartier ou commune de repli), `last_seq`.
**Modifier à la main** : 🔴 jamais (risque de **doublons de codes**).

### `zones` — zones de relevé (11 lignes) 🟠
**À quoi ça sert** : le découpage de travail des agents HailandMap (une zone = un secteur à relever). `buildings.zone_id` y renvoie.
**Colonnes** : `id`, `zone_code`, `commune`, `geom` (contour, **jsonb**), `centroid`.
**Qui l'écrit** : les agents (HailandMap). **Modifier à la main** : 🟠 à éviter (`buildings` y est rattaché).

---

## 4. Le cadastre : bâtiments relevés et certifiés

### `buildings` — les bâtiments (43 lignes) 🔴 (cœur du cadastre)
**À quoi ça sert** : chaque bâtiment ou concession relevé. C'est **la** table de référence : une adresse « certifiée » (niveau 3) est une adresse rattachée à un bâtiment d'ici dont le statut est `actif`.
**Qui l'écrit** : les **agents** HailandMap (insertion et modification), des **déclencheurs** automatiques (centroïde, code, rattachement). Les habitants ne l'écrivent pas (NavigationX la lit seulement). **Lecture publique.**
**Colonnes importantes**
- **Identité** : `id` (texte), `hailand_code` (**unique**, code officiel), `admin_code` + `admin_seq` (morceaux du code), `osm_id` (lien OpenStreetMap), `registration_origin` (`nouveau`, `osm`, `certification`), `registration_ref`.
- **Statut** `status` : `non_reclame` (relevé, personne ne l'occupe) · `en_attente` (demande en cours) · `actif` (**certifié**) · `conteste` · `inactif`. `is_validated`, `validation_count`, `validated_by`, `validated_at` : suivi de la validation ; `revision` : numéro de version (augmente à chaque modification certifiée).
- **Nature** `building_type` : `R` résidentiel, `C` commercial, `M` mixte, `A` administratif, `H` hôtel, `P` public, `T` transport ; `floor_count`, `unit_count`, `has_courtyard` (concession).
- **Forme** : `geom` (contour, **jsonb** GeoJSON), `geom_pg` (même contour en PostGIS), `centroid`, `courtyard_geom`, `entry_point_geom` (porte d'entrée), `altitude_m`.
- **Rattachement** : `commune`, `quartier`, `commune_id`, `quartier_id`, `zone_id`, `zone_code`, `parent_building_id` (bâtiment d'une concession).
- **Aide à l'arrivée** : `entry_point_note`, `internal_directions`, `door_color`, `intercom_code`, `landmark_note`, `access_note`.
- **Suivi** : `submitted_by` (agent), `claimed_by` (compte qui revendique le bâtiment), `rejection_reason`, `modification_request`.
**Règles automatiques** : un bâtiment **certifié** ne se modifie plus directement : toute modification passe par une **révision** (`building_revisions`) validée. Le centroïde se recalcule seul.
**Modifier à la main** : 🔴 **ne modifiez pas un bâtiment certifié à la main** (le déclencheur le refusera ou contournera l'historique). Corrections : dans HailandMap. Suppression : administrateur seulement, et ça supprime aussi ses révisions, unités et validations (en cascade).

### `building_revisions` — historique des modifications (43 lignes) 🔴
**À quoi ça sert** : le **journal de chaque version** d'un bâtiment (création, modification), avec qui a proposé, qui a décidé, pourquoi.
**Colonnes** : `building_id`, `revision` (n°), `kind` (`creation`, `modification`), `status` (`proposee`, `appliquee`, `refusee`), `changes` (**jsonb** : ce qui change), `reason`, `author`, `author_role`, `decided_by`, `decided_at`, `decision_note`.
**Qui l'écrit** : `fn_building_propose_change`, `fn_building_decide_revision` (HailandMap). Lecture : agents.
**Modifier à la main** : 🔴 jamais (c'est l'historique).

### `building_units` — logements et portes d'un bâtiment (9 lignes) 🔴
**À quoi ça sert** : un immeuble contient plusieurs logements/commerces ; chaque ligne est une **unité** (étage + porte) à laquelle un habitant peut se rattacher.
**Colonnes** : `building_id`, `code`, `floor_label`, `door`, `kind` (`logement`, `commerce`, `maison`, `bureau`, `autre`), `sort`, `active`.
**Qui l'écrit** : `fn_sync_building_units` (HailandMap). Lecture publique. **Modifier à la main** : 🔴 passez par HailandMap.

### `validations` — validations de terrain (1 ligne) 🟠
**À quoi ça sert** : les contrôles faits par les agents sur un bâtiment (`type`, anciennes/nouvelles formes, commentaire). Utilisée par HailandMap (lecture et écriture par les agents).
**Colonnes** : `building_id`, `validator_id` (**texte**, renvoie à `profiles.id`), `type`, `old_geom`, `new_geom`, `comment`, `status` (`pending`, `approved`, `rejected`), `reviewed_by`.
**Modifier à la main** : 🟠 la ligne actuelle est un exemple fictif (supprimable).

### `batiments_3d` — volumes 3D (4 lignes, optionnelle) 🟠
**À quoi ça sert** : bâtiments modélisés en 3D (hauteur, toit, couleurs) pour des cartes avancées. HailandMap compte ses lignes « si elle existe » ; **NavigationX ne la lit pas** (elle utilise `buildings`). Les 4 lignes sont des **démonstrations**.
**Colonnes** : `building_id`, `quartier_id`, `hauteur_m`, `nombre_niveaux`, `type_toiture`, `usage`, `geom`, `centroid`, `superficie_sol_m2`, `metadata`.
**Trois vues en dépendent** (`vue_communes_statistiques_3d`, `vue_quartiers_statistiques_3d`, `vue_prefectures_statistiques`) : aucune application ne les lit aujourd'hui. Voir la section « Tables inutilisées ».

---

## 5. Les adresses des habitants

### `declarations` — « mes adresses » (0 ligne après la remise à zéro) 🔴
**À quoi ça sert** : **l'adresse qu'un habitant enregistre dans NavigationX** (« mon domicile », « mon travail »). Une déclaration = un point GPS + éventuellement le contour du bâtiment + un code Hailand. **Chaque compte ne voit que les siennes** ; les agents voient toutes (pour vérifier).
**Qui l'écrit** : l'habitant (NavigationX), les agents (rattachement, refus), des déclencheurs (code, quartier). **Qui la lit** : NavigationX, HailandX et HailandX Vendeur (choix de l'adresse de livraison / de la boutique), HailandMap, Console.
**Colonnes importantes**
- **Qui/quand** : `user_id` (propriétaire), `created_at`, `updated_at`, `status` (`active` en cours, `replaced` remplacée, `archived` archivée).
- **Façon dont l'adresse a été donnée** : `located_by` — `gps` (mesurée sur place, cas normal), `hors_cercle` (sur place, bâtiment montré hors du cercle GPS après des essais ratés), `a_distance` (montrée sans y être), `appel` (✅ migration `2026-12-08_guidage_appel.sql` appliquée le 2026-12-01 : point du client au moment de la commande — position du téléphone, ou centre du quartier choisi — quand il n'y a plus d'étape « adresse » et que le livreur l'appelle pour les indications ; ce n'est pas une adresse relevée, elle n'est pas montrée dans « Mes adresses ») ; pour les trois dernières, `gps_point` vaut le point montré quand aucune mesure n'existe, et aucun rattachement à un bâtiment certifié n'est fait. `gate_photo_path` : photo du portail ou de l'entrée, montrée au livreur (✅ migration `2026-11-09_adresse_designee.sql` appliquée le 2026-11-13).
- **Adresse temporaire** (✅ migration `2026-11-11_adresse_temporaire.sql` appliquée le 2026-11-14) : `temporary_until` — vide = adresse durable (domicile, travail) ; une date = adresse temporaire d'un client de HailandX livré là où il est, hors de son domicile (séjour, travail, de passage). Repérée sur place comme les autres, mais proposée seulement jusqu'à cette date (30 jours) et jamais présentée comme un domicile (HailandX l'affiche « Adresse temporaire », NavigationX ne la montre pas). Aucune règle de la base ne la lit.
- **Personne sur place** (✅ migration `2026-11-30_contact_sur_place.sql` appliquée le 2026-11-30) : `contact_phone` — numéro d'une personne joignable à cette adresse (un proche), donné par un client de HailandX qui place son adresse **sur la carte sans y être** ; vide sinon. Format `+224…` (8 à 15 chiffres). Lu par le propriétaire et par le livreur de la mission (`fn_mission_detail`), qui l'appelle pour trouver la porte.
- **Position** : `gps_point` (position mesurée), `gps_accuracy_m`, `anchor_point` (point touché par l'habitant), `osm_polygon_id` + `osm_polygon_geom` (contour OpenStreetMap repéré).
- **Niveau** `detected_level` : **1** = zone approximative (25 m) · **2** = contour de bâtiment repéré. Le **niveau 3** n'est **pas** stocké : il se déduit de `certified_building_id` (bâtiment certifié rattaché) — fonction `fn_declaration_level`.
- **Code et quartier** : `hailand_code` (**unique**, attribué par la base), `region_id`, `prefecture_id`, `commune_id`, `quartier_id`, `admin_source` (`quartier` ou `commune` si le quartier n'a pas été trouvé), `building_seq`.
- **Description** : `declared_label` (`Domicile`, `Travail`, `Autre`), `declared_building_type`, `declared_floor_count`, `declared_units_per_floor`, `location_floor`, `location_door`, `declared_landmark` (repère), `declared_note`.
- **Certification** : `certified_building_id` (bâtiment certifié rattaché), `unit_id` (logement), `link_method` (`gps_auto`, `retroactif`, `agent`, `resident`), `linked_at`, `certification_status` (`demandee`, `refusee`), `certification_requested_at`, `certification_decided_at`, `certification_note`.
**Règle importante** : un habitant ne peut **jamais** se certifier lui-même ; seule la base rattache à un bâtiment certifié, ou un agent.
**Modifier à la main** : 🔴 ne changez pas `hailand_code`, `certified_building_id`, `user_id`. Pour le reste, passez par les applications.

### Vues `v_declarations_niveau` et `v_building_occupancy`
Des **vues** (tables calculées, en lecture seule) : `v_declarations_niveau` ajoute à chaque déclaration son niveau (1, 2 ou 3) ; `v_building_occupancy` compte les habitants rattachés à chaque bâtiment (lue par HailandMap). 🔴 On ne les modifie pas (on ne peut d'ailleurs pas y écrire).

---

## 6. Boutiques et catalogue (HailandX Vendeur / HailandX)

### `categories` — catégories de produits (31 lignes) 🟢
**À quoi ça sert** : les rubriques de la place de marché. Lues par HailandX et Vendeur. **Valeurs actuelles** : `alimentation`, `auto-moto`, `autres`, `beaute`, `electronique`, `enfants`, `maison`, `mode`, `sante`, `telephones`. **Ajoutées le 2026-11-15** (✅ migration `2026-11-12_categories_multiples.sql` appliquée) : `tissus-pagnes`, `chaussures`, `sacs-accessoires`, `bijoux-montres`, `meches-perruques`, `parfums`, `informatique`, `electromenager`, `meubles-deco`, `cuisine`, `bebe`, `jouets`, `sport`, `fournitures`, `bricolage`, `materiaux`, `agriculture`, `boissons`, `restauration`, `animaux`, `artisanat` (31 en tout).
**Colonnes** : `id` (court, sans espace ni accent), `name` (affiché), `parent_id` (sous-catégorie), `position` (ordre), `active` (false = masquée). **Garantie** (depuis le 2026-12-02, HailandX §93) : `garantie_heures` (temps après la remise pendant lequel le client peut signaler un problème : 0 = aucune, vérification à la porte seulement ; vide = réglage `garantie_heures_defaut`, 48 h) et `garantie_non_ouvert` (repris seulement non ouvert). Se règle dans la Console → Garanties (inscrit au journal).
**Modifier à la main** : 🟢 ajouter, renommer (`name`), réordonner (`position`), masquer (`active = false`). ⚠️ ne **supprimez pas** une catégorie utilisée (des produits et boutiques y renvoient) : masquez-la.

### `catalog_products` — fiche produit commune (0 ligne) 🟠
**À quoi ça sert** : un **produit** (« Pagne wax 6 yards ») partagé par plusieurs vendeurs ; chaque vendeur y accroche **sa propre offre** (prix, état). Évite les doublons.
**Colonnes** : `slug` (nom de l'adresse web), `name`, `category_id`, `description`, `attributes` (jsonb), `photo_paths` (chemins des photos dans le stockage), `created_by`, `status` (`actif`, `a_fusionner`, `retire`), `merged_into` (fiche absorbante). **Garantie propre au produit** (HailandX §93) : `garantie_heures` et `garantie_non_ouvert` (vides = celles de la catégorie) ; Console → Garanties.
**Fiche détaillée (depuis le 2026-10-22)** : `description` (≤ 4 000 caractères) et `attributes` = objet JSON (≤ 16 Ko) rempli selon la **fiche type de la catégorie** (`packages/commerce/src/fiche.ts`) : `{"marque": "Samsung", "stockage": "128", "double_sim": "oui", …, "points_forts": ["…", "…"]}` (nombres sans unité, l'unité est dans la fiche type ; 5 points forts au plus). Affichée sur la page produit de HailandX (« En bref », points forts, description, caractéristiques).
**Qui l'écrit** : un membre d'une boutique (création) ; **son créateur ou l'équipe la complète ensuite** par `fn_product_update_details` ; l'équipe (statut). **Modifier à la main** : 🟠 corriger une faute dans `description` : possible ; `attributes` : gardez la forme ci-dessus (clés de la fiche type). Passer un doublon en `a_fusionner`/`retire` : oui ; ne supprimez pas une fiche ayant des offres.

### `product_questions` — questions-réponses sur les produits 🟠
**À quoi ça sert** : un acheteur pose une question publique sur une fiche produit (« le chargeur est-il fourni ? ») ; une boutique qui vend ce produit répond, et la réponse s'affiche pour tout le monde sur HailandX (`HAILANDX.md` §35).
**Colonnes** : `product_id`, `author_id` (auteur, **jamais affiché**), `question` (5 à 500 caractères), `answer` (2 à 1 000), `answer_shop_id` (boutique qui a répondu), `answered_by`, `answered_at`, `hidden` + `hidden_reason` (masquée par l'équipe), `created_at`.
**Qui l'écrit** : uniquement par fonctions — `fn_ask_question` (compte connecté, 5 questions par 24 h), `fn_answer_question` (membre d'une boutique qui vend le produit ; une seule boutique répond, elle peut corriger sa réponse), `fn_moderate_question` (équipe, inscrit au journal). **Qui la lit** : tout le monde (questions non masquées, sans l'auteur) ; l'espace vendeur par `fn_shop_questions`.
**Modifier à la main** : 🟠 masquer une question : **Console → Litiges, avis, questions** (journalisé) plutôt qu'à la main ; ne changez pas `author_id`.

### `shops` — les boutiques (0 ligne) 🟠
**À quoi ça sert** : une boutique d'un vendeur, **liée à une adresse** (`declaration_id`) : c'est cette adresse que le livreur visite pour récupérer les colis.
**Colonnes** : `slug` (adresse web, 3 à 40 caractères, minuscules/chiffres/tirets), `name`, `tagline`, `category_id`, `owner_id` (propriétaire), `declaration_id` (adresse), `status`, `logo_path`, `cover_path`, `whatsapp` (format `+224…`, 8 à 15 chiffres). **Boutique en ligne** (depuis le 2026-10-23) : `hours` (horaires, ex. `{"lun": ["08:00", "20:00"], "dim": null}` ; null ou absent = fermé), `vacation_until` (dernier jour de congé, inclus : **commandes refusées** jusque-là, vitrine visible), `vacation_note` (≤ 140 caractères), `policy` (échanges et garantie, ≤ 600, affichée sur chaque produit).
**Plusieurs catégories** (✅ migration `2026-11-12_categories_multiples.sql` appliquée le 2026-11-15) : `category_ids` — toutes les catégories de la boutique, dans l'ordre choisi (60 au plus) ; `category_id` reste la catégorie **principale** (la première). Le déclencheur `shops_categories` garde les deux cohérents et retire les identifiants inconnus.
**Qui la modifie** : le **propriétaire** seulement (et l'équipe Hailand) ; un employé ne peut pas.
**Statuts** : `preparation` (en cours d'ouverture) → `bientot` → `ouverte` (en vente) ; `suspendue` (coupée par l'équipe, invisible du public).
**Règles automatiques** : on ne peut pas ouvrir la boutique (`fn_shop_open`) sans adresse certifiée ; le vendeur ne peut pas se mettre `ouverte` lui-même ; changer d'adresse referme la vente.
**Modifier à la main** : 🟠 **suspendre/réactiver : Console → Boutiques** (journalisé). Corriger un nom ou un logo : possible. ⚠️ ne supprimez pas une boutique ayant des commandes.

### `shop_members` — qui travaille dans la boutique 🔴
`shop_id`, `user_id`, `role` (`proprietaire`, `employe`). Remplie automatiquement à la création de la boutique (le propriétaire y est ajouté). Sert de **règle d'accès** : seuls les membres gèrent la boutique. **Équipe** (depuis le 2026-10-23) : le propriétaire ajoute jusqu'à 5 `employe` par numéro de téléphone (`fn_shop_member_add`, compte Hailand existant) et les retire (`fn_shop_member_remove`) ; un employé prépare les commandes, gère produits, marketing et questions, mais **ne voit pas l'argent** et ne modifie ni la boutique ni l'équipe. 🔴 ne pas modifier à la main.

### `shop_sections` — rayons de la boutique 🟢
Les rayons d'une boutique (« Pagnes », « Bijoux »…) : `shop_id`, `name` (2 à 40 car.), `position`. Gérés par le vendeur. 🟢 modifiable, sans enjeu.

### `shop_scores` — indice de confiance (1 ligne par boutique, recalculé) 🔴
**À quoi ça sert** : la **note publique** d'une boutique : `trust` (0 à 100), `rating` (moyenne des avis), `review_count`, `reliability` (colis remis sans litige), `sales`, `prep_minutes` (délai moyen de préparation). **Recalculé automatiquement** à chaque avis, remise ou litige (fonction `fn_refresh_shop_score`). Lecture publique. 🔴 ne jamais modifier (sera écrasé et fausserait la confiance).

### `shop_follows` — boutiques suivies 🟢
`shop_id`, `user_id`. Un acheteur « suit » une boutique (`fn_follow_shop`). Chacun ne voit que les siens. Sans enjeu.

### `offers` — les offres (0 ligne) 🟠
**À quoi ça sert** : « telle boutique vend tel produit à tel prix ». **Un produit du catalogue peut avoir plusieurs offres** (une par boutique).
**Colonnes** : `shop_id`, `product_id`, `price_gnf` (**entier > 0**), `condition` (`neuf`, `occasion`), `description` (« Le mot du vendeur » : garantie, échange, retrait… ≤ 1 000 caractères ; propre à la boutique, la fiche commune n'est pas touchée), `photo_paths`, `active` (false = retirée de la vente), `section_id` (rayon), `featured` (mis en avant en tête de la vitrine), `compare_at_gnf` (**prix barré**, depuis le 2026-10-23 : l'ancien prix, toujours **supérieur** au prix de vente ; vide = pas de promotion).
**Règle** : une offre ne peut être créée/active que si la boutique est **ouverte**. **Modifier à la main** : 🟠 changer un prix : possible (les commandes passées gardent leur prix : voir `order_items`). Préférez `active = false` à la suppression.

### `offer_variants` — tailles, couleurs, stock 🟠
`offer_id`, `label` (ex. « Taille M », 1 à 40 car.), `stock` (entier ≥ 0), `sku`. Le **stock diminue automatiquement** à la commande. 🟠 corriger un stock à la main est possible ; sinon laissez faire la base.

### `share_links` — liens partagés (TikTok, WhatsApp…) 🔴
Les liens courts qu'un vendeur diffuse : `code` (dans l'adresse `/s/code`), `shop_id`, `kind` (`produit`, `selection`, `boutique`), `offer_ids`, `source` (`tiktok`, `whatsapp`, `facebook`, `autre`), `clicks`, `orders_count`. Les compteurs sont mis à jour par les fonctions `fn_open_share_link`/`fn_place_order`. 🔴 ne pas modifier les compteurs.

### `promo_codes` — codes promo des boutiques 🟠
**À quoi ça sert** : un vendeur crée un code (« KADI10 ») que ses clients tapent au paiement pour une réduction **sur les articles de sa boutique** (HailandX Vendeur → Marketing → Codes promo ; `HAILANDX.md` §37). La réduction est prise **sur la part du vendeur** ; la commission Hailand se calcule après réduction.
**Colonnes** : `shop_id`, `code` (3 à 20 majuscules ou chiffres, unique dans la boutique), `kind` (`pourcentage` 1 à 90, ou `montant` en GNF), `value`, `min_subtotal_gnf` (achat minimum), `max_uses` (vide = sans limite), `once_per_buyer`, `starts_at`, `ends_at`, `active`, `created_by`.
**Qui l'écrit / la lit** : les membres de la boutique (et l'équipe) seulement ; un acheteur ne voit jamais la liste, il vérifie un code par `fn_promo_check`. **Modifier à la main** : 🟠 désactiver un code (`active = false`) : oui ; ne changez pas `value` d'un code déjà utilisé (les colis gardent la réduction obtenue).

### `promo_uses` — utilisations des codes promo 🔴
Une ligne par colis réduit : `promo_id`, `parcel_id`, `buyer_id` (jamais montré au vendeur), `discount_gnf`. **Écrite uniquement par `fn_place_order`** ; un colis annulé ne compte plus dans les limites d'utilisation. 🔴

### `product_favorites` — favoris des acheteurs 🟢
`user_id`, `product_id`. Géré par `fn_toggle_favorite`. Privé à chacun. Sans enjeu.

### `reviews` — avis des acheteurs (0 ligne) 🔴
Un avis par colis **remis** : `parcel_id`, `shop_id`, `buyer_id`, `rating` (1 à 5), `comment` (≤ 1000), `photo_paths`, `hidden` (masqué par l'équipe), `hidden_reason`. Écrit par `fn_submit_review` (seulement après la remise). Lecture publique des avis non masqués. 🔴 pour masquer un avis : **Console → Litiges et avis** (journalisé), pas à la main.

### `review_reports` — signalements d'avis 🔴
Un vendeur signale un avis : `review_id`, `shop_id`, `reported_by`, `reason` (`faux`, `injurieux`, `hors_sujet`, `autre`), `details`, `status` (`ouvert`, `maintenu`, `masque`), `note`, `decided_by`. Traité dans la Console (`fn_moderate_review`). 🔴

---

## 7. Commandes, livraison et argent

**Le parcours d'une commande** : l'acheteur valide son panier → `fn_place_order` crée **1 commande** (`orders`) + **1 colis par boutique** (`parcels`) + les lignes (`order_items`) → le vendeur prépare (`fn_parcel_ready`) → un livreur accepte (`fn_courier_accept`) → il scanne le QR (`fn_parcel_pickup`) → il remet au client (`fn_parcel_handover`) → l'argent est réparti (`ledger_entries`).

### `orders` — commandes (0 ligne) 🔴
`buyer_id`, `delivery_declaration_id` (adresse de livraison, vers `declarations`), `buyer_phone` (téléphone pour le livreur), `payment_method` (`livraison` = à la remise · `orange_money` · `hailandpay` = payé en Syli, argent de test), `payment_status` (`en_attente`, `bloque` = argent en séquestre, `libere`, `rembourse`), `subtotal_gnf`, `delivery_fee_gnf`, `total_gnf`, `source` (d'où vient la commande : `application`, `tiktok`, `whatsapp`, `facebook`, `autre`). Lecture : l'acheteur, les boutiques et livreurs concernés, l'équipe. **Écrite seulement par fonction** (le serveur recalcule prix, stock et frais). Frais de livraison actuels : **6 000 GNF + 2 100 GNF/km, arrondi à 500, minimum 8 000** (valeurs provisoires, dans `fn_place_order`). 🔴 **`delivery_date`** (§64, `2026-11-22_creneau_zone_livraison.sql`) : jour de livraison promis au client à la commande, dans le créneau `livraison_debut`–`livraison_fin` ; lisible par l'acheteur et le vendeur ; `fn_delivery_window` donne le prochain créneau et dit si une adresse du compte est dans la zone. 🔴 **Appel de confirmation** (§70, ✅ migration `2026-12-01_appel_confirmation.sql` appliquée le 2026-12-01) : `confirmation` (`a_confirmer` = l'équipe doit appeler le client avant que le vendeur prépare · `confirmee`), `confirm_attempts` (appels sans réponse), `confirm_last_attempt_at`, `confirmed_at`, `confirmed_by` (membre de l'équipe), `confirm_note`. Une nouvelle commande est `a_confirmer` si le réglage `confirmation_appel` vaut 1 ; les commandes passées avant restent `confirmee`. Écrites seulement par la Console (`fn_console_order_confirm`) ; `confirmation`, `confirm_attempts` et `confirmed_at` lisibles par l'acheteur et le vendeur.

### `order_items` — lignes de commande 🔴
`order_id`, `parcel_id`, `offer_id`, `variant_id`, `name_snapshot` + `price_gnf_snapshot` (**nom et prix au moment de l'achat**, jamais modifiés), `quantity` (> 0), `variant_label`. Depuis le 2026-12-02 (§93) : `garantie_heures` + `garantie_non_ouvert` = **garantie figée à la commande** (remplie par le déclencheur `order_items_garantie` ; un réglage changé plus tard ne la touche pas). 🔴

### `parcels` — colis (0 ligne) 🔴 (cœur de la livraison)
**Un colis = les articles d'UNE boutique dans UNE commande.** C'est lui que le livreur voit et remet.
`order_id`, `shop_id`, `courier_id`, `status`, `subtotal_gnf`, `delivery_fee_gnf`, `distance_km`, `cod_amount_gnf` (somme à encaisser si paiement à la livraison), `qr_nonce` + `handover_code` (**secrets** : QR du colis et code de remise donné à l'acheteur ; non lisibles directement, seulement par fonction), `handover_failures` (essais ratés : 5 verrouillent le colis), dates `ready_at`, `picked_up_at`, `delivered_at`. Depuis le 2026-10-23 : `discount_gnf` + `promo_code` (réduction d'un code promo, **déjà retirée** de `subtotal_gnf`), `cancel_reason` (motif d'annulation, **obligatoire quand le vendeur annule**, montré au client) et `cancelled_by` (`vendeur`, `acheteur`, `equipe`).
**Statuts (dans l'ordre)** : `attente_vendeur` → `prepare` → `mission_proposee` → `accepte` → `retire` → `remis` ; ou `annule` ; ou `litige`.
**Point de remise corrigé par le livreur (§51, ✅ appliqué le 2026-11-13)** : `dropoff_fix_lat`, `dropoff_fix_lng`, `dropoff_fix_at` — arrivé à la bonne porte alors que le point de l'adresse est faux, le livreur du colis enregistre sa position (`fn_mission_fix_dropoff` : colis en main, à 600 m au plus du point pour une adresse mesurée au GPS, 5 km pour une adresse montrée sur la carte) ; le contrôle de distance de la remise se fait alors sur ce point. Le code de remise reste exigé.
**Incidents à la porte (HailandX §73, ✅ migration `2026-12-03_incidents_livraison.sql` appliquée le 2026-11-29)** : `absent_started_at` (le livreur a lancé l'attente « client absent » à l'adresse), `incident_kind` (`absent` = client absent après 10 min d'attente, `refuse` = colis refusé, `abime` = colis abîmé), `incident_note` (motif), `incident_photo` (photo dans `hx-preuves`), `incident_at`. Un colis avec `incident_kind` est `annule` et rapporté à la boutique (`return_courier_id`) ; absent ou refusé = comme une annulation par l'acheteur (déplacement du livreur payé), abîmé = client remboursé en entier, l'équipe décide pour le livreur.
**Annulation tardive (§45)** : `cancel_courier_gnf` (indemnité due au livreur parti), `cancel_provider_gnf` (frais Chap Chap Pay retenus à l'acheteur), `return_courier_id` (livreur qui doit rapporter le colis) et `returned_at` (colis rapporté).
**Modifier à la main** : 🔴 jamais (argent, stock et score en dépendent). Un colis bloqué : Console → vue d'ensemble (« colis bloqués »).

### `delivery_events` — historique d'un colis 🔴
Une ligne à chaque étape : `parcel_id`, `kind` (`cree`, `prepare`, `propose`, `accepte`, `desiste`, `retire`, `remis`, `code_faux`, `annule`, `litige`), `actor_id`, position `lat`/`lng`, `photo_path` (photo de preuve dans le stockage privé `hx-preuves`), `created_at`. Alimentée par les fonctions. 🔴

### `couriers` — les livreurs (0 ligne) 🟠
**Un livreur = un compte Hailand + un dossier ici.** **Flotte n'est proposée à personne : l'équipe ajoute les livreurs** (Console → Livreurs → « Ajouter un livreur »).
`user_id`, `full_name`, `phone`, `vehicle` (`moto`, `velo`, `voiture`, `pied`), `status` (`candidat`, `valide`, `suspendu`), `available` (en service), `cash_balance_gnf` (**espèces encaissées à reverser**), `cash_limit_gnf` (plafond ; défaut 500 000), `last_lat`/`last_lng`/`last_seen_at` (dernière position).
**Règles** : un livreur règle seulement **sa disponibilité** ; statut, plafond et solde sont réservés à l'équipe (déclencheur).
**Modifier à la main** : 🟠 relever un plafond : **Hailand Console → Livreurs → Plafond d'espèces → Modifier** (fondateur, motif obligatoire, journalisé) ; à défaut `update couriers set cash_limit_gnf = 800000 where user_id = '…';` ; suspendre : Console (journalisé). Ne touchez pas au solde (utilisez « Espèces reçues » dans la Console).

### `courier_invitations` — livreurs invités (0 ligne) 🔴
Quand l'équipe ajoute un livreur **dont le numéro n'a pas encore de compte Hailand** : `phone` (format `2246XXXXXXXX`), `full_name`, `vehicle`, `invited_by`, `accepted_at`, `user_id`. À sa **première connexion à Flotte**, l'invitation devient un livreur validé (`fn_flotte_rejoindre`). Lecture : équipe seulement. 🔴 passez par la Console.

### `codes_secrets` — code secret des vendeurs et livreurs (0 ligne) 🔴
**À quoi ça sert** : le code à 4 chiffres que les vendeurs et les livreurs tapent à l'ouverture de l'application (après 15 minutes sans l'utiliser) et avant chaque action d'argent (HailandX §94). Les clients n'en ont pas ; les fondateurs non plus (ils entrent avec leur code d'accès).
**Colonnes** : `user_id` (le compte), `code_hash` (le code **chiffré** : impossible de retrouver les chiffres), `echecs` (erreurs de suite), `bloque_jusqu` (après 5 erreurs : bloqué 15 minutes), `valide_le` (dernière saisie juste : retrait et moyen de versement permis pendant 10 minutes), `cree_le`, `modifie_le`.
**Règles** : personne ne lit cette table, même l'équipe ; tout passe par `fn_code_secret_etat`, `fn_code_secret_definir` (un nouveau code exige une connexion par code SMS de moins de 10 minutes) et `fn_code_secret_verifier`. Les déclencheurs `payout_requests_code_secret` et `payout_methods_code_secret` refusent une demande de retrait ou un moyen de versement sans code validé depuis moins de 10 minutes (`CODE_SECRET_REQUIS`). `fn_connexion_fondateur(numéro)` donne le prénom d'un fondateur (compte admin actif) pour l'accueil, sinon rien.
**Modifier à la main** : 🔴 jamais. Pour débloquer quelqu'un qui a tout oublié : il touche « Code secret oublié » (code SMS) ; en dernier recours, supprimer **sa** ligne (il choisira un nouveau code), avec l'accord du fondateur.

### `appareils_connus` — téléphones déjà utilisés par un compte 🔴
**À quoi ça sert** : savoir si un compte s'ouvre sur un téléphone nouveau (HailandX §94). Pour un vendeur, un livreur ou un membre de l'équipe, un téléphone nouveau (pas le tout premier) envoie le SMS « Nouvelle connexion à votre compte… Si ce n'est pas vous, contactez Hailand » (sorte `connexion` dans `sms_outbox`). Chaque connexion de l'équipe est aussi inscrite au Journal (`console_journal`, action `connexion`).
**Colonnes** : `user_id`, `appareil` (identifiant **tiré au hasard** et gardé dans le navigateur : il ne dit rien du téléphone), `application` (ouverte lors de la première connexion : `vendeur`, `flotte`, `console`, `hailandmap`…), `premiere_connexion`, `derniere_connexion`.
**Règles** : personne ne lit cette table ; elle n'est remplie que par `fn_connexion_appareil` (appelée une fois par session par Vendeur, Flotte, Console et HailandMap ; pas par HailandX pour les clients).
**Modifier à la main** : 🟠 inutile. Supprimer les lignes d'un compte = son prochain téléphone sera traité comme le premier (pas de SMS).

### `retours` — produit rapporté après un litige (HailandX §95) 🔴
**À quoi ça sert** : quand l'équipe donne raison au client après la remise, elle peut décider « Rembourser après retour » : un livreur Hailand récupère le produit chez le client et le rapporte à la boutique ; le client n'est remboursé qu'à la réception confirmée par la boutique.
**Colonnes** : `dispute_id` (le litige, un seul retour), `parcel_id`, `refund_gnf` (somme à rembourser), `frais_gnf` (course du livreur, réglage `retour_frais_gnf`), `statut` (`a_recuperer`, `accepte` = livreur choisi, `en_route` = récupéré avec photo, `recu` = reçu et remboursé, `non_rendu` = le client n'a pas rendu le produit, `non_conforme` = la boutique conteste le produit rendu), `courier_id`, `photo_path` (photo à la récupération, stockage privé `hx-preuves`), `note`, dates `cree_le`, `accepte_le`, `recupere_le`, `termine_le`.
**Règles** : lecture par le client, la boutique, le livreur du retour et l'équipe ; écriture seulement par les fonctions `fn_console_litige_retour`, `fn_retour_accepter`, `fn_retour_recupere`, `fn_retour_recu`, `fn_retour_non_rendu`, `fn_retour_non_conforme`. Course payée par la boutique si reçu, par Hailand sinon (écritures `frais_retour` / `gain_retour` dans `ledger_entries`). Pendant un retour, le litige a le statut `retour`.
**Modifier à la main** : 🔴 jamais (l'argent suit le statut).

### `clients_especes` — paiement à la livraison réglé à la main (HailandX §95) 🟠
**À quoi ça sert** : par défaut, la règle est automatique (coupé après 2 colis refusés ou absents, ou 2 litiges tranchés contre le client, sur 90 jours ; nouveau client plafonné à 1 000 000 GNF). Une ligne ici remplace la règle pour un client : `regle` = `autorise` (toujours permis, sans plafond) ou `coupe` (paiement en ligne seulement), avec `motif`, `modifie_par`, `modifie_le`.
**Règles** : écrite par la Console (`fn_console_especes`, inscrit au journal) ; la base refuse une commande en espèces non permise (déclencheur `orders_verifier_especes` : `ESPECES_INDISPONIBLE`, `ESPECES_PLAFOND`).
**Modifier à la main** : 🟠 passer par la Console (page Clients ou fiche d'un litige).

### `disputes` et `dispute_messages` — litiges et échanges 🔴
`disputes` : un colis contesté (`parcel_id`, `opened_by`, `reason` : `non_recu` (colis en route), `ne_fonctionne_pas`, `non_conforme`, `piece_manquante` (après la remise, pendant la garantie) — `endommage`, `different`, `autre` restent pour les anciens litiges ; `details` ; depuis le 2026-12-02 (§93) : `order_item_id` (article concerné) et `photos` (1 à 3 photos du client dans `hx-preuves`, `<client>/<colis>/litige-…`)), `status` (`ouvert`, `retour` = produit en cours de retour (§95), `resolu`), `resolution` (`acheteur` ou `vendeur` : en faveur de qui), `refund_gnf` (somme rendue à l'acheteur : tout le colis, ou une partie — le colis reste alors livré), `note`, `resolved_by`. `dispute_messages` : le fil d'échanges (`author_role` : `acheteur`, `vendeur`, `livreur`, `equipe`). Ouverts par `fn_open_dispute`, traités dans la Console (`fn_resolve_dispute` : décision confirmée + remboursement ou paiement). 🔴

### `payments` — paiements (0 ligne) 🔴
Un paiement par commande payée d'avance : `order_id`, `provider` (`simulation`, `orange_money` ancien, `hailandpay`, **`chapchappay`** ou **`djomy`**), `provider_fee_gnf` (frais réellement prélevés par le fournisseur, donnés par Djomy ; servent à l'annulation tardive), `provider_ref` (référence de la transaction), `amount_gnf`, `refunded_gnf`, `status` (`initie`, `paye`, `echoue`, `rembourse`), `paid_at` ; depuis la révision 14 (Chap Chap Pay) : `operation_id` (opération chez Chap Chap Pay, unique), `checkout_url` (lien de paiement en cours, effacé s'il expire), `provider_status` (dernier statut reçu : `new`, `pending`, `success`, `failed`, `canceled`, `error`, `expired`), `provider_method` (moyen choisi : `orange_money`, `mtn_momo`, `paycard`, `cc`…), `provider_test` (opération faite avec les clés de test), `updated_at`. Écrit par `fn_pay_start` (acheteur), `fn_pay_attach` / `fn_pay_provider_status` (serveur de HailandX seulement) et `fn_payment_confirm` (serveur, sur la notification signée de Chap Chap Pay, ou l'équipe en essai). Dans `orders`, `payment_method = 'orange_money'` veut dire « payé d'avance en ligne » (Orange Money, MTN, PayCard, carte… via Chap Chap Pay). Une commande en ligne **non payée 72 h** après sa création est **annulée automatiquement** toutes les heures (`pg_cron`, tâche `hailandx-commandes-impayees`, fonction `private.expire_unpaid_online_orders`) et son stock rendu ; un paiement arrivé après l'annulation est compté à rembourser (écriture `remboursement_tardif`). Lecture : l'acheteur, l'équipe. 🔴

### `wallets` et `wallet_movements` — HailandPay, portefeuilles en Syli (argent de test) 🔴 (argent)
`wallets` : un **portefeuille par compte** (`user_id`) **ou par boutique** (`shop_id`, géré par le propriétaire) : `balance` (solde en Syli, jamais négatif ; 1 Syli = 1 GNF, sans valeur réelle), `topped_up` (total rechargé soi-même, plafonné à 50 000 000 par compte : réglage `hailandpay_topup_cap`). `wallet_movements` : l'**historique** lu par le titulaire (`kind` : `recharge_test`, `credit_equipe`, `debit_equipe`, `paiement`, `remboursement`, `reglement_vente`, `gain_livraison`, `reprise_vente`, `envoi`, `reception`, `retrait`, `vers_proprietaire`, `depuis_boutique` ; `amount` signé, `balance_after`, contrepartie masquée « Mariama B. · 6•• •• 31 », commande, colis, note). **Écrits seulement par fonction** (`fn_wallet_topup`, `fn_wallet_transfer`, `fn_wallet_withdraw` simulé, `fn_shop_wallet_to_owner`, `fn_wallet_admin_adjust` pour l'équipe avec motif au journal, `fn_place_order` avec `hailandpay`) ; chaque mouvement est recopié au grand livre (compte `wallet`) et la Console vérifie que chaque solde est égal à ses écritures (`fn_hailandpay_overview`). Règlement des boutiques, gains des livreurs et remboursements des commandes HailandPay : **versés automatiquement** dans les portefeuilles. Lecture : le titulaire (propriétaire pour une boutique), l'équipe. Ne jamais modifier un solde à la main. 🔴

### `payout_methods` — moyens de versement des boutiques et des livreurs (0 ligne) 🔴 (argent)
**Où Hailand verse l'argent dû** : `shop_id` (une boutique) **ou** `courier_id` (un livreur), `method` (`orange_money`, `mtn_momo`, `kulu`, `soutra_money`, `paycard`, `banque`), `account_number` (mobile money ramené à `224XXXXXXXXX`, ou numéro de compte bancaire), `holder_name` (titulaire), `usable_from`. **On n'efface ni ne modifie rien** : chaque changement ajoute une ligne, la plus récente fait foi. Un **changement** n'est utilisable qu'**après 48 h** (parade contre le détournement d'un compte) et prévient le titulaire et l'équipe. Écrit seulement par `fn_payout_method_set` (propriétaire de la boutique, ou le livreur pour lui-même). Lecture : propriétaire, livreur concerné, équipe. 🔴

### `payouts` — versements faits (0 ligne) 🔴 (argent)
Chaque versement enregistré par l'équipe (depuis le lot C8 : après approbation du rôle finance, voir `versements_a_approuver`) : `shop_id` ou `courier_id`, `amount_gnf`, **copie** du moyen utilisé (`method`, `account_number`, `holder_name`), `channel` (`manuel` aujourd'hui ; `djomy` / `chapchappay` quand l'envoi sera automatique), `provider_ref` (référence de l'envoi), `created_by`. Écrit seulement par `fn_payout_record`, qui refuse plus que le **disponible** (ventes et gains de plus de 48 h, `private.payable_gnf`) et un moyen modifié depuis moins de 48 h ; il inscrit aussi `reversement_vendeur` / `reversement_livreur` au grand livre. 🔴

### `versements_a_approuver` — versements préparés, en attente du rôle finance (0 ligne) 🔴 (argent)
**Contrôle des versements** (lot C8, HailandX §104.22) : un membre de l'équipe **prépare** le versement d'une boutique ou d'un livreur, le **rôle finance** (fondateur et associé) l'**approuve** après l'envoi réel — le versement (`payouts`) est alors enregistré par `fn_payout_record` et le destinataire prévenu — ou le **refuse** avec un motif. Colonnes : `kind` (`boutique` / `livreur`), `target_id`, `montant_gnf`, `reference`, `prepare_par`, `prepare_le`, `statut` (`a_approuver` → `approuve`, `refuse`, ou `annule` par celui qui l'a préparé), `decide_par`, `decide_le`, `motif`, `payout_id`, `meme_personne` (préparé et approuvé par la même personne : permis au début, signalé dans Console → Contrôle). **Un seul versement en attente** par destinataire. Écrite seulement par `fn_versement_preparer`, `fn_versement_decider`, `fn_versement_annuler` ; liste lisible : `fn_versements_liste()`. Lecture : équipe. Gardée pour toujours. 🔴

### `payout_requests` — demandes de retrait (0 ligne) 🔴 (argent)
**Le vendeur retire quand il veut** (§62) : `shop_id` (une boutique) ou `courier_id` (un livreur), `amount_gnf` (au moins **10 000 GNF**, réglage `retrait_minimum_gnf`), **copie** du moyen de versement au moment de la demande (`method`, `account_number`, `holder_name`), `status` (`demande` → `envoye`, `refuse` avec `reason`, ou `annule` par le demandeur), `payout_id` (le versement fait), `requested_by`, `decided_by`, `decided_at`. **Une seule demande en cours** par boutique ou livreur ; elle **réserve** l'argent (le retirable = disponible − demande en cours). Écrite seulement par `fn_withdraw_request` (propriétaire), `fn_withdraw_cancel`, et pour l'équipe : **depuis le 2026-12-08 (lot C8 bis), en deux temps** — `fn_withdraw_preparer` (un membre de l'équipe prépare l'envoi : `prepare_par`, `prepare_le`, `prepare_ref`), puis `fn_withdraw_approuver` (**rôle finance** seulement, une fois l'argent envoyé : appelle `fn_withdraw_done`, qui appelle `fn_payout_record` — versement et écriture au grand livre ; `meme_personne` = préparé et approuvé par la même personne) ; `fn_withdraw_preparation_retirer` ; `fn_withdraw_refuse` (motif obligatoire, toute l'équipe). Pendant la préparation, le demandeur voit toujours sa demande « en cours ». Le solde de l'écran vendeur vient de `fn_my_balance`. Lecture : propriétaire, livreur concerné, équipe. 🔴

### `ledger_entries` — le grand livre (0 ligne) 🔴 (argent)
**Chaque mouvement d'argent** : `account` (`escrow` séquestre, `shop`, `courier` gains du livreur, `courier_cash` **espèces encaissées et pas encore reversées par le livreur**, `platform` Hailand, `buyer`, `wallet` portefeuilles HailandPay — `account_id` = l'identifiant du portefeuille), `account_id`, `parcel_id`, `order_id`, `kind` (type d'opération : encaissement, commission, versement…), `amount_gnf`. **Alimentée automatiquement** quand un colis est remis (commission, part du livreur, net vendeur). Ne se modifie **jamais** (on ajoute des écritures de correction, on n'efface pas). **Qui lit quoi** (règle `ledger_read`) : l'équipe tout ; le propriétaire d'une boutique ses lignes `shop` ; un livreur ses lignes `courier` et `courier_cash` (ses reversements dans Flotte → Gains, depuis le 2026-12-06, HailandX §103.22) ; un acheteur ses lignes `buyer`. Lecture des écritures d'une boutique : son **propriétaire** seulement (pas les employés). Console → Argent la résume (à verser aux boutiques, à rembourser, espèces chez les livreurs). Types ajoutés le 2026-10-24 : `especes_encaissees` / `especes_reversees` / `solde_ouverture` (compte `courier_cash`), `remboursement_partiel_vendeur` / `remboursement_partiel_commission` (litige remboursé en partie). **Depuis le 2026-12-07 (lot C2, HailandX §104.12)** : à la remise, Hailand reçoit **deux** lignes `platform` — `commission` (commission sur les articles seulement) et `marge_livraison` (part des frais de livraison gardée par Hailand) ; les **frais de paiement** d'une commande payée en ligne sont écrits en charge de Hailand (`platform`, `frais_paiement` négatif, ligne de commande sans colis) par le déclencheur `payments_frais` (fonctions `private.frais_paiement`, `private.payments_frais_after`), corrigés par `frais_paiement_ajustement` si les frais réels changent ; `frais_paiement_annulation` (frais retenus à l'acheteur qui annule) compense cette charge. Lecture pour la Console : `fn_console_chiffres(début, fin)` et `fn_console_soldes()` (équipe seulement). 🔴

---

### Comptabilité de Hailand (lot C3, HailandX §104.14, migration `2026-12-24_comptabilite.sql`) 🔴 (argent)
Quatre tables pour l'argent **de l'entreprise** (le grand livre `ledger_entries` suit, lui, l'argent des commandes). **Lecture** : toute l'équipe (administrateurs). **Écriture** : seulement par les fonctions ci-dessous, réservées au **rôle finance** (`agents.finance`, `fn_is_finance()`). Toute action est notée au journal de la Console. **Rien ne s'efface** : on annule avec un motif.

#### `comptes_tresorerie` — les comptes réels de Hailand (0 ligne) 🔴
`nom`, `type` (`caisse`, `orange_money`, `mtn_momo`, `banque`, `prestataire` = solde chez Chap Chap Pay ou Djomy, `autre`), `prestataire` (`chapchappay`, `djomy` ; obligatoire pour le type `prestataire`), `actif`, `created_by`, `created_at`. Écrit par `fn_tresorerie_compte_ajouter` (avec un solde d'ouverture) et `fn_tresorerie_compte_actif`.

#### `mouvements_tresorerie` — entrées et sorties de ces comptes (0 ligne) 🔴
Le **solde d'un compte = la somme de ses mouvements**. `compte_id`, `date_op`, `montant_gnf` (+ entrée, − sortie), `nature` (`solde_ouverture`, `apport`, `depense`, `investissement`, `encaissement`, `versement_vendeur`, `versement_livreur`, `remboursement_client`, `especes_livreur`, `virement`, `frais`, `retrait_associes`, `ajustement`, `annulation`), `libelle`, `reference`, `depense_id` (mouvement créé par une dépense), `annule_id` (le mouvement que celui-ci annule ; une seule annulation par mouvement), `saisi_par`. Écrit par `fn_tresorerie_mouvement`, `fn_tresorerie_virement` (deux mouvements), `fn_tresorerie_annuler`, et par les fonctions de dépense.

#### `depenses` — registre des dépenses et investissements (0 ligne) 🔴
`date_dep`, `categorie` (`transport`, `personnel`, `technologie`, `communication`, `marketing`, `administration`, `paiements`, `logistique` — `ECONOMIE_HAILAND.md` E3), `type_charge` (`fixe` / `variable` ; les charges fixes servent à la **réserve cible = 3 mois**), `nature` (`charge` / `investissement`), `libelle`, `fournisseur`, `montant_gnf`, `amortissement_mois` (durée d'usure d'un investissement, obligatoire pour lui), `compte_id` (payé depuis ce compte → mouvement de sortie), `justificatif`, `statut` (`valide`, `annulee` + `motif_annulation`, `annulee_par`, `annulee_le`), `saisi_par`. Écrit par `fn_depense_ajouter` et `fn_depense_annuler` (mouvement inverse).

#### `rapprochements` — rapprochements avec les prestataires de paiement (0 ligne) 🔴
`compte_id` (compte `prestataire`), `debut`, `fin`, `base_brut_gnf` (paiements reçus dans la base), `base_frais_gnf` (frais au grand livre), `base_net_gnf`, `releve_net_gnf` (relevé du prestataire), `ecart_gnf` (calculé), `statut` (`ok`, `ecart_explique` avec `note`, `ecart_a_traiter`), `saisi_par`. Écrit par `fn_rapprochement_enregistrer` (calcul : `fn_rapprochement_calcul`).

**Synthèse** : `fn_console_tresorerie()` donne la trésorerie réelle, **l'argent des autres** (dû aux vendeurs, aux livreurs, aux clients, séquestre, portefeuilles HailandPay), **l'argent libre** (trésorerie − argent des autres), les espèces à recevoir des livreurs, les charges fixes du mois et la **réserve cible**.

## 8. Plateforme

### `sms_outbox` — SMS de livraison (0 ligne) 🟠
**À quoi ça sert** (HailandX §72, ✅ migration `2026-12-02_sms_suivi.sql` appliquée le 2026-11-29) : la **file des SMS** envoyés pendant une livraison. La base y met elle-même les messages ; le serveur de HailandX les envoie (Twilio) ou les marque « simulés » quand aucun fournisseur n'est branché.
**Qui l'écrit** : la base seulement — colis retiré → SMS `en_route` au client avec son code de remise ; livreur à moins de 1 500 m de l'adresse (`fn_courier_ping`) → `proche` (« arrive dans 10 min ») ; commande confirmée par téléphone (`fn_console_order_confirm`) → `vendeur` (« nouvelle commande confirmée, préparez-la »). Le serveur d'envoi (`fn_sms_claim`, `fn_sms_result`, clé de service) met à jour le statut. **Qui la lit** : l'équipe (Console → SMS de livraison).
**Colonnes** : `kind` (`en_route`, `mission` = « nouvelle mission près de vous » aux livreurs en service à moins de 20 km de la boutique, au plus 1 SMS par livreur toutes les 10 min (Flotte §103.23 ; réglages `sms_mission_actif`, `sms_mission_rayon_km`, `sms_mission_pause_min` ; `parcel_id` vide car plusieurs livreurs sont prévenus pour le même colis) ; `proche`, `vendeur`, `attente` = « le livreur est devant chez vous, il attend 10 min » — §73 ; `commande` = commande en espèces reçue, avec le lien du suivi, et `annule` = colis annulé par la boutique ou l'équipe — §76 ; `adresse` = adresse enregistrée après l'approbation du relevé du livreur, avec le lien de « Mes adresses » — §86 ; `plafond` (livreur), `versement` (vendeur ou livreur), alertes de l'équipe `alerte_confirmation`, `alerte_bloque`, `alerte_litige`, `alerte_abime`, `alerte_retrait`, `alerte_especes`, `alerte_passerelle` et `resume` (bilan du soir) — §77), `audience` (`client`, `vendeur`, `livreur`, `equipe` — §77), `dedupe_key` (clé anti-doublon d'un SMS sans colis ou d'une alerte — §77 ; `parcel_id` et `order_id` deviennent alors facultatifs), `parcel_id`, `order_id`, `to_phone` (+224…), `body` (le texte, un SMS de 160 caractères), `status` (`a_envoyer`, `envoi`, `envoye`, `simule`, `echec` = réessayé jusqu'à 3 fois, `abandonne`, `remis` = arrivé sur le téléphone du destinataire, confirmé par la passerelle — §75), `delivered_at` (§75), `attempts`, `provider_ref` (identifiant Twilio), `error`, `created_at`, `sent_at`. **Un seul SMS par colis et par sorte.**
**Modifier à la main** : 🟠 inutile ; pour renvoyer un SMS en échec, remettez `status` à `a_envoyer`. Ne changez pas `body` (il contient le code de remise du client : à ne montrer à personne d'autre).

### `team_alert_phones` — numéros qui reçoivent les alertes de l'équipe 🟠
**À quoi ça sert** (HailandX §77, ✅ migration `2026-12-06_alertes_equipe.sql` appliquée) : le numéro spécial du fondateur et ceux des admins. Chaque numéro **actif** reçoit par SMS chaque alerte de l'équipe (commande à confirmer depuis 15 min, colis prêt sans livreur depuis 45 min, litige, colis abîmé, demande de retrait, livreur au plafond d'espèces, téléphone SMS hors ligne, bilan du soir à 20 h 03).
**Colonnes** : `phone` (+224…, unique), `label` (à qui est le numéro), `active`, `created_by`, `created_at`. 10 numéros au plus.
**Qui l'écrit** : le **fondateur** seulement, dans **Console → SMS → « Numéros qui reçoivent les alertes »** (fonctions `fn_console_alert_phone_add`, `_set`, `_remove`, inscrites au journal). Lecture : l'équipe.
**Modifier à la main** : 🟢 sans danger (passez plutôt par la Console, qui journalise).

### `field_surveys` — relevés d'emplacement faits par les livreurs (0 ligne) 🟠
**À quoi ça sert** (HailandX §83, ✅ migration `2026-12-09_releve_livreur.sql` appliquée le 2026-12-01) : depuis §82, le client n'indique plus chez lui ; le livreur l'appelle pour les indications, la première fois. À la porte, il enregistre la position, photographie la façade et demande le nom de l'adresse. Le relevé arrive ici, « à vérifier » ; HailandMap l'approuve ensuite (lot 3) et le client le retrouve dans « Mes adresses » (lot 4).
**Colonnes** : `parcel_id` (un relevé par colis), `courier_id`, `client_id`, `declaration_id` (le point « à guider par appel » de la commande), `lat`, `lng` (la porte), `facade_photo` (stockage privé `hx-preuves`), `label` (`Domicile`, `Travail`, `Autre`), `repere`, `status` (`a_verifier`, `accepte`, `refuse`), `note`, `decided_by`, `decided_at`, `created_at`, `fiche` (§108 : **fiche du lieu** — type de lieu, cour, portail, couleur, bâtiments numérotés avec usage, occupation, étages, appartements par étage, étage et porte du client ; forme vérifiée par la base). Depuis §110 (✅ `2027-01-11_appartement.sql` appliquée le 2026-12-09) : `client.appt` facultatif = rang de la porte du client à son étage selon la **Règle d'Or HailandCode** (de droite à gauche, face au palier : 1 = droite), de 1 au nombre d'appartements de cet étage — demandé quand l'étage en compte plus de 3. À l'approbation, la porte reportée sur l'adresse devient le numéro de porte (`204` au 2ᵉ étage, `003` au RDC).
**Qui l'écrit** : depuis §108 (migration `2027-01-10_lieu_releve.sql`), le livreur par `fn_releve_lieu`, **après la remise et si le client l'accepte**, pour une adresse pas encore vérifiée ; avant, par `fn_releve_emplacement`, dans l'heure qui suit la remise, seulement pour une adresse `appel` ; les agents décident dans **HailandMap → Revue → Relevés Flotte** (`fn_releve_accepter` crée l'adresse du client à la porte et la note dans `address_id` ; `fn_releve_refuser` avec motif ; ✅ migration `2026-12-10_releve_decision.sql` appliquée le 2026-12-01). Lecture : le livreur (ses relevés), les agents et l'équipe (`fn_releves`). Personne n'écrit directement.
**Modifier à la main** : 🟠 non — passez par HailandMap.

### `facades_client` — photos de façade ajoutées par les clients (0 ligne) 🟠
**À quoi ça sert** (HailandX §120, migration `2027-01-12_facade_client.sql`, ✅ appliquée le 2026-12-16) : à partir du **niveau 2** de son adresse (bâtiment identifié), le client photographie lui-même sa façade dans « Mes adresses » ; la photo s'affiche aussitôt chez lui (« En vérification »), le livreur d'une mission vers cette adresse la voit dans la fiche du lieu quand aucun relevé approuvé n'a de photo, et l'équipe ou un agent HailandMap la vérifie. La table garde aussi les **signalements** « Ce n'est pas chez moi » d'une photo prise par un livreur (cette photo n'est alors plus montrée au client ; l'équipe est prévenue).
**Colonnes** : `declaration_id` (l'adresse), `user_id` (le client), `genre` (`photo`, `signalement`), `photo` (chemin dans le stockage privé `hx-preuves`, dossier `<client>/facade/<adresse>/…` ; pour un signalement : la photo du livreur signalée), `statut` (`a_verifier`, `acceptee`, `rejetee`, `remplacee` quand le client en envoie une nouvelle), `note` (motif du rejet ou de la décision, 300 caractères au plus — §123), `decided_by`, `decided_at`, `created_at`. Une photo n'est cachée que par un signalement **en attente ou retenu** ; un signalement écarté la fait réapparaître (§123).
**Qui l'écrit** : le client (ou le vendeur, pour l'adresse de sa boutique) par `fn_facade_client_ajouter` et `fn_facade_client_signaler` ; **le livreur, au retrait, pour la façade d'une boutique** par `fn_facade_boutique_livreur` (§122) ; l'équipe ou un agent HailandMap (Revue → Façades, §123) par `fn_facade_client_decider` (motif d'au moins 5 caractères pour rejeter) et `fn_facade_signalement_decider` (retirer la photo contestée ou la remettre) ; liste de vérification : `fn_facades_revue`. **Qui la lit** : le client (ses adresses, par `fn_mes_adresses`), le livreur en mission (`fn_facade_client_mission`), les agents et l'équipe. Personne n'écrit directement.
**Modifier à la main** : 🟠 non.

### `trajets_points` — trajets des livreurs en service (0 ligne) 🟠
**À quoi ça sert** (HailandX §104.6, lot T1, migration `2026-12-23_trajets_dernier_km.sql`) : la trace GPS d'un livreur **pendant son service** — un point toutes les 4 s au plus en mission (8 m parcourus ou 30 s), toutes les 15 s au plus hors mission (25 m ou 2 min). Sert à la Console (historique des trajets d'un livreur par date, carte en direct — lots C11, C12) et au dernier kilomètre (`chemins_dernier_km`). **Gardé pour toujours** (décision du fondateur).
**Colonnes** : `courier_id`, `parcel_id` (le colis en cours, seulement s'il est confié à ce livreur ; vide hors mission), `phase` (`libre`, `vers_retrait`, `vers_client`), `at` (heure du point sur le téléphone), `lat`, `lng`, `precision_m`, `vitesse_ms`, `cap`, `recu_le`. Un seul point par livreur et par instant (renvoi après une coupure sans doublon).
**Qui l'écrit** : Flotte seulement, par `fn_trajet_points` (paquets de 500 points au plus, livreurs validés, dates de moins de 7 jours). **Qui la lit** : le livreur ses propres points ; l'équipe tout.
**Modifier à la main** : 🟠 non. Ne supprimez rien : c'est l'historique des trajets.

### `chemins_dernier_km` — chemins du dernier kilomètre (0 ligne) 🟠
**À quoi ça sert** (HailandX §104.6, lots DK1 à DK3) : Google et Mapbox s'arrêtent au bout de la route ; ce chemin va **de la fin de la route Mapbox à la porte du client**. Calculé à chaque remise par `fn_dernier_km` à partir des points `vers_client` de `trajets_points` : depuis le point le plus proche de la fin de route dans le dernier passage à moins de 30 m (sinon le plus proche à moins de 80 m) jusqu'à la porte. **Gardé pour toujours.** Flotte collecte, **seul HailandMap certifie** (lot DK2, Revue → Chemins) ; le chemin certifié le plus récent d'une adresse complète l'itinéraire de la livraison suivante, en pointillé jusqu'à la porte, dans Flotte et dans le suivi du client (DK3, `fn_chemin_porte`).
**Colonnes** : `parcel_id` (un chemin par colis), `courier_id`, `declaration_id` (adresse de livraison de la commande), `building_id` (bâtiment certifié de cette adresse, s'il y en a un), `fin_route_lat`, `fin_route_lng`, `porte_lat`, `porte_lng`, `points` (liste `[lng, lat, heure Unix, précision]`), `nb_points`, `longueur_m`, `precision_moy_m`, `statut` (`a_verifier`, `bord_de_route` = moins de 15 m parcourus, la porte donne sur la route ; `certifie`, `rejete` — décidés dans HailandMap), `note` (motif d'un rejet), `decided_by`, `decided_at`, `created_at`, **`points_certifies`** (le chemin affiné et certifié `[[lng, lat], …]` ; le chemin brut `points` n'est jamais modifié), **`longueur_certifiee_m`** (ajoutées le 2026-12-08, lot DK2).
**Qui l'écrit** : le livreur qui vient de remettre le colis, par `fn_dernier_km` (une seule fois par colis) ; la décision, par un agent HailandMap avec `fn_chemin_decider` (certifier un tracé affiné qui finit à moins de 40 m de la porte et n'est pas plus de 1,5 fois plus long que le chemin parcouru ; rejeter avec un motif de 10 caractères ; « bord de route »). **Qui la lit** : l'équipe et les agents HailandMap (`fn_chemins` : liste avec les autres passages vers la même adresse) ; le livreur et le client d'un colis lisent seulement le chemin certifié de leur adresse (`fn_chemin_porte`).
**Modifier à la main** : 🟠 non — la décision passe par HailandMap (Revue → Chemins).

### `settings` — réglages (18 lignes) 🟠
Réglages modifiables **par le fondateur** dans **Console → Paramètres** (avec un motif, inscrit au journal) :
| Clé | Valeur actuelle | Sens |
|---|---|---|
| `commission_bps` | `800` | commission de Hailand sur les produits : **8 %** (800 centièmes de %) |
| `courier_share_bps` | `9000` (départ 8000) | part des frais de livraison reversée au livreur : **90 %** |
| `delivery_base_gnf` | `4500` (départ 6000) | frais de livraison : montant fixe de chaque livraison (GNF) |
| `delivery_per_km_gnf` | `1500` (départ 2100) | frais de livraison : prix par km **à vol d'oiseau** entre la boutique et l'adresse |
| `delivery_min_gnf` | `6000` (départ 8000) | frais de livraison : minimum. Calcul : `max(minimum, arrondi à 500 de (fixe + prix/km × km))` (`private.delivery_fee`) |
| `cancel_fee_accepte_bps` | `5000` | annulation par l'acheteur quand le livreur est parti vers la boutique : **50 %** des frais de livraison retenus pour le livreur |
| `cancel_fee_retire_bps` | `10000` | annulation par l'acheteur quand le colis est en route : **100 %** des frais de livraison pour le livreur |
| `payment_mode` | `chapchappay_test` | `simulation` (bouton « Simuler le paiement », équipe seulement), `chapchappay_test` (vraie page Chap Chap Pay avec les **clés de test**, équipe seulement) ou `chapchappay` (ouvert à tous : clés de **production**, compte validé). L'ancienne valeur `orange_money` (aucun fournisseur branché) est ramenée à `simulation` par la migration. | Depuis la révision 20 : aussi `djomy_test` (sandbox Djomy, équipe seulement) et `djomy` (production Djomy, ouvert à tous).
| `livraison_jours` | `1,2,3,4,5,6` (§64) | jours où la Flotte livre (1 = lundi … 7 = dimanche) : **du lundi au samedi** |
| `livraison_debut` | `14:00` (§64) | début du créneau de livraison (le vendeur prépare avant) |
| `livraison_fin` | `18:00` (§64) | fin du créneau de livraison |
| `livraison_heure_limite` | `13:00` (§64) | commande passée avant cette heure, un jour de livraison : livrée **le jour même** ; sinon le prochain jour de livraison (`private.delivery_date`) |
| `livraison_communes` | `com-ratoma` (§64) | communes où la Flotte livre (identifiants de `communes`, séparés par des virgules ; vide = partout). Une commande vers une adresse hors zone est **refusée** (`private.delivery_zone_ok`) |
| `confirmation_appel` | `1` (§70) | `1` : chaque nouvelle commande attend l'appel de confirmation de l'équipe (Console → Commandes à confirmer) avant que le vendeur soit prévenu ; `0` : elle part directement au vendeur |
| `garantie_heures_defaut` | `48` (§93) | garantie, en heures, d'un produit dont ni la fiche ni la catégorie n'ont de garantie réglée |
| `absent_attente_min` | `10` (§73) | minutes d'attente du livreur devant un client absent avant de pouvoir rapporter le colis à la boutique (pas encore modifiable dans la Console : changer la valeur ici, avec l'accord du fondateur) |
| `alerte_confirmation_min` | `15` (§77) | minutes avant l'alerte SMS « commande à confirmer » à l'équipe |
| `alerte_bloque_min` | `45` (§77) | minutes avant l'alerte « colis prêt sans livreur » (livraison prévue aujourd'hui) |
| `alertes_resume` | `1` (§77) | `1` : bilan du jour par SMS à l'équipe chaque soir à 20 h 03 ; `0` : coupé |
**Modifier à la main** : 🟠 **utilisez la Console** (elle vérifie les valeurs et tient le journal). Seules ces clés existent (8, puis 13 avec les 5 réglages `livraison_*` du §64) ; n'en ajoutez pas sans demander. Heures : Conakry est à l'heure UTC toute l'année.

### `notifications` — centre de notifications (0 ligne) 🔴
Les messages envoyés aux comptes : `user_id`, `kind` (`commande`, `suivi`, `litige`, `avis`, `certification`…), `title`, `body`, `link` (où ouvrir ; **commence par `/vendeur`** pour les notifications de HailandX Vendeur, sinon HailandX), `read_at`. **Créées automatiquement** par des déclencheurs (nouvelle commande, colis remis, avis, litige, **adresse certifiée**…). Chacun ne lit que les siennes. 🔴 ne pas en créer à la main.

### `console_journal` — le journal de la Console (0 ligne) 🔴
La **trace de chaque action sensible de l'équipe** : `actor_id` (qui), `action` (`livreur_statut`, `boutique_statut`, `especes_recues`, `livreur_ajoute`, `livreur_invite`, `certification_*`, `parametre`, `equipe`…), `target_type`, `target_id`, `detail` (jsonb), `motif`, `created_at`. **Aucune écriture ni suppression depuis les applications** : il est rempli par la base elle-même. Lecture : équipe (Console → Journal). 🔴 **Ne le modifiez jamais** (c'est la preuve).
**Lire les 20 dernières actions** : `select created_at, action, target_type, detail from console_journal order by created_at desc limit 20;`

### `itineraires_live` — l'itinéraire que suit le livreur en ce moment (0 ligne) — créée le 2026-12-08 (`2027-01-08_suivi_temps_reel.sql`, accord du fondateur)
L'itinéraire exact que le livreur suit pour un colis en cours, publié par Flotte à chaque calcul ou recalcul (HailandX §106.2) : `parcel_id` (une ligne par colis), `courier_id`, `phase` (`vers_retrait` ou `vers_client`), `coords` (le tracé, liste de points [longitude, latitude], 4 000 au plus), `distance_m`, `duree_s` (estimés par Mapbox), `updated_at`. Écrite seulement par `fn_itineraire_publier` (le livreur du colis, mission en cours) ; **effacée automatiquement** dès que le colis change d'étape ou de livreur (mission rendue, annulée, retirée, remise). Lue par l'acheteur via `fn_parcel_suivi` (seulement vers lui, colis en main) : il voit le même tracé que le livreur et une heure d'arrivée calculée sur ce trajet. (§110 : `fn_parcel_suivi` renvoie aussi l'étage, la porte et la fiche du lieu approuvée de son adresse — sans la photo — pour allumer son appartement en 3D.) Aucun accès direct. Sans gravité : vider la table fait seulement recalculer l'itinéraire côté client.
**Temps réel** : canal privé « suivi:<colis> » de Supabase Realtime ; règles `suivi_ecoute_acheteur` et `suivi_diffusion_livreur` sur `realtime.messages` (fonctions `fn_suivi_peut_ecouter`, `fn_suivi_peut_diffuser`) : seul l'acheteur du colis écoute, seul son livreur (mission en cours) diffuse. Les positions diffusées ne sont pas conservées.

### `notes_internes` — notes de l'équipe sur une fiche (0 ligne) — créée le 2026-12-08 (`2027-01-07_console_partout.sql`, accord du fondateur)
Les notes que l'équipe laisse sur une fiche de la Console (refonte §105.6) : `cible` (« colis:<id> », « personne:<id> » ou « boutique:<id> »), `texte` (2 à 1 000 caractères), `auteur` (membre de l'équipe), `created_at`. **Jamais visibles** des clients, vendeurs ni livreurs. Écrites seulement par `fn_console_note_ajouter`, lues par `fn_console_notes` (équipe). Elles ne s'effacent pas : c'est une trace. À ne pas vider.

### `prises_en_charge` — « Je m'en occupe » dans la Console (0 ligne)
Qui, dans l'équipe, s'occupe de quel élément de la file **À traiter** de la Console (refonte §105.2) : `cle` (« sorte:identifiant », par ex. `litige:<uuid>`), `agent_id` (le membre de l'équipe), `pris_le`. Écrit seulement par `fn_console_prendre` (prendre ou reprendre à un collègue) et `fn_console_lacher` (libérer) ; les prises de plus de 7 jours sont oubliées toutes seules. Lecture : équipe. La file elle-même est calculée à chaque lecture par `fn_console_a_traiter` (commandes à confirmer, colis bloqués, incidents, litiges, avis signalés, certifications, dossiers de livreurs, espèces au-dessus du plafond, retraits et versements à préparer ou approuver, écarts de rapprochement) : elle ne stocke rien. Sans gravité : vider cette table remet seulement tous les éléments « sans personne ».

### `certification_priorities` — demandes de certification des vendeurs (0 ligne) 🔴
Quand un vendeur demande de faire certifier son adresse en priorité : `declaration_id`, `shop_id`, `requested_by`, `status` (`a_verifier` à examiner par la Console · `transmise` envoyée à HailandMap · `refusee`), `console_note`, `decided_by`. Circuit : **vendeur → Console → agent HailandMap**. Les demandes des **habitants** (NavigationX) ne passent pas par ici : elles vont directement à HailandMap via `declarations.certification_status`. 🔴

### `address_requests` — liens de localisation envoyés au destinataire (0 ligne ; ✅ migration `2026-11-10_lien_adresse_correction.sql` appliquée le 2026-11-13)
Quand un client commande pour quelqu'un d'autre (ou n'est pas sur place), il envoie un **lien** au destinataire. Celui-ci l'ouvre chez lui, **sans compte**, et repère son bâtiment ; l'adresse est créée dans `declarations` **au compte du demandeur**, avec le libellé « Autre ». Colonnes : `token` (secret du lien), `requester_id` (le client qui a créé le lien), `label` (le nom donné : « Maman »), `declaration_id` (l'adresse créée, vide tant que le lien n'a pas servi ; pas de clé étrangère vers la table partagée), `created_at`, `expires_at` (72 heures), `fulfilled_at`. Un lien ne sert **qu'une fois**. Le demandeur lit ses propres lignes ; toute écriture passe par `fn_address_request_create`, `fn_address_request_info` (état du lien, lisible sans compte) et `fn_address_request_fulfil` (enregistrement par le destinataire, sur place seulement).
**Voir les liens en attente** : `select label, created_at, expires_at from address_requests where fulfilled_at is null and expires_at > now();`

---

## 9. Tables inutilisées (à supprimer) et éléments à ne pas toucher

### 9.1 Tables que plus aucune application n'utilise (supprimables)

Vérifié le 2026-10-16 : aucune ligne de code des trois dépôts ne les lit ni ne les écrit, et aucune fonction ni vue n'en dépend. Elles datent des premiers prototypes.

| Table | Lignes | Pourquoi inutile |
|---|---|---|
| `admin_pays`, `admin_capitals`, `admin_points`, `admin_lines`, `populated_places` | 0 | couches de carte prévues, jamais chargées ni lues (seul un script de HailandMap les crée) |
| `concessions` | 0 | prototype remplacé par `buildings` (`has_courtyard`, `parent_building_id`) ; aucun code ne l'utilise |
| `deliveries` | 1 (fictive) | ancien modèle de livraison, **remplacé par `parcels`** ; plus lu par personne |
| `facades` | 1 (fictive) | photos de façades prévues, jamais exploitées |

**Comment les supprimer sans risque** : le script `supabase/maintenance/2026-10-16_menage_tables_inutilisees.sql` (dépôt HailandX_Scorpion) **copie d'abord** ces tables dans le schéma `sauvegarde_menage_20261016`, puis les supprime, en une seule opération. **À exécuter par le fondateur** dans l'éditeur SQL de Supabase (le connecteur de Claude expire sur les suppressions). Les tables supprimées disparaîtront de ce document à la révision suivante.

⚠️ Le script `scripts/update_supabase_setup.js` de HailandMap **recrée** `admin_*` et `populated_places` s'il est relancé : ne le relancez pas, ou retirez-en ces parties.

### 9.2 Tables facultatives à garder pour l'instant
- `batiments_3d` + les 3 vues `vue_communes_statistiques_3d`, `vue_quartiers_statistiques_3d`, `vue_prefectures_statistiques` : HailandMap sait les lire « si présentes ». Aucune donnée réelle (4 lignes de démonstration). À supprimer ensemble le jour où vous décidez que la 3D se fera autrement (dites-le-moi).
- `profiles` (voir §2) : encore lue par HailandMap et NavigationX.

### 9.3 À ne jamais toucher
- **`spatial_ref_sys`**, `geography_columns`, `geometry_columns` : tables/vues **système de PostGIS** (cartographie). Elles doivent rester.
- Schémas `auth`, `storage`, `realtime`, `vault`, `supabase_migrations`, `graphql*`, `extensions` : gérés par Supabase.
- Schéma **`private`** : fonctions internes (journal, lecture des réglages, QR signés). À ne pas modifier.
- Schémas **`sauvegarde_20261022`** et **`sauvegarde_20261016`** : copies faites avant les deux remises à zéro des comptes (annulation possible). À supprimer seulement quand vous êtes sûr de ne plus en avoir besoin : `drop schema sauvegarde_20261022 cascade;`.

### 9.4 Stockage de fichiers (Storage)
| Bucket | Public ? | Contenu |
|---|---|---|
| `hx-media` | oui | logos, bannières et photos de produits (images réduites avant envoi) |
| `hx-preuves` | **non** | photos de preuve de retrait et de remise des colis (visibles seulement du livreur, de la boutique, de l'acheteur concernés et de l'équipe) |
Les fichiers ne sont **pas** supprimés avec les lignes : après une remise à zéro, videz-les à la main (Storage → bucket → tout sélectionner → Delete).

---

## 10. Les fonctions de la base (`fn_…`), par usage

Ce sont les « boutons » que les applications appuient. Vous n'avez pas à les appeler, mais elles expliquent **où est la logique**. Toutes vérifient les droits de l'appelant.

| Famille | Fonctions |
|---|---|
| **Droits** | `is_admin`, `is_agent`, `fn_is_fondateur`, `fn_console_role`, `fn_is_shop_member`, `fn_is_shop_owner` (propriétaire de la boutique), `fn_is_order_buyer`, `fn_is_order_party` |
| **Compte** | `fn_compte_resume` (« Déjà sur ce compte »), `fn_passage_creer` / `fn_passage_consommer` (passage entre applications), `fn_account_delete_check` + `fn_delete_my_account` (suppression de compte) |
| **Adresses / codes** | `fn_resolve_admin_address` (quartier d'un point), `fn_resolve_hailand_code`, `fn_declaration_level`, `fn_find_certified_building`, `fn_admin_ordinal`, `fn_get_building_navigation_entry` |
| **Cadastre (agents)** | `fn_building_propose_change`, `fn_building_decide_revision`, `fn_apply_revision_changes`, `fn_sync_building_units`, `fn_agent_link_declaration`, `fn_agent_refuse_request`, `fn_check_new_contour`, `fn_fix_all_building_centroids` |
| **Boutique** | `fn_shop_clients` (clients pseudonymes de la boutique), `fn_shop_members`, `fn_shop_member_add`, `fn_shop_member_remove` (équipe), `fn_ask_question`, `fn_answer_question`, `fn_shop_questions`, `fn_moderate_question` (questions-réponses), `fn_bought_together` (« souvent achetés ensemble » : seulement des nombres, à partir de 2 commandes), `fn_product_update_details` (compléter la fiche d'un produit : son créateur ou l'équipe), `fn_shop_open`, `fn_shop_sales`, `fn_shop_sources`, `fn_shops_nearby`, `fn_follow_shop`, `fn_shop_followers`, `fn_toggle_favorite`, `fn_open_share_link`, `fn_resolve_share_link`, `fn_refresh_shop_score` |
| **Commande** | `fn_place_order` (avec code promo facultatif), `fn_promo_check` (réduction d'un code avant de commander), `fn_seller_parcel` (fiche d'un colis pour le vendeur : client pseudonyme, sans téléphone ni adresse exacte), `fn_pay_start`, `fn_payment_confirm`, `fn_parcel_ready`, `fn_parcel_cancel`, `fn_parcel_tracking`, `fn_my_handover_code`, `fn_parcel_qr` |
| **Livraison (Flotte)** | `fn_missions_carte` (points exacts des bâtiments et contours, depuis le 2026-10-21), `fn_declaration_point`, `fn_declaration_outline`, `fn_console_courier_cash_limit` (Console), `fn_missions_proches`, `fn_mission_detail`, `fn_mission_info`, `fn_courier_accept`, `fn_courier_release`, `fn_courier_ping`, `fn_parcel_pickup`, `fn_parcel_handover`, `fn_parcel_handover_proof`, `fn_flotte_rejoindre` |
| **Avis et litiges** | `fn_submit_review`, `fn_report_review`, `fn_moderate_review`, `fn_open_dispute`, `fn_dispute_post`, `fn_resolve_dispute` |
| **Console (équipe)** | `fn_console_overview`, `fn_console_a_traiter`, `fn_console_prendre`, `fn_console_lacher`, `fn_console_colis_direct`, `fn_console_colis_fiche`, `fn_console_sante`, `fn_console_cloturer`, `fn_console_notes`, `fn_console_note_ajouter`, `fn_console_certifications`, `fn_console_certification_decide`, `fn_request_priority_certification`, `fn_console_courier_add`, `fn_console_team`, `fn_console_team_set`, `fn_console_setting_update`, `fn_console_journal`, `fn_courier_cash_settle`, `fn_shop_payout`, `fn_refunds_due`, `fn_refund_paid` |
| **Automatiques (déclencheurs)** | `notify_*` (notifications), `shop_score_after_*`, `parcel_money_after` (grand livre), `trg_fn_*` (codes, centroïdes, rattachement des adresses), `offers_require_open_shop`, `couriers_guard_before`, `shops_guard_before` |

---

## 11. Recettes : modifications courantes

À exécuter dans Supabase → *SQL Editor* (**une seule instruction à la fois**), après avoir lu l'avertissement. En cas de doute, demandez-moi.

**1. Retrouver un compte par son numéro**
`select id, phone, raw_user_meta_data->>'full_name' as nom from auth.users where phone = '224622112233';`

**2. Voir l'équipe**
`select a.full_name, a.role, a.console_role, a.active, u.phone from agents a join auth.users u on u.id = a.id order by a.created_at;`

**3. Ajouter un membre de l'équipe** — le plus simple : **Console → Comptes et équipe** (par numéro). En SQL, la personne doit déjà avoir un compte : `insert into agents (id, full_name, role) values ('<id du compte>', 'Prénom Nom', 'admin');` puis, pour la Console : `update agents set console_role = 'operateur' where id = '<id>';`

**4. Couper l'accès d'un membre** : `update agents set active = false where id = '<id>';` (réversible : `true`).

**5. Ajouter une catégorie** : `insert into categories (id, name, position) values ('bijoux', 'Bijoux', 11);` — `id` en minuscules sans espace ; `position` = ordre d'affichage.

**6. Masquer une catégorie** : `update categories set active = false where id = 'bijoux';`

**7. Corriger le nom d'un quartier** : `update quartiers set nom = 'Nouveau nom' where id = '<id du quartier>';` — jamais l'`id` ni le `code`.

**8. Ajouter un quartier** : les `id`, `code` et `commune_id` doivent suivre les conventions existantes (regardez une ligne voisine : `select * from quartiers where commune_id = '…' limit 3;`). Après l'ajout, les codes Hailand de ce quartier se créeront tout seuls (numéro d'ordre attribué à la première adresse). Demandez-moi si vous hésitez : le contour (`geom`) est nécessaire pour que les adresses y soient reconnues.

**9. Relever le plafond d'espèces d'un livreur** : de préférence dans Hailand Console (Livreurs → Plafond d'espèces) ; sinon `update couriers set cash_limit_gnf = 800000 where user_id = '<id>';`. Une mission payable à la livraison n'est acceptée que si espèces en main + montant à encaisser ≤ plafond (500 000 GNF par défaut).

**10. Changer la commission, la part du livreur ou le mode de paiement** : **Console → Paramètres** (fondateur). Pas en SQL.

**11. Suspendre ou réactiver une boutique ou un livreur** : **Console** (Boutiques / Livreurs). Pas en SQL (le journal ne serait pas tenu).

**12. Voir les colis en attente depuis plus de 45 minutes** : `select id, status, created_at from parcels where status in ('attente_vendeur','prepare','mission_proposee') and created_at < now() - interval '45 minutes' order by created_at;`

**13. Voir ce que l'équipe a fait récemment** : `select created_at, action, target_type, detail, motif from console_journal order by created_at desc limit 30;`

**14. Compter ce qui existe (état de la base)** :
`select (select count(*) from auth.users) comptes, (select count(*) from declarations) adresses, (select count(*) from shops) boutiques, (select count(*) from orders) commandes, (select count(*) from couriers) livreurs;`

**15. Nettoyer les codes de passage expirés** : `delete from account_passages where expire_le < now() - interval '1 day';`

**16. Repartir de zéro après des essais** : ne le faites pas à la main : utilisez le script de remise à zéro des comptes (`supabase/maintenance/…reinitialisation_comptes…`, sauvegarde faite avant) — demandez-moi de le préparer.

**Ce qu'il ne faut jamais faire à la main** : modifier un montant (`orders`, `parcels`, `payments`, `ledger_entries`) ; changer un `hailand_code` ; effacer des lignes de `console_journal` ou `building_revisions` ; supprimer un utilisateur dans `auth.users` ; désactiver la sécurité par ligne (RLS) d'une table.

---

## 12. Garder ce document à jour (règle de travail)

À **chaque** migration qui crée, renomme ou supprime une table (dossier `supabase/migrations/` de HailandX_Scorpion, `migrations/` de Lynx et de HailandMap_EMC), **dans le même commit** :
1. ajouter ou mettre à jour la section de la table dans ce fichier (titre `### \`nom_de_la_table\``), avec : à quoi elle sert, qui l'écrit et la lit, colonnes importantes, valeurs autorisées, pastille « Modifier à la main ? » ;
2. augmenter la **révision** en tête ;
3. recopier le fichier dans les deux autres dépôts.

**Contrôles automatiques** : dans HailandX_Scorpion, le test `supabase/tests/schema-doc.test.ts` (lancé par `npm test`) **échoue** si une migration crée une table absente de ce fichier ; dans Lynx et HailandMap_EMC, `npm run check:docs` fait la même vérification.

| Date | Révision | Changement |
|---|---|---|
| 2026-10-16 | 1 | Création : toutes les tables utilisées, tables inutilisées, recettes, fonctions. |
| 2026-10-21 | 2 | Flotte : points exacts des bâtiments et contours (`fn_missions_carte`, `fn_mission_detail`), plafond d'espèces réglable dans la Console. |
| 2026-10-22 | 3 | Fiche produit détaillée : forme de `catalog_products.attributes`, limites de taille (`description`, `attributes`, `offers.description`), `fn_product_update_details` (migration `2026-10-26_hailandx_fiche_produit.sql`). |
| 2026-10-22 | 4 | Migration `2026-10-26_hailandx_fiche_produit.sql` appliquée en production. |
| 2026-10-22 | 5 | Table `product_questions` (questions-réponses) et fonctions associées, `fn_bought_together` (migration `2026-10-27_hailandx_questions_achats.sql`). |
| 2026-10-22 | 6 | Migration `2026-10-27_hailandx_questions_achats.sql` appliquée en production. |
| 2026-10-23 | 7 | HailandX Vendeur « niveau Shopify » : tables `promo_codes` et `promo_uses`, colonnes `offers.compare_at_gnf` (prix barré) et `parcels.discount_gnf` / `promo_code` / `cancel_reason` / `cancelled_by`, fonctions `fn_seller_parcel`, `fn_promo_check`, `fn_place_order` (code promo) et `fn_parcel_cancel` (motif obligatoire pour le vendeur) — migration `2026-10-28_hailandx_vendeur_commandes_marketing.sql`. |
| 2026-10-23 | 8 | Migration `2026-10-28_hailandx_vendeur_commandes_marketing.sql` appliquée en production (colonnes par Claude, le reste par le fondateur dans l'éditeur SQL) ; vérifiée. |
| 2026-10-23 | 9 | Boutique en ligne (`shops.hours`, `vacation_until`, `vacation_note`, `policy` ; `offers.featured`), clients (`fn_shop_clients`), équipe (`fn_is_shop_owner`, `fn_shop_members`, `fn_shop_member_add`, `fn_shop_member_remove`) ; seuls les propriétaires modifient la boutique et voient l'argent ; `fn_place_order` refuse pendant les congés — migration `2026-10-29_hailandx_vendeur_boutique_clients_equipe.sql`. |
| 2026-10-23 | 10 | Migration `2026-10-29_hailandx_vendeur_boutique_clients_equipe.sql` appliquée en production (colonnes par Claude, le reste par le fondateur dans l'éditeur SQL) ; vérifiée. |
| 2026-10-24 | 11 | Corrections de la simulation (`2026-10-30_hailandx_corrections_simulation.sql`) : colonne `disputes.refund_gnf` ; compte `courier_cash` et nouveaux types d'écritures dans `ledger_entries` ; `couriers.cash_limit_gnf` par défaut 15 000 000 ; fonctions `fn_delivery_quote`, `fn_parcel_cancel(…, p_restock)`, `fn_resolve_dispute(…, p_refund_gnf)`, `fn_shop_sales` (+ `delivered_gnf`). |
| 2026-10-24 | 12 | Migration `2026-10-30_hailandx_corrections_simulation.sql` appliquée en production (partie 1 par Claude, le reste par le fondateur dans l'éditeur SQL) ; vérifiée. Ancienne fonction gardée sans droits : `fn_parcel_cancel_ancienne` (à supprimer plus tard). |
| 2026-10-24 | 13 | HailandPay (`2026-10-31_hailandpay.sql`, à appliquer) : tables `wallets` et `wallet_movements` ; `orders.payment_method` et `payments.provider` acceptent `hailandpay` ; compte `wallet` au grand livre ; fonctions `fn_wallet_me`, `fn_wallet_topup`, `fn_wallet_lookup`, `fn_wallet_transfer`, `fn_wallet_withdraw`, `fn_shop_wallet_to_owner`, `fn_wallet_admin_adjust`, `fn_hailandpay_overview`. |
| 2026-10-25 | 14 | Chap Chap Pay (`2026-11-02_chapchappay.sql`, à appliquer) : `payments.provider` accepte `chapchappay` ; nouvelles colonnes `operation_id`, `checkout_url`, `provider_status`, `provider_method`, `provider_test`, `updated_at` ; réglage `payment_mode` : `simulation`, `chapchappay_test`, `chapchappay` ; fonctions `fn_pay_attach`, `fn_pay_provider_status` (serveur seulement), `fn_pay_start` et `fn_payment_confirm` mises à jour. |
| 2026-10-25 | 15 | Annulation automatique des commandes en ligne impayées après 72 h (`2026-11-03_annulation_impayes.sql`, à appliquer) : extension `pg_cron` activée, tâche horaire `hailandx-commandes-impayees`, déclencheur `orders_refund_if_cancelled` (paiement tardif → à rembourser), écriture `remboursement_tardif` au grand livre. |
| 2026-11-12 | 22 | `declarations.located_by` et `declarations.gate_photo_path` (`2026-11-09_adresse_designee.sql`, à appliquer) ; `fn_mission_detail` renvoie `photo` et `located_by` ; délai de réclamation 48 h (`2026-11-08`, appliquée). |
| 2026-11-13 | 23 | `2026-11-09_adresse_designee.sql` **appliquée en production** (accord du fondateur) : `declarations.located_by`, `declarations.gate_photo_path` existent. Frais de livraison remis dans `settings` (4 500 / 1 500 / 6 000). |
| 2026-11-13 | 24 | Nouvelle table `address_requests` (liens de localisation) et colonnes `parcels.dropoff_fix_lat`, `dropoff_fix_lng`, `dropoff_fix_at` (`2026-11-10_lien_adresse_correction.sql`, à appliquer) ; `fn_parcel_handover` contrôle la distance sur le point corrigé ; `fn_mission_detail` renvoie `fixed`. Rappel : `declarations.declared_label` n'admet que `Domicile`, `Travail`, `Autre`. |
| 2026-11-13 | 25 | `2026-11-10_lien_adresse_correction.sql` **appliquée en production** (accord du fondateur) : table `address_requests`, colonnes `parcels.dropoff_fix_*`, fonctions de lien et de correction ; vérifiée par un essai annulé (adresse créée au compte du demandeur, code Hailand attribué). |
| 2026-11-14 | 26 | `declarations.temporary_until` (adresse temporaire, `2026-11-11_adresse_temporaire.sql`, à appliquer). |
| 2026-11-14 | 27 | `2026-11-11_adresse_temporaire.sql` **appliquée en production** (accord du fondateur) : `declarations.temporary_until` existe, vide pour les 5 adresses existantes. |
| 2026-11-14 | 28 | 21 catégories ajoutées ; `shops.category_ids` (plusieurs catégories par boutique) et déclencheur `shops_categories` (`2026-11-12_categories_multiples.sql`, à appliquer). |
| 2026-11-15 | 29 | `2026-11-12_categories_multiples.sql` **appliquée en production** (accord du fondateur) : 31 catégories, `shops.category_ids` rempli pour les 4 boutiques existantes, déclencheur `shops_categories` en place. |
| 2026-11-18 | 30 | `payout_requests` (demandes de retrait des vendeurs, minimum 10 000 GNF) et fonctions `fn_my_balance`, `fn_withdraw_request`, `fn_withdraw_cancel`, `fn_withdraw_requests`, `fn_withdraw_done`, `fn_withdraw_refuse` (`2026-11-18_retraits.sql`). |
| 2026-11-20 | 31 | `2026-11-18_retraits.sql` **appliquée en production** (accord du fondateur) : `payout_requests` existe (0 ligne), 6 fonctions de retrait créées. |
| 2026-11-22 | 32 | `2026-11-22_creneau_zone_livraison.sql` (⏳ à appliquer avec l'accord du fondateur) : `orders.delivery_date`, 5 réglages `livraison_*` (jours, créneau 14 h–18 h, heure limite 13 h, communes servies : Ratoma), fonction `fn_delivery_window` ; `fn_place_order` refuse une adresse hors zone et enregistre le jour promis. |
| 2026-11-26 | 33 | `2026-11-22_creneau_zone_livraison.sql` **appliquée en production** (accord du fondateur) : `orders.delivery_date` et les 5 réglages `livraison_*` existent ; `fn_delivery_window` créée ; `fn_place_order` refuse une adresse hors de Ratoma. |
| 2026-11-30 | 34 | `2026-11-30_contact_sur_place.sql` (⏳ à appliquer avec l'accord du fondateur) : `declarations.contact_phone` (numéro d'une personne sur place, adresse montrée à distance, HailandX §69) ; `fn_mission_detail` le donne au livreur. Aucune suppression. |
| 2026-12-01 | 35 | `2026-11-30_contact_sur_place.sql` **appliquée en production** (accord du fondateur). `2026-12-01_appel_confirmation.sql` (⏳ à appliquer) : colonnes d'appel de confirmation sur `orders`, réglage `confirmation_appel`, fonctions de la Console (HailandX §70). Aucune suppression. |
| 2026-12-01 | 36 | `2026-12-01_appel_confirmation.sql` **appliquée en production** (accord du fondateur). |
| 2026-12-02 | 37 | `2026-12-02_sms_suivi.sql` (⏳ à appliquer) : nouvelle table `sms_outbox` (SMS de livraison), `fn_courier_ping` met en file le SMS « livreur à 10 min », `fn_console_order_confirm` celui du vendeur, fonctions du serveur d'envoi (HailandX §72). Aucune suppression. |
| 2026-12-02 | 38 | `2026-12-02_sms_suivi.sql` ✅ appliquée en production (fonctions vérifiées identiques au dépôt) ; une erreur de mise en file d'un SMS est ignorée (avertissement) au lieu de bloquer l'action. |
| 2026-12-03 | 39 | `2026-12-03_incidents_livraison.sql` (⏳ à appliquer) : colonnes d'incident sur `parcels` (`absent_started_at`, `incident_kind`, `incident_note`, `incident_photo`, `incident_at`), réglage `absent_attente_min`, sorte de SMS `attente` (HailandX §73). Aucune suppression. |
| 2026-12-03 | 40 | `2026-12-03_incidents_livraison.sql` ✅ appliquée en production (fonctions vérifiées identiques au dépôt). Lot G (HailandX §74) : aucune table ni colonne ; les caractéristiques des produits (`catalog_products.attributes`) suivent maintenant une fiche par catégorie, avec des champs obligatoires vérifiés par l'application Vendeur. |
| 2026-12-04 | 41 | `2026-12-04_sms_remise.sql` (⏳ à appliquer) : `sms_outbox` accepte le statut `remis` et gagne `delivered_at` ; fonction `fn_sms_delivery` (serveur seulement) pour les confirmations de la passerelle Android (HailandX §75). Aucune suppression. |
| 2026-12-04 | 42 | `2026-12-04_sms_remise.sql` ✅ appliquée en production (fonction vérifiée identique au dépôt, réservée au serveur). |
| 2026-12-05 | 43 | `2026-12-05_sms_console.sql` (⏳ à appliquer) : `sms_outbox.kind` accepte `commande` et `annule` ; déclencheur `delivery_events_sms` (commande en espèces) ; fonction `fn_console_sms_retry` (équipe) (HailandX §76). Aucune suppression. |
| 2026-12-06 | 44 | `2026-12-05_sms_console.sql` ✅ appliquée (fonctions identiques au dépôt). `2026-12-06_alertes_equipe.sql` (⏳ à appliquer) : nouvelle table `team_alert_phones` ; `sms_outbox` gagne `audience`, `dedupe_key`, de nouvelles sortes, `parcel_id`/`order_id` facultatifs ; 3 réglages ; table interne `private.sms_veille` ; extension `pg_net` ; 3 tâches planifiées (chaque minute, toutes les 5 min, 20 h 03) (HailandX §77). Aucune suppression. |
| 2026-12-06 | 45 | `2026-12-06_alertes_equipe.sql` ✅ appliquée en production (15 fonctions identiques au dépôt ; tâches `hailandx-sms-minute`, `hailandx-sms-veille`, `hailandx-sms-bilan` ; `pg_net` 0.20.4 activée). |
| 2026-12-08 | 46 | `declarations.located_by` accepte `appel` ; fonctions `fn_point_appel` (crée ou réutilise ce point au moment de commander) et `fn_delivery_quote_at` (frais depuis un point) — `2026-12-08_guidage_appel.sql`, ⏳ à appliquer (HAILANDX §82). |
| 2026-12-01 | 47 | `2026-12-08_guidage_appel.sql` **appliquée en production** (accord du fondateur) : `located_by = 'appel'`, `fn_point_appel`, `fn_delivery_quote_at` existent. |
| 2026-12-01 | 48 | Nouvelle table `field_surveys` (relevés des livreurs) et fonction `fn_releve_emplacement` — `2026-12-09_releve_livreur.sql`, ⏳ à appliquer (HailandX §83, lot 2). |
| 2026-12-01 | 49 | `2026-12-09_releve_livreur.sql` **appliquée en production** (accord du fondateur) : `field_surveys` et `fn_releve_emplacement` existent. |
| 2026-12-01 | 50 | `field_surveys.address_id` ; fonctions `fn_releves`, `fn_releve_accepter`, `fn_releve_refuser` ; `fn_proof_readable` lisible aussi par les agents pour les photos de façade — `2026-12-10_releve_decision.sql`, ⏳ à appliquer (HailandX §84). |
| 2026-12-01 | 51 | `2026-12-10_releve_decision.sql` **appliquée en production** (accord du fondateur) : `field_surveys.address_id`, `fn_releves`, `fn_releve_accepter`, `fn_releve_refuser`, `fn_proof_readable` élargie. |
| 2026-12-01 | 52 | Fonction de lecture `fn_mes_adresses` (adresses du compte avec quartier, niveau, position et façade du relevé approuvé) — `2026-12-11_mes_adresses.sql` (HailandX §85). Aucune table ni colonne modifiée. |
| 2026-12-01 | 53 | `2026-12-11_mes_adresses.sql` **appliquée en production** (accord du fondateur) : `fn_mes_adresses` existe. |
| 2026-12-01 | 54 | `2026-12-12_sms_adresse.sql` (⏳ à appliquer) : `sms_outbox.kind` accepte `adresse` ; `fn_releve_accepter` met en file le SMS « adresse enregistrée » au client (HailandX §86). Aucune suppression. |
| 2026-12-01 | 55 | `2026-12-12_sms_adresse.sql` **appliquée en production** (accord du fondateur) : `sms_outbox.kind` accepte `adresse`. |
| 2026-12-02 | 56 | `2026-12-13_sms_adresse_quartier.sql` **appliquée en production** (accord du fondateur) : `fn_releve_accepter` écrit le quartier dans la notification et le SMS « adresse enregistrée » (plus le nom Domicile / Travail, qui reste dans `field_surveys.label` et `declarations.declared_label`) (HailandX §89). Aucune donnée modifiée. |
| 2026-12-02 | 57 | `2026-12-14_sms_verifier.sql` **appliquée en production** (accord du fondateur) : le SMS `en_route` de `sms_outbox` dit « à donner au livreur après avoir vérifié le produit » (`private.sms_enqueue`) (HailandX §91). Aucune donnée modifiée. |
| 2026-12-02 | 58 | `2026-12-15_garanties.sql` **appliquée en production** (par le fondateur, dans l'éditeur SQL ; vérifiée) : garantie sur `categories`, `catalog_products`, `order_items` ; réglage `garantie_heures_defaut` ; `disputes.order_item_id` et `photos`, nouveaux motifs ; `fn_open_dispute` remplacée (article, photos, garantie) ; l'acheteur peut déposer ses photos de litige (`fn_proof_writable`) ; garanties de départ des catégories (HailandX §93). Aucune suppression de données. |
| 2026-12-03 | 59 | `2026-12-16_code_secret.sql` (⏳ à appliquer) : table `codes_secrets` (code secret chiffré des vendeurs et livreurs), fonctions `fn_connexion_fondateur`, `fn_code_secret_etat`, `fn_code_secret_definir`, `fn_code_secret_verifier`, déclencheurs sur `payout_requests` et `payout_methods` (HailandX §94). Aucune donnée modifiée. |
| 2026-12-03 | 60 | `2026-12-16_code_secret.sql` **appliquée en production** (accord du fondateur) : `codes_secrets` protégée (personne ne la lit), 6 fonctions et 2 déclencheurs en place, les 4 fondateurs ayant un numéro sont reconnus. |
| 2026-12-03 | 61 | `2026-12-17_nouvelle_connexion.sql` **appliquée en production** (accord du fondateur) : table `appareils_connus`, `fn_connexion_appareil`, sorte de SMS `connexion` (SMS « Nouvelle connexion » aux vendeurs, livreurs, équipe ; Journal des connexions de l'équipe) (HailandX §94). Aucune donnée modifiée. |
| 2026-12-03 | 62 | `2026-12-18_anti_fraude.sql` (⏳ à appliquer, accord du fondateur requis) : tables `retours` et `clients_especes`, statut de litige `retour`, réglages `especes_*` et `retour_frais_gnf`, fonctions des retours, de l'historique du client et du paiement à la livraison, déclencheur `orders_verifier_especes` ; `fn_resolve_dispute` et `fn_proof_writable` reprises (HailandX §95). Aucune donnée modifiée. |
| 2026-12-03 | 63 | `2026-12-18_anti_fraude.sql` **appliquée en production** (accord du fondateur) : `retours` et `clients_especes` protégées, 15 fonctions et le déclencheur `orders_verifier_especes` en place, 5 réglages ajoutés ; fonctions identiques au dépôt. |
| 2026-12-06 | 64 | `2026-12-20_reversements_livreur.sql` **appliquée en production** (accord du fondateur) : la règle de lecture `ledger_entries` laisse le livreur lire ses lignes `courier_cash` (HailandX §103.22). `2026-12-21_sms_nouvelle_mission.sql` (⏳ à appliquer, accord du fondateur requis) : sorte de SMS `mission`, 3 réglages `sms_mission_*`, déclencheur `parcels_sms_mission` (HailandX §103.23). Aucune donnée modifiée. |
| 2026-12-06 | 65 | `2026-12-21_sms_nouvelle_mission.sql` **appliquée en production** (accord du fondateur) : sorte de SMS `mission`, réglages `sms_mission_actif` = 1, `sms_mission_rayon_km` = 20, `sms_mission_pause_min` = 10, déclencheur `parcels_sms_mission` en place (HailandX §103.23). |
| 2026-12-07 | 66 | `2026-12-22_chiffres_justes.sql` **appliquée en production** (accord du fondateur pour toutes les migrations du plan §104) : `ledger_entries` — sortes `marge_livraison`, `frais_paiement`, `frais_paiement_ajustement` ; index `ledger_once` étendu ; `parcel_money_after` sépare commission et marge de livraison ; déclencheur `payments_frais` sur `payments` ; fonctions `fn_console_chiffres`, `fn_console_soldes`. Aucune donnée modifiée (grand livre vide depuis le nettoyage du 2026-12-07). |
| 2026-12-07 | 67 | `2026-12-23_trajets_dernier_km.sql` (accord du fondateur pour toutes les migrations du plan §104) : nouvelles tables `trajets_points` (trajets des livreurs en service, lot T1) et `chemins_dernier_km` (dernier kilomètre, lot DK1), fonctions `fn_trajet_points`, `fn_dernier_km`, `private.distance_m`. Gardées pour toujours. |
| 2026-12-07 | 68 | `2026-12-24_comptabilite.sql` **appliquée en production** (accord du fondateur pour toutes les migrations du plan §104) : colonne `agents.finance` (fondateur et associé), tables `comptes_tresorerie`, `mouvements_tresorerie`, `depenses`, `rapprochements`, 11 fonctions (`fn_is_finance`, `fn_tresorerie_*`, `fn_depense_*`, `fn_rapprochement_*`, `fn_console_tresorerie`). |
| 2026-12-07 | 69 | `2026-12-25_produit_en_une_operation.sql` **appliquée en production** (accord du fondateur) : fonctions `fn_produit_publier` et `fn_produit_modifier` (HailandX Vendeur publie ou modifie un produit — `catalog_products`, `offers`, `offer_variants` — en une seule opération, avec les droits du vendeur). Aucune table ni colonne changée. |
| 2026-12-07 | 70 | `2026-12-26_vendeur_prevenu.sql` **appliquée en production** (accord du fondateur) : le déclencheur `notify_parcel_events` ajoute deux notifications à la boutique (livreur qui arrive, colis retiré). Aucune table ni colonne changée. |
| 2026-12-07 | 71 | `2026-12-27_direction.sql` **appliquée en production** (accord du fondateur) : fonctions de lecture `fn_console_direction` (les 5 questions et les indicateurs d'une période) et `fn_console_detail` (opérations derrière un chiffre), équipe seulement. Aucune table changée. |
| 2026-12-07 | 72 | `2026-12-28_poles.sql` **appliquée en production** (accord du fondateur) : fonctions de lecture `fn_console_commerce`, `fn_console_logistique`, `fn_console_croissance` (pôles de la Console), équipe seulement. Aucune table changée. |
| 2026-12-07 | 73 | `2026-12-29_controle.sql` **appliquée en production** (accord du fondateur) : nouvelle table `versements_a_approuver` (versement préparé par l'équipe, approuvé par le rôle finance), fonctions `fn_versement_preparer`, `fn_versement_decider`, `fn_versement_annuler`, `fn_versements_liste`, `fn_console_controle`. ⏳ `2026-12-30_versement_direct_ferme.sql` (retire l'appel direct à `fn_payout_record`) **à appliquer après la mise en ligne de la Console**. |
| 2026-12-07 | 74 | `2026-12-31_dossier.sql` **appliquée en production** (accord du fondateur) : fonctions de lecture `fn_console_dossier` (dossier complet d'un client, vendeur ou livreur ; chaque ouverture notée au journal `console_journal`, action `dossier_consulte`) et `fn_console_acteurs` (recherche par numéro, nom ou boutique), équipe seulement. `versements_a_approuver.payout_id` sans clé étrangère (la remise à zéro peut vider `payouts`). Aucune table ajoutée. |
| 2026-12-08 | 75 | `2027-01-01_carte_trajets.sql` **appliquée en production** (accord du fondateur) : fonctions de lecture `fn_console_carte` (livreurs, colis en cours, boutiques), `fn_console_carte_domiciles` (domiciles des clients ; chaque affichage noté au journal, action `domiciles_consultes`), `fn_console_trajet` (trajet d'un livreur sur un jour, lu dans `trajets_points`, et ses missions ; noté au journal, action `trajet_consulte`), équipe seulement. Aucune table changée. |
| 2026-12-08 | 76 | `2027-01-02_chemins_decision.sql` **appliquée en production** (accord du fondateur) : `chemins_dernier_km` — colonnes `points_certifies`, `longueur_certifiee_m`, index des chemins certifiés ; fonctions `fn_chemins` (liste HailandMap), `fn_chemin_decider` (certifier, rejeter, bord de route), `fn_chemin_porte` (chemin certifié jusqu'à la porte pour le livreur et le client du colis). |
| 2026-12-08 | 77 | `2027-01-03_securite_truncate.sql` **appliquée en production** (accord du fondateur) : **sécurité** — plus aucun visiteur ni compte connecté ne peut vider une table (`TRUNCATE`, qui ignore les règles d'accès : 29 tables étaient exposées, dont `buildings`, `declarations`, `agents`, `payouts`), ni poser `TRIGGER` / `REFERENCES` ; vaut aussi pour les tables créées ensuite. Seule exception : `spatial_ref_sys` (PostGIS, gérée par Supabase). Aucune table ni colonne changée. |
| 2026-12-08 | 78 | `2027-01-04_retrait_approbation.sql` **appliquée en production** (accord du fondateur) : `payout_requests` — colonnes `prepare_par`, `prepare_le`, `prepare_ref`, `meme_personne` ; fonctions `fn_withdraw_preparer`, `fn_withdraw_approuver` (rôle finance), `fn_withdraw_preparation_retirer` ; `fn_withdraw_requests` rend l'état de la préparation ; `fn_console_controle` compte aussi les retraits. ⏳ `2026-12-30_versement_direct_ferme.sql` ferme aussi `fn_withdraw_done` (après la mise en ligne de la Console). |
| 2026-12-08 | 79 | `2026-12-30_versement_direct_ferme.sql` **appliquée en production** après la fusion de HailandX_Scorpion#144 et la mise en ligne de la Console : `fn_payout_record` et `fn_withdraw_done` ne sont plus appelables par les applications ; un versement ou un retrait passe obligatoirement par la préparation puis l'approbation du rôle finance (`fn_versement_decider`, `fn_withdraw_approuver`). |
| 2026-12-08 | 80 | `2027-01-05_file_a_traiter.sql` **appliquée en production** (accord du fondateur), vérifiée : nouvelle table `prises_en_charge` (« Je m'en occupe ») et fonctions `fn_console_a_traiter`, `fn_console_prendre`, `fn_console_lacher` (file unique « À traiter » de la Console, HailandX §105.2). Aucune donnée existante modifiée. |
| 2026-12-08 | 81 | `2027-01-06_colis_direct.sql` **appliquée en production** (accord du fondateur), vérifiée : fonctions de **lecture** `fn_console_colis_direct` (colis en cours par étape, avec l'heure d'entrée dans l'étape) et `fn_console_colis_fiche` (fiche d'un colis : personnes, adresse, articles, historique `delivery_events`) pour la Console (HailandX §105.3). Aucune table, aucune donnée modifiée. |
| 2026-12-08 | 82 | `2027-01-07_console_partout.sql` **écrite et testée, pas encore appliquée** (en attente de l'accord du fondateur) : table `notes_internes` (notes de l'équipe sur une fiche) ; fonctions `fn_console_note_ajouter`, `fn_console_notes`, `fn_console_sante` (santé du système et anomalies, lecture seule), `fn_console_cloturer` (clôture de journée inscrite au `console_journal`, action `journee_cloturee`) — HailandX §105.6. Aucune donnée existante modifiée. |
| 2026-12-08 | 83 | `2027-01-07_console_partout.sql` **appliquée en production** (accord du fondateur), vérifiée sur la vraie base (note et clôture d'essai annulées) : table `notes_internes`, `fn_console_note_ajouter`, `fn_console_notes`, `fn_console_sante`, `fn_console_cloturer`. Aucune donnée existante modifiée. |
| 2026-12-08 | 84 | `2027-01-08_suivi_temps_reel.sql` **appliquée en production** (accord du fondateur), vérifiée : table `itineraires_live` (sans clé étrangère, effacée par le déclencheur `parcels_itineraire_efface`), `fn_itineraire_publier`, `fn_parcel_suivi`, `fn_suivi_peut_ecouter`, `fn_suivi_peut_diffuser`, règles du canal temps réel privé sur `realtime.messages` (HailandX §106.2). Aucune donnée existante modifiée. |
| 2026-12-09 | 85 | `field_surveys.fiche` (fiche du lieu relevée par le livreur, §108) ; fonctions `fn_releve_lieu` (relevé après la remise), `fn_mission_detail` (+ `lieu` : emplacement vérifié pour le livreur suivant), `fn_releves` (+ `fiche`), `fn_releve_accepter` (étage et porte du client reportés), `fn_proof_writable` / `fn_proof_readable` (photo du portail après la remise ; lisible par le livreur de la mission en cours) — `2027-01-10_lieu_releve.sql`, écrite et testée, ⏳ en attente de l'accord du fondateur. |
| 2026-12-09 | 86 | `2027-01-10_lieu_releve.sql` **appliquée en production** (accord du fondateur), vérifiée : colonne `field_surveys.fiche` et son contrôle, `fn_releve_lieu`, `fn_releves` (+ `fiche`), `fn_mission_detail` (+ `lieu`), `fn_proof_writable` / `fn_proof_readable`, `fn_releve_accepter` ; droits « comptes connectés » seulement. |
| 2026-12-16 | 88 | Nouvelle table `facades_client` (photos de façade des clients, signalements) ; fonctions `fn_facade_client_ajouter`, `fn_facade_client_signaler`, `fn_facade_client_decider`, `fn_facade_client_mission` ; `fn_proof_writable` / `fn_proof_readable` élargies au dossier `<client>/facade/` ; `fn_mes_adresses` renvoie la photo la plus récente (livreur ou client, même en vérification) avec `facade_source`, `facade_statut`, `facade_date` — `2027-01-12_facade_client.sql`, ⏳ à appliquer (HailandX §120). |
| 2026-12-16 | 89 | `2027-01-12_facade_client.sql` **appliquée en production** (accord du fondateur), vérifiée : `facades_client` (sécurité au niveau des lignes, aucun accès direct), 4 fonctions, `fn_proof_writable` / `fn_proof_readable`, `fn_mes_adresses`. |
| 2026-12-16 | 90 | `facades_client` sert aussi aux façades des **boutiques** (vendeur et livreur au retrait) ; fonctions `fn_adresse_boutique`, `fn_facade_boutique_livreur`, `fn_facade_boutique_mission`, `private.facade_boutique` ; `fn_facade_client_signaler`, `fn_proof_writable`, `fn_proof_readable` élargies — `2027-01-14_facade_boutique.sql`, ⏳ à appliquer (HailandX §122). |
| 2026-12-16 | 91 | `2027-01-14_facade_boutique.sql` **appliquée en production** (accord du fondateur), vérifiée : `fn_adresse_boutique`, `fn_facade_boutique_livreur`, `fn_facade_boutique_mission`, `private.facade_boutique`, `fn_facade_client_signaler`, `fn_proof_writable`, `fn_proof_readable`. |
| 2026-12-19 | 92 | `facades_client.note` (motif) ; fonctions `fn_facades_revue`, `fn_facade_signalement_decider`, `private.tel_masque` ; `fn_facade_client_decider` prend un motif (exigé pour rejeter) et prévient l'auteur ; `private.facade_boutique` et `fn_mes_adresses` : un signalement écarté ne cache plus la photo — `2027-01-15_revue_facades.sql`, ⏳ à appliquer (HailandX §123). |
| 2026-12-19 | 93 | `2027-01-15_revue_facades.sql` **appliquée en production** (accord du fondateur), vérifiée : colonne `note`, 4 fonctions publiques réservées aux comptes connectés (aucune pour les visiteurs), 2 fonctions privées, `fn_facades_revue` répond pour un agent. |
