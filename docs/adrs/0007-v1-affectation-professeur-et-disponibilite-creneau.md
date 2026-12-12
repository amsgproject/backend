# ADR-0007-v1 : Affectation d'un professeur sur une séance, positionnement DDD du Créneau et disponibilité horaire

- **Identifiant** : `ADR-0007-v1`
- **Statut** : Accepté
- **Date** : 2026-12-12
- **Version précédente** : Aucune (version initiale)

## Contexte & Problème à trancher

`ADR-0006-v1` a cadré la programmation, le bilan horaire et le cycle de vie des séances d'enseignement d'une classe en laissant volontairement hors périmètre l'affectation d'un professeur et les conflits d'agenda enseignant.

Pour faire émerger cette capacité métier sans casser les 30 comportements existants des séances d'une classe, deux questions structurantes doivent être tranchées :
1. **Cadrage fonctionnel de l'affectation d'un professeur** : comment encadrer l'affectation d'un professeur sur une séance (dès la création de la séance ou après coup sur une séance existante), l'exclusivité d'un professeur par séance, son retrait explicite, les interactions avec la modification horaire ou l'annulation d'une séance, ainsi que la consultation paginée du planning d'un professeur ?
2. **Statut DDD exact du Créneau (*Slot*) et de la disponibilité** : le *Créneau* et ses règles de non-chevauchement doivent-ils être modélisés comme une simple composante interne d'un acteur (`Classe`, `Professeur`, demain `Salle`), comme un Bounded Context autonome séparé, ou comme un concept transversal du Bounded Context **Planification** (*Scheduling*) exploité par un Domain Service ouvert à l'extension ?

## Décisions & Justifications

### 1. Positionnement DDD du Créneau dans le Bounded Context `Planification` (*Scheduling*)

Le **Créneau (`SessionSlot`)** et la vérification de disponibilité horaire sont positionnés au cœur du Bounded Context **Planification** (*Scheduling*), selon le découpage suivant :

- **Alternatives écartées** :
  - *Faire du Créneau un Bounded Context isolé* : écarté, car un créneau horaire n'a aucun cycle de vie métier autonome à vide en dehors d'une activité planifiée ; l'isoler créerait un contexte artificiel dépourvu d'agrégat propre.
  - *Porter la règle de collision dans `Classe`, `Professeur` ou `Salle`* : écarté, car ces entités appartiennent à des référentiels (organisation pédagogique, personnel enseignant, patrimoine immobilier) qui n'ont pas à dépendre de l'agenda des séances programmées.
  - *Porter toutes les règles de collision dans une `Séance` unitaire* : écarté, car une instance de `Session` isolée ne détient pas la collection des autres séances actives et violerait à la fois le principe de responsabilité unique (**SRP**) et le principe ouvert/fermé (**OCP**) si elle devait être modifiée à chaque nouveau type de ressource réservable (classe aujourd'hui, professeur maintenant, salle ou équipement demain).
- **Décision retenue** :
  - Au sein du Bounded Context **Planification**, l'objet valeur **`SessionSlot` (`Créneau`)** demeure pur, immuable et 100 % synchrone : il encapsule la date calendaire, l'intervalle journalier demi-ouvert `[début, fin[` (`début + durée <= 24:00`) et le prédicat pur de chevauchement temporel entre deux créneaux.
  - Le Domain Service synchrone et stateless **`SlotAvailabilityService`** évalue une liste extensible de politiques **`SlotAvailabilityRule`** :
    - `ClassSlotAvailabilityRule` (garantit l'absence de collision dans l'agenda de la classe → `SEANCE_CHEVAUCHEMENT_HORAIRE`) ;
    - `TeacherSlotAvailabilityRule` (garantit l'absence de collision dans l'agenda du professeur → `PROFESSEUR_CHEVAUCHEMENT_HORAIRE`) ;
    - et demain `RoomSlotAvailabilityRule` pour les salles, **sans modifier `Session`, ni `SessionSlot`, ni `SlotAvailabilityService`, ni les règles existantes** (conformité stricte à **OCP**).
- **Périmètre `v1` vis-à-vis des salles** : la gestion de la **Salle** est explicitement laissée hors périmètre fonctionnel de cette `v1`.

### 2. Affectation polymorphe sans `null` (`AssignedTeacher` : `NoAssignedTeacher` / `TeacherAssignment`)

Conformément aux règles orientées objet pures d'`ADR-0001` (zéro `null`, zéro `undefined`, zéro `?`, *Tell, Don't Ask* — à l'image d'`AssignedProgram` dans `ADR-0004`), le lien entre une séance et son professeur est porté par un objet polymorphe **`AssignedTeacher`** décliné en **`NoAssignedTeacher`** (état initial sans professeur) et **`TeacherAssignment`** (professeur affecté) :

