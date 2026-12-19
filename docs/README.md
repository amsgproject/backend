# Dossier `docs/`

Chaque sous-dossier a une responsabilité unique (principe de *Common Closure* appliqué à la documentation) :

- [`CODES-ERREUR.csv`](./CODES-ERREUR.csv) : liste des codes d'erreur de l'API (`code;statut_http;message;etat`). Copie lisible de `src/commun/erreurs/catalogue-erreurs.ts`, vérifiée automatiquement par `catalogue-erreurs.spec.ts`. Toute modification se fait dans les deux fichiers.
- [`DEPLOIEMENT-COOLIFY.md`](./DEPLOIEMENT-COOLIFY.md) : guide pas à pas pour déployer l'API et le front sur Coolify (Docker Hub, GitHub Actions, variables d'environnement).
- [`adrs/`](./adrs/) : **Architecture Decision Records** — le *pourquoi* des décisions d'architecture et de modélisation métier (courts, datés, numérotés, immuables une fois acceptés).
  - [ADR-0001 — Méthodologie TDD/TPP, design émergent et règles OO pures](./adrs/0001-tdd-tpp-et-oo-pur.md)
  - [ADR-0002 — Modèle métier Programme → Maquette → Enseignement](./adrs/0002-modele-programme-maquette-enseignement.md)
  - [ADR-0003 — Architecture Vertical Slice sur la couche applicative](./adrs/0003-architecture-vertical-slice.md)
  - [ADR-0004 — Module `classes` et attribution d'un programme pédagogique à une classe](./adrs/0004-attribution-programme-classe.md)
  - [ADR-0005-v1 — Gouvernance de la documentation vivante, codification et versionnement sans suppression](./adrs/0005-v1-gouvernance-documentation-vivante-et-versionnement.md)
  - [ADR-0006-v1 — Cadrage métier des séances d'enseignement d'une classe, décompte horaire et abandon de la notion intermédiaire d'emploi du temps](./adrs/0006-v1-cadrage-seances-enseignement-classe.md)
  - [ADR-0007-v1 — Affectation d'un professeur sur une séance, positionnement DDD du Créneau et disponibilité horaire](./adrs/0007-v1-affectation-professeur-et-disponibilite-creneau.md)
  - [ADR-0008-v1 — Pointage d'arrivée par QR pour une séance affectée](./adrs/0008-v1-pointage-arrivee-par-qr.md)
- [`specs/`](./specs/) : **Spécifications vivantes en Gherkin** (`.feature`) — le *quoi* exprimé en langage métier pur (français, zéro jargon technique).
  - [programmes.feature](./specs/programmes.feature)
  - [attribution-programme-classe.feature](./specs/attribution-programme-classe.feature)
  - [seances.feature](./specs/seances.feature)
  - [pointage.feature](./specs/pointage.feature)
- [`suivi/`](./suivi/) : **Tableaux TPP TF/TL & bilans qualité** — l'*avancement* concret par fonctionnalité (`RED`/`GREEN`, couverture 100 %, score de mutation StrykerJS, conformité OO).
  - [programmes-tpp.md](./suivi/programmes-tpp.md)
  - [attribution-programme-classe-tpp.md](./suivi/attribution-programme-classe-tpp.md)
  - [seances-tpp.md](./suivi/seances-tpp.md)
  - [affectation-professeur-seance-tpp.md](./suivi/affectation-professeur-seance-tpp.md)
  - [pointage-tpp.md](./suivi/pointage-tpp.md)

La documentation générale du projet (lancement, variables d'environnement, sécurité, rôles, dépendances) se trouve dans [`README.md`](../README.md) à la racine du dépôt.
