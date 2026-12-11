# ADR-0005-v1 : Gouvernance de la documentation vivante, codification et versionnement sans suppression des scénarios Gherkin et ADRs

- **Identifiant** : `ADR-0005-v1`
- **Statut** : Accepté
- **Date** : 2026-12-11
- **Version précédente** : Aucune (version initiale)

## Contexte & Problème à trancher

Au fil du design émergent (programmes pédagogiques, classes, attribution de programme, emploi du temps et séances), les règles métier s'affinent et certaines hypothèses initiales peuvent évoluer ou s'avérer erronées. Deux écueils menacent alors la mémoire du projet :
1. **L'effacement silencieux de l'historique métier** : supprimer ou écraser un scénario Gherkin fait disparaître la trace des arbitrages passés et empêche de comprendre *pourquoi* une règle a changé.
2. **Des identifiants de scénarios fragiles ou ambigus** : une simple numérotation locale (`P1`, `A1`) ne dit pas immédiatement à quel contexte, quelle feature ni quelle révision appartient un scénario lorsque le nombre de domaines grandit.

Par ailleurs, la rédaction et le maintien rigoureux de cette mémoire documentaire méritent une responsabilité dédiée, distincte du cadrage TDD (`tdd-tpp-coach`), du code (`tdd-oo-implementer`) et de l'audit qualité (`quality-mutation-auditor`).

## Décisions & Justifications

### 1. Création d'un 4ème agent dédié : `living-docs-steward`
Un quatrième agent spécialisé ([`.agents/agents/living-docs-steward.md`](../../.agents/agents/living-docs-steward.md)) est chargé exclusivement de rédiger, codifier et versionner les ADRs, les scénarios Gherkin et les fichiers de suivi dans `docs/`, sans jamais toucher au code source ni aux tests.

### 2. Codification incrémentale des scénarios Gherkin par contexte et feature
Chaque scénario porte désormais un identifiant structuré et immuable :

```text
[<CTX>-<FEAT>-<NNN>-v<V>]
```

- **`<CTX>`** : domaine métier sur 3–4 lettres (`PROG`, `CLAS`, `EDT`, `AFFE`, `POIN`, `AUTH`...).
- **`<FEAT>`** : capacité fonctionnelle au sein du domaine (`CAT`, `MAQ`, `GEST`, `ATTR`, `PLAN`, `VOL`...).
- **`<NNN>`** : compteur incrémental à 3 chiffres (`001`, `002`...) propre au couple `<CTX>-<FEAT>`, **jamais supprimé ni réattribué**.
- **`v<V>`** : numéro de version du scénario (`v1` à sa naissance, `v2`+ s'il est directement révisé).

*Justification* : permet d'identifier instantanément le périmètre métier et la filiation entre deux révisions d'une même règle (`v1` → `v2`) sans collision entre modules.

### 3. Zéro suppression de scénario Gherkin : marquage `@errone` ou `@plus-effectif`
Lorsqu'un scénario change ou n'est plus valide :
- L'ancien scénario **n'est jamais supprimé** du fichier `.feature`.
- Il est conservé et annoté avec `@errone` (erreur de cadrage initial corrigée) ou `@plus-effectif` (évolution légitime du besoin métier), ainsi qu'avec la référence `@invalide-par:ADR-NNNN-vV` et, le cas échéant, `@remplace-par:<NOUVEL_ID>`.
- La raison exacte de ce changement est obligatoirement consignée dans l'ADR correspondant.

### 4. ADRs systématiques et versionnés (`NNNN-vV-*.md`)
Tout choix architectural majeur ou tout cadrage métier structurant donne lieu à un ADR versionné (`docs/adrs/NNNN-vV-slug.md`). Lorsqu'un ADR existant évolue, son fichier `v1` est conservé intact (son statut passe à `Plus effectif` ou `Erroné` avec un lien vers `v2`), et un fichier `NNNN-v2-...md` consigne la nouvelle décision ainsi que son tableau d'impact sur les scénarios Gherkin.

## Impact sur les scénarios Gherkin (Traçabilité)

| Identifiant / Périmètre | Statut | Raison & Transition |
| :--- | :---: | :--- |
| Nouveaux domaines (à partir de `EDT-*`) | `ACTIF` | Appliquent nativement la codification `[<CTX>-<FEAT>-<NNN>-v1]` dès leur création. |
| Scénarios historiques `programmes.feature` (`P1`–`P31`) et `attribution-programme-classe.feature` (`A1`–`A15`) | `ACTIF` | Restent intégralement valides ; pourront recevoir leur alias codifié (`PROG-*`, `CLAS-ATTR-*-v1`) lors de leur prochaine révision ou d'une passe d'harmonisation dédiée, sans suppression. |

## Conséquences

- **Positives** : traçabilité totale des décisions et des règles métier dans le temps, compréhension immédiate des règles écartées (évitant de réintroduire par erreur un comportement déjà jugé erroné), séparation nette des responsabilités entre nos 4 agents.
- **Contrainte assumée** : les fichiers `.feature` conservent une section ou des entrées historiques taguées `@errone` / `@plus-effectif` ; les filtres de lecture ou d'exécution ciblent le tag `@actif` pour isoler le comportement courant.
