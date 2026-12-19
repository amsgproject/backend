# Suivi TPP TF/TL — Séances d'enseignement d'une classe

- **Spécification Gherkin** : [`docs/specs/seances.feature`](../specs/seances.feature)
- **ADRs liés** : [`ADR-0001`](../adrs/0001-tdd-tpp-et-oo-pur.md), [`ADR-0002`](../adrs/0002-modele-programme-maquette-enseignement.md), [`ADR-0003`](../adrs/0003-architecture-vertical-slice.md), [`ADR-0004`](../adrs/0004-attribution-programme-classe.md), [`ADR-0005-v1`](../adrs/0005-v1-gouvernance-documentation-vivante-et-versionnement.md), [`ADR-0006-v1`](../adrs/0006-v1-cadrage-seances-enseignement-classe.md)
- **Implémentation cœur métier (Vertical Slice)** : `src/sessions/` (`session.ts`, `session-slot.ts`, `session-duration.ts`, `teaching-hours-service.ts`, `in-memory-session-adapters.ts`, et 6 slices + leurs 6 specs Vertical Slice)
- **Dernière mise à jour** : 2026-12-11
- **Révision documentaire des colonnes TPP** : 2026-12-13 ; bilan historique conservé, sans nouvelle exécution propre à ce document.

---

## 1. Tableau TPP TF/TL (30 / 30 `GREEN`)

**Lecture des colonnes** : les identifiants locaux ne sont pas des rangs TPP. Le « Rang TPP » suit la [référence des 14 transformations](../../.agents/skills/tdd-tpp-emergent/references/tpp-priorities.md). Un rang numérique correspond uniquement à une transformation canonique explicitement nommée dans le suivi historique ; il ne prouve pas un cycle RED observé. « à confirmer » signale une transformation composite, non canonique, une simple caractérisation ou une trace insuffisante. Les justifications historiques sont conservées dans « Transformation TPP » ; aucun ordre chronologique n’est réinventé.

