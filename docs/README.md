# Dossier docs

- `CODES-ERREUR.csv` : liste des codes d'erreur de l'API (`code;statut_http;message;etat`). C'est la copie lisible du catalogue `src/commun/erreurs/catalogue-erreurs.ts`, et le test `catalogue-erreurs.spec.ts` vérifie que les deux restent identiques. Toute modification se fait dans les deux fichiers.

- `DEPLOIEMENT-COOLIFY.md` : guide pas à pas pour déployer l'API et le front sur Coolify (Docker Hub, GitHub Actions, variables d'environnement).

La documentation du projet (lancement, variables d'environnement, sécurité, rôles, règles de développement, dépendances) se trouve dans le fichier `README.md` à la racine du dépôt.
