# ADR-0002 : Modèle métier Programme → Maquette → Enseignement

- **Statut** : Accepté
- **Date** : 2026-12-11

## Contexte

Le ticket initial demandait de permettre l'enregistrement du programme pédagogique annuel d'une classe. L'analyse métier a fait émerger plusieurs réalités fondamentales du domaine scolaire :
- Un programme scolaire est défini **indépendamment des classes** ; plusieurs classes peuvent suivre un même programme, et le programme reste identique d'une année sur l'autre (il n'est pas recréé chaque année).
- Les matières d'un programme peuvent être définies ultérieurement après sa création.
- L'association d'une matière (un cours) avec son volume horaire annuel dans un programme porte un nom métier précis : un **enseignement**, qui n'existe pas en dehors d'un programme.

## Décision

1. **Périmètre du cœur métier `src/programs/`**
   - Les notions de **Classe** et d'**Année scolaire** sont exclues du périmètre actuel de `programs` (le rattachement des classes à un programme sera traité dans un périmètre dédié, avec la règle qu'une classe ne suit qu'un seul programme à la fois).

2. **Chaîne d'encapsulation `Program` → `Curriculum` → `Teaching`**
   - **`Program`** (`src/programs/program.ts`) : porte son identifiant, son libellé (nettoyé des espaces de bord, obligatoire, **non unique**), sa description (`ProgramDescription` : `NoDescription` ou `TextDescription`, **sans normalisation métier**, celle-ci relevant de la couche supérieure) et délègue par messages la gestion des enseignements à sa `Curriculum`.
   - **`Curriculum`** (*Maquette pédagogique*, `src/programs/curriculum.ts`) : *First-Class Collection* qui détient les enseignements, garantit dès son constructeur qu'**aucun cours ne peut apparaître deux fois dans la même maquette** (`MATIERE_DEJA_DANS_PROGRAMME`), et gère l'ajout, la modification de volume horaire et le retrait d'un enseignement.
   - **`Teaching`** (*Enseignement*, `src/programs/curriculum.ts`) : représente le couple `(courseId, annualHours)` avec volume horaire annuel **entier strictement positif (`>= 1`)** vérifié dès le constructeur (`VOLUME_HORAIRE_INVALIDE`). Composition stricte : aucun `Teaching` n'est instancié hors d'un `Program` / `Curriculum`.

3. **Isolation des dépendances externes**
   - L'existence d'un cours dans le référentiel est vérifiée via le port `CourseCatalog` (double en mémoire `InMemoryCourseCatalog` pendant le développement du cœur métier), sans toucher à `src/courses/`.
   - La persistance et la génération d'identifiants sont abstraites derrière `ProgramRepository` et `IdGenerator` (fakes en mémoire avec suppression logique).
   - Tous les cas d'élément introuvable (consultation, modification, retrait, suppression) lèvent une erreur explicite du catalogue central (`PROGRAMME_INTROUVABLE`, `MATIERE_INTROUVABLE`, `MATIERE_ABSENTE_DU_PROGRAMME`).

## Conséquences

- **Positives** : séparation nette entre l'identité du programme (`Program`) et les règles de la maquette (`Curriculum` + `Teaching`) ; `Program` n'a aucune dépendance directe sur `Teaching` ni sur `CourseCatalog` ; le modèle est prêt à accueillir ultérieurement les adaptateurs TypeORM/GraphQL et le rattachement des classes sans modifier le cœur métier.
- **À prévoir ensuite** : brancher les adaptateurs d'infrastructure (`ProgramRepository` TypeORM, `CourseCatalog` connecté au module `courses`, resolver GraphQL + permissions CASL) et modéliser le rattachement des classes dans un futur ticket.
