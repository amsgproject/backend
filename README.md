# time-tracker-api

API GraphQL du **système de gestion des pointages des professeurs** (projet Master 1 GL, application web et mobile). Un professeur pointe son arrivée pendant une fenêtre autour du début de son cours, dont la valeur est un paramètre de l'école ; l'API contrôle la fenêtre, enregistre le pointage et sert de base à la facturation mensuelle. En dehors de la fenêtre, le pointage est refusé.

Le front est dans le dépôt `time-tracker-web-app`.

## Sommaire

1. Technologies
2. Lancer le projet
3. Variables d'environnement
4. Premier administrateur et connexion
5. Utiliser l'API (GraphQL)
6. Authentification et sécurité
7. Rôles et permissions
8. Codes d'erreur
9. Structure du code
10. Règles à respecter
11. Tests et qualité
12. Déploiement (Docker Hub et Coolify)
13. État d'avancement

## 1. Technologies

| Besoin                    | Outil                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------- |
| Framework                 | NestJS 11 (TypeScript strict)                                                         |
| API                       | GraphQL code-first (`@nestjs/graphql`, Apollo Server 5)                               |
| Base de données           | PostgreSQL 17 (Docker) avec TypeORM                                                   |
| Authentification          | JWT d'accès HS256 (`@nestjs/jwt` 11.0.2) + jeton de rafraîchissement opaque en cookie |
| Hachage des mots de passe | scrypt (module `crypto` de Node), format versionné                                    |
| Rôles et permissions      | CASL (`@casl/ability`)                                                                |
| Limitation du débit       | `@nestjs/throttler`                                                                   |
| En-têtes de sécurité      | `helmet`                                                                              |
| Courriels                 | Resend (service partagé `EmailService`)                                               |
| Tests                     | Jest (unitaires et e2e avec Supertest)                                                |
| Qualité                   | ESLint, Prettier                                                                      |

`@nestjs/jwt` est volontairement figé en 11.0.2 : la version 12 n'est disponible qu'en ESM et casse Jest en CommonJS.

### Dépendances d'exécution

| Paquet                                                                                        | Version                      | Pourquoi                                                               |
| --------------------------------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------- |
| `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`                                  | ^11                          | cœur de NestJS et serveur Express                                      |
| `@nestjs/config`                                                                              | ^4.0.4                       | lecture des variables d'environnement                                  |
| `@nestjs/graphql`, `@nestjs/apollo`, `@apollo/server`, `@as-integrations/express5`, `graphql` | ^13.4 / ^5.5 / ^1.1 / ^16.15 | API GraphQL code-first                                                 |
| `@nestjs/typeorm`, `typeorm`, `pg`                                                            | ^11.0 / ^1.1 / ^8.23         | accès à PostgreSQL                                                     |
| `@nestjs/jwt`                                                                                 | 11.0.2 (figé)                | signature et vérification des jetons d'accès                           |
| `@nestjs/throttler`                                                                           | 6.8.0 (figé)                 | limitation du débit                                                    |
| `@casl/ability`                                                                               | 7.1.4 (figé)                 | rôles et permissions                                                   |
| `helmet`                                                                                      | 9.0.0 (figé)                 | en-têtes HTTP de sécurité                                              |
| `class-validator`, `class-transformer`                                                        | ^0.15 / ^0.5                 | validation et transformation des entrées                               |
| `dataloader`                                                                                  | 2.2.3 (figé)                 | regroupe les chargements d'une liste en une requête SQL (évite le N+1) |
| `reflect-metadata`, `rxjs`                                                                    | ^0.2 / ^7.8                  | requis par NestJS                                                      |

Le hachage des mots de passe et le chiffrement utilisent le module `crypto` de Node : aucune dépendance externe pour cela. Les courriels passent par l'API HTTP de Resend, appelée directement.

### Dépendances de développement

| Paquet                                                                                                                            | Rôle                                 |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `typescript` ^5.7, `ts-node`, `ts-loader`, `tsconfig-paths`                                                                       | compilation et exécution TypeScript  |
| `@nestjs/cli`, `@nestjs/schematics`, `@swc/cli`, `@swc/core`                                                                      | commandes `nest`, build rapide       |
| `jest` ^29, `ts-jest`, `@nestjs/testing`, `supertest`, `@types/jest`, `@types/supertest`                                          | tests unitaires et e2e               |
| `@stryker-mutator/core`, `@stryker-mutator/jest-runner`, `@stryker-mutator/typescript-checker`                                    | tests de mutation (StrykerJS)        |
| `@testcontainers/postgresql`, `testcontainers`                                                                                    | tests d'intégration PostgreSQL réels |
| `eslint` ^9, `typescript-eslint`, `eslint-config-prettier`, `eslint-plugin-prettier`, `globals`, `@eslint/js`, `@eslint/eslintrc` | analyse statique                     |
| `prettier` ^3.4                                                                                                                   | formatage                            |
| `@types/node` ^22, `@types/express` ^5, `source-map-support`                                                                      | typages et traces                    |

### Ajouter une dépendance

- Prévenir l'équipe avant, et justifier le besoin (une dépendance de plus est une surface d'attaque de plus).
- Installer avec une version exacte pour les paquets de sécurité : `npm install --save-exact --ignore-scripts <paquet>`.
- Vérifier que le paquet fonctionne en CommonJS (Jest), puis lancer `npm test` et `npm run build`.
- Commiter `package.json` et `package-lock.json` ensemble, et mettre à jour les tableaux ci-dessus.

## 2. Lancer le projet

### Prérequis