- **Exclusivité d'un seul professeur à la fois par séance** : une séance ne peut avoir qu'un unique professeur affecté à un instant donné. Toute tentative d'affecter un professeur — qu'il s'agisse d'un autre professeur ou du même professeur déjà en place — sur une séance déjà pourvue est rejetée avec `SEANCE_A_DEJA_UN_PROFESSEUR`, sans modifier l'affectation existante. Pour changer de professeur, il faut d'abord retirer explicitement le professeur en place.
- **Retrait explicite** : retirer le professeur d'une séance active pourvue la ramène à l'état sans professeur (`NoAssignedTeacher`). Tenter de retirer un professeur d'une séance active qui n'en a aucun est rejeté avec `SEANCE_SANS_PROFESSEUR`.
- **Affectation à la création ou après coup** :
  - *À la création de la séance* : le responsable pédagogique peut programmer une séance sans professeur (comportement historique préservé) ou en désignant d'emblée un professeur. Dans ce second cas, l'opération est **strictement atomique** : si le professeur est introuvable/inactif (`PROFESSEUR_INTROUVABLE`) ou déjà occupé sur ce créneau (`PROFESSEUR_CHEVAUCHEMENT_HORAIRE`), la programmation entière est rejetée sans créer aucune séance orpheline ni consommer une seule minute du bilan horaire de la classe.
  - *Sur une séance existante* : l'affectation ou le retrait cible une séance active ; si la séance est inconnue ou déjà annulée, l'opération est rejetée avec `SEANCE_INTROUVABLE`.
- **Éligibilité du professeur et absence de restriction par matière en `v1`** : tout professeur existant et actif peut être affecté à n'importe quelle séance quelle que soit la matière enseignée (aucune restriction d'habilitation par matière dans cette `v1`). Tout professeur inconnu, supprimé logiquement ou désactivé est rejeté avec `PROFESSEUR_INTROUVABLE`.

### 3. Non-chevauchement horaire du professeur & interactions avec le cycle de vie de la séance

- **Disponibilité multi-séances sur créneaux disjoints** : un même professeur actif peut assurer plusieurs séances actives (pour la même classe ou des classes distinctes, sur la même matière ou des matières différentes) dès lors que leurs créneaux `[date, début → fin[` ne se chevauchent pas. En cas de chevauchement total ou partiel le même jour avec une autre séance active déjà assurée par ce professeur, l'opération est rejetée avec `PROFESSEUR_CHEVAUCHEMENT_HORAIRE`. Grâce à l'intervalle demi-ouvert `[début, fin[`, deux séances consécutives le même jour (ex. `08:00–10:00` en *4ème A* puis `10:00–12:00` en *4ème B*) sont autorisées.
- **Libération immédiate du créneau** : le retrait explicite du professeur d'une séance ou l'annulation (suppression logique) de cette séance libère immédiatement le créneau horaire pour ce professeur, qui redevient disponible sur cet intervalle.
- **Modification d'une séance ayant un professeur affecté** : modifier la date, l'heure de début et/ou la durée d'une séance active pourvue d'un professeur :
  1. **conserve automatiquement l'affectation** du professeur sur la séance modifiée ;
  2. **exclut l'ancienne version de cette même séance** lors du contrôle de disponibilité afin d'éviter tout auto-conflit avec son propre ancien créneau ;
  3. **rejette avec `PROFESSEUR_CHEVAUCHEMENT_HORAIRE`** toute modification dont le nouveau créneau entrerait en collision avec une autre séance active assurée par ce même professeur, en laissant la séance initiale et son affectation intactes.

### 4. Consultation du planning professeur

