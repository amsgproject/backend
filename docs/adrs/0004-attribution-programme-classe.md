# ADR-0004 : Module `classes` et attribution d'un programme pédagogique à une classe

- **Statut** : Accepté
- **Date** : 2026-12-11

## Contexte

Un programme pédagogique (`Program`) est défini indépendamment des classes et des années scolaires afin d'être réutilisé par plusieurs classes simultanément (ex. *4ème A* et *4ème B*). Une classe (`SchoolClass`) doit pouvoir se voir attribuer le programme qu'elle suit, sous la règle métier stricte qu'**une classe ne peut suivre qu'un seul programme à la fois**. Lorsqu'une classe doit changer de programme sans impacter les autres classes qui partagent son programme actuel, son programme actuel est d'abord retiré, puis un nouveau programme lui est attribué.

## Décisions

1. **État d'attribution polymorphe sans `null` ni drapeau booléen (`AssignedProgram`)** :
   - `NoAssignedProgram` représente une classe sans programme attribué : accepte `assign(programId)` et rejette `unassign()` avec `CLASSE_SANS_PROGRAMME` (409).
   - `ProgramAssignment` représente une classe qui suit `programId` : rejette toute nouvelle attribution `assign(...)` (autre programme ou même programme) avec `CLASSE_A_DEJA_UN_PROGRAMME` (409), accepte `unassign()` vers `NoAssignedProgram`, et évalue `matches(programId)`.
   - `SchoolClass` délègue par messages (`Tell, Don't Ask`) sans aucun `if` d'inspection d'état interne ni attribut nullable.
2. **Découplage inter-modules via port métier (`ProgramCatalog`)** :
   - Le module `classes` n'accède jamais directement à la table `programs`.
   - L'adaptateur `GetProgramCatalog` implémente `ProgramCatalog` en déléguant à la vertical slice `GetProgram` exportée par `ProgramsModule`.
3. **Persistance relationnelle sans `null` et index unique partiel** :
   - La table `classes` persiste `has_assigned_program` (`boolean`, défaut `false`) et `assigned_program_id` (`varchar`, défaut `''`, indexé), garantissant zéro `NULL` applicatif en base pour l'état métier.
   - L'unicité insensible à la casse du nom de classe est garantie parmi les classes actives et protégée par l'index unique partiel `UQ_classes_name_active` (`WHERE "deleted_at" IS NULL`), permettant de recréer une classe portant le nom d'une classe supprimée logiquement.
4. **Exposition GraphQL paginée et anti-N+1** :
   - La consultation inverse `classesByProgram` retourne une page (`SchoolClassPage`) filtrée sur les seules classes actives suivant le programme.
   - Le champ relationnel `SchoolClass.program` est résolu via un `DataLoader` par requête GraphQL afin d'éviter toute requête N+1 lorsque plusieurs classes partagent le même programme.

## Conséquences

- **Positives** : séparation nette entre opérations CRUD de classe et règles métier d'attribution (couvertes à 100 % Jest et 100 % StrykerJS sur **A1–A15**), couplage inter-modules minimal, absence totale de `null` dans le cœur métier et absence de requêtes N+1 en GraphQL.
- **Évolution future identifiée (hors périmètre initial)** : interdire ou encadrer la suppression logique d'un `Program` tant que des classes actives le suivent encore.
