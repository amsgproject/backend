# Suivi TPP TF/TL — Pointage d'arrivée par QR

- **Spécification Gherkin** : [pointage.feature](../specs/pointage.feature), `POIN-ARRI-001-v1` à `POIN-ARRI-010-v1`.
- **ADRs liés** : [ADR-0001](../adrs/0001-tdd-tpp-et-oo-pur.md), [ADR-0008-v1](../adrs/0008-v1-pointage-arrivee-par-qr.md).
- **Référence TPP** : [les 14 transformations ordonnées](../../.agents/skills/tdd-tpp-emergent/references/tpp-priorities.md).
- **Dernière mise à jour** : 2026-12-13.

## 1. Tableau de suivi rétrospectif

Les identifiants `PO1` à `PO10` sont des repères locaux, distincts des rangs TPP. Ce tableau a été établi après l'implémentation : les tests attestent les comportements, mais ne permettent pas de reconstituer les transformations minimales successives RED → GREEN. Tous les rangs restent donc **à confirmer**. Les transformations candidates ci-dessous sont des pistes explicites de classification, pas un historique TDD attesté ni un nouvel ordre de développement.

| Scénario / priorité locale | Rang TPP | Scénario Gherkin codifié | Nom du test / comportement | Transformation TPP | Statut | Preuve et limite |
| :---: | :---: | :--- | :--- | :--- | :---: | :--- |
| **PO1** | à confirmer | `POIN-ARRI-001-v1` | Accepter l'arrivée et créditer la durée complète | Candidat : rang 4, `constant` → `scalar`, pour restituer la durée reçue ; aucun Super Green constant antérieur n'est tracé. | `GREEN` | Intégration : arrivée enregistrée, 120 minutes prévues et créditées. L'exemple est à 08:00 plutôt qu'à 08:10. |
| **PO2** | à confirmer | `POIN-ARRI-002-v1` | Inclure les deux bornes configurées | Candidat : rang 6, `unconditional` → `if`, pour une première garde ; un simple affinage d'une comparaison existante ne prouverait pas cette transformation. | `GREEN` | Unitaire : 07:30 et 08:30 acceptés, une milliseconde hors des bornes rejetée. |
| **PO3** | à confirmer | `POIN-ARRI-003-v1` | Refuser un second pointage sans double crédit | Candidat : rang 6, `unconditional` → `if` ; la protection transactionnelle et la contrainte d'unicité ne suffisent pas à établir le rang du cycle métier. | `GREEN` | Unitaire : doublon rejeté. Intégration : deux scans simultanés, une acceptation et un refus conservé. |
| **PO4** | à confirmer | `POIN-ARRI-004-v1` | Refuser une arrivée après fermeture pendant le cours | Candidats : rang 6 pour une garde nouvelle ou rang 14, `case`, pour distinguer les motifs ; historique insuffisant pour choisir. | `GREEN` | Unitaire : arrivée à 09:00 rejetée pour une séance de 08:00 à 10:00 ; borne supérieure également testée à +1 ms. L'assertion générique `toThrow()` atteste le refus, pas son code ou motif exact. |
| **PO5** | à confirmer | `POIN-ARRI-005-v1` | Refuser l'absence de séance affectée | Candidats : rang 1, `{}` → `nil` (exception initiale), ou rang 6 si la garde a été ajoutée ensuite ; ordre non tracé. | `GREEN` | Unitaire : collection vide, motif « Aucune séance ». Intégration : plus de séance éligible après annulation. |
| **PO6** | à confirmer | `POIN-ARRI-006-v1` | Choisir la séance non pointée la plus proche | Candidat : rang 7, `scalar` → `array`, si la sélection a commencé par une seule séance ; ni le tri ni le filtrage ne correspondent seuls à une entrée canonique TPP. | `GREEN` | Unitaire : proximité, séance déjà pointée, égalité par début puis identifiant. Intégration : deux scans sélectionnent successivement deux séances. |
| **PO7** | à confirmer | `POIN-ARRI-007-v1` | Accepter une fenêtre traversant minuit | Aucune transformation nouvelle attestée : le calcul temporel existant peut déjà satisfaire ce cas de caractérisation. | `GREEN` | Unitaire : séance à minuit, arrivée à 23:30 la veille ; même frontière de jour, données différentes de l'exemple Gherkin. |
| **PO8** | à confirmer | `POIN-ARRI-008-v1` | Isoler et paginer l'historique personnel | Candidat : rang 7 pour passer d'un résultat unique à une collection ; isolation, ordre et pagination sont plusieurs comportements et ne justifient pas un rang unique sans trace. | `GREEN` | Intégration : taille de page, total, page vide et autre professeur sans résultat. L'ordre avec plusieurs horodatages distincts n'est pas explicitement asserté. |
| **PO9** | à confirmer | `POIN-ARRI-009-v1` | Conserver le motif du refus sans pointage accepté | Candidat : rang 5, `statement` → `statements`, pour ajouter l'enregistrement d'une tentative ; absence de trace du code minimal antérieur. | `GREEN` | Intégration : refus de doublon et de QR conservés ; QR brut absent des tentatives persistées. |
| **PO10** | à confirmer | `POIN-ARRI-010-v1` | Refuser un QR invalide ou expiré | Candidat : rang 6 pour une garde ; réutiliser une validation déjà disponible peut être une caractérisation, sans nouvelle transformation. | `GREEN` | Intégration : QR altéré, expiré et borne révoquée refusés. |

## 2. Bilan et portée de la validation

Résultats communiqués par `quality-mutation-auditor` après exécution indépendante le 2026-12-13 vers 03:18 :

| Contrôle | Résultat attesté |
| :--- | :--- |
| `src/pointages/clocking-window.spec.ts` | 5 tests GREEN ; couverture de `clocking-window.ts` à 100 % des instructions, branches, fonctions et lignes. |
| `test/clockings.integration-spec.ts` | 9 tests GREEN, PostgreSQL et contrat GraphQL. |
| Suite unitaire globale | 46 suites / 358 tests GREEN. |
| Build, lint ciblé et `git diff --check` | GREEN lors de cet audit. |
| Stryker du module pointage | Non attesté par les résultats reçus pour ce suivi. |
| Traçabilité RED → Super Green → Refactor | Non reconstituable à partir des tests finaux ; rangs à confirmer. |

`GREEN` désigne ici le comportement exercé par les tests indiqués, pas l'exécution automatique littérale du fichier Gherkin. Les écarts de données et les assertions manquantes sont signalés dans chaque ligne. La couverture de `clocking-window.ts` ne vaut pas couverture à 100 % de tout le module, de ses adaptateurs ou de ses migrations.

Les tests d'intégration couvrent aussi l'annulation du crédit, la concurrence avec annulation/modification, les profils inactifs ou absents, les restrictions GraphQL et la migration. Ils ne créent pas rétroactivement des scénarios Gherkin ni des cycles TPP supplémentaires dans ce tableau.
