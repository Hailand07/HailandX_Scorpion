# ÉCONOMIE HAILAND — Référentiel économique officiel

> Document **identique dans les trois dépôts** (`Hailand07/HailandX_Scorpion`, `Hailand07/Lynx`, `Hailand07/HailandMap_EMC`). Quand on le modifie dans l'un, on augmente la révision et on le recopie dans les deux autres.
> **Révision : 2** · **Créé le :** 2026-12-07 · Plan de travail associé : `HAILANDX.md` §104 · Résumé écosystème : `ECOSYSTEME_HAILAND.md` §23.
> Légende : ✅ constaté (base ou code) · 📄 principe adopté par le fondateur (audit ChatGPT du 2026-12-06, plan validé le 2026-12-07) · ⚠️ à vérifier · 💡 proposé · 🟡 **décision du fondateur attendue**.

Ce document est la **Phase 0** du plan : le socle économique de Hailand, posé **avant** de développer la Console économique. Il dit comment l'argent circule, ce qui revient à qui, et ce qui reste à décider. Les chapitres E1 à E12 reprennent la liste du « référentiel économique » proposée par ChatGPT (§XVII de son audit).

**Phrase directrice 📄** : Hailand ne doit pas seulement savoir combien elle vend. Elle doit savoir **combien elle gagne, combien elle dépense, combien elle doit et combien elle peut réellement dépenser**.

**Les 5 questions auxquelles la Console doit répondre en quelques secondes 📄** :
1. Combien Hailand a-t-elle généré ?
2. Combien Hailand a-t-elle dépensé ?
3. Combien Hailand doit-elle aux autres ?
4. Combien Hailand possède-t-elle réellement ?
5. L'entreprise gagne-t-elle ou perd-elle de l'argent ?

---

## E1. Modèle économique officiel

**Les quatre acteurs 📄**

| Acteur | Ce qu'il apporte | Ce qu'il attend |
|---|---|---|
| Client | La demande et le paiement | Le produit, la confiance, la livraison |
| Vendeur | Les produits et la préparation | Des ventes et son argent |
| Livreur | Le transport et la remise | Sa rémunération |
| Hailand | Technologie, organisation, réseau, paiement, coordination | Des revenus et la rentabilité |

**Principe n° 1 📄 : chaque franc a une destination identifiable.** Pour chaque commande, on doit savoir combien le client a payé, combien revient au vendeur, au livreur, à Hailand, combien le prestataire de paiement a prélevé, combien la commande coûte vraiment à Hailand et combien elle lui rapporte.

**Quatre notions à ne jamais confondre 📄**

| Notion | Définition | Exemple (article 200 000 GNF, livraison 5 km) |
|---|---|---|
| Volume des ventes (GMV) | Valeur des produits commandés sur la plateforme | 200 000 GNF |
| Chiffre d'affaires de Hailand | Ce que Hailand facture pour elle-même | Commission + part de la livraison gardée |
| Marge contributive | Chiffre d'affaires − charges variables de la commande | Après frais de paiement, SMS, incidents |
| Bénéfice (résultat net) | Marge contributive − charges fixes, impôts | Mesuré par mois |

## E2. Catalogue des sources de revenus

