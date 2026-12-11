# Guide de déploiement sur Coolify (API et front)

Ce guide déploie les deux applications, dans l'ordre. Chacune est construite par GitHub Actions, publiée sur Docker Hub, puis récupérée par Coolify. Un push sur `develop` suffit ensuite à tout redéployer.

```
push develop -> GitHub Actions (tests) -> image sur Docker Hub -> Coolify tire l'image et redémarre
```

## 0. Ce qu'il faut avoir

| Élément                 | Détail                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------- |
| Un serveur avec Coolify | accessible, avec un serveur ajouté et validé                                                             |
| Un nom de domaine       | deux sous-domaines pointant vers l'adresse du serveur (enregistrements DNS de type A) : `api.` et `app.` |
| Un compte Docker Hub    | pour publier les images                                                                                  |
| Un compte Resend        | avec le domaine vérifié (pour écrire à tous les utilisateurs)                                            |
| Les deux dépôts GitHub  | `amsgproject/backend` et `amsgproject/frontend`, où tournent les pipelines                               |

Le front et l'API doivent être deux sous-domaines du **même domaine** (`app.exemple.com` et `api.exemple.com`) et en **HTTPS** : le cookie de session est en `SameSite=Strict` et `Secure`. Sans cela, la connexion semble réussir puis la session saute.

## 1. Docker Hub

1. Créer deux dépôts : `time-tracker-api` et `time-tracker-web-app`.
2. Créer un jeton d'accès : Account settings, Personal access tokens, Generate new token, droits **Read & Write**. Le copier tout de suite (il commence par `dckr_pat_` et n'est affiché qu'une fois).
3. Tester en local avant d'aller plus loin : `docker login -u <identifiant>` puis coller le jeton à la demande du mot de passe. « Login Succeeded » doit s'afficher.

L'identifiant est le nom d'utilisateur Docker Hub, pas l'e-mail. Le mot de passe du compte ne fonctionne pas dans le pipeline.

## 2. Coolify : la base de données

1. Créer un projet, puis un environnement (par exemple `production`).
2. Add resource, Database, **PostgreSQL 17**. La démarrer.
3. Dans la page de la base, relever l'**URL interne** : `postgres://utilisateur:motdepasse@hôte:5432/nom`. L'hôte est le nom du conteneur, valable uniquement dans le réseau de Coolify.
4. Laisser **« Make it publicly available » désactivé**.
5. Activer les sauvegardes planifiées.

## 3. Coolify : l'API

1. Dans le même projet et le même environnement que la base : Add resource, **Docker Image**.
2. Image : `<utilisateur-dockerhub>/time-tracker-api`, étiquette `latest`.
3. Configuration générale :
   - Domaine : `https://api.<ton-domaine>`
   - Ports Exposes : `3000`
4. Healthcheck : activé, méthode GET, chemin `/health`, port `3000`.
5. Variables d'environnement (Environment Variables, ou « Developer view » pour tout coller) :

```
NODE_ENV=production
PORT=3000
PROXY_FIABLE=true

DB_HOST=<hôte de l'URL interne>
DB_PORT=5432
DB_USERNAME=<utilisateur>
DB_PASSWORD=<mot de passe>
DB_NAME=<nom de la base>

JWT_ACCESS_SECRET=<à générer>
CLE_CHIFFREMENT=<à générer>

RESEND_API_KEY=<clé Resend du compte qui possède le domaine>
COURRIEL_EXPEDITEUR=Time Tracker <noreply@<ton-domaine>>
ADMIN_EMAIL=<adresse du premier administrateur>

APP_URL=https://app.<ton-domaine>
ORIGINES_AUTORISEES=https://app.<ton-domaine>
```

Générer les deux secrets dans un terminal, un résultat par variable :

```
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Le premier est `JWT_ACCESS_SECRET`, le second `CLE_CHIFFREMENT`.

| Variable              | Rôle                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| `PROXY_FIABLE`        | `true` : l'API est derrière le proxy de Coolify et lit la vraie adresse IP du client              |
| `DB_*`                | connexion à la base ; l'API applique les migrations et crée le schéma au démarrage                |
| `JWT_ACCESS_SECRET`   | signature des sessions ; l'API refuse de démarrer sans lui ; le changer ferme toutes les sessions |
| `CLE_CHIFFREMENT`     | chiffrement des codes d'appairage des bornes                                                      |
| `RESEND_API_KEY`      | obligatoire en production ; sans elle l'API refuse de démarrer                                    |
| `COURRIEL_EXPEDITEUR` | doit appartenir au domaine vérifié chez Resend                                                    |
| `ADMIN_EMAIL`         | le premier administrateur est créé avec cette adresse s'il n'existe aucun administrateur          |
| `APP_URL`             | adresse du front, utilisée dans les liens des courriels                                           |
| `ORIGINES_AUTORISEES` | adresses autorisées à appeler l'API (CORS) ; plusieurs séparées par des virgules                  |

## 4. Coolify : le front

Le front a **une seule variable**, `API_URL`. Elle est lue **au démarrage du conteneur** : on peut la changer sans reconstruire l'image.

1. Dans le même projet : Add resource, **Docker Image**.
2. Image : `<utilisateur-dockerhub>/time-tracker-web-app`, étiquette `latest`.
3. Configuration générale :
   - Domaine : `https://app.<ton-domaine>`
   - Ports Exposes : **`8080`** (nginx tourne sans droits administrateur ; avec `80` on obtient « bad gateway »)
