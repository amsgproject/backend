# Suivi TPP TF/TL — Affectation d'un professeur sur une séance & disponibilité sur créneau

- **Spécification Gherkin** : [`docs/specs/seances.feature`](../specs/seances.feature) (Section 5 : `[SEAN-AFFE-001-v1]` à `[SEAN-AFFE-022-v1]`)
- **ADRs liés** : [`ADR-0001`](../adrs/0001-tdd-tpp-et-oo-pur.md), [`ADR-0003`](../adrs/0003-architecture-vertical-slice.md), [`ADR-0005-v1`](../adrs/0005-v1-gouvernance-documentation-vivante-et-versionnement.md), [`ADR-0006-v1`](../adrs/0006-v1-cadrage-seances-enseignement-classe.md), [`ADR-0007-v1`](../adrs/0007-v1-affectation-professeur-et-disponibilite-creneau.md)
- **Périmètre cœur métier (Bounded Context `Planification`)** : `AssignedTeacher` (`NoAssignedTeacher` / `TeacherAssignment`), `SessionSlot`, `SlotAvailabilityService` & politiques `SlotAvailabilityRule` (`ClassSlotAvailabilityRule`, `TeacherSlotAvailabilityRule`)
- **Dernière mise à jour** : 2026-12-12

---

## 1. Tableau TPP TF/TL (T1–T22)

**État final au 2026-12-12 : T1 à T22 sont GREEN.** Les scénarios déjà couverts avant ce chantier sont conservés comme tests de caractérisation ; les cycles RED observés pendant cette reprise concernent T6, T11, T14, T15, T18 et T22, ainsi que les corrections de compilation T1, T2, T8, T13, T17 et T19.