| Source | État |
|---|---|
| **Commission sur les ventes** | ✅ en service : **8 %** des articles (`settings.commission_bps = 800`) |
| **Part gardée sur la livraison** | ✅ en service : Hailand garde **10 %** des frais de livraison (`courier_share_bps = 9000`) |
| Indemnités d'annulation tardive | ✅ en service : versées au livreur (`cancel_fee_accepte_bps = 5000`, `cancel_fee_retire_bps = 10000`) ; Hailand ne prend pas de commission sur une annulation |
| Mise en avant (publicité des vendeurs) | 💡 plus tard |
| Abonnement vendeur (services premium, commission réduite) | 💡 plus tard (prévu au plan d'affaires du 2026-11-26) |
| Services de localisation HailandMap pour les professionnels | 💡 plus tard |
| Hailand Business, services logistiques, solutions numériques | 💡 plus tard |

**Règle 📄** : au lancement, on maîtrise **deux sources** (commission + livraison). Les autres viennent quand le volume et la qualité du service le justifient.

**Constat ✅** : avec les réglages actuels, **Hailand vit de la commission**, pas de la livraison. Exemple : article à 200 000 GNF livré à 5 km → frais de livraison 4 500 + 5 × 1 500 = 12 000 GNF → Hailand gagne 16 000 (commission) + 1 200 (10 % de la livraison) = **17 200 GNF** avant ses charges variables.

## E3. Classification des dépenses

**Charges variables** (augmentent avec l'activité) : rémunération des livreurs · frais des prestataires de paiement (Chap Chap Pay, Djomy) · **SMS** (≈ 3 à 4 par commande constatés pendant les tests ✅ : 229 SMS pour 66 commandes) · emballages pris en charge par Hailand · remboursements · livraisons échouées · traitement des incidents.

**Charges fixes** (existent même sans commande) : hébergement et infrastructure (Supabase, Vercel, Mapbox) · abonnements logiciels · salaires permanents · local · Internet et téléphone · matériel informatique · comptabilité · administration · assurance · communication institutionnelle.

**Les 8 catégories de dépenses de la future Console (lot C3) 📄** : Transport (carburant, entretien, réparations) · Personnel · Technologie · Communication (SMS, téléphone, Internet) · Marketing · Administration · Paiements (frais des prestataires) · Logistique (emballages, équipements, incidents).

**Investissements** (à part des dépenses) : véhicules, téléphones, matériel. Leur usure (amortissement) est répartie dans le temps.

## E4. Politique de commissions

- ✅ Aujourd'hui : **8 %** des articles, prélevés à la remise du colis ; aucune commission sur une commande annulée.
- 📄 Règle : ne jamais fixer une commission « au hasard » (on perd de l'argent ou on décourage les vendeurs).
- ✅ **Décidé (fondateur, 2026-12-07)** : 8 % est **provisoire** ; on passera à un **taux par catégorie de produits** (taux à étudier avec les marges réelles de chaque catégorie) ; **abonnement plus tard**.

## E5. Tarification des livraisons

- ✅ Aujourd'hui : **4 500 GNF + 1 500 GNF/km**, minimum **6 000 GNF**, un frais par boutique, affiché avant la commande ; zone de livraison et créneau réglables (Console → Paramètres).
- 📄 Ne pas fixer les prix en regardant seulement les concurrents : partir des coûts (distance, durée, circulation, carburant ou électricité, rémunération du livreur, disponibilité des livreurs, difficulté d'accès, coût des échecs).
- 📄💡 Aller vers une **tarification par zone** (deux trajets de 2 km n'ont pas le même coût), en gardant des prix compréhensibles pour le client. **HailandMap et le dernier kilomètre (lots T1, DK1 à DK3)** fourniront les vraies durées et difficultés d'accès.
- ⏳ **Décidé (fondateur, 2026-12-07)** : la tarification par zone est **à étudier réellement** avant toute décision (durées, accès, échecs, coûts réels relevés par les trajets T1 / DK1 et les dépenses C3).

## E6. Rémunération des livreurs

- ✅ Aujourd'hui : le livreur reçoit **90 %** des frais de livraison ; il garde son gain sur les espèces encaissées ; indemnité en cas d'annulation tardive ; plafond d'espèces 15 M GNF.
- 📄 Pour chaque livreur, suivre : missions proposées, acceptées, terminées, échouées ; rémunération ; distance ; temps moyen par livraison ; incidents ; espèces encaissées et reversées (lot C6).
- 📄 **Coût réel de la Flotte** même quand le fondateur livre lui-même : véhicule, énergie (carburant ou électricité), entretien, réparations, assurance et formalités, **usure et remplacement du véhicule**, et **la valeur de son propre travail**. Sans cela, on croit les livraisons plus rentables qu'elles ne le sont.
- ✅ **Décidé (fondateur, 2026-12-07)** : on **garde 90 %** ; le fondateur peut le changer quand il veut (Console → Paramètres).

## E7. Gestion de l'argent des vendeurs (et des livreurs)

- ✅ Aujourd'hui : l'argent d'une vente est **bloqué au séquestre** jusqu'à la remise, puis **disponible 48 h après la remise** ; versement chaque semaine sur le moyen enregistré par le vendeur (Orange Money, MTN MoMo, banque…), frais de versement payés par Hailand ; l'équipe fait le transfert à la main puis l'enregistre dans Console → Argent.
- 📄 **Règle absolue** : l'argent des vendeurs et des livreurs **n'est jamais de la trésorerie libre de Hailand**, même s'il passe par un compte de Hailand.
- 📄 Le vendeur doit voir un **relevé** : montant commandé · montant remis · commission · disponible · bloqué · retraits demandés · versements effectués (lot V4).

## E8. Comptabilité des transactions (grand livre)

- ✅ Existe : table `ledger_entries`, 7 comptes (`shop` boutique, `courier` livreur, `platform` Hailand, `escrow` séquestre, `buyer` client, `courier_cash` espèces du livreur, `wallet` portefeuille) et 32 sortes d'écritures (commission, gain_livreur, liberation, remboursement, reglement_vendeur…). À la remise, la base répartit automatiquement les montants.
- ✅ Existe : `payments.provider_fee_gnf` garde les frais réels du prestataire de paiement.
- ✅ Défaut constaté : le compte `platform` mélange la **commission** et la **part de la livraison** ; la Console l'affiche sous le nom « Commission Hailand » (lot C2).
- 📄 Chaque écriture garde : commande, date, montant, nature, personne concernée, statut, référence du paiement, référence du remboursement éventuel.
- 📄 **On ne supprime jamais une écriture d'argent** : une annulation passe par une écriture inverse traçable. (Exception unique : le nettoyage des données de test du 2026-12-07, avec copie de secours `sauvegarde_20261206`, `HAILANDX.md` §103.28.)

## E9. Tableau de bord financier (lot C4)

Les **12 indicateurs** : chiffre d'affaires · dépenses · résultat net · trésorerie · sommes à recevoir · dettes (sommes dues aux vendeurs et aux livreurs) · volume des ventes (GMV) · marge par commande · coût moyen d'une livraison · coût d'acquisition d'un client (CAC) · clients actifs · seuil de rentabilité.

Filtres : aujourd'hui, semaine, mois, année, période au choix ; par zone, vendeur, livreur, catégorie de produits. **Chaque chiffre s'ouvre sur les opérations qui le composent** (un montant dont on ne retrouve pas l'origine ne suffit pas pour gérer).

Indicateurs complémentaires par pôle : Commerce (C5), Flotte et logistique (C6), Croissance et marketing (C7) — voir `HAILANDX.md` §104.

## E10. Budget prévisionnel et seuil de rentabilité

- 📄 **Seuil de rentabilité** = charges fixes du mois ÷ marge contributive moyenne par commande (exemple ChatGPT : 15 000 000 ÷ 15 000 = 1 000 commandes par mois, ≈ 34 par jour).
- ✅ Existe déjà : le **plan d'affaires et prévisionnel** du 2026-11-26 (document Claude Docs privé, `ECOSYSTEME_HAILAND.md` §14) : ≈ 8 100 GNF par commande avec le scooter du livreur, charges ≈ 850 000 GNF/mois + 420 000 par scooter, seuil ≈ 4 commandes par jour. Ses hypothèses sont à vérifier pendant la marche 1.
- 📄 Simulations à **10, 100, 500 et 1 000 commandes par jour** (lot C9).
- 📄 **CAC** = dépenses marketing ÷ nouveaux clients ; **valeur d'un client (LTV)** = nombre de commandes × marge par commande ; comparer les deux.

## E11. Trésorerie et réserve

**Les 5 catégories d'argent 📄** : argent des vendeurs (dû) · argent des livreurs (dû) · argent de Hailand · argent en transit (paiements pas encore réglés par le prestataire) · réserve de sécurité.

- 📄 Construire progressivement une **réserve de plusieurs mois de charges fixes**, distincte des sommes dues.
- 📄 **Rapprochement quotidien** : commandes enregistrées · paiements reçus · sommes réellement versées par le prestataire · sommes dues · versements faits · remboursements. Tout écart est expliqué (exemple : 10 M encaissés en base, 9,7 M reversés → retrouver les 300 000).
- 📄 Besoin en fonds de roulement : les dates d'entrée et de sortie d'argent ne coïncident pas ; une entreprise rentable peut manquer d'argent.
- ✅ Existe déjà : règle de partage des gains du plan d'affaires (réserve, 50 % investisseurs, 40 % croissance, 10 % fondateur).
- ✅ **Décidé (choix laissé à Claude par le fondateur, 2026-12-07)** : **réserve cible = 3 mois de charges fixes** en phase 1 (≈ 2,55 M GNF avec les ≈ 850 000 GNF/mois du plan d'affaires ; recalculée chaque mois à partir du registre des dépenses, lot C3), portée à **6 mois** avant la phase 3 (expansion). Alimentée **en premier** par le résultat de Hailand du mois, avant le partage des gains ; jamais avec l'argent des vendeurs ou des livreurs. Raison : charges fixes encore faibles, mais aucune autre protection contre un remboursement important, un retard de prestataire ou un mois creux.

## E12. Contrôle interne, juridique et fiscal

- 📄 Trois fonctions séparées : **Direction** (décisions), **Gestion financière** (trésorerie, budgets, paiements), **Contrôle** (vérification, rapprochement, anomalies). Une seule personne peut les cumuler au début, mais les opérations sensibles sont contrôlées : l'une prépare un versement, une autre l'approuve, le système l'enregistre, le rapprochement vérifie qu'il est parti (lot C8).
- 📄 Droits limités : un livreur ne modifie pas les commissions ; un vendeur ne modifie pas ses versements ; un administrateur technique n'a pas automatiquement tous les pouvoirs financiers (**rôle « finance »** dans la Console, lot C8).
- 📄 Obligations à organiser tôt : immatriculation (RCCM), contrats vendeurs, conditions des livreurs, CGU, conditions de vente, règles de remboursement et d'annulation, facturation, comptabilité, déclarations fiscales, paiements et données personnelles.
- ⚠️ **À faire valider par un professionnel en Guinée** : le régime fiscal et comptable, et surtout **la garde de l'argent des clients et des vendeurs** (séquestre, reversements) et les conditions des prestataires de paiement. Hailand ne doit pas improviser sur ce point.
- ✅ **Décidé (fondateur, 2026-12-07)** : le **rôle « finance »** est attribué **au fondateur et à son associé** (compte administrateur existant depuis le 2026-10-08, reconnu par son numéro). Ils peuvent donc se contrôler l'un l'autre : un versement préparé par l'un est approuvé par l'autre (lot C8).

---

## Stratégie en quatre phases 📄

| Phase | Objectif | Contenu |
|---|---|---|
| 1 — Validation économique | Prouver qu'une commande est traitée de façon fiable **et rentable** | Petit réseau de vendeurs sérieux, flotte limitée, zone restreinte (Ratoma), suivi précis des dépenses, marge par commande, rapprochement des paiements |
| 2 — Stabilisation | Maîtriser les opérations | Plus de vendeurs, délais, moins d'échecs, meilleure tarification, opérations financières automatisées, réserve |
| 3 — Expansion | Grandir sans dégrader la rentabilité | Nouvelles zones, recrutement de livreurs, partenariats, services, investissements |
| 4 — Diversification | Faire de Hailand un écosystème | Commerce, logistique, adressage, solutions professionnelles, services aux entreprises |

La diversification ne commence que lorsque l'activité principale a des fondations solides. **Hailand est aujourd'hui en phase 1.**

## Les dix erreurs à éviter 📄

| Erreur | Conséquence |
|---|---|
| Confondre volume des ventes et chiffre d'affaires | Surestimer les revenus |
| Considérer l'argent des vendeurs comme celui de Hailand | Dépenser de l'argent qui ne lui appartient pas |
| Sous-estimer le coût des livraisons | Activité déficitaire |
| Fixer les commissions au hasard | Perdre de l'argent ou décourager les vendeurs |
| Faire trop de publicité trop tôt | Épuiser la trésorerie |
| Recruter trop vite | Augmenter les charges fixes |
| Ignorer les remboursements | Sous-estimer les pertes |
| Ne pas rapprocher les paiements | Accumuler des écarts |
| Mélanger dépenses personnelles et professionnelles | Perdre le contrôle de la trésorerie |
| Développer trop de services à la fois | Disperser les ressources |

## Réseau : vendeurs et livreurs 📄

- Distinguer **vendeurs inscrits**, **certifiés** et **actifs** (qui reçoivent des commandes) : 1 000 boutiques inscrites ne sont pas 1 000 partenaires productifs.
- Indicateurs vendeur : ventes, commandes annulées, délai de préparation, taux de rupture, commission générée.
- Au lancement : **un petit réseau de vendeurs sérieux** (respect des commandes, préparation rapide, stock tenu, bonne communication, conditions respectées).

## Décisions du fondateur (Phase 0)

| # | Décision | Réponse (2026-12-07) | Chapitre |
|---|---|---|---|
| 1 | Commission | ✅ 8 % **provisoire** ; **taux par catégorie** à venir ; abonnement plus tard | E4 |
| 2 | Part du livreur | ✅ **90 % gardé**, modifiable à tout moment par le fondateur | E6 |
| 3 | Tarification par zone | ⏳ **à étudier réellement** (données de trajets et de dépenses) | E5 |
| 4 | Frais de paiement : qui les paie | ⏳ **à étudier** (frais réels Chap Chap Pay / Djomy, lot C1) | E3, E8 |
| 5 | Réserve de sécurité | ✅ 3 mois de charges fixes (phase 1), 6 mois avant l'expansion — choix de Claude | E11 |
| 6 | Rôle « finance » | ✅ le fondateur et son associé ; validation croisée des versements | E12 |

**Études à mener** (dans C1, C3, C6) : taux de commission par catégorie, tarification par zone, prise en charge des frais de paiement.

## Journal

| Date | Révision | Changement |
|---|---|---|
| 2026-12-07 | 1 | Création : référentiel économique en 12 chapitres (audit ChatGPT adopté par le fondateur), état réel des réglages lu dans la base, décisions attendues. |
| 2026-12-07 | 2 | Décisions du fondateur : commission provisoire puis par catégorie, abonnement plus tard ; part du livreur 90 % gardée ; tarification par zone et frais de paiement à étudier ; réserve de 3 mois de charges fixes (6 avant l'expansion) ; rôle « finance » au fondateur et à son associé. |