4. Healthcheck : activé, méthode GET, chemin `/health`, port `8080`.
5. Environment Variables, ajouter **à la main** (Coolify ne la découvre pas dans l'image) :

```
API_URL=https://api.<ton-domaine>/graphql
```

La valeur doit commencer par `https://` (ou `http://`) et finir par `/graphql`. Si elle est absente, le front retombe sur `http://localhost:3000/graphql` et la connexion échoue.

Pour contrôler : ouvrir `https://app.<ton-domaine>/config.js`. Il doit afficher la bonne adresse d'API.

## 5. Brancher le déclenchement automatique

Pour **chacune** des deux applications dans Coolify :

1. Page de l'application, **Webhooks**, copier l'URL « Deploy Webhook » : `https://<coolify>/api/v1/deploy?uuid=<uuid>&force=false`.
2. Keys & Tokens, API tokens, créer un jeton avec la permission **deploy**.

Dans GitHub, pour **chaque dépôt** (les secrets ne se partagent pas entre dépôts), Settings, Secrets and variables, Actions :

| Secret               | Valeur                                            |
| -------------------- | ------------------------------------------------- |
| `DOCKERHUB_USERNAME` | nom d'utilisateur Docker Hub                      |
| `DOCKERHUB_TOKEN`    | jeton d'accès Docker Hub (`dckr_pat_...`)         |
| `COOLIFY_WEBHOOK`    | l'URL « Deploy Webhook » **de cette application** |
| `COOLIFY_TOKEN`      | le jeton API de Coolify                           |

Créer aussi l'environnement `production` (Settings, Environments). Facultatif : une variable (onglet Variables) `URL_SANTE`, par exemple `https://api.<ton-domaine>/health` pour l'API et `https://app.<ton-domaine>/health` pour le front, que le pipeline vérifie après le déploiement.

Ne jamais coller un jeton dans le code, dans un message ou dans Git. Un jeton exposé se supprime aussitôt dans Docker Hub ou Coolify, et on en crée un autre.

## 6. Premier déploiement

L'ordre compte :

1. La base PostgreSQL est démarrée.
2. Pousser sur `develop` dans le dépôt de l'API : le pipeline publie l'image puis Coolify la démarre. Dans le journal de l'application, on doit lire que les migrations s'exécutent, que le premier administrateur est créé et que l'API a démarré. Ouvrir `https://api.<ton-domaine>/health` : la réponse est `{"statut":"ok"}`.
3. Pousser sur `develop` dans le dépôt du front. Ouvrir `https://app.<ton-domaine>`.
4. Se connecter avec `ADMIN_EMAIL` et le mot de passe temporaire reçu par courriel. Le changement de mot de passe est demandé à la première connexion.

Si le courriel du mot de passe temporaire n'est pas arrivé (clé Resend ou expéditeur incorrect au premier démarrage) : sur la page de connexion, « Mot de passe oublié ? » avec l'adresse d'`ADMIN_EMAIL`. Changer `ADMIN_EMAIL` ne recrée pas un compte déjà créé.

## 7. Les déploiements suivants

Un push sur `develop` lance : tests, image Docker Hub, puis déploiement Coolify. Le pipeline attend la fin du déploiement et échoue s'il échoue. Les migrations de base de données s'appliquent d'elles-mêmes au démarrage de l'API.

**Revenir en arrière :** chaque image porte aussi l'étiquette `sha-<commit>`. Dans Coolify, changer l'étiquette de l'application pour `sha-<commit précédent>` et redéployer. Une migration déjà appliquée n'est pas annulée.

## 8. Quand ça ne marche pas

| Symptôme                                           | Cause probable                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Le pipeline échoue à « Connexion à Docker Hub »    | `DOCKERHUB_USERNAME` ou `DOCKERHUB_TOKEN` faux : il faut un jeton d'accès, pas le mot de passe    |
| Le pipeline échoue à « Déclencher le déploiement » | `COOLIFY_WEBHOOK` incomplet (il faut l'URL avec `?uuid=...`) ou jeton sans la permission `deploy` |
| Coolify : `pull access denied`                     | nom d'image faux dans Coolify, ou dépôt Docker Hub privé sans identifiants sur le serveur         |
| Coolify : « bad gateway »                          | Ports Exposes faux : `3000` pour l'API, `8080` pour le front                                      |
| L'API redémarre en boucle                          | variable obligatoire absente (lire le journal) ou base injoignable                                |
| `/health` de l'API répond 503                      | l'API et la base ne sont pas dans le même projet et le même réseau, ou `DB_*` faux                |
| Le front affiche une erreur réseau à la connexion  | `API_URL` absente ou fausse (voir `/config.js`)                                                   |
| Erreur CORS dans la console du navigateur          | `ORIGINES_AUTORISEES` de l'API ne contient pas l'adresse exacte du front                          |
| Connexion réussie puis déconnexion immédiate       | front et API sur des domaines différents, ou HTTPS absent                                         |
| Pas de courriel                                    | `RESEND_API_KEY` ou domaine non vérifié, ou `COURRIEL_EXPEDITEUR` hors du domaine vérifié         |
| Rien ne se déploie après un push                   | l'étape « Lint, tests et build » est en échec : corriger, rien n'est publié tant qu'elle échoue   |
