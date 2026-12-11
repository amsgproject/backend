# ADR-0006-v1 : Cadrage métier des séances d'enseignement d'une classe, décompte horaire et abandon de la notion intermédiaire d'emploi du temps

- **Identifiant** : `ADR-0006-v1`
- **Statut** : Accepté
- **Date** : 2026-12-11
- **Version précédente** : Aucune (version initiale)

## Contexte & Problème à trancher

Une fois un programme pédagogique attribué à une classe (`ADR-0004`), chaque enseignement de la maquette du programme (`ADR-0002`) dispose d'un volume horaire annuel exprimé en heures entières (ex. *Anglais — 20h*, *Mathématiques — 40h*).

Le besoin métier consiste à **matérialiser le démarrage effectif et la progression d'un enseignement du programme au sein d'une classe** :
- Comment représenter concrètement le fait qu'un enseignement démarre et consomme progressivement son volume horaire annuel dans une classe donnée ?
- Faut-il introduire une entité intermédiaire « Emploi du temps » entre la classe et ses séances, ou rattacher directement chaque séance au couple `(Classe, Enseignement du programme suivi par la classe)` ?
- Quelles règles intrinsèques (date, heure de début, durée minimale et durée par défaut, fin dans la journée), quelles contraintes d'agenda (non-chevauchement) et quelles règles d'isolation et de cycle de vie (bilan horaire, annulation, modification) s'appliquent à cette première version ?

## Décisions & Justifications

### 1. Abandon explicite de la notion intermédiaire d'« Emploi du temps »
L'hypothèse initiale consistant à modéliser un agrégat ou conteneur intermédiaire « Emploi du temps » entre une classe et ses séances est **explicitement écartée** au profit d'un rattachement direct de chaque **Séance d'enseignement** au couple `(Classe, Enseignement du programme suivi par la classe)`.

- **Justification métier** : à ce stade du domaine, un « emploi du temps » n'a ni cycle de vie propre (pas de publication, pas de brouillon, pas de versionnement hebdomadaire ou semestriel), ni attribut métier distinct de l'ensemble des séances programmées de la classe. Le démarrage d'un enseignement dans une classe se constate dès sa première séance active programmée.
- **Justification orientée objet et design émergent (`ADR-0001`)** : créer un conteneur intermédiaire sans invariant propre violerait le principe d'économie conceptuelle (*YAGNI* / refus du *Big Design Up Front*) en introduisant un passe-plat anémique. Les deux invariants collectifs réels portent directement sur :
  1. **l'agenda de la classe** (absence de chevauchement horaire entre deux séances actives d'une même classe à une même date) ;
  2. **le crédit horaire du couple `(Classe, Enseignement)`** (la somme des durées des séances actives ne dépasse jamais le volume annuel prévu au programme).

