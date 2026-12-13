# ADR-0008-v1 : Pointage d'arrivée par QR pour une séance affectée

- **Identifiant** : `ADR-0008-v1`
- **Statut** : Accepté
- **Date** : 2026-12-13
- **Version précédente** : Aucune (version initiale)

## Contexte & Problème à trancher

Les bornes fournissent un QR tournant et les séances peuvent être affectées à une fiche professeur (ADR-0007-v1). Cette tranche relie ces capacités pour enregistrer une arrivée. Le README exige une heure décidée par le serveur, une fenêtre configurable, un refus conservé avec son motif et le crédit de la durée planifiée complète.

## Décision & Justification

- Le professeur connecté transmet seulement le contenu du QR. Le serveur résout sa fiche active et ses séances affectées ; aucun identifiant de professeur, de séance ou horodatage fourni par le téléphone n'est accepté.
- La fenêtre utilise les paramètres `clocking.windowBeforeMinutes` et `clocking.windowAfterMinutes`, bornes incluses. Les dates/heures des séances sont interprétées en UTC (heure de Dakar). Les séances des jours voisins sont examinées pour les fenêtres qui traversent minuit.
- Parmi les séances dans leur fenêtre, la séance non pointée dont le début est le plus proche est retenue. À distance égale, le début le plus ancien, puis l'identifiant de séance, départagent les candidats. La sélection automatique maintient le fonctionnement libre-service déjà prévu.
- Le pointage accepté mémorise la séance, la fiche professeur, la borne, l'heure serveur et la durée prévue/créditée. Unicité par séance et verrouillage transactionnel protègent les scans concurrents. Il n'existe ni pointage de sortie ni crédit proportionnel au retard.
- Le refus métier est un résultat explicite et une tentative conservée, sans pointage accepté. Le journal ne conserve pas le QR brut. Une erreur d'authentification, de rôle ou de validation de l'entrée reste une erreur de frontière de l'API.
- L'historique personnel est paginé et limité au professeur connecté. La gestion administrative des pointages, leur annulation et la facturation restent hors de cette tranche ; la présence d'un champ d'annulation ne constitue pas une opération d'annulation disponible.

## Impact sur les scénarios Gherkin (Traçabilité)

Tous les scénarios ci-dessous sont dans [pointage.feature](../specs/pointage.feature). Aucun scénario existant n'est invalidé.

| Identifiant | Statut | Raison |
| --- | --- | --- |
| POIN-ARRI-001-v1 | ACTIF | Créditer toute la durée d'une séance affectée lors d'une arrivée autorisée. |
| POIN-ARRI-002-v1 | ACTIF | Définir explicitement l'inclusion des deux bornes configurées. |
| POIN-ARRI-003-v1 | ACTIF | Empêcher un double crédit pour une même séance. |
| POIN-ARRI-004-v1 | ACTIF | Distinguer une fenêtre fermée pendant le cours. |
| POIN-ARRI-005-v1 | ACTIF | Refuser le pointage sans séance correspondante. |
| POIN-ARRI-006-v1 | ACTIF | Rendre déterministe le choix entre fenêtres qui se recouvrent. |
| POIN-ARRI-007-v1 | ACTIF | Autoriser les fenêtres qui traversent minuit. |
| POIN-ARRI-008-v1 | ACTIF | Isoler l'historique personnel et le rendre paginable. |
| POIN-ARRI-009-v1 | ACTIF | Conserver la trace et le motif d'un refus métier. |
| POIN-ARRI-010-v1 | ACTIF | Conditionner le pointage à un QR valide. |

## Conséquences

Le client doit distinguer l'acceptation et le refus métier de l'échec technique d'une requête. Un historique personnel vide n'est pas une erreur. Les durées enregistrées constituent la base de la facturation future, sans créer une facture dans cette tranche.

Les scénarios constituent le contrat attendu ; leur statut `ACTIF` n'est pas une attestation de couverture ou de réussite de tous les contrôles qualité. La validation de la tranche doit inclure les tests métier, les droits et résultats GraphQL, ainsi que la persistance PostgreSQL.
