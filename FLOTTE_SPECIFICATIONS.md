# Hailand Flotte — Spécifications de la refonte UX/UI

> **Statut : 💡 proposition à valider par le fondateur, écran par écran. Rien n'est codé.**
> Source : plan adopté le 2026-12-06 (`HAILANDX.md` §103, audit ChatGPT). Ce document le transforme en spécifications : chaque écran,
> chaque composant, chaque état, chaque interaction, avec les données utilisées et ce qu'il faut changer dans le code et la base.
> Rédigé le 2026-12-06 après lecture complète du code actuel de Flotte (`apps/flotte`, branche `main`).
> Légende : ✅ existe déjà · 🔧 à modifier · 🆕 à créer · 🗄️ demande un changement de la base (accord du fondateur requis) · ❓ décision à prendre.

---

## 0. Principes (valables pour tous les écrans)

1. **La carte est un outil, la mission est le travail.** La carte apparaît quand elle aide (aperçu, guidage), jamais comme décor obligatoire.
2. **Une question, une action principale par écran.** L'action principale est le gros bouton citron en bas ; les autres sont discrètes.
3. **Jamais une liste vide pour dire « problème ».** Chaque situation a sa phrase (§9).
4. **Rien ne se perd sur un réseau faible.** Une erreur de chargement garde l'écran précédent et affiche « Connexion perdue · Réessayer ».
5. **Pendant une livraison, rien ne distrait** : barre du bas cachée, seulement la mission.
6. **Lisible dehors, au soleil, d'une main** : fond nuit, textes ≥ 13 px (titres ≥ 18 px), boutons ≥ 48 px de haut, contraste fort.
7. **Mots simples**, phrases courtes, chiffres en grand (gains, distances, espèces).

### 0.1 Identité (inchangée, `packages/ui/src/tokens.css`)
Fond `#0F1424` · cartes `#151A2E` · bordures `#2A3150` · texte `#F3F4F8` · texte secondaire `night-muted` · **citron `#C8F25A`**
(action principale, état positif, itinéraire) · **ambre** (retrait R, avertissements doux) · rouge doux `#FFB4A8` / fond `#3A1A1A`
(vrais problèmes seulement) · titres et chiffres **Sora**, textes **Manrope**.

### 0.2 Composants communs 🆕 (dans `apps/flotte/src/components/`)
| Composant | Rôle | Remplace |
|---|---|---|
| `BarreBas` | 5 onglets : Activité · Missions · Gains · Retours · Aide ; pastille de nombre sur Missions et Retours ; cachée en mode mission | le menu latéral `Menu` (Frame.tsx) |
| `EnTete` | titre de la page + bouton compte (initiale du prénom) à droite | `Head` / `TOP_BAR` |
| `BandeauEtat` | une ligne en haut de l'écran : position (activée / recherche / refusée / imprécise), réseau (en ligne / hors ligne), « dernière mise à jour il y a X s » | `geoError` en `WARN` |
| `CarteMission` | une mission dans la liste (§3.2) | les boutons de mission de `page.tsx` |
| `EtatVide` / `EtatErreur` | message + illustration (animation livreur) + action (Réessayer, Ouvrir les réglages…) | textes en dur |
| `Feuille` | panneau du bas (téléphone) / panneau gauche (ordinateur) | `SHEET` ✅ gardé |
| `BoutonPrincipal` / `BoutonSecondaire` | citron plein / contour | `CTA`, `GHOST` ✅ gardés |
| `JaugeEspeces` | espèces en main / plafond, couleur selon le niveau | `Especes` ✅ déplacé |
| `Etapes` | fil des étapes de la livraison : Retrait → Livraison, avec l'étape en cours | 🆕 |

