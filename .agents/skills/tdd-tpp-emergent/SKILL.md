---
name: tdd-tpp-emergent
description: >-
  Guide le développement par TDD strict de Kent Beck (Red → Super Green → Refactor)
  combiné à la Transformation Priority Premise (TPP) d'Uncle Bob et au design émergent.
  Activer cette skill lorsqu'on conçoit ou implémente une fonctionnalité métier, un ticket
  ou un module sans Big Design Up Front, en commençant par l'analyse des comportements
  observables puis une Test List (TF/TL) ordonnée par priorité TPP.
---

# TDD (Kent Beck) + TPP (Uncle Bob) — Design Émergent

Cette skill impose une discipline stricte de **design émergent** piloté par les tests. Elle interdit le *Big Design Up Front* (BDUF) : aucun schéma, aucune architecture détaillée ni aucun plan technique figé en amont.

## Principes non négociables

1. **Métier pur avant tout**
   - Extraire et lister chaque **comportement observable** en langage clair (en français), accompagné d'exemples concrets.
   - Faire abstraction des autres modules, de la persistance et des détails techniques tant que le cœur métier n'est pas cadré (ne parler ni d'entité, ni de table, ni de jointure, ni de cardinalité pendant la phase d'analyse métier).
   - Dès qu'un comportement ou un cas limite n'est pas cadré, **revenir vers l'utilisateur** pour le trancher avant d'écrire le test correspondant.

2. **Isolation du scope par doubles en mémoire**
   - Faire abstraction des modules et services hors périmètre.
   - Utiliser des doubles de test (*fakes* in-memory, *stubs*) pour les services absents afin de garder des tests instantanés, déterministes et centrés sur le cœur métier.

3. **Tableau TPP TF/TL (Test First / Test List) à la place d'un plan**
   - Avant de coder, produire un tableau **TF/TL** contenant obligatoirement :
     - **Priorité** (ordre TPP, de la transformation la plus simple à la plus générale — voir [references/tpp-priorities.md](./references/tpp-priorities.md))
     - **Nom du test** en langage métier clair (en français)
     - **Contradiction / Transformation TPP**
     - **Statut** (`À faire` | `RED` | `GREEN`)

4. **Règle stricte de contradiction**
   - **Chaque test suivant doit explicitement contredire le *Super Green* minimal du test précédent.**
   - Si un test passe déjà (`GREEN`) sans écrire de nouveau code face à l'implémentation minimale du test précédent, il n'apporte pas de nouvelle transformation et **n'a pas lieu d'exister** : le supprimer ou le reformuler.

5. **Validation utilisateur obligatoire avant implémentation (porte bloquante)**
   - Le tableau TPP TF/TL produit ou révisé par `tdd-tpp-coach` doit **toujours** être soumis à la **validation explicite de l'utilisateur** avant de lancer `tdd-oo-implementer` sur le premier test `RED`.

## Séparation des rôles (3 agents spécialisés)

- **Agent `tdd-tpp-coach`** (cadrage & suivi uniquement, **aucune écriture de code**) : analyse les comportements observables métier, construit et maintient le tableau **TPP TF/TL**, contrôle la contradiction explicite de chaque test, détecte les comportements non cadrés et suit les statuts `À faire` / `RED` / `GREEN`.
- **Agent `tdd-oo-implementer`** (implémentation uniquement) : exécute la boucle **Red → Super Green → Refactor** un test à la fois en suivant le tableau de `tdd-tpp-coach`, en **anglais**, avec un code **orienté objet pur** (zéro `static`, constructeurs garantissant un objet toujours valide, zéro helper, pas de *Value Object obsession*, zéro `null`, éviter les champs optionnels, boîte noire communicant par messages, zéro mock), **déclaratif, stateless, SOLID (OCP) et cohésif (Common Closure Principle : garder ensemble ce qui change pour les mêmes raisons)**.
- **Agent `quality-mutation-auditor`** (audit post-implémentation uniquement, **aucune modification de code**) : vérifie l'objectif de **100 % de couverture**, lance les tests de mutation **StrykerJS**, détecte les incohérences de code / mutants survivants, contrôle ESLint, TypeScript et l'état des dépendances.

## Workflow d'exécution (Red → Super Green → Refactor)

Répéter strictement pour chaque ligne du tableau TF/TL, **un seul test à la fois** :

1. **RED**
   - Passer le test courant au statut `RED` dans le tableau TF/TL.
   - Écrire **uniquement** ce test dans le fichier de spec.
   - Exécuter la suite de tests et vérifier qu'il échoue **pour la bonne raison** (contradiction attendue).

2. **SUPER GREEN**
   - Écrire la **transformation TPP la plus prioritaire (la plus simple)** qui fait passer ce test au vert — y compris *Fake It* (constante, valeur simple) si aucun test ne force encore la généralisation.
   - Ne jamais anticiper les tests suivants ni introduire de code non exigé par un test rouge.
   - Exécuter la suite de tests et vérifier que tous les tests passent.
   - Passer le statut du test à `GREEN` dans le tableau TF/TL.

3. **REFACTOR**
   - Uniquement quand tous les tests sont `GREEN`.
   - Éliminer la duplication, clarifier les noms métier, laisser émerger les abstractions naturelles.
   - Ré-exécuter les tests pour garantir que tout reste `GREEN`.

4. **Rebouclage**
   - Si l'implémentation révèle un comportement non cadré, stopper et poser la question métier à l'utilisateur avant d'ajouter une ligne au tableau TF/TL.
   - N'intégrer la persistance réelle et les adaptateurs externes (base de données, API) qu'une fois le cœur métier couvert et vert.

## Documentation vivante (`docs/`)

- **`docs/adrs/`** : consigner toute décision d'architecture ou de modélisation métier structurante (le *pourquoi*).
- **`docs/specs/*.feature`** : formaliser les comportements observables en scénarios Gherkin français (le *quoi*).
- **`docs/suivi/*-tpp.md`** : persister et tenir à jour le tableau **TPP TF/TL** (`RED`/`GREEN`) ainsi que le bilan qualité final (couverture 100 %, StrykerJS 100 %, audit OO).

## Validation finale

Une fois toutes les lignes du tableau TF/TL au statut `GREEN` :
- Vérifier l'objectif de **100 % de couverture** (statements, branches, functions, lines) sur le périmètre implémenté.
- Déléguer à l'agent `quality-mutation-auditor` l'audit complet post-implémentation :
  - couverture 100 % (`jest --coverage`),
  - tests de mutation Stryker (`npm run test:mutation -- -m "<chemin>/**/*.ts"`),
  - détection des incohérences dans le code (code mort, branches redondantes, mutants survivants),
  - contrôle ESLint (sans `--fix`), typage (`npx tsc --noEmit`) et audit des dépendances.
- Corriger tout écart signalé puis présenter le tableau TF/TL final entièrement `GREEN`.