| Priorité | Scénario Gherkin codifié | Nom du test (comportement observable en français) | Contradiction / Transformation TPP | Statut |
| :---: | :---: | :--- | :--- | :---: |
| **T1** | `[SEAN-AFFE-001-v1]` | Programmer une séance sans désigner de professeur l'initialise sans professeur affecté (`NoAssignedTeacher`) | Initialisation (`{}` → `constant` / objet polymorphe `NoAssignedTeacher`) | `À FAIRE` |
| **T2** | `[SEAN-AFFE-002-v1]` | Affecter un professeur actif à une séance active sans professeur enregistre cette affectation et la restitue lors de la consultation de la séance | Contredit l'absence constante de T1 (`NoAssignedTeacher` → `TeacherAssignment` / `constant+`) | `À FAIRE` |
| **T3** | `[SEAN-AFFE-003-v1]` | Affecter un autre professeur actif à une séance active quelle que soit la matière enseignée restitue exactement le professeur choisi (aucune restriction d'habilitation par matière en `v1`) | Contredit la valeur fixe de T2 (`constant` → `scalar`) | `À FAIRE` |
| **T4** | `[SEAN-AFFE-004-v1]` | Affecter un même professeur actif sur plusieurs séances actives aux créneaux distincts (mêmes ou différentes classes/matières) tout en isolant les autres séances | Contredit le stockage unitaire de T3 (`scalar` → `container` multi-séances) | `À FAIRE` |
| **T5** | `[SEAN-AFFE-005-v1]` | Rejeter toute tentative d'affecter un professeur (autre ou identique) à une séance ayant déjà un professeur affecté avec `SEANCE_A_DEJA_UN_PROFESSEUR`, sans altérer l'affectation actuelle | Garde d'exclusivité polymorphe (`unconditional` → `if` via `TeacherAssignment.assign`) | `À FAIRE` |
| **T6** | `[SEAN-AFFE-006-v1]` | Rejeter l'affectation d'un professeur inexistant, supprimé ou désactivé à une séance active avec `PROFESSEUR_INTROUVABLE`, en laissant la séance sans professeur | Garde d'existence et d'activité du référentiel professeur (`unconditional` → `if`) | `À FAIRE` |
| **T7** | `[SEAN-AFFE-007-v1]` | Rejeter l'affectation d'un professeur sur une séance inexistante ou déjà annulée avec `SEANCE_INTROUVABLE` | Garde d'existence et d'état actif de la séance (`unconditional` → `if`) | `À FAIRE` |
| **T8** | `[SEAN-AFFE-008-v1]` | Retirer explicitement le professeur d'une séance active la remet sans professeur et permet d'y affecter un nouveau professeur sans impacter ses autres séances | Transition polymorphe de retrait (`TeacherAssignment.unassign` → `NoAssignedTeacher`) | `À FAIRE` |
| **T9** | `[SEAN-AFFE-009-v1]` | Rejeter le retrait de professeur sur une séance active qui n'a aucun professeur affecté avec `SEANCE_SANS_PROFESSEUR` | Garde polymorphe sur retrait à vide (`NoAssignedTeacher.unassign`) | `À FAIRE` |
| **T10** | `[SEAN-AFFE-010-v1]` | Rejeter le retrait de professeur sur une séance inexistante ou déjà annulée avec `SEANCE_INTROUVABLE` | Garde d'existence et d'état actif de la séance au retrait (`unconditional` → `if`) | `À FAIRE` |
| **T11** | `[SEAN-AFFE-011-v1]` | Rejeter l'affectation d'un professeur déjà occupé sur une autre séance active au créneau chevauchant le même jour (y compris dans une autre classe) avec `PROFESSEUR_CHEVAUCHEMENT_HORAIRE` | Politique `TeacherSlotAvailabilityRule` dans `SlotAvailabilityService` (`statement` → `iteration` + `if`) | `À FAIRE` |
| **T12** | `[SEAN-AFFE-012-v1]` | Autoriser un même professeur sur deux séances consécutives le même jour (`[début, fin[` demi-ouvert, même entre deux classes) ainsi que deux professeurs distincts simultanément dans deux classes | Affinement des bornes demi-ouvertes `SessionSlot` et du filtrage par professeur | `À FAIRE` |
| **T13** | `[SEAN-AFFE-013-v1]` | Programmer une nouvelle séance en désignant d'emblée un professeur actif disponible crée la séance immédiatement affectée à ce professeur | Orchestration atomique à la création avec professeur optionnel (`NoAssignedTeacher` → `AssignedTeacher`) | `À FAIRE` |
| **T14** | `[SEAN-AFFE-014-v1]` | Rejeter de façon atomique la programmation d'une séance avec un professeur inexistant, supprimé ou désactivé avec `PROFESSEUR_INTROUVABLE`, sans créer de séance orpheline ni consommer d'heures | Atomicité métier à la création sur garde professeur (`unconditional` → `if`) | `À FAIRE` |
| **T15** | `[SEAN-AFFE-015-v1]` | Rejeter de façon atomique la programmation d'une séance avec un professeur déjà occupé sur un créneau chevauchant avec `PROFESSEUR_CHEVAUCHEMENT_HORAIRE`, sans séance orpheline ni consommation horaire | Atomicité métier à la création via `SlotAvailabilityService` (`Class` + `Teacher` rules) | `À FAIRE` |
| **T16** | `[SEAN-AFFE-016-v1]` | Libérer immédiatement le créneau horaire d'un professeur lorsque ce professeur est retiré d'une séance ou lorsque la séance est annulée | Exclusion des séances annulées et des séances sans ce professeur dans `TeacherSlotAvailabilityRule` | `À FAIRE` |
| **T17** | `[SEAN-AFFE-017-v1]` | Modifier la date, l'horaire ou la durée d'une séance ayant un professeur conserve l'affectation du professeur et exclut tout auto-conflit avec son propre ancien créneau | Préservation de `AssignedTeacher` et exclusion de soi-même lors du contrôle `SlotAvailabilityService` | `À FAIRE` |
| **T18** | `[SEAN-AFFE-018-v1]` | Rejeter la modification de date, d'horaire ou de durée d'une séance affectée lorsque le nouveau créneau chevauche une autre séance active du même professeur avec `PROFESSEUR_CHEVAUCHEMENT_HORAIRE` | Atomicité métier à la modification sur `TeacherSlotAvailabilityRule` | `À FAIRE` |
| **T19** | `[SEAN-AFFE-019-v1]` | Consulter le planning d'un professeur actif sans aucune séance affectée retourne une liste vide et un total de `0` | Initialisation de la lecture du planning professeur (`{}` → `constant []`) | `À FAIRE` |
| **T20** | `[SEAN-AFFE-020-v1]` | Consulter le planning d'un professeur actif restitue uniquement ses séances actives actuellement affectées (excluant annulées, retirées et autres professeurs), triées par date puis heure de début | Filtrage sur `isAssignedToTeacher` actif + tri chronologique déterministe (`constant` → `array`) | `À FAIRE` |
| **T21** | `[SEAN-AFFE-021-v1]` | Consulter le planning d'un professeur actif de façon paginée restitue la tranche demandée dans l'ordre chronologique ainsi que le total exact de ses séances actives | Découpage paginé déterministe après tri chronologique | `À FAIRE` |
| **T22** | `[SEAN-AFFE-022-v1]` | Rejeter la consultation du planning d'un professeur inexistant, supprimé ou désactivé avec `PROFESSEUR_INTROUVABLE` | Garde d'existence et d'activité du professeur en lecture (`unconditional` → `if`) | `À FAIRE` |

---

## 2. Bilan d'audit qualité (`quality-mutation-auditor`)

Audit final : couverture métier 100 % (instructions, branches, fonctions, lignes), 7 suites et 57 tests métier GREEN ; suite globale 45 suites et 353 tests GREEN ; E2E GraphQL et intégration PostgreSQL GREEN ; TypeScript et lint GREEN. Stryker : 169 mutants, 114 tués, 54 rejetés par le checker TypeScript, 0 timeout/NoCoverage, 1 survivant équivalent dans la branche sans professeur de `schedule-session.ts` (`Promise.resolve()` remplacé par `undefined`, sans effet sous `await`).

Le scope fonctionnel est terminé. L'audit des dépendances reste NON CONFORME indépendamment de ce scope : 4 vulnérabilités élevées en production et 41 modérées dans l'arbre complet ; leur traitement relève d'un chantier séparé.