### 0.3 Navigation (structure des adresses)
| Adresse | Écran | Barre du bas |
|---|---|---|
| `/` | Activité | ✅ |
| `/missions` 🆕 | Missions disponibles (+ fiche d'une mission en panneau) | ✅ |
| `/mission/[id]` ✅🔧 | Livraison en cours (mode mission) | ❌ cachée |
| `/gains` 🆕 (reprend `/livraisons`) | Gains, espèces, reversements, historique | ✅ |
| `/retours` 🆕 | Colis à rapporter + Produits à récupérer | ✅ |
| `/retour/[id]` ✅ | Un retour de produit en cours (mode mission) | ❌ cachée |
| `/retour-colis/[id]` 🆕 | Un colis à rapporter (mode mission) | ❌ cachée |
| `/aide` ✅🔧 | Aide | ✅ |
| `/compte` 🆕 | Mon compte (nom, véhicule, alertes, installer, se déconnecter) | ✅ (ouvert depuis l'en-tête) |
| `/connexion` ✅ | Connexion (inchangée, §94) | ❌ |
`/livraisons` redirige vers `/gains` (anciens liens). Le verrou du code secret (`VerrouCodeSecret`, §94) reste au-dessus de tout ✅.

**Règle de redirection** : si le livreur a une livraison en cours (`accepte` ou `retire`), ouvrir Flotte (`/`) affiche Activité avec la
carte « Livraison en cours · Reprendre » en tête (pas de redirection forcée : il peut consulter ses gains) ; l'onglet Missions montre
la même carte en tête et **pas d'autres missions** (règle « une seule mission », §8.1).

---

## 1. Entrée dans l'application (inchangé sur le fond)
| Situation | Écran | État |
|---|---|---|
| Pas connecté | `/connexion` (numéro → code SMS ; fondateurs : code d'accès) | ✅ |
| Ouverture après 15 min / nouveau téléphone | verrou « Bonjour Mamadou, entrez votre code secret » | ✅ |
| Numéro non enregistré comme livreur | « Ce numéro n'est pas enregistré comme livreur Hailand » + Vérifier à nouveau / Changer de numéro | ✅ |
| Dossier en validation | « Dossier en cours de validation » + Actualiser | ✅ |
| Compte suspendu | « Compte suspendu · Contactez l'équipe Hailand » + 🔧 bouton « Appeler Hailand » (numéro d'assistance) | 🔧 |
Ces écrans n'ont **pas** de barre du bas. Seul ajout : le bouton d'appel de l'équipe sur « Compte suspendu ».

---

## 2. Écran ACTIVITÉ (`/`) — « Où j'en suis aujourd'hui ? »

### 2.1 Hors service
```
┌───────────────────────────────┐
│ Activité                 (M)  │  ← EnTete (M = initiale → /compte)
│ ● Hors service                │  ← pastille grise
│                               │
│ Gagné aujourd'hui             │
│ 45 000 GNF                    │  ← Sora 34 px
│ ┌──────────┐ ┌──────────┐     │
│ │ 3        │ │ 12,4 km  │     │  ← Livraisons · Distance
│ └──────────┘ └──────────┘     │
│ Espèces à reverser            │
│ 120 000 / 500 000 GNF ▓▓░░░   │  ← JaugeEspeces
│                               │
│ [ ⚡ Passer en service ]       │  ← BoutonPrincipal citron
│ Votre position n'est partagée │
│ que pendant le service.       │
├───────────────────────────────┤
│ Activité Missions Gains Ret. ?│  ← BarreBas
└───────────────────────────────┘
```
- Pas de carte plein écran (fond nuit uni). 🔧 (aujourd'hui : carte assombrie derrière)
- Bandeau « Installer l'application » ✅ gardé, sous le bouton, hors service seulement.
- Données : `couriers` (nom, statut, disponibilité, espèces, plafond) ✅ ; livraisons du jour (`parcels` remis aujourd'hui) ✅ ; part du
  livreur (`settings.courier_share_bps`) ✅.

### 2.2 Passage en service (au toucher de « Passer en service ») 🆕
Le bouton devient une **liste de vérifications** qui se cochent une à une (≈ 1 à 5 s) :
1. ✓ Compte validé (déjà connu)
2. ⏳ Localisation autorisée — sinon : **« Localisation refusée »** + « Comment l'activer » (étapes Android / iPhone) ; on reste hors service.
3. ⏳ Position trouvée (précision ≤ 80 m ; au-delà de 20 s : « Position imprécise, sortez à l'air libre » mais on peut continuer)
4. ⏳ Passage « disponible » enregistré (`couriers.available = true`) — échec réseau : « Connexion perdue · Réessayer ».
5. ✓ Alertes sonores autorisées (le toucher débloque le son ✅ `unlockAlert`)
Puis l'écran passe en 2.3. Le service ne commence jamais sans position : c'est la règle de la base pour proposer des missions.

### 2.3 En service
```
┌───────────────────────────────┐
│ Activité                 (M)  │
│ ● En service · 📍 ±12 m · il y a 5 s │ ← BandeauEtat (citron)
│ ┌───────────────────────────┐ │
│ │ LIVRAISON EN COURS        │ │  ← seulement s'il y en a une (citron)
│ │ Djigo Shop → Kipé · Reprendre│ │
│ └───────────────────────────┘ │
│ ┌───────────────────────────┐ │
│ │ 3 missions disponibles  › │ │  ← ouvre l'onglet Missions
│ │ la plus proche à 1,4 km   │ │
│ └───────────────────────────┘ │
│ Gagné aujourd'hui 45 000 GNF  │
│ Espèces 120 000 / 500 000 ▓▓░ │
│ [ 🔔 Alertes : activées ]      │  ← interrupteur (son + vibration)
│ [   Mettre en pause   ]        │  ← BoutonSecondaire
├───────────────────────────────┤
│ BarreBas (Missions • 3)       │
└───────────────────────────────┘
```
- **Aperçu de carte facultatif** : une petite carte (160 px) avec sa position et les missions proches, touchable → onglet Missions.
  ❓ Décision : garder cet aperçu ou non (proposé : oui, petit).
- « Mettre en pause » : `available = false` ; interdit pendant une livraison en cours (le bouton dit « Terminez d'abord la livraison »).
- L'écran reste allumé en service ✅ (`useWakeLock`).
- Données : missions disponibles (`fn_missions_carte`, toutes les 10 s, §3.4), mission en cours (`parcels` du livreur en `accepte`/`retire`).

### 2.4 États de l'écran Activité
| État | Ce qui s'affiche |
|---|---|
| Chargement initial | squelette (blocs gris animés), pas de chiffres faux |
| Erreur de chargement | dernières valeurs gardées + bandeau « Connexion perdue · Réessayer » |
| En service, position en recherche | BandeauEtat ambre « Recherche de votre position… » |
| En service, position refusée | BandeauEtat rouge « Localisation refusée » + « Comment l'activer » ; missions masquées |
| Plafond d'espèces atteint | JaugeEspeces rouge + « Reversez vos espèces pour recevoir des missions payables à la livraison » |

---

## 3. Écran MISSIONS (`/missions`) — « Quelles courses puis-je prendre ? »

### 3.1 Liste
- En-tête : « Missions » + sous-titre « 3 disponibles · rayon 20 km ».
- **Si une livraison est en cours** : seule la carte « Livraison en cours · Reprendre » ; texte « Terminez cette livraison pour voir
  les autres missions. » (règle « une seule mission », §8.1).
- Bouton « Liste / Carte » en haut à droite : bascule vers la vue carte (les missions en pastilles de prix, comme aujourd'hui ✅).
- Hors service : « Vous êtes hors service » + « Passer en service » (même parcours que 2.2).

### 3.2 `CarteMission` (une mission)
```
┌───────────────────────────────┐
│ 15 000 GNF          5,8 km    │  ← gain réel (frais × part) · distance totale
│ Ⓡ Djigo Shop · Lambanyi       │  ← ambre
│ Ⓓ Kipé, Ratoma                │  ← citron
│ Retrait à 1,4 km · ≈ 22 min   │
│ 💵 Espèces à encaisser 410 000│  ← seulement si > 0
│ À livrer aujourd'hui 14 h–18 h│  ← jour de livraison ✅
└───────────────────────────────┘
```
Tri : la plus proche du retrait d'abord. Les missions qui dépasseraient le plafond d'espèces restent visibles mais grisées avec
« Au-delà de votre plafond d'espèces » ✅ (règle déjà là).

### 3.3 Fiche d'une mission (au toucher)
Panneau qui monte (téléphone) / panneau gauche (ordinateur) :
- **Votre gain** en grand (citron) · distance de la course · retrait à X km · durée estimée (itinéraire Mapbox ✅).
- Fil R → D : boutique, quartier ; dépôt, quartier, niveau d'adresse (« Bâtiment certifié Hailand » / « repéré » / « zone
  approximative : il faudra appeler ») ✅.
- Espèces à encaisser ✅ ; jour de livraison ✅.
- Carte avec l'itinéraire (approche en pointillé ambre, course en citron) ✅ — **si la carte ne charge pas**, la fiche reste complète
  sans elle (texte « Carte indisponible : l'adresse suffit pour accepter »).
- **[ Accepter la mission ]** (citron) · « Retour aux missions » (discret).
- Après acceptation → **ouverture directe** de `/mission/[id]` ✅.
- Si quelqu'un l'a prise avant : la fiche se ferme, message « Mission prise par un autre livreur » (2 s), retour à la liste. 🔧
  (aujourd'hui : texte d'erreur brut de la base).

### 3.4 États de l'écran Missions (règle : jamais une liste vide pour une erreur) 🔧
| État | Condition | Message | Action |
|---|---|---|---|
| Chargement | premier appel en cours | squelettes de 2 cartes | — |
| Recherche de position | en service, pas encore de position | « Recherche de votre position… » | — |
| Localisation refusée | navigateur refuse | « Localisation refusée : Flotte ne peut pas trouver les missions autour de vous. » | Comment l'activer |
| Aucune mission | appel réussi, 0 résultat | « Aucune mission à moins de 20 km pour l'instant. Vous serez prévenu dès qu'une arrive. » (+ animation livreur ✅) | — |
| Connexion perdue | `navigator.onLine === false` ou échec réseau | « Connexion perdue. Les missions s'afficheront au retour du réseau. » | Réessayer |
| Erreur du serveur | `r.error` non nul | « Impossible de récupérer les missions. » | Réessayer |
| Liste | ≥ 1 mission | cartes | toucher → fiche |
En cas d'erreur, **la dernière liste reçue reste affichée** (grisée, avec l'heure) plutôt qu'une liste vide.
🔧 Code : `loadMissions` lit `r.error` et le type d'échec ; nouvel état `etatMissions: 'chargement' | 'ok' | 'hors_ligne' | 'erreur'`.

### 3.5 Arrivée d'une nouvelle mission (en service)
- Son + vibration ✅ (si alertes activées), **bandeau en haut** « Nouvelle mission · 15 000 GNF · Djigo Shop → Kipé » touchable 🆕,
  pastille de nombre sur l'onglet Missions 🆕.
- SMS « Nouvelle mission près de vous » (§8.2) 🗄️❓.

---

## 4. LIVRAISON EN COURS (`/mission/[id]`) — « Que dois-je faire maintenant ? »

Mode mission : **pas de barre du bas**. En haut : `Etapes` (● Retrait ── ○ Livraison) et bouton retour (vers Activité, la livraison
continue). La carte Hailand Nuit, le guidage virage par virage et la voix sont **gardés tels quels** ✅.

### 4.1 Étape A — Récupérer le colis (statut `accepte`)
1. **Aperçu** : « Récupérer le colis » · boutique · quartier · distance · durée · repère éventuel.
   Boutons : **[ Démarrer la navigation ]** (citron) · « Appeler la boutique » · « Ouvrir dans Google Maps » (secours) 🆕.
2. **Guidage** ✅ : manœuvre en grand, voix, barre de progression, « Vue d'ensemble », « Recentrer ».
3. **Arrivée** (à moins de 50 m, `ARRIVAL_M` ✅) : « Vous êtes arrivé chez Djigo Shop ». Au-delà : « Vous êtes à 120 m du point :
   approchez-vous » ✅.
4. **[ Scanner le QR du colis ]** (citron) ✅ → succès : vibration + « Colis récupéré ✓ » (1,5 s) → passage automatique à l'étape B ;
   l'acheteur est prévenu ✅ (SMS « en route »).
   Échec : « Ce QR n'est pas celui de ce colis » / « Approchez-vous de la boutique » (message de la base, traduit) ; scanner à nouveau.
5. Secours : « Le colis n'est pas prêt » → aide (attendre / appeler la boutique / signaler) ; « Je ne peux pas faire cette mission »
   → libérer la mission (`fn_courier_release` ✅) avec confirmation.

### 4.2 Étape B — Livrer le client (statut `retire`)
1. **Aperçu** : « Livrer le client » · quartier · adresse Hailand (code, repères, étage, porte) · photo de l'entrée si le client en a
   donné une ✅ · niveau d'adresse · **espèces à encaisser** en évidence.
   Boutons : **[ Démarrer la navigation ]** · « Appeler le client » · « Appeler la personne sur place » (si différente) ✅.
2. **Guidage** ✅ (ou « Naviguer vers le quartier » pour une adresse à guider par appel ✅).
3. **Arrivée** : « Vous êtes arrivé » ; « Je suis à la bonne porte, le point est faux » ✅ ; pour une adresse « par appel » : relevé de
   l'emplacement (porte, photo de façade, nom, repère) ✅ §83.
4. **Remise, dans l'ordre (une étape visible à la fois, les suivantes grisées)** 🔧 :
   ① « Le client vérifie le produit » → [ Produit vérifié ] ✅
   ② « Photo du produit remis » → appareil photo ✅
   ③ « Code à 4 chiffres du client » → 4 cases ✅ (essais restants affichés ✅)
   ④ « Encaisser 410 000 GNF en espèces » (si paiement à la livraison) → [ Espèces reçues ] 🆕 case à cocher
   **[ Confirmer la livraison ]** (citron, actif quand tout est fait).
5. **Problèmes à la porte** ✅ (`Incident`) : « Client absent » (attente 10 min puis retour), « Colis refusé », « Colis abîmé » —
   regroupés derrière un bouton discret **« Un problème ? »** 🔧.

### 4.3 Livraison terminée 🔧
Écran plein : ✓ « Livraison terminée » · **« + 15 000 GNF »** (gain de la course, citron) · « Gagné aujourd'hui 60 000 GNF » ·
espèces encaissées à reverser (si COD) · [ Voir les missions ] (citron) · « Retour à l'activité ».

### 4.4 Erreurs pendant une livraison (anomalie n° 4) 🔧 — priorité absolue
| Situation | Avant | Après |
|---|---|---|
| Réseau coupé / erreur serveur au rechargement | « Cette mission n'est plus à vous » | la mission **reste affichée** ; bandeau « Connexion perdue · vos actions seront vérifiées au retour du réseau » ; nouvel essai toutes les 10 s |
| Mission annulée par le client | même message | « Le client a annulé. » + ce qu'il faut faire (rapporter le colis s'il est retiré → Retours) |
| Mission remise (déjà terminée) | même message | écran « Livraison terminée » |
| Mission reprise / réattribuée par l'équipe | même message | « L'équipe Hailand a confié cette mission à un autre livreur. » |
🗄️ Pour distinguer annulée / remise / réattribuée, `fn_mission_detail` doit dire **pourquoi** il ne renvoie rien (ou une petite
fonction `fn_mission_etat(p_parcel)` qui renvoie `remis` / `annule` / `autre_livreur` / `introuvable`). Le code distingue d'abord
« erreur réseau » (`r.error`) de « aucune donnée » — ça, sans toucher la base.

---

## 5. Écran GAINS (`/gains`) — « Combien ai-je gagné, et combien dois-je à Hailand ? »
```
Gains
[ Aujourd'hui | Semaine | Mois ]          ← onglets
45 000 GNF                                ← gains (citron)
3 livraisons · 12,4 km
─ Mon argent ─────────────────
Gains à recevoir        30 000 GNF  [Retirer]   ← CourierPayout ✅
Moyen de versement : Orange Money ··42  Modifier
─ Argent de Hailand ──────────
Espèces à reverser     120 000 GNF
Plafond                500 000 GNF ▓▓░░
Reversements effectués (liste)            🆕
─ Historique ────────────────
Lundi 6 décembre
Djigo Shop → Kipé · 14:32     + 15 000 GNF
```
- **Deux blocs séparés et titrés** : « Mon argent » (gains, retraits) et « Argent de Hailand » (espèces encaissées, à reverser,
  plafond, reversements). Phrase d'explication sous le second : « Ces espèces appartiennent à Hailand : votre part est déjà déduite. » ✅
- Retirer ses gains : confirmation par **code secret** ✅ (§94).
- Données : `parcels` remis (🔧 aujourd'hui limité à 60 lignes et 7 jours → requête par période), `fn_my_balance`, `fn_withdraw_*`,
  `fn_payout_method_set` ✅. 🆕 « Reversements effectués » : l'historique existe déjà (`ledger_entries`, sorte `especes_reversees`, écrit par
  `fn_courier_cash_settle` quand l'équipe enregistre un reversement) ; ⚠️ à vérifier : le livreur peut-il le lire (règles d'accès) ? sinon 🗄️ petite lecture à ajouter.
- États : chargement (squelette), aucune livraison (« Votre première livraison apparaîtra ici »), erreur (dernières valeurs + Réessayer).

---

## 6. Écran RETOURS (`/retours`) — « Qu'est-ce que je dois rapporter ? »
Deux sections, chacune avec son nombre :

**Colis à rapporter** (colis retiré puis annulé, §45 ✅ `fn_my_returns`)
| Élément | Contenu |
|---|---|
| Motif | « Le client a annulé » / « Client absent » / « Colis refusé » / « Colis abîmé » |
| Trajet | votre position → boutique (quartier) |
| Montant | « X GNF vous sont dus » (déplacement) |
| Statut | à rapporter |
| Action | **[ Rapporter à la boutique ]** → `/retour-colis/[id]` (guidage carte + « Rendu à la boutique » ✅ `fn_parcel_returned`) |

**Produits à récupérer** (retour après litige, §95 ✅ `fn_retours_disponibles`, `/retour/[id]`)
| Élément | Contenu |
|---|---|
| Motif | « Remboursement après retour » |
| Trajet | quartier du client → boutique |
| Montant | frais du retour (15 000 GNF par défaut) |
| Statut | à récupérer / pris par vous / en route |
| Action | **[ Prendre ce retour ]** ou **[ Continuer ]** |
- Un retour **pris** compte comme la « mission en cours » (règle §8.1 : pas d'autre mission en même temps) ❓.
- Les retours **ne s'affichent plus sur l'accueil** ; seulement une pastille sur l'onglet et, s'il y a un colis à rapporter, une
  ligne « 1 colis à rapporter » sur Activité (c'est une obligation).
- État vide : « Aucun retour. Quand un colis doit revenir à une boutique, il apparaît ici. »

---

## 7. AIDE (`/aide`) et COMPTE (`/compte`)
**Aide** ✅🔧 — une liste de situations, chacune ouvre une réponse courte (3 lignes max) et un bouton d'action :
client absent · vendeur sans colis prêt · QR impossible à scanner · code incorrect · GPS indisponible · carte indisponible ·
colis refusé · annulation · problème de paiement / espèces. En bas, toujours : **[ Appeler Hailand ]** et **[ WhatsApp Hailand ]**
(numéro d'assistance `NEXT_PUBLIC_SUPPORT_WHATSAPP`, déjà utilisé par HailandX ; 🆕 à ajouter au projet Vercel de Flotte).

**Compte** 🆕 (ouvert depuis l'initiale en haut à droite) : nom, véhicule, numéro (masqué), interrupteur « Alertes des nouvelles
missions » (son et vibration), « Installer l'application », « Changer mon code secret », « Se déconnecter » (rouge doux),
« Nom ou véhicule à corriger : demandez à l'équipe Hailand. » ✅.

---

## 8. Règles métier à trancher et changements de la base

### 8.1 Une seule mission active ❓ (recommandé : OUI) 🗄️
- **Règle** : un livreur qui a un colis `accepte` ou `retire`, ou un retour de produit pris, ne peut pas accepter une autre mission.
- **Base** : `fn_courier_accept` refuse avec « Terminez votre livraison en cours avant d'en accepter une autre » ; `fn_missions_carte`
  renvoie une liste vide à un livreur occupé (ou l'application ne l'appelle pas) ; même garde dans `fn_retour_accepter`.
- **Écran** : §3.1 (seule la mission en cours).

### 8.2 Prévenir les livreurs d'une nouvelle mission ❓ 🗄️
| Option | Comment | Avantage | Limite |
|---|---|---|---|
| A. SMS (recommandé pour commencer) | quand un colis passe en `mission_proposee`, la base met en file un SMS « Hailand : nouvelle mission près de vous (15 000 GNF, Djigo Shop → Kipé). Ouvrez Flotte. » aux livreurs **en service et à moins de 20 km** (au plus 1 SMS / livreur / 10 min) | marche même application fermée, passerelle déjà en place | coût du SMS ; dépend du téléphone-passerelle |
| B. Notification du téléphone (Web Push) | service worker + abonnement par livreur + envoi depuis le serveur | gratuit, instantané | plus long à faire ; iPhone : seulement si Flotte est installée sur l'écran d'accueil |
| C. Les deux | A d'abord, B plus tard | — | — |
🗄️ Pour A : nouvelle sorte de SMS `mission` (contrainte `sms_outbox_kind_check`), fonction de mise en file appelée par
`fn_parcel_ready` (ou un déclencheur sur `parcels`), réglage `sms_mission_actif`. Et **le message vendeur** (anomalie n° 1) devient :
« Colis prêt : la mission est proposée aux livreurs proches. Montrez ce QR au livreur. » 🔧 (sans base).

### 8.3 Gains affichés ❓
Aujourd'hui : gain = frais de livraison × part du livreur (`settings.courier_share_bps`) ✅. À confirmer : cette part, et si le
« déplacement payé » d'une annulation tardive compte dans les gains du jour (proposé : oui, ligne « Déplacement payé »).

### 8.4 Position et confidentialité 💡
- Envoyée au serveur : toutes les **20 s en service** (hors mission), toutes les **10 s en mission** ✅ ; **jamais hors service** ✅.
- Le client ne voit la position que pendant `retire` et si elle a moins de 10 min ✅ (§97).
- 🆕 BandeauEtat : précision (± m), âge de la dernière position, réseau. Mesure ignorée si > 80 m et qu'une meilleure de < 30 s existe ✅.
- Arrière-plan : le navigateur coupe le GPS quand Flotte n'est pas à l'écran ⚠️ (à tester) ; au retour, rechargement immédiat 🆕.

---

## 9. Textes exacts des états (référence)
| Clé | Texte |
|---|---|
| `aucune_mission` | Aucune mission à moins de 20 km pour l'instant. Vous serez prévenu dès qu'une arrive. |
| `position_recherche` | Recherche de votre position… |
| `position_refusee` | Localisation refusée : Flotte ne peut pas trouver les missions autour de vous. |
| `position_imprecise` | Position imprécise (± 150 m). Sortez à l'air libre si possible. |
| `hors_ligne` | Connexion perdue. Les informations se mettront à jour au retour du réseau. |
| `erreur_missions` | Impossible de récupérer les missions. Réessayez. |
| `mission_prise` | Mission prise par un autre livreur. |
| `une_seule` | Terminez votre livraison en cours avant d'en accepter une autre. |
| `plafond` | Plafond d'espèces atteint : reversez vos espèces pour recevoir des missions payables à la livraison. |
| `mission_annulee` | Le client a annulé cette commande. |
| `mission_autre` | L'équipe Hailand a confié cette mission à un autre livreur. |
| `vendeur_pret` | Colis prêt : la mission est proposée aux livreurs proches. Montrez ce QR au livreur. |

---

## 10. Transitions et animations
- Changement d'onglet : instantané (pas d'animation de page).
- Fiche de mission : monte du bas en 200 ms ; se ferme en glissant vers le bas.
- Acceptation : bouton « Acceptation… » → ouverture de la livraison (fondu 150 ms).
- Colis récupéré / livraison terminée : coche citron animée + vibration courte.
- Nouvelle mission : bandeau qui descend du haut, reste 6 s, touchable.
- Réduction des animations (réglage du téléphone) respectée : tout devient instantané.

---

## 11. Changements techniques (liste complète)
**Sans toucher la base (code seulement)**
1. 🔧 `apps/flotte/src/app/page.tsx` : séparer Activité / Missions ; lire `r.error` ; états §3.4 ; garder la dernière liste en cas d'erreur.
2. 🔧 `apps/flotte/src/app/mission/[id]/page.tsx` : distinguer erreur réseau et mission absente (§4.4) ; étapes ①–④ ; « Un problème ? » ;
   écran « Livraison terminée » avec le gain ; libération de mission avec confirmation.
3. 🆕 `components/BarreBas`, `EnTete`, `BandeauEtat`, `CarteMission`, `EtatVide`, `EtatErreur`, `Etapes`, `JaugeEspeces` (déplacé).
4. 🆕 pages `/missions`, `/gains` (reprend `/livraisons`), `/retours`, `/retour-colis/[id]`, `/compte` ; 🔧 `/aide`.
5. 🔧 `apps/vendeur/src/app/commandes/[id]/page.tsx` : message « mission proposée » (anomalie n° 1).
6. 🔧 libellés d'erreur de la base traduits en phrases claires (fonction `messageErreur()`).
7. Supprimer `components/Frame.tsx` › `Menu` (remplacé). `app/mot-de-passe` reste (redirection des anciens liens vers la connexion, §94).

**Avec la base (🗄️ accord du fondateur, migration vérifiée comme d'habitude)**
8. Règle « une seule mission » dans `fn_courier_accept`, `fn_retour_accepter` (et liste vide dans `fn_missions_carte` pour un livreur occupé).
9. `fn_mission_etat(p_parcel)` (ou enrichir `fn_mission_detail`) : remis / annulé / autre livreur / introuvable.
10. SMS « Nouvelle mission » (option A) : sorte `mission`, mise en file à la proposition, anti-répétition, réglage d'activation.
11. Gains par période : requête par dates (peut se faire sans base si la lecture actuelle suffit ; sinon `fn_courier_gains(p_debut, p_fin)`).
12. Reversements effectués lisibles par le livreur (`ledger_entries` › `especes_reversees` ; ⚠️ droits de lecture à vérifier).
Tests du banc PGlite pour 8–11 ; `npm run lint`, tests, captures avant chaque PR.

---

## 12. Scénarios de test (repris de §103.12, avec l'écran concerné)
| # | Test | Écran | Attendu |
|---|---|---|---|
| 1 | Vendeur prépare un colis | Vendeur | statut `mission_proposee`, message « mission proposée » |
| 2 | Livreur en service, proche | Missions | la mission apparaît (≤ 10 s) + son/vibration + bandeau |
| 3 | Livreur hors service | Missions | « Vous êtes hors service », pas de mission |
| 4 | Localisation refusée | Activité / Missions | « Localisation refusée » + aide, pas de liste vide |
| 5 | Erreur du serveur | Missions | « Impossible de récupérer les missions », dernière liste gardée |
| 6 | Réseau coupé | Missions / Livraison | « Connexion perdue », mission en cours **gardée** |
| 7 | Deux livreurs acceptent | Missions | un seul l'obtient ; l'autre lit « Mission prise par un autre livreur » |
| 8 | Livreur déjà en livraison | Missions | seule la livraison en cours ; acceptation refusée (règle §8.1) |
| 9 | Acceptation | Livraison | la livraison s'ouvre, étape Retrait |
| 10 | QR valide / invalide | Livraison A | `retire` + passage à B / message clair |
| 11 | Code faux / bon + photo | Livraison B | refus avec essais restants / `remis` + écran « Livraison terminée » |
| 12 | Client annule après retrait | Livraison → Retours | « Le client a annulé » + colis à rapporter |
| 13 | Client absent | Livraison B | attente 10 min puis retour |
| 14 | Carte indisponible | Missions / Livraison | adresses et boutons utilisables |
| 15 | Plafond d'espèces | Missions | mission COD grisée + explication |
| 16 | Retrait des gains | Gains | code secret demandé, demande enregistrée |
| 17 | Application en arrière-plan puis retour | Toutes | rechargement immédiat, position reprise |
Sur vrais téléphones (Android bas de gamme, iPhone) et comptes d'essai.

---

## 13. Lots de mise en œuvre (une PR par lot, écrans validés avant chaque lot)
| Lot | Contenu | Base ? | Priorité |
|---|---|---|---|
| L0 | Fiabilité : erreurs des missions (§3.4), erreurs pendant la livraison (§4.4, partie code), message vendeur | non | P0 |
| L1 | Règle « une seule mission » (§8.1) + test réel vendeur → livreur | 🗄️ oui | P0 |
| L2 | Squelette : BarreBas, EnTete, BandeauEtat, pages vides ; Activité (hors service, passage en service, en service) | non | P1 |
| L3 | Missions : liste, états, fiche, acceptation, conflit | non | P1 |
| L4 | Livraison en cours : étapes, remise ①–④, « Un problème ? », livraison terminée, `fn_mission_etat` | 🗄️ (9) | P1 |
| L5 | Retours : onglet, deux listes, `/retour-colis/[id]` | non | P2 |
| L6 | Gains : périodes, deux blocs, reversements | 🗄️ peut-être (11, 12) | P2 |
| L7 | Notifications : SMS « Nouvelle mission » (puis Web Push) | 🗄️ oui | P3 |
| L8 | Aide et Compte ; nettoyage (Menu, vestiges) ; tests complets sur téléphones ; mise en ligne | non | P3 |
Pour chaque lot : maquettes (captures) → validation du fondateur → code → tests → PR → mise en production vérifiée.
