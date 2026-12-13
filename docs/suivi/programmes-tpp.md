# Suivi TPP TF/TL — Module `programs` (Programmes, Maquettes & Enseignements)

- **Spécification Gherkin** : [`docs/specs/programmes.feature`](../specs/programmes.feature)
- **ADRs liés** : [`ADR-0001`](../adrs/0001-tdd-tpp-et-oo-pur.md), [`ADR-0002`](../adrs/0002-modele-programme-maquette-enseignement.md), [`ADR-0003`](../adrs/0003-architecture-vertical-slice.md)
- **Implémentation cœur métier (Vertical Slice)** : `src/programs/` (`program.ts`, `curriculum.ts`, `program-description.ts`, `in-memory-program-adapters.ts`, et 8 slices dédiées + leurs 8 `.spec.ts` : `list-programs`, `get-program`, `create-program`, `add-teaching`, `update-teaching-hours`, `remove-teaching`, `update-program`, `delete-program`)
- **Dernière mise à jour** : 2026-12-11
- **Révision documentaire des colonnes TPP** : 2026-12-13 ; bilan historique conservé, sans nouvelle exécution propre à ce document.

---

## 1. Tableau TPP TF/TL (31 / 31 `GREEN`)

**Lecture des colonnes** : les identifiants locaux ne sont pas des rangs TPP. Le « Rang TPP » suit la [référence des 14 transformations](../../.agents/skills/tdd-tpp-emergent/references/tpp-priorities.md). Un rang numérique correspond uniquement à une transformation canonique explicitement nommée dans le suivi historique ; il ne prouve pas un cycle RED observé. « à confirmer » signale une transformation composite, non canonique, une simple caractérisation ou une trace insuffisante. Les justifications historiques sont conservées dans « Transformation TPP » ; aucun ordre chronologique n’est réinventé.

| Scénario / priorité locale | Rang TPP | Nom du test (comportement observable en français) | Transformation TPP | Statut |
| :---: | :---: | :--- | :--- | :---: |
| **P1** | à confirmer | Consulter la liste des programmes lorsqu'aucun programme n'a été créé retourne une liste vide | Initialisation (`{}` → `nil` → `constant []`) | `GREEN` |
| **P2** | 3 | Créer un programme avec uniquement un libellé permet de le retrouver dans la liste avec un identifiant, son libellé, sans description et sans enseignement | Contredit P1 (`constant` → `constant+`) | `GREEN` |
| **P3** | 4 | Créer un programme avec un autre libellé et une description enregistre et restitue exactement ce libellé et cette description | Contredit P2 (`constant` → `scalar`) | `GREEN` |
| **P4** | 5 | Créer un programme dont le libellé comporte des espaces superflus en début et fin enregistre le libellé nettoyé | Contredit P3 (`statement` → `statements`) | `GREEN` |
| **P5** | 6 | Créer un programme avec un libellé vide ou composé uniquement d'espaces est rejeté avec une erreur explicite sans enregistrer de programme | Contredit P4 (`unconditional` → `if`) | `GREEN` |
| **P6** | à confirmer | Créer deux programmes successifs portant le même libellé attribue un identifiant distinct à chacun et les retourne tous les deux | Contredit P3–P5 (`scalar` → `array` / `container`) | `GREEN` |
| **P7** | 8 | Consulter un programme par son identifiant parmi plusieurs programmes existants retourne exactement le programme correspondant | Contredit l'absence de consultation ciblée (`array` → `container`) | `GREEN` |
| **P8** | 6 | Consulter un programme avec un identifiant inexistant est rejeté avec une erreur explicite | Contredit P7 (`unconditional` → `if`) | `GREEN` |
| **P9** | à confirmer | Créer un programme avec des enseignements existants dans le référentiel enregistre le programme avec sa maquette et ses volumes horaires | Contredit P2–P8 (`constant []` → `array` / `Curriculum`) | `GREEN` |
| **P10** | 6 | Créer un programme contenant un enseignement valide suivi d'un enseignement au volume égal à `0` est rejeté sans programme partiel | Contredit P9 (`unconditional` → `if` sur `0`) | `GREEN` |
| **P11** | à confirmer | Créer un programme contenant un enseignement au volume négatif (`-5`) est rejeté sans programme partiel | Contredit P10 (`=== 0` → `< 1`) | `GREEN` |
| **P12** | à confirmer | Créer un programme contenant un enseignement au volume non entier (`12.5`) est rejeté sans programme partiel | Contredit P11 (entier strictement positif) | `GREEN` |
| **P13** | 8 | Créer un programme contenant deux enseignements du même cours dans la même maquette est rejeté sans programme partiel | Contredit P9–P12 (`array` → `container` dans `Curriculum`) | `GREEN` |
| **P14** | 6 | Créer un programme contenant un enseignement sur un cours inconnu du référentiel est rejeté sans programme partiel ni consommation d'identifiant | Contredit P9–P13 (`unconditional` → `if` + `CourseCatalog`) | `GREEN` |
| **P15** | à confirmer | Ajouter un enseignement valide à un programme existant l'ajoute à sa maquette (même si le cours figure dans un autre programme, qui reste inchangé) | Trace historique : `variable` → `assignment` immuable. Le rang 13 vise la mutation d'un état existant, alors que `Program.addTeaching` retourne un nouveau `Program` ; le rang exact n'est pas attesté. | `GREEN` |
| **P16** | à confirmer | Ajouter un enseignement déjà présent dans la même maquette est rejeté sans altérer la maquette | Vigilance — couvert par l'invariant d'unicité de `Curriculum` | `GREEN` |
| **P17** | à confirmer | Ajouter un enseignement avec un volume horaire invalide (`0`) est rejeté sans altérer le programme | Vigilance — couvert par l'invariant du constructeur `Teaching` | `GREEN` |
| **P18** | à confirmer | Ajouter un enseignement sur un cours inconnu du référentiel est rejeté sans altérer le programme | Contredit P15–P17 (`CourseCatalog.ensureExists`) | `GREEN` |
| **P19** | à confirmer | Ajouter un enseignement à un programme inexistant est rejeté sans altérer les programmes existants | Vigilance — couvert par `ProgramRepository.getById` | `GREEN` |
| **P20** | à confirmer | Modifier le volume horaire d'un enseignement présent dans la maquette met à jour son volume sans altérer les autres enseignements | Contredit l'absence de modification d'enseignement (`Curriculum.updateHours`) | `GREEN` |
| **P21** | 6 | Modifier le volume horaire d'un enseignement absent de la maquette est rejeté sans altérer la maquette | Contredit P20 (`unconditional` → `if`) | `GREEN` |
| **P22** | à confirmer | Modifier le volume horaire d'un enseignement présent avec une valeur invalide (`0`) est rejeté en conservant l'ancien volume | Vigilance — couvert par le constructeur `Teaching` | `GREEN` |
| **P23** | à confirmer | Modifier le volume horaire d'un enseignement sur un programme inexistant est rejeté sans altérer les programmes existants | Vigilance — couvert par `ProgramRepository.getById` | `GREEN` |
| **P24** | à confirmer | Retirer un enseignement présent dans la maquette le supprime tout en conservant les autres enseignements intacts | Contredit l'absence de retrait (`Curriculum.remove`) | `GREEN` |
| **P25** | 6 | Retirer un enseignement absent de la maquette est rejeté sans altérer la maquette | Contredit P24 (`unconditional` → `if`) | `GREEN` |
| **P26** | à confirmer | Retirer un enseignement d'un programme inexistant est rejeté sans altérer les programmes existants | Vigilance — couvert par `ProgramRepository.getById` | `GREEN` |
| **P27** | à confirmer | Modifier le libellé et la description d'un programme existant met à jour le libellé nettoyé et la description sans altérer son identifiant ni sa maquette | Contredit l'absence de modification (`Program.updateDetails`) | `GREEN` |
| **P28** | à confirmer | Modifier un programme avec un libellé vide ou blanc est rejeté sans altérer le programme existant | Vigilance — couvert par le constructeur `Program` | `GREEN` |
| **P29** | à confirmer | Modifier un programme inexistant est rejeté sans altérer les programmes existants | Vigilance — couvert par `ProgramRepository.getById` | `GREEN` |
| **P30** | à confirmer | Supprimer un programme existant le retire de la liste et le rend introuvable sans affecter les autres programmes | Contredit l'absence de suppression (`ProgramService.delete`) | `GREEN` |
| **P31** | 6 | Supprimer un programme inexistant est rejeté sans affecter les programmes existants | Contredit P30 (`unconditional` → `if`) | `GREEN` |