| Scénario / priorité locale | Rang TPP | Scénario Gherkin codifié | Nom du test (comportement observable en français) | Transformation TPP | Statut |
| :---: | :---: | :---: | :--- | :--- | :---: |
| **S1** | à confirmer | `[SEAN-CONS-001-v1]` | Consulter la liste globale des séances d'une classe active sans séance programmée (y compris lorsqu'elle ne suit encore aucun programme) retourne une liste vide | Initialisation (`{}` → `constant []`) | `GREEN` |
| **S2** | à confirmer | `[SEAN-PROG-001-v1]` | Programmer une première séance pour un enseignement du programme d'une classe sans préciser de durée applique la durée par défaut de `120` minutes (`2h`) | Contredit la liste vide constante de S1 (`constant` → `constant+` / `scalar`) | `GREEN` |
| **S3** | 4 | `[SEAN-PROG-002-v1]` | Programmer une séance avec une durée personnalisée explicite (`>= 120` min) à une date calendaire passée ou future conserve exactement la date, l'heure de début et la durée choisies | Contredit la durée fixe `120` de S2 (`constant` → `scalar`) | `GREEN` |
| **S4** | à confirmer | `[SEAN-PROG-003-v1]` | Programmer plusieurs séances sur différentes matières du programme tout en isolant les séances propres à chaque classe | Contredit le stockage scalaire unique de S3 (`scalar` → `array` / `container` par classe) | `GREEN` |
| **S5** | 6 | `[SEAN-PROG-004-v1]` | Rejeter la programmation d'une séance sur une classe inexistante ou supprimée logiquement avec `CLASS_NOT_FOUND` | Garde d'existence de classe (`unconditional` → `if`) | `GREEN` |
| **S6** | 6 | `[SEAN-PROG-005-v1]` | Rejeter la programmation d'une séance sur une classe active sans programme attribué avec `CLASS_WITHOUT_PROGRAM` | Garde d'attribution polymorphe (`unconditional` → `if`) | `GREEN` |
| **S7** | 6 | `[SEAN-PROG-006-v1]` | Rejeter la programmation d'une séance pour une matière absente du programme suivi par la classe avec `COURSE_NOT_IN_PROGRAM` | Garde d'appartenance à la maquette (`unconditional` → `if`) | `GREEN` |
| **S8** | 6 | `[SEAN-PROG-007-v1]` | Rejeter la programmation d'une séance dont la date calendaire est mal formée ou inexistante avec `TEACHING_SESSION_DATE_INVALID` | Validation intrinsèque Value Object Date (`unconditional` → `if`) | `GREEN` |
| **S9** | 6 | `[SEAN-PROG-008-v1]` | Rejeter la programmation d'une séance dont l'heure de début `HH:mm` est invalide avec `TEACHING_SESSION_START_TIME_INVALID` | Validation intrinsèque Value Object Heure (`unconditional` → `if`) | `GREEN` |
| **S10** | 6 | `[SEAN-PROG-009-v1]` | Rejeter la programmation d'une séance dont la durée n'est pas un entier supérieur ou égal à `120` minutes avec `TEACHING_SESSION_DURATION_INVALID` | Validation intrinsèque Value Object Durée (`unconditional` → `if`) | `GREEN` |
| **S11** | 6 | `[SEAN-PROG-010-v1]` | Rejeter toute séance débordant au-delà de `24:00` avec `TEACHING_SESSION_EXCEEDS_DAY` tout en acceptant une fin exacte à `24:00` (`1440` min) | Validation intrinsèque du créneau journalier (`unconditional` → `if` sur borne exacte) | `GREEN` |
| **S12** | à confirmer | `[SEAN-PROG-011-v1]` | Rejeter toute séance chevauchant totalement ou partiellement une autre séance active de la même classe à la même date avec `TEACHING_SESSION_OVERLAP` | Invariant collectif d'agenda de classe (`statement` → `while`/`iteration` + `if`) | `GREEN` |
| **S13** | 12 | `[SEAN-PROG-012-v1]` | Autoriser les séances consécutives le même jour dans une même classe (`[début, fin[` demi-ouvert) ainsi que les créneaux simultanés dans deux classes distinctes | Affinement des bornes demi-ouvertes et du périmètre par classe (`expression` → `function`) | `GREEN` |
| **S14** | à confirmer | `[SEAN-CONS-002-v1]` | Consulter les séances actives d'une classe par ordre chronologique (date puis heure de début) et rejeter la consultation d'une classe introuvable ou supprimée avec `CLASS_NOT_FOUND` | Tri déterministe et garde d'existence en lecture | `GREEN` |
| **S15** | 6 | `[SEAN-PROG-013-v1]` | Rejeter dès la première séance une programmation dont la durée dépasse le volume horaire annuel (`heures × 60` min) avec `TEACHING_SESSION_HOURS_EXCEEDED` | Plafond horaire initial (`unconditional` → `if` sur `heures × 60`) | `GREEN` |
| **S16** | à confirmer | `[SEAN-PROG-014-v1]` | Autoriser le cumul de séances jusqu'à atteindre exactement `100 %` du volume annuel en minutes puis rejeter tout dépassement avec `TEACHING_SESSION_HOURS_EXCEEDED` | Agrégation des durées actives (`scalar` → `iteration` / somme cumulée) | `GREEN` |
| **S17** | à confirmer | `[SEAN-PROG-015-v1]` | Isoler strictement le plafond du volume horaire par couple `(classe, enseignement)` entre matières d'une même classe et entre classes partageant le même programme | Filtrage du cumul par `(classe, enseignement)` | `GREEN` |
| **S18** | à confirmer | `[SEAN-SUIV-001-v1]` | Consulter le bilan horaire d'un enseignement non encore démarré pour une classe (`0` min programmée, total `heures × 60` min, solde restant intégral, `0` séance) | Initialisation du bilan horaire (`{}` → `constant 0` programmé) | `GREEN` |
| **S19** | à confirmer | `[SEAN-SUIV-002-v1]` | Consulter la progression du bilan horaire d'un enseignement démarré (cumul des minutes programmées, solde restant diminué d'autant, nombre de séances actives) | Contredit le `0` constant de S18 (`constant` → `iteration` / agrégation) | `GREEN` |
| **S20** | à confirmer | `[SEAN-CONS-003-v1]` | Consulter uniquement les séances programmées pour un enseignement donné d'une classe (avec rejets `CLASS_NOT_FOUND`, `CLASS_WITHOUT_PROGRAM`, `COURSE_NOT_IN_PROGRAM`) | Filtrage par matière et gardes de maquette en lecture | `GREEN` |
| **S21** | à confirmer | `[SEAN-SUIV-003-v1]` | Isoler le bilan horaire par couple `(classe, enseignement)` entre plusieurs matières d'une classe et entre deux classes partageant le même programme | Isolation multi-enseignements et multi-classes du bilan | `GREEN` |
| **S22** | à confirmer | `[SEAN-SUIV-004-v1]` | Rejeter la consultation du bilan horaire pour une classe introuvable (`CLASS_NOT_FOUND`) ou une classe active sans programme attribué (`CLASS_WITHOUT_PROGRAM`) | Gardes d'existence et d'attribution sur le suivi | `GREEN` |
| **S23** | à confirmer | `[SEAN-SUIV-005-v1]` | Rejeter la consultation du bilan horaire pour une matière absente du programme suivi par la classe (`COURSE_NOT_IN_PROGRAM`) | Garde de maquette sur le suivi | `GREEN` |
| **S24** | à confirmer | `[SEAN-CYCL-001-v1]` | Annuler (supprimer logiquement) une séance programmée la retire des vues actives, restitue son crédit horaire et libère son créneau dans la classe | Mutation d'état logique (`active` → `annulée`) et exclusion des agrégats actifs | `GREEN` |
| **S25** | 6 | `[SEAN-CYCL-002-v1]` | Rejeter l'annulation d'une séance inexistante, déjà annulée, étrangère à la classe (`TEACHING_SESSION_NOT_FOUND`) ou sur une classe introuvable (`CLASS_NOT_FOUND`) | Gardes d'annulation idempotente/stricte (`unconditional` → `if`) | `GREEN` |
| **S26** | à confirmer | `[SEAN-CYCL-003-v1]` | Modifier la date ou l'horaire d'une séance sans redéfinir sa durée conserve sa durée actuelle et exclut toute auto-collision avec son propre ancien créneau | Conservation de l'état courant et exclusion de soi-même lors du contrôle de collision | `GREEN` |
| **S27** | à confirmer | `[SEAN-CYCL-004-v1]` | Modifier la durée d'une séance recalcule exactement le bilan horaire en remplaçant l'ancienne durée sans double comptabilisation | Exclusion de soi-même lors du contrôle et du recalcul du plafond horaire | `GREEN` |
| **S28** | à confirmer | `[SEAN-CYCL-005-v1]` | Rejeter toute modification violant les règles intrinsèques (`TEACHING_SESSION_DATE_INVALID`, `TEACHING_SESSION_START_TIME_INVALID`, `TEACHING_SESSION_DURATION_INVALID`, `TEACHING_SESSION_EXCEEDS_DAY`) sans altérer la séance initiale | Atomicité métier et réutilisation des invariants intrinsèques | `GREEN` |
| **S29** | à confirmer | `[SEAN-CYCL-006-v1]` | Rejeter toute modification provoquant un chevauchement avec une autre séance active (`TEACHING_SESSION_OVERLAP`) ou un dépassement du volume annuel (`TEACHING_SESSION_HOURS_EXCEEDED`) | Atomicité métier sur invariants collectifs à la modification | `GREEN` |
| **S30** | à confirmer | `[SEAN-CYCL-007-v1]` | Rejeter la modification d'une séance inexistante, déjà annulée, étrangère à la classe (`TEACHING_SESSION_NOT_FOUND`) ou sur une classe introuvable (`CLASS_NOT_FOUND`) | Gardes d'existence et d'appartenance à la modification | `GREEN` |