Le responsable pédagogique (ou la vue planning) peut consulter l'emploi du temps d'un professeur actif :
- La consultation retourne une **liste paginée** (page, taille de page et total d'éléments) et **triée chronologiquement** par `date` croissante puis `heure de début` croissante.
- Seules les **séances actives actuellement affectées** à ce professeur y figurent : les séances annulées, les séances dont ce professeur a été retiré, les séances sans professeur et celles affectées à d'autres professeurs en sont exclues.
- Si le professeur visé est inconnu, supprimé logiquement ou désactivé, la consultation est rejetée avec `PROFESSEUR_INTROUVABLE`. Si le professeur est actif mais n'a encore aucune séance affectée, la consultation retourne une liste vide (`0` séance au total) sans erreur.

## Impact sur les scénarios Gherkin (Traçabilité)

Spécification associée : [`docs/specs/seances.feature`](../specs/seances.feature).

### Préservation intégrale de l'existant (`ADR-0006-v1`)

Les **30 scénarios existants** `[SEAN-CONS-001-v1]` à `[SEAN-CYCL-007-v1]` (`S1` à `S30`) définis par `ADR-0006-v1` demeurent **tous au statut `ACTIF` en `v1`**, sans aucune suppression, réécriture ni invalidation : toute séance programmée sans mentionner de professeur naît dans l'état `NoAssignedTeacher` et obéit exactement aux mêmes règles de consultation, de validation intrinsèque, de non-chevauchement de classe, de bilan horaire et de cycle de vie.

### Nouveaux scénarios introduits par `ADR-0007-v1` (`T1` à `T22`)

| Identifiant codifié | Réf. TPP | Statut | Raison métier / architecturale |
| :--- | :---: | :---: | :--- |
| `[SEAN-AFFE-001-v1]` | `T1` | `ACTIF` | État initial sans professeur (`NoAssignedTeacher`) sur toute séance programmée sans désigner de professeur. |
| `[SEAN-AFFE-002-v1]` | `T2` | `ACTIF` | Affectation d'un professeur actif à une séance active sans professeur et restitution du professeur sur la séance. |
| `[SEAN-AFFE-003-v1]` | `T3` | `ACTIF` | Affectation de n'importe quel professeur actif quelle que soit la matière enseignée (aucune restriction d'habilitation par matière en `v1`). |
| `[SEAN-AFFE-004-v1]` | `T4` | `ACTIF` | Affectation d'un même professeur actif sur plusieurs séances actives aux créneaux disjoints (mêmes ou différentes classes/matières) et isolation vis-à-vis des autres séances. |
| `[SEAN-AFFE-005-v1]` | `T5` | `ACTIF` | Exclusivité d'un seul professeur par séance : rejet `SEANCE_A_DEJA_UN_PROFESSEUR` en cas de double affectation (autre professeur ou même professeur). |
| `[SEAN-AFFE-006-v1]` | `T6` | `ACTIF` | Garde référentiel professeur à l'affectation : rejet `PROFESSEUR_INTROUVABLE` si le professeur est inconnu, supprimé ou désactivé. |
| `[SEAN-AFFE-007-v1]` | `T7` | `ACTIF` | Garde d'existence de séance à l'affectation : rejet `SEANCE_INTROUVABLE` sur une séance inconnue ou déjà annulée. |
| `[SEAN-AFFE-008-v1]` | `T8` | `ACTIF` | Retrait explicite du professeur d'une séance active (`TeacherAssignment` → `NoAssignedTeacher`), autorisant une nouvelle affectation sans impacter ses autres séances. |
| `[SEAN-AFFE-009-v1]` | `T9` | `ACTIF` | Garde de retrait polymorphe : rejet `SEANCE_SANS_PROFESSEUR` lorsqu'aucun professeur n'est affecté à la séance active. |
| `[SEAN-AFFE-010-v1]` | `T10` | `ACTIF` | Garde d'existence de séance au retrait : rejet `SEANCE_INTROUVABLE` sur une séance inconnue ou déjà annulée. |
| `[SEAN-AFFE-011-v1]` | `T11` | `ACTIF` | Politique `TeacherSlotAvailabilityRule` à l'affectation : rejet `PROFESSEUR_CHEVAUCHEMENT_HORAIRE` en cas de collision totale ou partielle le même jour, y compris entre deux classes distinctes. |
| `[SEAN-AFFE-012-v1]` | `T12` | `ACTIF` | Bornes demi-ouvertes `[début, fin[` pour le professeur : autorisation des séances consécutives le même jour (même entre deux classes) et de deux professeurs distincts en simultané sur deux classes. |
| `[SEAN-AFFE-013-v1]` | `T13` | `ACTIF` | Affectation directe et atomique d'un professeur actif disponible dès la programmation d'une nouvelle séance. |
| `[SEAN-AFFE-014-v1]` | `T14` | `ACTIF` | Atomicité à la création : rejet `PROFESSEUR_INTROUVABLE` sans séance orpheline ni consommation horaire si le professeur fourni est inconnu, supprimé ou désactivé. |
| `[SEAN-AFFE-015-v1]` | `T15` | `ACTIF` | Atomicité à la création : rejet `PROFESSEUR_CHEVAUCHEMENT_HORAIRE` sans séance orpheline ni consommation horaire si le professeur fourni est déjà occupé sur le créneau. |
| `[SEAN-AFFE-016-v1]` | `T16` | `ACTIF` | Libération immédiate du créneau horaire du professeur lors du retrait du professeur ou de l'annulation de la séance. |
| `[SEAN-AFFE-017-v1]` | `T17` | `ACTIF` | Conservation de l'affectation du professeur et exclusion d'auto-conflit lors de la modification de date, d'horaire ou de durée d'une séance affectée. |
| `[SEAN-AFFE-018-v1]` | `T18` | `ACTIF` | Rejet atomique `PROFESSEUR_CHEVAUCHEMENT_HORAIRE` lors d'une modification de date, d'horaire ou de durée entrant en collision avec une autre séance active du même professeur. |
| `[SEAN-AFFE-019-v1]` | `T19` | `ACTIF` | Consultation du planning d'un professeur actif sans séance affectée retournant une liste vide (`0` séance). |
| `[SEAN-AFFE-020-v1]` | `T20` | `ACTIF` | Consultation du planning d'un professeur actif filtrée sur ses seules séances actives actuellement affectées et triée chronologiquement (`date` puis `heure de début`). |
| `[SEAN-AFFE-021-v1]` | `T21` | `ACTIF` | Pagination déterministe de la consultation du planning d'un professeur actif (tranche demandée dans l'ordre chronologique et total exact). |
| `[SEAN-AFFE-022-v1]` | `T22` | `ACTIF` | Garde référentiel professeur sur le planning : rejet `PROFESSEUR_INTROUVABLE` si le professeur est inconnu, supprimé ou désactivé. |

