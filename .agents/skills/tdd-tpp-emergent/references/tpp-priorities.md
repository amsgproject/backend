# Référence — Transformation Priority Premise (TPP) d'Uncle Bob

Ordre de priorité des transformations (de la plus simple / haute priorité à la plus générale / basse priorité).
Lors de l'étape **Super Green**, toujours choisir la transformation **la plus haute possible** dans cette liste qui suffit à faire passer le test rouge.

| Rang | Transformation | Description |
| :---: | :--- | :--- |
| 1 | `{}` → `nil` | Aucun code → retour vide / `null` / exception par défaut |
| 2 | `nil` → `constant` | Remplacer `nil` par une constante simple (`0`, `""`, `[]`, valeur fixe) |
| 3 | `constant` → `constant+` | Constante simple → constante plus riche |
| 4 | `constant` → `scalar` | Constante → variable ou paramètre reçu en entrée |
| 5 | `statement` → `statements` | Ajouter des instructions inconditionnelles supplémentaires |
| 6 | `unconditional` → `if` | Introduire une bifurcation / garde-fou conditionnel |
| 7 | `scalar` → `array` | Remplacer une valeur unique par une liste / collection |
| 8 | `array` → `container` | Remplacer une liste par une structure dédiée (`Set`, `Map`, dictionnaire) |
| 9 | `statement` → `tail-recursion` | Introduire une récursion terminale |
| 10 | `if` → `while` | Remplacer une condition par une boucle / itération |
| 11 | `statement` → `non-tail-recursion` | Introduire une récursion générale |
| 12 | `expression` → `function` | Remplacer une expression par une fonction / règle réutilisable |
| 13 | `variable` → `assignment` | Muter l'état d'une variable / structure existante |
| 14 | `case` | Ajouter des branches multiples (`else if`, `switch`) |

## Rappel — Règle de contradiction

- **Test N** est rendu vert par la transformation la plus simple possible (**Super Green**).
- **Test N+1** doit **casser** ce Super Green : il force explicitement la transformation suivante.
- Si **Test N+1** passe immédiatement sans rien changer au code, il ne contredit pas **Test N** → le retirer de la Test List (ou le fusionner/reformuler si un vrai cas limite manque).
