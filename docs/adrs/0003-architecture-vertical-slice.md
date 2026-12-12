# ADR-0003 : Architecture Vertical Slice sur la couche applicative

- **Statut** : Accepté
- **Date** : 2026-12-11

## Contexte

Un service monolithique (ex. `ProgramService`) finit par regrouper dans un même fichier de nombreux cas d'usage distincts (création, consultation, liste, modification, suppression, ajout/modification/retrait d'enseignements). Ce regroupement :
- mélange des responsabilités qui changent pour des raisons différentes ;
- alourdit la lecture et le nombre de dépendances injectées ;
- fragilise le respect de SRP, ISP et OCP.

## Décision

1. **Un fichier et une classe dédiée par feature métier** (*Vertical Slice Architecture*) :
   - `list-programs.ts` → `ListPrograms`
   - `get-program.ts` → `GetProgram`
   - `create-program.ts` → `CreateProgram`
   - `update-program.ts` → `UpdateProgram`
   - `delete-program.ts` → `DeleteProgram`
   - `add-teaching.ts` → `AddTeaching`
   - `update-teaching-hours.ts` → `UpdateTeachingHours`
   - `remove-teaching.ts` → `RemoveTeaching`
2. **Dépendances minimales par cas d'usage (ISP)** : chaque slice n'injecte dans son constructeur que les ports strictement nécessaires à sa feature.
3. **Tests co-localisés par feature** : chaque slice possède son propre fichier `*.spec.ts` court, focalisé et lisible.
4. **Cœur métier partagé cohésif** : `program.ts`, `curriculum.ts` et `program-description.ts` restent au centre et sont utilisés par composition par chaque slice.

## Conséquences

- **Positives** : fichiers courts (~15–25 lignes), lisibilité immédiate (*Screaming Architecture*), isolation maximale des changements, ajout d'une nouvelle feature sans toucher aux features existantes (OCP).
- **Convention durable** : règle ajoutée dans `.agents/agents/tdd-oo-implementer.md` et auditée par `.agents/agents/quality-mutation-auditor.md`.