### 2. Règles intrinsèques de validité d'une séance
Chaque séance d'enseignement programmée pour une classe obéit aux règles intrinsèques suivantes :
- **Préconditions d'éligibilité** : la classe doit exister et être active (`CLASSE_INTROUVABLE` sinon), suivre actuellement un programme pédagogique (`CLASSE_SANS_PROGRAMME` sinon), et la matière visée doit appartenir à la maquette de ce programme (`MATIERE_ABSENTE_DU_PROGRAMME` sinon). En revanche, la **consultation globale** des séances d'une classe active qui ne suit encore aucun programme retourne simplement une **liste vide** (aucune séance n'ayant pu y être programmée).
- **Date calendaire** : toute date calendaire valide (`AAAA-MM-JJ` existante au calendrier grégorien), passée comme future, est acceptée afin de permettre aussi bien la planification anticipée que la saisie de rattrapage ; toute date mal formée ou inexistante (ex. `2026-02-30`) est rejetée avec `SEANCE_DATE_INVALIDE`.
- **Heure de début** : horaire journalier valide au format `HH:mm` compris entre `00:00` et `23:59` ; toute valeur hors bornes ou mal formée est rejetée avec `SEANCE_HEURE_DEBUT_INVALIDE`.
- **Durée en minutes (défaut = `120` min, minimum = `120` min)** : la durée d'une séance est exprimée en nombre entier de minutes. Lorsqu'elle n'est pas précisée à la programmation, la **durée par défaut de `120` minutes (`2h`)** s'applique automatiquement. Toute durée explicite doit être un entier **supérieur ou égal à `120` minutes** ; toute durée inférieure à `120` minutes ou non entière est rejetée avec `SEANCE_DUREE_INVALIDE`.
- **Fin obligatoire dans la même journée** : une séance ne peut pas déborder sur le lendemain (`heure de début + durée <= 24h00`, soit `1440` minutes depuis `00:00`). Une séance de `120` minutes débutant à `22:00` (fin à `24:00`) est valide, tandis qu'un début à `22:01` ou `22:30` est rejeté avec `SEANCE_DEBORDEMENT_JOUR`. Aucune restriction de plage d'ouverture scolaire (ex. `08:00–18:00`) n'est imposée dans cette `v1`.

### 3. Non-chevauchement horaire par classe
Au sein d'une même classe et pour une même date, chaque séance active occupe un **intervalle horaire demi-ouvert `[début, début + durée[`** :
- Deux séances actives d'une même classe à la même date ne peuvent jamais se chevaucher, que ce soit pour la même matière ou pour deux matières distinctes (`SEANCE_CHEVAUCHEMENT_HORAIRE`).
- Deux **séances consécutives** dans la même classe le même jour (ex. `[08:00, 10:00[` puis `[10:00, 12:00[`) sont **autorisées** grâce à la borne de fin ouverte.
- Deux **classes distinctes** (même lorsqu'elles partagent le même programme et la même matière) peuvent avoir des séances programmées simultanément sur le même créneau horaire sans conflit.

### 4. Décompte et isolation stricte du volume horaire annuel
Le volume horaire annuel défini en heures sur l'enseignement du programme est converti en minutes (`volume annuel en minutes = heures annuelles × 60`) :
- **Vérification dès la première séance et au cumul** : la durée d'une nouvelle séance ajoutée au cumul des séances actives déjà programmées pour ce couple `(classe, enseignement)` ne doit jamais excéder `heures annuelles × 60`. Si le plafond est dépassé (y compris dès la 1ère séance, par exemple sur un enseignement doté d'un volume annuel de `1h` = `60` minutes inférieur à la durée minimale de séance de `120` minutes, ou lors d'une séance de `180` minutes sur un enseignement de `2h` = `120` minutes), l'opération est rejetée avec `SEANCE_VOLUME_HORAIRE_DEPASSE`.
- **Suivi du bilan horaire** : pour tout enseignement du programme d'une classe, le responsable pédagogique peut consulter le volume annuel prévu en minutes, le cumul des minutes programmées, le solde de minutes restantes, le nombre de séances actives et l'état de démarrage de l'enseignement (`0` minute programmée tant qu'aucune séance active n'existe).
- **Isolation stricte** : le décompte horaire est strictement isolé par couple `(classe, enseignement)`. Consommer tout le volume d'une matière dans une classe n'impacte ni les autres matières de cette même classe, ni cette même matière dans une autre classe partageant le même programme.

### 5. Cycle de vie d'une séance : annulation et modification
- **Annulation (suppression logique)** : annuler une séance active d'une classe la conserve historiquement en suppression logique mais la retire des consultations actives, **restitue intégralement sa durée** au solde horaire disponible du couple `(classe, enseignement)` et **libère son créneau horaire** dans l'agenda de la classe. Toute tentative d'annulation d'une séance inexistante, déjà annulée ou n'appartenant pas à la classe visée est rejetée avec `SEANCE_INTROUVABLE` (ou `CLASSE_INTROUVABLE` si la classe elle-même est introuvable ou supprimée).
- **Modification** : modifier la date, l'heure de début et/ou la durée d'une séance active réévalue l'ensemble des règles intrinsèques, le non-chevauchement horaire et le plafond du volume annuel **en excluant l'ancienne version de la séance modifiée** (évitant toute auto-collision horaire ou double comptabilisation de son ancienne durée). Lorsqu'une modification ne redéfinit pas la durée (modification de date ou d'horaire uniquement), **la séance conserve sa durée actuelle** (et ne retombe pas à la durée par défaut de `120` minutes).

### 6. Pureté synchrone du Domaine et Domain Service (`TeachingHoursService` → `TeachingHoursBalance`)
Pour garantir le découplage entre `Teaching` (maquette abstraite du programme) et `Session` (créneau unitaire d'une classe) sans polluer le cœur métier par de l'asynchronisme ni des ports d'I/O :
- **`Session` reste 100 % synchrone et autonome** : elle ne connaît ni `Teaching`, ni le quota annuel, ni aucun `Repository` ou `Promise`.
- **`TeachingHoursService`** (Domain Service synchrone et stateless) calcule la situation horaire à partir du volume prévu et des séances actives chargées par la Vertical Slice, et retourne **`TeachingHoursBalance`**, un objet métier valide par construction qui garantit `scheduledMinutes <= plannedMinutes` dès son constructeur, porte le comportement d'allocation (`allocate(session)`) et restitue le bilan (`toSummary()`).
- **Les Vertical Slices (`ScheduleSession`, `UpdateSession`, `GetTeachingHoursSummary`)** conservent seules l'orchestration `async/await` des ports.

### 7. Éléments explicitement hors périmètre de cette `v1`
Sont volontairement exclus de `ADR-0006-v1` et feront l'objet d'ADRs dédiés lorsque le besoin émergera :
- l'affectation d'un **professeur** à une séance et la détection de conflits d'agenda enseignant ;
- l'attribution d'une **salle** et la gestion de capacité / conflits de salles ;
- les **plages horaires d'ouverture de l'établissement**, jours fériés et vacances scolaires ;
- les **impacts croisés lors d'un retrait ou d'un changement ultérieur du programme d'une classe** ou lors de la modification/suppression d'un enseignement dans un programme ayant déjà des séances programmées.

## Impact sur les scénarios Gherkin (Traçabilité)

Spécification associée : [`docs/specs/seances.feature`](../specs/seances.feature).

| Identifiant codifié | Réf. TPP | Statut | Raison métier / architecturale |
| :--- | :---: | :---: | :--- |
| `[SEAN-CONS-001-v1]` | `S1` | `ACTIF` | Consultation initiale sans séance : retourne une liste vide pour toute classe active sans séance, y compris une classe active sans programme attribué. |
| `[SEAN-CONS-002-v1]` | `S14` | `ACTIF` | Consultation globale ordonnée chronologiquement des séances actives d'une classe et rejet `CLASSE_INTROUVABLE` sur classe inexistante ou supprimée. |
| `[SEAN-CONS-003-v1]` | `S20` | `ACTIF` | Consultation filtrée des séances d'un enseignement précis d'une classe et rejets `CLASSE_INTROUVABLE`, `CLASSE_SANS_PROGRAMME`, `MATIERE_ABSENTE_DU_PROGRAMME`. |
| `[SEAN-PROG-001-v1]` | `S2` | `ACTIF` | Programmation d'une première séance avec application automatique de la durée par défaut de `120` minutes. |
| `[SEAN-PROG-002-v1]` | `S3` | `ACTIF` | Programmation d'une séance avec durée personnalisée explicite (`>= 120` min) sur toute date calendaire valide (passée ou future). |
| `[SEAN-PROG-003-v1]` | `S4` | `ACTIF` | Programmation de séances multiples sur plusieurs enseignements et isolation des séances entre classes distinctes. |
| `[SEAN-PROG-004-v1]` | `S5` | `ACTIF` | Garde d'existence : rejet `CLASSE_INTROUVABLE` à la programmation sur classe inconnue ou supprimée logiquement. |
| `[SEAN-PROG-005-v1]` | `S6` | `ACTIF` | Garde d'attribution : rejet `CLASSE_SANS_PROGRAMME` à la programmation sur une classe active ne suivant aucun programme. |
| `[SEAN-PROG-006-v1]` | `S7` | `ACTIF` | Garde de maquette : rejet `MATIERE_ABSENTE_DU_PROGRAMME` si la matière n'appartient pas au programme suivi par la classe. |
| `[SEAN-PROG-007-v1]` | `S8` | `ACTIF` | Validation intrinsèque de la date calendaire réelle (`SEANCE_DATE_INVALIDE`). |
| `[SEAN-PROG-008-v1]` | `S9` | `ACTIF` | Validation intrinsèque de l'heure de début `HH:mm` (`SEANCE_HEURE_DEBUT_INVALIDE`). |
| `[SEAN-PROG-009-v1]` | `S10` | `ACTIF` | Validation intrinsèque de la durée entière minimale de `120` minutes (`SEANCE_DUREE_INVALIDE`). |
| `[SEAN-PROG-010-v1]` | `S11` | `ACTIF` | Validation de fin dans la même journée (`début + durée <= 24h00`, rejet `SEANCE_DEBORDEMENT_JOUR` au-delà, acceptation à `24:00` pile). |
| `[SEAN-PROG-011-v1]` | `S12` | `ACTIF` | Invariant d'agenda de classe : rejet `SEANCE_CHEVAUCHEMENT_HORAIRE` en cas de collision totale ou partielle le même jour dans la même classe. |
| `[SEAN-PROG-012-v1]` | `S13` | `ACTIF` | Bornes demi-ouvertes `[début, fin[` : autorisation des séances consécutives dans la même classe et des séances simultanées dans deux classes distinctes. |
| `[SEAN-PROG-013-v1]` | `S15` | `ACTIF` | Plafond horaire vérifié dès la 1ère séance (`durée > heures annuelles × 60` → `SEANCE_VOLUME_HORAIRE_DEPASSE`). |
| `[SEAN-PROG-014-v1]` | `S16` | `ACTIF` | Plafond horaire sur le cumul des séances actives : acceptation jusqu'à `100 %` du crédit en minutes puis rejet `SEANCE_VOLUME_HORAIRE_DEPASSE`. |
| `[SEAN-PROG-015-v1]` | `S17` | `ACTIF` | Isolation stricte du plafond horaire entre matières d'une même classe et entre classes distinctes partageant le même programme. |
| `[SEAN-SUIV-001-v1]` | `S18` | `ACTIF` | Bilan horaire initial d'un enseignement non encore démarré (`0` min programmée, total `heures × 60` min, solde restant intégral). |
| `[SEAN-SUIV-002-v1]` | `S19` | `ACTIF` | Bilan horaire d'un enseignement démarré reflétant le cumul exact des séances actives et le solde de minutes restantes. |
| `[SEAN-SUIV-003-v1]` | `S21` | `ACTIF` | Isolation du suivi du bilan horaire par couple `(classe, enseignement)` entre matières et entre classes partageant un programme. |
| `[SEAN-SUIV-004-v1]` | `S22` | `ACTIF` | Gardes de consultation du bilan horaire : rejet `CLASSE_INTROUVABLE` ou `CLASSE_SANS_PROGRAMME`. |
| `[SEAN-SUIV-005-v1]` | `S23` | `ACTIF` | Garde de maquette sur le bilan horaire : rejet `MATIERE_ABSENTE_DU_PROGRAMME`. |
| `[SEAN-CYCL-001-v1]` | `S24` | `ACTIF` | Annulation (suppression logique) d'une séance : retrait des vues actives, restitution du crédit horaire et libération du créneau dans la classe. |
| `[SEAN-CYCL-002-v1]` | `S25` | `ACTIF` | Rejet de l'annulation d'une séance inexistante, déjà annulée ou étrangère à la classe (`SEANCE_INTROUVABLE`, `CLASSE_INTROUVABLE`). |
| `[SEAN-CYCL-003-v1]` | `S26` | `ACTIF` | Modification de date ou d'horaire avec conservation automatique de la durée actuelle lorsqu'elle n'est pas redéfinie et exclusion d'auto-collision. |
| `[SEAN-CYCL-004-v1]` | `S27` | `ACTIF` | Modification de la durée d'une séance recalculant le bilan horaire en remplaçant l'ancienne durée sans double comptage. |
| `[SEAN-CYCL-005-v1]` | `S28` | `ACTIF` | Rejet de toute modification violant les règles intrinsèques (`SEANCE_DATE_INVALIDE`, `SEANCE_HEURE_DEBUT_INVALIDE`, `SEANCE_DUREE_INVALIDE`, `SEANCE_DEBORDEMENT_JOUR`) sans altérer la séance existante. |
| `[SEAN-CYCL-006-v1]` | `S29` | `ACTIF` | Rejet de toute modification provoquant un chevauchement avec une autre séance active (`SEANCE_CHEVAUCHEMENT_HORAIRE`) ou un dépassement de volume (`SEANCE_VOLUME_HORAIRE_DEPASSE`). |
| `[SEAN-CYCL-007-v1]` | `S30` | `ACTIF` | Rejet de la modification d'une séance inexistante, déjà annulée ou rattachée à une classe introuvable (`SEANCE_INTROUVABLE`, `CLASSE_INTROUVABLE`). |

## Conséquences

- **Positives** : modèle métier direct et sans indirection artificielle, aligné sur les invariants réels (agenda de la classe et crédit horaire du couple `(classe, enseignement)`), traçabilité complète des 30 scénarios dès la `v1` et préservation de l'historique via suppression logique.
- **Contraintes induites** : un enseignement doté d'un volume annuel de `1h` (`60` minutes) ne peut recevoir aucune séance tant que la durée minimale d'une séance est fixée à `120` minutes (rejet cohérent `SEANCE_VOLUME_HORAIRE_DEPASSE`).
- **Évolutions futures identifiées** : verrouillage ou arbitrage explicite lors du retrait de programme d'une classe ayant déjà des séances actives, ajout de l'affectation enseignant/salle et lien avec le pointage sur borne.