---

## 2. Bilan d'audit qualité (`quality-oo-auditor`)

| Indicateur | Résultat |
| :--- | :--- |
| **Tests unitaires** | **9 suites / 34 tests passés** (8 specs Vertical Slice + `catalogue-erreurs.spec.ts`) |
| **Couverture Jest** | **100 % Stmts \| 100 % Branch \| 100 % Funcs \| 100 % Lines** sur les 12 fichiers |
| **StrykerJS (mutation testing)** | **100.00 %** (`84 killed`, `0 survived`, `0 timeout`, `0 no cov`, `44 compile errors` filtrés par TS) |
| **Audit statique OO + Vertical Slice + Soft Delete** | **CONFORME (11 / 11)** — 0 `static`, 0 helper, 100 % anglais, pas de VO obsession, 0 `null` / 0 `undefined` / 0 `?`, boîte noire par messages, 0 mock, déclaratif (`0 for/while/let`), stateless, Vertical Slice + SOLID (OCP) + CCP, soft delete en mémoire |
| **ESLint (sans `--fix`)** | **0 erreur, 0 warning** |
| **TypeScript (`tsc --noEmit`)** | **0 erreur** |

---

## 3. Prochaines étapes suivies

- [x] Cœur métier `Program` → `Curriculum` → `Teaching` validé à 100 % (couverture + StrykerJS + audit OO + Vertical Slice).
- [x] Adaptateurs d'infrastructure (`TypeOrmProgramRepository` transactionnel en soft delete + index partiel, `TypeOrmCourseCatalog`, `UuidIdGenerator`, `ProgramResolver` GraphQL paginé + DataLoader + permissions CASL + `test/programs.e2e-spec.ts` + `test/programs-persistence.integration-spec.ts` avec Testcontainers PostgreSQL 17).
- [x] Module `classes` et rattachement d'une classe à son unique programme actif (voir [`attribution-programme-classe-tpp.md`](./attribution-programme-classe-tpp.md)).