## Conséquences

- **Positives** :
  - Découpage DDD fidèle au métier : `SessionSlot` porte la vérité temporelle pure tandis que `SlotAvailabilityService` et ses `SlotAvailabilityRule` ouvrent le domaine **Planification** à de futures ressources réservables (`Salle`, `Équipement`) par simple ajout d'une nouvelle règle (**OCP**), sans alourdir `Session` ni coupler les référentiels.
  - Modélisation polymorphe `AssignedTeacher` éliminant tout `null` et centralisant les transitions d'affectation/retrait en pur *Tell, Don't Ask*.
  - Compatibilité ascendante à 100 % avec les 30 scénarios existants d'`ADR-0006-v1`.
- **Contraintes induites** :
  - Tout remplacement de professeur sur une séance exige une séquence explicite en deux gestes métier (retrait du professeur actuel, puis affectation du nouveau professeur), cohérente avec la convention déjà établie pour le programme d'une classe (`ADR-0004`).
  - La modification d'horaire ou la création avec professeur doit évaluer conjointement la politique de disponibilité de la classe et celle du professeur.
- **Évolutions futures identifiées** :
  - Ajout d'une politique `RoomSlotAvailabilityRule` lors de l'introduction des salles de cours ;
  - Habilitations optionnelles des professeurs par discipline si le métier exprime ultérieurement un besoin de filtrage pédagogique ;
  - Articulation entre l'affectation professeur sur la séance et l'émargement / pointage sur borne.
