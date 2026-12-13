# Suivi TPP TF/TL — Module `classes` & Attribution d'un programme à une classe

- **Spécification Gherkin** : [`docs/specs/attribution-programme-classe.feature`](../specs/attribution-programme-classe.feature)
- **ADRs liés** : [`ADR-0001`](../adrs/0001-tdd-tpp-et-oo-pur.md), [`ADR-0003`](../adrs/0003-architecture-vertical-slice.md), [`ADR-0004`](../adrs/0004-attribution-programme-classe.md)
- **Implémentation cœur métier (Vertical Slice)** : `src/classes/` (`school-class.ts`, `assigned-program.ts`, `class-description.ts`, `in-memory-school-class-adapters.ts`, slices CRUD `create-school-class`, `get-school-class`, `list-school-classes-page`, `update-school-class`, `delete-school-class`, et 4 slices métier d'attribution + leurs `.spec.ts` : `get-class-program`, `assign-program`, `unassign-program`, `list-classes-by-program`)
- **Dernière mise à jour** : 2026-12-11
- **Révision documentaire des colonnes TPP** : 2026-12-13 ; bilan historique conservé, sans nouvelle exécution propre à ce document.

---

## 1. Tableau TPP TF/TL (15 / 15 `GREEN` + contrat de pagination)

**Lecture des colonnes** : les identifiants locaux ne sont pas des rangs TPP. Le « Rang TPP » suit la [référence des 14 transformations](../../.agents/skills/tdd-tpp-emergent/references/tpp-priorities.md). Un rang numérique correspond uniquement à une transformation canonique explicitement nommée dans le suivi historique ; il ne prouve pas un cycle RED observé. « à confirmer » signale une transformation composite, non canonique, une simple caractérisation ou une trace insuffisante. Les justifications historiques sont conservées dans « Transformation TPP » ; aucun ordre chronologique n’est réinventé.

| Scénario / priorité locale | Rang TPP | Nom du test (comportement observable en français) | Transformation TPP | Statut |
| :---: | :---: | :--- | :--- | :---: |
| **A1** | à confirmer | Consulter l'état d'attribution d'une classe active sans programme (ex. *4ème A*) indique qu'aucun programme ne lui est attribué | Initialisation (`{}` → `nil` / `constant` absence de programme) | `GREEN` |
| **A2** | à confirmer | Attribuer un programme existant (y compris un programme sans encore aucun enseignement, ex. *Programme 1*) à une classe active sans programme (*4ème A*) permet de retrouver l'identifiant de *Programme 1* en consultant l'état d'attribution de *4ème A* | Contredit l'absence constante de A1 (`nil` → `constant` / `constant+`) | `GREEN` |
| **A3** | 4 | Attribuer un autre programme existant (ex. *Programme 2*) à une classe active (*4ème B*) permet de retrouver exactement l'identifiant de *Programme 2* en consultant l'état d'attribution de *4ème B* | Contredit la valeur fixe de A2 (`constant` → `scalar`) | `GREEN` |
| **A4** | à confirmer | Attribuer *Programme 1* à *4ème A* et *Programme 1* à *4ème B*, *Programme 2* à *3ème A*, tandis que *4ème C* reste sans programme, permet à chaque classe de restituer son propre état | Contredit le stockage unique de A3 (`scalar` → `array` → `container` par classe) | `GREEN` |
| **A5** | 6 | Tenter d'attribuer un programme (autre ou identique) à une classe qui suit déjà un programme est rejeté avec `CLASSE_A_DEJA_UN_PROGRAMME`, et la classe conserve son programme actuel | Contredit l'écrasement inconditionnel de A4 (`unconditional` → `if` polymorphe dans `ProgramAssignment`) | `GREEN` |
| **A6** | 6 | Attribuer un programme inexistant à une classe active est rejeté avec `PROGRAMME_INTROUVABLE`, et la classe reste sans programme | Contredit A2–A5 (`unconditional` → `if` via `ProgramCatalog.ensureExists`) | `GREEN` |
| **A7** | à confirmer | Attribuer un programme existant à une classe inexistante ou supprimée logiquement est rejeté avec `CLASSE_INTROUVABLE` | Contredit A2–A6 (`SchoolClassRepository.getById`) | `GREEN` |
| **A8** | à confirmer | Consulter l'état d'attribution d'une classe inexistante ou supprimée logiquement est rejeté avec `CLASSE_INTROUVABLE` | Contredit A1–A4 (`SchoolClassRepository.getById`) | `GREEN` |
| **A9** | à confirmer | Retirer le programme suivi par *4ème A* (alors que *4ème B* suit aussi *Programme 1*) la remet sans programme et permet ensuite de lui attribuer *Programme 2*, sans impacter *4ème B* | Contredit l'absence d'opération de retrait (`ProgramAssignment.unassign`) | `GREEN` |
| **A10** | à confirmer | Retirer le programme d'une classe active qui n'a aucun programme attribué est rejeté avec `CLASSE_SANS_PROGRAMME` | Contredit un retrait silencieux (`NoAssignedProgram.unassign`) | `GREEN` |
| **A11** | à confirmer | Retirer le programme d'une classe inexistante ou supprimée logiquement est rejeté avec `CLASSE_INTROUVABLE` (distincte de `CLASSE_SANS_PROGRAMME`) | Filet de contrat sur `UnassignProgram` (`SchoolClassRepository.getById`) | `GREEN` |
| **A12** | à confirmer | Consulter la liste des classes qui suivent un programme existant qu'aucune classe ne suit encore retourne une liste vide | Contredit l'absence de consultation inverse (`{}` → `constant []`) | `GREEN` |
| **A13** | à confirmer | Consulter la liste des classes qui suivent *Programme 1* retourne uniquement les classes actives qui le suivent (ni celle dont le programme a été retiré, ni celle sur *Programme 2*, ni celle sans programme) | Contredit la liste vide constante de A12 (`constant` → `array` + filtrage `followsProgram`) | `GREEN` |
| **A14** | à confirmer | Après suppression logique de *4ème A*, consulter la liste des classes qui suivent *Programme 1* ne retourne plus que *4ème B* | Contredit A13 en filtrant sur les seules classes actives | `GREEN` |
| **A15** | à confirmer | Consulter la liste des classes qui suivent un programme inexistant est rejeté avec `PROGRAMME_INTROUVABLE` | Contredit A12–A14 (`ProgramCatalog.ensureExists`) | `GREEN` |

---

## 2. Bilan d'audit qualité

| Indicateur | Résultat |
| :--- | :--- |
| **Tests unitaires attribution** | **4 suites / 16 tests passés** (**A1–A15** + contrat de pagination) + `catalogue-erreurs.spec.ts` |
| **Couverture Jest (slices & cœur attribution)** | **100 % Stmts \| 100 % Branch \| 100 % Funcs \| 100 % Lines** sur `assigned-program.ts`, `assign-program.ts`, `unassign-program.ts`, `get-class-program.ts`, `list-classes-by-program.ts` |
| **StrykerJS (mutation testing)** | **100.00 %** (`9 killed`, `1 timeout`, `0 survived`, `0 no cov`) |
| **E2E GraphQL (`test/classes.e2e-spec.ts`)** | **2 / 2 passés** (RBAC `NOT_AUTHENTICATED` / `FORBIDDEN` + cycle complet + vérification DataLoader `1` chargement pour `2` classes partageant le même programme) |
| **Intégration PostgreSQL 17 (`test/classes-persistence.integration-spec.ts`)** | **4 / 4 passés** sur conteneur éphémère Testcontainers (index unique partiel + soft delete + persistance sans `null` + rejet programme supprimé + pagination inverse) |
| **Audit statique OO + Vertical Slice + Soft Delete** | **CONFORME (11 / 11)** |
| **ESLint (sans `--fix`) & `tsc --noEmit` & `nest build`** | **0 erreur, 0 warning** |
