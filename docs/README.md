# Documentation du projet - Système de gestion des pointages

Lire dans cet ordre :

| Fichier | Contenu |
|---|---|
| [00-vision-et-perimetre.md](00-vision-et-perimetre.md) | Contexte, acteurs, périmètre MVP, hypothèses à valider, glossaire |
| [01-regles-metier.md](01-regles-metier.md) | Toutes les règles métier numérotées (`RG-xxx`) |
| [02-use-cases.md](02-use-cases.md) | Use cases (`UC-xx`) avec priorités |
| [03-architecture.md](03-architecture.md) | Architecture, modèle de données, flux de pointage, sécurité, ADR |
| [04-contrat-api-graphql.md](04-contrat-api-graphql.md) | Contrat backend/frontend : schéma, rôles, codes d'erreur |
| [TACHES-FONCTIONNELLES.md](TACHES-FONCTIONNELLES.md) | Suivi des tâches par fonctionnalité (à faire, en cours, testé, terminé), avec sous-tâches back et front |
| [backend/REGLES-BACKEND.md](backend/REGLES-BACKEND.md) | Règles de développement NestJS |
| [backend/TACHES-BACKEND.md](backend/TACHES-BACKEND.md) | Backlog backend (`BE-xxx`) |

Le frontend (dépôt `time-tracker-web-app`) a ses propres documents : `docs/REGLES-FRONTEND.md` et `docs/TACHES-FRONTEND.md` (`FE-xxx`).

## Documents partagés

Les documents 00 à 04 vivent dans **ce dépôt** et font foi pour les deux équipes. Toute modification passe par une PR annoncée au groupe.

## Points à valider avec l'enseignant avant de coder

Voir la table des hypothèses H1 à H8 dans `00-vision-et-perimetre.md`. Les plus structurantes : **H1** (cours = matière, séance = occurrence datée), **H2/H4** (ce qui est facturé, retard déduit) et **H6** (pas de pointage de sortie : l'énoncé ne le demande pas).
