# ADR-0001 : Méthodologie TDD/TPP, design émergent et règles OO pures

- **Statut** : Accepté
- **Date** : 2026-12-10

## Contexte

Pour éviter le *Big Design Up Front* (plans techniques figés en amont qui enferment le design avant d'avoir éprouvé le métier) et garantir une qualité maximale du cœur métier, nous avons formalisé une discipline de développement et des règles orientées objet strictes.

## Décision

1. **Cycle TDD strict (Kent Beck) + Transformation Priority Premise (Uncle Bob)**
   - Analyse purement métier d'abord (comportements observables en français avec exemples concrets, sans jargon technique).
   - Construction d'un tableau **TPP TF/TL** ordonné du plus spécifique au plus générique, où chaque test suivant **contredit explicitement** le *Super Green* minimal du précédent.
   - **Porte de validation bloquante** : le tableau TPP TF/TL doit toujours être validé explicitement par l'utilisateur avant de démarrer l'implémentation.
   - Boucle stricte un test à la fois : **RED → SUPER GREEN → REFACTOR** (design émergent au *Refactor* uniquement).

2. **Règles orientées objet pures pour le cœur métier**
   - **Code source 100 % en anglais** (noms de fichiers, classes, méthodes, variables, types) pour éviter toute ambiguïté liée aux accents.
   - **Zéro méthode `static`** : création exclusivement par constructeur (primaire ou secondaire) ; **un objet naît toujours valide** (invariants vérifiés dans le constructeur).
   - **Zéro helper / util** : pas de fonctions libres fourre-tout ; chaque comportement appartient à un objet cohésif.
   - **Pas de *Value Object Obsession*** : une classe n'existe que si elle porte un comportement métier clair.
   - **Zéro `null` et éviter les champs/paramètres optionnels (`?`)** : préférer des erreurs explicites ou des objets polymorphes (*Null Object*).
   - **Boîte noire & communication par messages** (*Tell, Don't Ask*) : pas de fuite d'état interne ni de drapeaux booléens exposés pour décider à l'extérieur.
   - **Zéro mock** (`jest.fn`, `jest.spyOn`) : uniquement de vrais *fakes* comportementaux en mémoire, testés en boîte noire.
   - **Déclaratif & stateless** : zéro boucle impérative mutable (`for`/`while`), zéro `let`, zéro drapeau booléen mutable, objets immuables et services sans état.
   - **SOLID (en particulier OCP) & Common Closure Principle (CCP)** : garder ensemble les éléments qui changent pour les mêmes raisons, séparer ceux qui changent pour des raisons différentes.

3. **Qualité vérifiable & séparation en 3 agents**
   - `tdd-tpp-coach` : cadrage métier, tableau TF/TL et suivi des statuts (zéro code).
   - `tdd-oo-implementer` : implémentation TDD/TPP selon les règles OO ci-dessus.
   - `quality-mutation-auditor` : audit post-implémentation sans modification de code — **100 % couverture Jest**, **100 % score de mutation StrykerJS** (0 mutant survivant), conformité OO, ESLint (sans `--fix`), `tsc --noEmit` et audit des dépendances.

## Conséquences

- **Positives** : cœur métier ultra-cohésif, indépendant de l'infrastructure et des autres modules, couvert à 100 % par des tests comportementaux qui ne cassent pas lors des refactors internes.
- **À surveiller** : le code historique du dépôt utilise des noms français (cf. `README.md §10`) ; les nouveaux cœurs métier suivent cet ADR (code en anglais, libellés de tests et spécifications métier en français, réutilisation des codes du catalogue central `CODES-ERREUR.csv`).