- Node.js 20 ou plus, et npm
- Docker et Docker Compose (pour PostgreSQL et/ou l'API conteneurisée)

### Installation

```bash
npm install
cp .env.example .env
```

Sous PowerShell : `Copy-Item .env.example .env`.

Renseigner ensuite les variables de la section 3 (au minimum `CLE_CHIFFREMENT` et `ADMIN_EMAIL`).

### Base de données & Docker Compose

```bash
docker compose up -d postgres   # démarre uniquement PostgreSQL (conteneur time-tracker-postgres)
docker compose up -d --build    # construit l'image time-tracker-api et démarre PostgreSQL + API
docker compose down             # arrête les services (les données restent dans le volume)
```

Le port, l'utilisateur, le mot de passe et le nom de la base viennent de `.env` (`DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`). Si le port 5432 est déjà pris sur votre machine, mettez par exemple `DB_PORT=5433` avant de lancer Docker.

En développement, `DB_SYNCHRONIZE=true` crée et met à jour les tables automatiquement au démarrage. En production la synchronisation est toujours coupée : le schéma vient des migrations de `src/migrations`, appliquées au démarrage.

### Démarrer l'API

```bash
npm run start:dev      # développement, rechargement automatique
npm run build          # compile dans dist/
npm run start:prod     # lance dist/main
```

L'API écoute sur `http://localhost:3000` (variable `PORT`). L'interface GraphiQL est disponible sur `http://localhost:3000/graphql` hors production. Le schéma est généré dans `src/schema.gql` à chaque démarrage : ne pas l'éditer à la main.

## 3. Variables d'environnement

Le modèle est `.env.example`. Le fichier `.env` n'est jamais commité.

| Variable                                                      | Rôle                                                                                                              | Défaut / remarque                                                                                                                     |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                    | `development` ou `production`                                                                                     | `production` active des contrôles stricts au démarrage                                                                                |
| `PORT`                                                        | Port HTTP                                                                                                         | `3000`                                                                                                                                |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | Connexion PostgreSQL                                                                                              | `localhost`, `5432`, `postgres`, `postgres`, `time_tracker`                                                                           |
| `DB_SYNCHRONIZE`                                              | Création automatique des tables                                                                                   | `true` en développement seulement                                                                                                     |
| `DB_LOGGING`                                                  | Journaliser les requêtes SQL                                                                                      | `false`                                                                                                                               |
| `JWT_ACCESS_SECRET`                                           | Secret de signature du jeton d'accès                                                                              | obligatoire en production (32 octets minimum) ; absent en développement : secret temporaire, les sessions sont perdues au redémarrage |
| `JWT_ACCESS_DUREE_SECONDES`                                   | Durée du jeton d'accès                                                                                            | `900` (15 minutes)                                                                                                                    |
| `REFRESH_DUREE_JOURS`                                         | Durée de la session (cookie)                                                                                      | `7`                                                                                                                                   |
| `ORIGINES_AUTORISEES`                                         | Origines CORS et origines acceptées pour le cookie, séparées par des virgules                                     | `http://localhost:4200`                                                                                                               |
| `PROXY_FIABLE`                                                | `true` derrière Nginx ou Traefik pour lire la vraie IP du client                                                  | `false`                                                                                                                               |
| `ADMIN_EMAIL`                                                 | Adresse du premier administrateur créé au démarrage s'il n'y en a aucun                                           | voir section 4                                                                                                                        |
| `CLE_CHIFFREMENT`                                             | Clé de 32 octets en base64 qui chiffre les codes d'appairage des bornes                                           | obligatoire                                                                                                                           |
| `QR_BORNE_ROTATION_SECONDES`                                  | Valeur par défaut du changement du QR affiché sur une borne (modifiable dans le paramétrage)                      | `30`                                                                                                                                  |
| `INACTIVITE_BORNE_JOURS`                                      | Valeur par défaut du délai d'inactivité, en jours, avant déconnexion d'une borne (modifiable dans le paramétrage) | `10080` (7 jours)                                                                                                                     |
| `RESEND_API_KEY`                                              | Clé Resend                                                                                                        | vide : les courriels sont seulement écrits dans les logs (hors production)                                                            |
| `COURRIEL_EXPEDITEUR`                                         | Adresse d'expédition                                                                                              | `onboarding@resend.dev`                                                                                                               |
| `COURRIEL_REDIRECTION`                                        | En développement sans domaine, redirige tous les courriels vers cette adresse                                     | vide                                                                                                                                  |
| `APP_URL`                                                     | Adresse du front, utilisée dans les liens des courriels                                                           | `http://localhost:4200`                                                                                                               |

Générer un secret :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

Pour `CLE_CHIFFREMENT`, utiliser `randomBytes(32)`.

Ne jamais mettre de clé ou de mot de passe dans le code ni dans Git. Une clé collée dans une conversation ou un ticket doit être renouvelée.

## 4. Premier administrateur et connexion

Au démarrage, si aucun administrateur actif n'existe, l'API en crée un à partir de `ADMIN_EMAIL` :

1. Renseigner `ADMIN_EMAIL=votre.adresse@exemple.com` dans `.env`, puis démarrer l'API.
2. Un mot de passe temporaire est envoyé par courriel. Sans clé Resend, il est écrit dans les logs de l'API.
3. Se connecter sur le front avec ce mot de passe : le changement est obligatoire à la première connexion, et l'ancien mot de passe n'est pas redemandé.

Le démarrage est idempotent : dès qu'un administrateur actif existe, `ADMIN_EMAIL` n'a plus d'effet. En production, démarrer sans administrateur et sans `ADMIN_EMAIL` provoque une erreur. Si l'adresse existe déjà comme compte non administrateur, aucun compte n'est créé et un avertissement apparaît dans les logs.

Limite de Resend sans domaine vérifié : les courriels ne sont livrés qu'au propriétaire du compte Resend. En développement, utiliser `COURRIEL_REDIRECTION` ou lire les logs.

## 5. Utiliser l'API (GraphQL)

Point d'entrée unique : `POST /graphql`. Toutes les opérations exigent un jeton, sauf celles marquées publiques.

Opérations disponibles :

| Domaine                      | Requêtes                            | Mutations                                                                                                                                                                                                                                                                                                                     |
| ---------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentification (publiques) |                                     | `login`, `refreshSession`, `logout`, `requestPasswordReset`, `resetPassword`                                                                                                                                                                                                                                                  |
| Compte connecté              | `me`                                | `changeMyPassword`                                                                                                                                                                                                                                                                                                            |
| Utilisateurs                 | `users`, `user`, `myTeacherProfile` | `createUser`, `updateUser` (y compris la fiche professeur), `changeUserActivation`, `resetUserPassword`, `deleteUser`                                                                                                                                                                                                         |
| Bornes                       | `terminals` (paginée), `terminal`   | `createTerminal`, `regeneratePairingCode`, `disconnectTerminal`, `revokeTerminal`, `deleteTerminal`, `pairTerminal` (publique) ; requête publique `qrTerminal` (appareil identifié par son cookie) ; requête `checkTerminalQr` (professeur ou admin : vérifie le QR scanné et renvoie la borne, sans enregistrer de pointage) |
| Paramétrage                  | `settings`                          | `updateSetting`, `resetSetting` (administrateur)                                                                                                                                                                                                                                                                              |
| Cours                        | `courses`, `course`                 | `createCourse`, `updateCourse`, `removeCourse`                                                                                                                                                                                                                                                                                |
| Pointage professeur          | `myClockings(filter)` (paginée)     | `clockIn(input: { content })` (professeur connecté) |

Exemple complet avec `curl` :

```bash
# 1. Connexion : renvoie le jeton d'accès et pose le cookie de session
curl -i -X POST http://localhost:3000/graphql \
  -H "Content-Type: application/json" -H "Origin: http://localhost:4200" \
  -c cookies.txt \
  -d '{"query":"mutation { login(input:{email:\"admin@exemple.com\", password:\"...\"}) { accessToken expiresIn user { id role } } }"}'

# 2. Appel authentifié
curl -X POST http://localhost:3000/graphql \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <accessToken>" \
  -d '{"query":"{ moi { prenom nom role permissions } }"}'
```

Les erreurs sont renvoyées dans `errors[].extensions` avec un `code` stable (section 8) et le `statut` HTTP équivalent. Toute liste est paginée (taille de page maximale : 100).

### Pointer une séance

Le professeur transmet uniquement le contenu du QR de la borne à `clockIn` : il ne choisit ni le professeur, ni la séance, ni l'heure du pointage. Le serveur retrouve sa fiche professeur active à partir du compte connecté et les séances qui lui sont affectées. `teacherId` désigne la fiche professeur, pas le compte utilisateur.

La fenêtre est définie par `clocking.windowBeforeMinutes` et `clocking.windowAfterMinutes` (30 minutes avant et après par défaut, réglables de 0 à 240 minutes). Ses deux bornes sont incluses. Les heures des séances sont interprétées en UTC, correspondant à l'heure de Dakar ; la fenêtre peut traverser minuit. Si plusieurs séances sont éligibles, la séance non pointée dont le début est le plus proche est choisie ; à distance égale, le début le plus ancien est prioritaire.

Un pointage accepté crédite toute la durée prévue, mémorisée dans `scheduledMinutes` et `creditedMinutes`. Il n'y a pas de pointage de sortie, de proratisation des retards ni de facture produite par cette opération. Une séance ne peut être pointée qu'une fois, y compris lors de scans simultanés. `checkTerminalQr` reste une vérification du QR sans enregistrer de pointage.

```graphql
mutation Pointer($input: ClockInInput!) {
  clockIn(input: $input) {
    accepted
    rejectionCode
    message
    clocking {
      id sessionId teacherId terminalId recordedAt
      scheduledMinutes creditedMinutes cancelledAt
    }
  }
}
# Variables : { "input": { "content": "<contenu du QR scanné>" } }

query MesPointages {
  myClockings(filter: { page: 1, pageSize: 20 }) {
    total
    elements { id sessionId recordedAt scheduledMinutes creditedMinutes }
  }
}
```

`ClockInInput.content` est une chaîne non vide de 300 caractères maximum. `clockIn` renvoie un `ClockInResult` : succès avec `accepted: true`, `rejectionCode: null` et `clocking` renseigné ; refus métier avec `accepted: false`, `rejectionCode`, `message` en français et `clocking: null`. Ces refus sont conservés avec le compte et l'heure serveur, sans stocker le QR brut. Ils ne sont pas renvoyés dans `errors[]` ; les refus d'authentification, de rôle et de validation restent des erreurs GraphQL.

Les motifs sont `TERMINAL_QR_INVALID`, `PROFESSEUR_INTROUVABLE`, `POINTAGE_DEJA_EFFECTUE`, `POINTAGE_HORS_CRENEAU` (fenêtre fermée alors que la séance est encore en cours) et `POINTAGE_AUCUNE_SEANCE` (aucune séance correspondante). L'historique `myClockings` renvoie les pointages acceptés du professeur connecté, du plus récent au plus ancien, sous la forme `{ elements, total }`. Le filtre `ClockingsFilterInput` contient `page` (1 par défaut) et `pageSize` (20 par défaut, maximum 100). Le journal des refus n'est pas exposé par cette requête.

Les scénarios et les limites de cette tranche sont décrits dans [la spécification de pointage](docs/specs/pointage.feature) et [ADR-0008-v1](docs/adrs/0008-v1-pointage-arrivee-par-qr.md).

## 6. Authentification et sécurité

### Principe

- **Jeton d'accès** : JWT HS256 de 15 minutes. Le front le garde en mémoire seulement (jamais en `localStorage`) et l'envoie dans `Authorization: Bearer`.
- **Session** : jeton de rafraîchissement opaque de 32 octets aléatoires, stocké côté serveur sous forme d'empreinte SHA-256 dans la table `sessions`. Il voyage uniquement dans un cookie.
- **Cookie** `jeton_rafraichissement` : `HttpOnly`, `SameSite=Strict`, `Path=/graphql`, `Secure` en production. Le front et l'API doivent donc être sur le même site (même domaine enregistrable).
- **Rotation et détection de réutilisation** : chaque renouvellement remplace le jeton. Rejouer un ancien jeton révoque toute la famille de sessions.
- **Origine** : `refreshSession` et `logout` refusent toute requête dont l'en-tête `Origin` n'est pas dans `ORIGINES_AUTORISEES` (protection contre le CSRF).
- **Fermé par défaut** : tous les gardes sont globaux. Une opération sans `@Public()` exige un jeton valide. Le garde recharge l'utilisateur à chaque requête : désactiver ou supprimer un compte coupe l'accès immédiatement.
- **Coupure globale** : la colonne `sessions_valid_since` de `users` invalide d'un coup toutes les sessions et tous les jetons d'un compte (changement de mot de passe, désactivation).

### Mots de passe

- Hachage scrypt versionné (`scrypt$N$r$p$sel$cle`, N=65536). Un ancien hachage est vérifié puis ré-haché à la connexion suivante.
- Politique : 12 à 128 caractères, sans l'adresse e-mail, le prénom ou le nom, et hors liste de mots de passe triviaux.
- Message d'échec unique `INVALID_CREDENTIALS` pour un compte inconnu ou un mauvais mot de passe, avec temps de réponse égalisé.
- Verrouillage du compte 15 minutes après 5 échecs consécutifs.
- Mot de passe temporaire : changement obligatoire (`PASSWORD_CHANGE_REQUIRED`). Seules `me` et `changeMyPassword` restent accessibles.

### Mot de passe oublié

`requestPasswordReset` répond toujours `true`, que le compte existe ou non. Si le compte existe, un lien valable 30 minutes et à usage unique est envoyé : `APP_URL/reinitialiser-mot-de-passe#jeton=...`. Le jeton est dans le fragment de l'URL pour ne pas apparaître dans les logs des serveurs. Trois demandes par heure et par compte au maximum. Le jeton n'est stocké que sous forme d'empreinte.

### Limitation du débit

Tous les seuils sont dans un seul fichier, `src/commun/debit/limites.ts`. Au dépassement, l'API répond `TOO_MANY_REQUESTS` avec `retryInSeconds`.

| Opération                           | Limite                                         |
| ----------------------------------- | ---------------------------------------------- |
| `login`                             | 5 par minute et 20 par 15 minutes              |
| `refreshSession`                    | 30 par minute                                  |
| `requestPasswordReset`              | 3 par 15 minutes                               |
| `resetPassword`, `changeMyPassword` | 5 par 15 minutes                               |
| `pairTerminal`                      | 10 par 15 minutes                              |
| `qrTerminal`                        | 20 par minute                                  |
| `clockIn`, `checkTerminalQr`         | 20 par minute et 200 par 15 minutes             |
| Toute l'API                         | 120 par minute et 1000 par 15 minutes (par IP) |

Derrière un proxy, activer `PROXY_FIABLE=true`, sinon toutes les requêtes semblent venir de la même IP.

### Autres protections

`helmet` sur toutes les réponses, CORS limité à `ORIGINES_AUTORISEES` avec cookies, validation `class-validator` de chaque entrée, jamais de message SQL ou de trace vers le client.

## 7. Rôles et permissions

Trois rôles : `ADMIN`, `MANAGER`, `TEACHER`. Les appareils de pointage (bornes) ne sont pas des utilisateurs : ils s'appairent par un code et n'ont pas de connexion humaine.

Les droits sont décrits une seule fois, dans `src/commun/auth/permissions.ts`, avec CASL. Le front reçoit les mêmes règles par `moi.permissions` : une seule source de vérité.

|                                                            | ADMIN | MANAGER                                                                                                              | TEACHER                           |
| ---------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Comptes utilisateurs (créer, modifier, activer, supprimer) | oui   | non                                                                                                                  | non                               |
| Professeurs (comptes et fiches)                            | tout  | lire, créer, modifier ; ni changement de rôle, ni désactivation, ni suppression, ni réinitialisation de mot de passe | sa propre fiche, en lecture       |
| Cours, classes, affectations, séances                      | tout  | lire, créer, modifier                                                                                                | séances : les siennes, en lecture |
| Pointages et factures                                      | tout  | lecture                                                                                                              | les siens, en lecture             |
| Bornes                                                     | oui   | non                                                                                                                  | non                               |
| Paramétrage                                                | oui   | non                                                                                                                  | non                               |

Application sur une opération : `@Roles(Role.ADMIN)` pour un rôle fixe, ou `@Can('read', 'Pointage')` pour un droit CASL. Un gestionnaire qui appelle `users` ne reçoit que les professeurs, et un autre rôle demandé par identifiant donne « introuvable ». Les listes de comptes chargent les fiches professeur en une seule requête (DataLoader). Un professeur n'accède qu'aux données où `teacherId` est le sien.

Cette matrice est une hypothèse de l'équipe, à confirmer.

Pour la tranche de pointage disponible, `clockIn` et `myClockings` sont réservés au rôle `TEACHER`. Les rôles `ADMIN` et `MANAGER` n'utilisent pas ces opérations personnelles. La consultation administrative et la facturation de la matrice ne sont pas encore exposées par le module de pointage.

## 8. Codes d'erreur

Source unique : `src/commun/erreurs/catalogue-erreurs.ts`. Le fichier `docs/CODES-ERREUR.csv` en est la copie lisible, et un test vérifie qu'ils restent identiques : toute modification se fait dans les deux.

Pour lever une erreur : `throw error('EMAIL_ALREADY_USED')`. Le code, le statut HTTP et le message en français viennent du catalogue. Les codes principaux :

| Code                                                             | Statut   | Quand                                       |
| ---------------------------------------------------------------- | -------- | ------------------------------------------- |
| `NOT_AUTHENTICATED`                                              | 401      | jeton absent, invalide ou expiré            |
| `FORBIDDEN`                                                      | 403      | rôle ou permission insuffisant              |
| `SETTING_NOT_FOUND`                                              | 404      | paramètre inconnu                           |
| `SETTING_VALUE_INVALID`                                          | 400      | valeur hors des bornes du paramètre         |
| `INVALID_CREDENTIALS`                                            | 401      | e-mail ou mot de passe incorrect            |
| `INVALID_SESSION`                                                | 401      | cookie de session absent, expiré ou révoqué |
| `PASSWORD_CHANGE_REQUIRED`                                       | 403      | mot de passe temporaire à changer           |
| `WEAK_PASSWORD`                                                  | 400      | politique non respectée (champ `detail`)    |
| `OLD_PASSWORD_INCORRECT`                                         | 400      | ancien mot de passe faux                    |
| `INVALID_RESET_TOKEN`                                            | 400      | lien expiré, déjà utilisé ou faux           |
| `TOO_MANY_REQUESTS`                                              | 429      | limite de débit (champ `retryInSeconds`)    |
| `EMAIL_ALREADY_USED`, `PHONE_ALREADY_USED`                       | 409      | unicité                                     |
| `LAST_ADMIN`, `ACTION_ON_SELF_FORBIDDEN`                         | 409, 403 | protections sur les comptes                 |
| `TERMINAL_NOT_FOUND`, `TERMINAL_REVOKED`, `PAIRING_CODE_INVALID` | divers   | bornes                                      |

## 9. Structure du code

```
src/
  main.ts                       démarrage : helmet, CORS, proxy
  app.module.ts                 assemblage, GraphQL, base de données
  config/                       configuration TypeORM et data-source pour la ligne de commande
  migrations/                   migrations de base de données (schéma de production)
  commun/                       code partagé par toutes les fonctionnalités (global)
    auth/                       rôles, permissions CASL, décorateurs, gardes
    base-de-donnees/            gestionnaire de transaction
    courriel/                   ServiceCourriel (Resend)
    debit/                      limitation du débit
    erreurs/                    catalogue d'erreurs, formatage GraphQL
    securite/                   hachage scrypt, chiffrement
    temps/                      Horloge (seule source de l'heure)
  authentification/             connexion, sessions, mot de passe oublié, amorçage admin
  parametres/                   paramétrage de l'école : registre, valeurs choisies par l'administrateur, cache
  utilisateurs/                 comptes (admin, gestionnaires, professeurs)
  professeurs/                  fiche professeur liée à un compte
  bornes/                       appareils de pointage
  pointages/                    arrivée par QR, fenêtre de pointage et historique personnel
  courses/                      cours
test/                           tests e2e
docs/                           CODES-ERREUR.csv
```

Chaque fonctionnalité suit le même découpage : `resolver` (GraphQL seulement) puis `service` (règles métier) puis `repository` (requêtes TypeORM), avec ses `dto/` et ses `entities/`.

## 10. Règles à respecter

Ces règles s'appliquent à tout le monde. Une Pull Request qui les enfreint est refusée en relecture.

### Règles métier non négociables

- **Soft delete partout** : on ne supprime jamais une ligne. Une colonne `supprime_le` (`@DeleteDateColumn`) ou un statut marque la suppression, et les requêtes ignorent les lignes supprimées. Aucun `delete`, `remove` ou `DELETE` physique dans le code, y compris pour les données de test et les listes en mémoire.
- **Unicité et soft delete** : une contrainte d'unicité est un **index unique partiel** (`WHERE supprime_le IS NULL`), pour qu'une valeur d'un enregistrement supprimé puisse être réutilisée. Exemples : `UQ_utilisateurs_email_non_supprime`, `UQ_professeurs_telephone_non_supprime`.
- **Le serveur est seul juge du pointage** : l'heure et la fenêtre de pointage sont décidées par l'API, jamais par le front ni par le téléphone. La fenêtre (avant et après le début du cours) est un **paramètre de l'école**, modifiable dans le paramétrage, jamais une valeur écrite dans le code. Pour la date et l'heure, utiliser `Clock` : pas de `new Date()` dans une règle.
- **Un refus de pointage est un résultat enregistré** (avec son motif), pas une exception.
- **Paramètres globaux à l'école** (fenêtre de pointage, durées de validité) : lus depuis le paramétrage, jamais de valeur en dur. Chaque fonctionnalité déclare ses paramètres dans le registre (`SettingsRegistry`) avec clé, unité, valeur par défaut, minimum et maximum ; l'administrateur les change dans la page Paramétrage, sans redémarrage (cache de 30 secondes au plus). Sans valeur choisie, la valeur par défaut s'applique (pour les bornes, elle peut venir des variables `QR_BORNE_ROTATION_SECONDES` et `INACTIVITE_BORNE_JOURS`). Un retour à la valeur par défaut supprime logiquement la valeur choisie. Pour ajouter un paramètre : le déclarer dans le fichier de définitions de la fonctionnalité, l'enregistrer dans son module, le lire avec `SettingsService.get(clé)`. Paramètres actuels : changement du QR code (10 à 3600 s), déconnexion d'une borne inactive (1 à 365 jours), pointage ouvert avant et après le début de la séance (0 à 240 min), prix de l'heure pour la facturation (1 à 10 000 000, entier).
- **Bornes** : appairées par un code, sans connexion humaine. Mode libre-service par défaut : le professeur scanne le QR de la borne et le serveur retrouve sa séance. Fonctionnement :
  1. L'administrateur crée la borne. Son code d'appairage (8 caractères) reste consultable sur la fiche de la borne tant qu'elle n'est pas révoquée.
  2. Sur l'appareil, la page `/borne` du front demande ce code et appelle `pairTerminal`. L'API pose un cookie `jeton_borne` (HttpOnly, SameSite=Strict) ; le jeton n'est jamais renvoyé dans la réponse, seul son haché est stocké.
  3. L'appareil appelle `qrTerminal` : le contenu est `TT1.<idBorne>.<créneau>.<signature HMAC>`, il change selon le paramètre « Changement du QR code » (30 secondes par défaut). Le serveur calcule le temps restant, l'horloge de l'appareil ne compte pas.
  4. `TerminalsService.verifyQr` valide un QR scanné : signature, créneau courant ou précédent, borne encore active. L'application du professeur l'appelle par `checkTerminalQr` ; le pointage s'y branchera.
  5. Un seul appareil à la fois : tant que la borne est connectée, son code est refusé (`PAIRING_CODE_INVALID`).
  6. Une borne allumée ne se déconnecte jamais d'elle-même : chaque demande de QR prolonge sa session. Elle ne s'arrête qu'après le délai du paramètre « Déconnexion d'une borne inactive » sans aucune demande (7 jours par défaut).
  7. `disconnectTerminal` coupe la session tout de suite et garde le code : la borne peut être reconnectée avec le même code. `revokeTerminal`, `regeneratePairingCode` et la suppression coupent aussi la session (la révocation efface le code, la régénération en crée un nouveau). L'API répond alors `TERMINAL_SESSION_INVALID` et l'appareil revient à la saisie du code.
- **Facturation mensuelle** : une séance pointée est une séance effectuée en entier (durée planifiée multipliée par le prix de l'heure). Les retards ne sont pas gérés et il n'y a pas de pointage de sortie.
- **Le prix de l'heure est unique** : un seul paramètre global (`billing.hourlyRate`, 10 000 FCFA par défaut, modifiable dans le paramétrage) pour tous les cours et tous les professeurs. Il n'est défini ni par cours ni par professeur. Les montants sont des chaînes décimales (`"4000.00"`, colonne `numeric`), jamais des nombres à virgule flottante.

### API GraphQL

- **Toute requête qui renvoie une liste est paginée**, sans exception. Le filtre étend `PaginationInput` (`src/commun/pagination/pagination.input.ts`, `page` et `pageSize`, 100 au maximum, 20 par défaut) et la réponse est de la forme `{ elements, total }`. Ne jamais renvoyer un tableau brut.
- Approche **code-first** : les classes `@ObjectType` et `@InputType` sont le contrat, `src/schema.gql` est généré et n'est jamais édité à la main.
- Un seul argument `input` par mutation de création ou de modification. Les noms d'opérations sont en anglais : `createX`, `updateX`, `deleteX`, `changeXActivation`.
- Une mutation de suppression est une suppression logique et renvoie l'élément.
- Les listes et relations chargées par champ passent par un **DataLoader** (exemple : le champ `teacher` d'un utilisateur) : pas de requête SQL par ligne (problème N+1).
- Validation à la frontière avec `class-validator` sur chaque `@InputType` ; nettoyer les saisies (`trim`, adresse en minuscules).
- Une erreur est toujours `throw error('CODE')` : code stable, statut et message en français. Pas de message technique, de requête SQL ou de trace envoyés au client.

### Sécurité

- **Fermé par défaut** : tout est protégé par jeton. Une opération publique doit porter `@Public()` et un `@Throttle(...)` adapté.
- Chaque opération protégée porte `@Roles(...)` ou `@Can(action, sujet)`. Les droits sont définis une seule fois dans `src/commun/auth/permissions.ts`, et le front reçoit les mêmes règles.
- Un utilisateur n'accède qu'à ce qui le concerne : un professeur ne voit que ses propres séances, pointages et factures, et un gestionnaire ne voit que les professeurs.
- Un secret (clé, mot de passe, jeton) n'est jamais dans le code, dans Git, dans les logs ni dans une réponse GraphQL.
- Les seuils de limitation du débit sont tous dans `src/commun/debit/limites.ts`.
- Une action sensible (mot de passe, adresse e-mail) prévient l'intéressé par courriel.

### Architecture et code

- Un dossier par fonctionnalité, découpé en `resolver` (GraphQL seulement), `service` (règles métier) et `repository` (requêtes TypeORM). La logique métier ne va ni dans les resolvers ni dans les repositories.
- Un dossier ne touche pas aux tables d'un autre : il passe par le service de l'autre, qui est le seul exporté.
- Une opération qui écrit dans plusieurs tables s'exécute dans une transaction (`TransactionManager`) : tout ou rien.
- Pas de dépendance circulaire. Le code partagé va dans `src/commun/`.
- Tous les noms du code (classes, méthodes, variables, opérations GraphQL, tables et colonnes) sont en **anglais** (`Teacher`, `createTerminal`, `created_at`). Les textes affichés à l'utilisateur (messages d'erreur, descriptions) restent en français. Fichiers en `kebab-case`, classes en `PascalCase`, méthodes et variables en `camelCase`, constantes en `SCREAMING_SNAKE_CASE`.
- TypeScript strict : pas de `any`, pas de `@ts-ignore`.
- Logs au format `[NomClasse] [nomFonction] message`, sans donnée sensible.
- Code lisible : fonctions courtes, retours anticipés, pas de nombre magique, peu de commentaires (seulement le pourquoi).
- Ne pas lancer `prettier --write` sur tout `src` ou `test` : il reformate les fichiers des autres. Le lancer sur les fichiers modifiés.

### Tests

- Chaque règle métier a au moins un test, et chaque correction de bug ajoute le test qui l'aurait détecté.
- Tests unitaires pour les services, tests e2e pour les droits et les erreurs GraphQL.
- Rien n'est terminé tant que `npm test`, `npm run test:e2e`, `npm run lint` et `npx tsc --noEmit` ne passent pas.

### Dépendances

- Prévenir l'équipe avant d'en ajouter une et justifier le besoin.
- Pour une dépendance sensible : `npm install --save-exact --ignore-scripts <paquet>`.
- Commiter `package.json` et `package-lock.json` ensemble, et mettre à jour les tableaux de la section 1.

### Liste de contrôle avant une Pull Request

1. Chaque liste renvoyée est paginée.
2. Aucune suppression physique ; les unicités sont des index partiels.
3. Chaque opération a ses rôles ou permissions, et un test de refus.
4. Aucune valeur de règle en dur (fenêtre de pointage, prix de l'heure, durées) : tout vient du paramétrage.
5. Les erreurs passent par le catalogue (et le CSV est à jour).
6. Pas de secret ni de donnée personnelle dans le code ou les logs.
7. Tests, lint et typage passent. Le README est à jour si le comportement change.

### Git

- Branches `feature/...` créées depuis `develop`, fusionnées dans `develop` par Pull Request relue par un autre membre.
- Messages de commit en français, au format Conventional Commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`).
- Ne commiter ni `.env`, ni `node_modules`, ni `dist`.
- Les notes personnelles sont rangées dans `docs-perso/`, ignoré par Git.

## 11. Tests et qualité

```bash
npm test                       # tests unitaires (Jest)
npm run test:e2e               # tests de bout en bout (GraphQL réel, base simulée)
npm run test:integration       # tests d'intégration PostgreSQL réels (Testcontainers, nécessite Docker)
npm run test:cov               # couverture
npm run test:mutation          # tests de mutation (StrykerJS, rapport dans reports/mutation/mutation.html)
npm run test:mutation -- -m "src/courses/courses.seeder.ts"  # cibler un fichier ou module précis
npm run lint                   # ESLint (corrige automatiquement)
npx tsc --noEmit               # vérification des types
```

- Chaque règle métier a au moins un test ; chaque correction de bug ajoute le test qui l'aurait détecté.
- Les tests e2e utilisent de vrais jetons signés et le vrai garde d'authentification.
- Les résultats de validation dépendent de la révision testée ; exécuter les commandes ci-dessus avant de livrer.

## 12. Déploiement (Docker Hub et Coolify)

### Vue d'ensemble

Le guide complet, pas à pas, avec l'API et le front, est dans `docs/DEPLOIEMENT-COOLIFY.md`.

Le pipeline `.github/workflows/ci-cd.yml` ne s'exécute que sur le dépôt `amsgproject/backend` (condition sur chaque job), pour que les copies du code sur d'autres comptes ne consomment pas de minutes et n'échouent pas faute de secrets. Pour le déplacer, changer cette condition. Chaque push sur `develop` le déclenche (la branche déployée est `develop`) :

1. **quality** : lint, typage, tests unitaires, tests e2e, build, audit des dépendances de production (échec si une faille critique).
2. **image** : construction de l'image Docker, publication sur Docker Hub avec les étiquettes `latest` et `sha-<commit>`.
3. **deploy** : appel de l'API de Coolify, qui télécharge la nouvelle image et redémarre l'application ; le pipeline attend la fin du déploiement puis vérifie `/health`.

Sur une Pull Request, seules les étapes 1 et 2 tournent, et l'image est construite sans être publiée (cela vérifie le Dockerfile). Si une étape échoue, rien n'est déployé.

### Préparer Docker Hub

1. Créer un compte sur hub.docker.com et un dépôt `time-tracker-api` (privé ou public).
2. Créer un jeton d'accès : Account Settings, Personal access tokens, droits **Read & Write**.
3. Dans GitHub (Settings, Secrets and variables, Actions) du dépôt, ajouter les secrets `DOCKERHUB_USERNAME` et `DOCKERHUB_TOKEN`.

### Préparer Coolify

1. **Base de données** : Project, New resource, Database, PostgreSQL 17. Noter l'hôte interne, l'utilisateur, le mot de passe et le nom de la base. Activer les sauvegardes planifiées.
2. **Application** : New resource, **Docker Image** (et non « Git »). Image `<utilisateur-dockerhub>/time-tracker-api`, étiquette `latest`. Si le dépôt Docker Hub est privé, ajouter ses identifiants dans le registre du serveur Coolify.
3. **Réseau** : port exposé `3000`, domaine `https://api.<votre-domaine>` (Coolify gère le certificat HTTPS).
4. **Santé** : activer le healthcheck, méthode GET, chemin `/health`, port `3000`.
5. **Variables d'environnement** : voir le tableau ci-dessous.
6. **Déclenchement** : dans l'application, Webhooks, copier l'URL « Deploy Webhook » (de la forme `https://<coolify>/api/v1/deploy?uuid=<uuid>&force=false`). Créer un jeton dans Keys & Tokens, API tokens, avec le droit `deploy`.
7. Dans GitHub, créer l'environnement `production` (Settings, Environments) puis les secrets `COOLIFY_WEBHOOK` (l'URL copiée) et `COOLIFY_TOKEN` (le jeton). Facultatif : la variable de dépôt `URL_SANTE` (par exemple `https://api.<votre-domaine>/health`) active la vérification finale.

### Variables d'environnement de production

| Variable              | Valeur                                                        | Obligatoire                               |
| --------------------- | ------------------------------------------------------------- | ----------------------------------------- |
| `NODE_ENV`            | `production` (déjà dans l'image)                              | oui                                       |
| `DB_HOST`             | hôte interne de la base Coolify                               | oui                                       |
| `DB_PORT`             | `5432`                                                        | oui                                       |
| `DB_USERNAME`         | utilisateur de la base                                        | oui                                       |
| `DB_PASSWORD`         | mot de passe de la base                                       | oui                                       |
| `DB_NAME`             | nom de la base                                                | oui                                       |
| `JWT_ACCESS_SECRET`   | 48 octets aléatoires en base64 (commande dans `.env.example`) | oui, l'API refuse de démarrer sans        |
| `CLE_CHIFFREMENT`     | 32 octets aléatoires en base64 (commande dans `.env.example`) | oui                                       |
| `RESEND_API_KEY`      | clé Resend                                                    | oui                                       |
| `COURRIEL_EXPEDITEUR` | adresse d'un domaine vérifié chez Resend                      | oui pour écrire à tout le monde           |
| `ADMIN_EMAIL`         | adresse du premier administrateur                             | oui tant qu'aucun administrateur n'existe |
| `APP_URL`             | URL du front, par exemple `https://app.<votre-domaine>`       | oui                                       |
| `ORIGINES_AUTORISEES` | la même URL du front (plusieurs séparées par des virgules)    | oui                                       |
| `PROXY_FIABLE`        | `true` (l'API est derrière le proxy de Coolify)               | oui                                       |

Ne jamais mettre ces valeurs dans le code ni dans Git : elles vivent dans Coolify et dans les secrets GitHub. Générer un nouveau `JWT_ACCESS_SECRET` invalide toutes les sessions ouvertes.

Le front et l'API doivent être deux sous-domaines du même domaine (`app.` et `api.`) : le cookie de session est en `SameSite=Strict`.

### Premier déploiement

1. Lancer le pipeline (push sur `develop`) ou, la première fois, publier l'image à la main avec `docker build` et `docker push`.
2. Au démarrage, l'API applique les migrations, crée le schéma puis le premier administrateur avec `ADMIN_EMAIL`. Son mot de passe temporaire est envoyé par courriel ; si l'envoi échoue, consulter les logs de l'application dans Coolify.
3. Contrôler `https://api.<votre-domaine>/health` : la réponse est `{"statut":"ok"}`.

### Migrations de base de données

En production le schéma n'est jamais modifié automatiquement : il vient des fichiers de `src/migrations`, appliqués au démarrage. Toute modification d'une entité demande donc une migration, **dans la même Pull Request** :

```
npm run migration:generate -- src/migrations/NomDeLaMigration
npm run migration:run
```

`migration:generate` compare les entités avec la base locale (il faut donc une base à jour avant la modification) et écrit le fichier. Relire le fichier généré, le commiter, puis vérifier qu'une seconde génération répond « No changes ». Une migration déjà fusionnée dans `develop` ne se modifie jamais : on en ajoute une nouvelle. `npm run migration:revert` annule la dernière en local.

### Revenir en arrière

Chaque image est aussi étiquetée `sha-<commit>`. Dans Coolify, changer l'étiquette de l'application pour `sha-<commit précédent>` et redéployer. Attention : une migration déjà appliquée n'est pas annulée par ce retour ; prévoir des migrations compatibles avec la version précédente du code.

### En cas de problème

| Symptôme                                  | Cause probable                                                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Le conteneur redémarre en boucle          | variable obligatoire absente (lire les logs : `JWT_ACCESS_SECRET`, `RESEND_API_KEY`, `ADMIN_EMAIL`) ou base injoignable |
| `/health` répond 503                      | l'API ne joint pas la base : vérifier `DB_HOST` et le réseau Coolify                                                    |
| La connexion marche mais la session saute | front et API sur des sites différents, ou HTTPS absent (cookie `Secure` et `SameSite`)                                  |
| Le job `deploy` échoue tout de suite      | secrets `COOLIFY_WEBHOOK` ou `COOLIFY_TOKEN` absents, ou environnement `production` manquant                            |
| Le job `image` échoue à la connexion      | secrets `DOCKERHUB_USERNAME` ou `DOCKERHUB_TOKEN` absents ou jeton sans droit d'écriture                                |
| Le pipeline reste rouge sur `quality`     | corriger le lint ou les tests : rien n'est publié tant que cette étape échoue                                           |

## 13. État d'avancement

| Fonctionnalité                                                    | État                                                 |
| ----------------------------------------------------------------- | ---------------------------------------------------- |
| Authentification (connexion, session, mot de passe oublié, rôles) | faite                                                |
| Comptes utilisateurs, professeurs et gestionnaires                | faite                                                |
| Bornes (création, code d'appairage, révocation, QR tournant)      | fait ; QR utilisé par le pointage |
| Paramétrage (QR, inactivité des bornes, plage de pointage)        | fait ; fenêtre lue par le pointage |
| Cours                                                             | commencée                                            |
| Classes, affectations, séances                                    | API disponible : programmation, affectation et disponibilité professeur |
| Pointage                                                          | arrivée par QR et historique personnel ; facturation et gestion administrative hors de cette tranche |
| Facturation mensuelle                                             | à faire                                              |