---

## 2. Bilan d'audit qualité (`quality-mutation-auditor`)

| Indicateur | Résultat |
| :--- | :--- |
| **Tests unitaires** | **7 suites / 38 tests passés** (6 specs Vertical Slice de `src/sessions/` + `catalogue-erreurs.spec.ts`) |
| **Couverture Jest** | **100 % Stmts \| 100 % Branch \| 100 % Funcs \| 100 % Lines** sur les 10 fichiers de production de `src/sessions/` |
| **StrykerJS (mutation testing)** | **100.00 %** (`0 survived`, `0 timeout`, `0 no cov`) |
| **Audit statique OO + Vertical Slice + Soft Delete** | **CONFORME (11 / 11)** (100 % anglais, 0 `static`, 0 helper, objets nés valides, 0 VO anémique, 0 `null` / 0 `?`, boîte noire *Tell, Don't Ask* via `Session.validateWithinClassTeaching`, 0 mock, déclaratif `0 for/while/let`, stateless Vertical Slice, soft delete partout) |
| **E2E GraphQL (`test/sessions.e2e-spec.ts`)** | **2 / 2 passés** (RBAC `NON_AUTHENTIFIE` / `INTERDIT` + cycle complet + DataLoader `1` chargement de classe pour `3` séances) |
| **Intégration PostgreSQL 17 (`test/sessions-persistence.integration-spec.ts`)** | **2 / 2 passés** sur conteneur éphémère Testcontainers (isolation quota par classe, non-chevauchement, soft delete, prérequis inter-modules `ClassesModule` & `ProgramsModule`) |
| **ESLint (sans `--fix`) & `tsc --noEmit` & `nest build`** | **0 erreur, 0 warning** sur `src/sessions/` et `test/sessions*` |
