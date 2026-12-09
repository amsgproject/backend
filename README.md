# time-tracker-api

API GraphQL NestJS du projet Time Tracker.

## Prérequis

- Node.js (v20+)
- npm

## Installation

```bash
npm install
```

## Démarrage

```bash
# Mode développement (avec rechargement automatique)
npm run start:dev

# Mode production
npm run build
npm run start:prod
```

L'API démarre par défaut sur `http://localhost:3000`.

## API GraphQL (GraphiQL)

- Endpoint GraphQL : `http://localhost:3000/graphql`
- Le schéma GraphQL est généré automatiquement (approche **Code-First**) dans `src/schema.gql`.
- En dehors de l'environnement de production, l'interface interactive **GraphiQL** est accessible directement sur `http://localhost:3000/graphql`.

### Exemples sur le module `Users`

#### Créer un utilisateur

```graphql
mutation CreateUser {
  createUser(
    createUserInput: {
      email: "ada.lovelace@example.com"
      firstName: "Ada"
      lastName: "Lovelace"
    }
  ) {
    id
    email
    firstName
    lastName
    createdAt
    updatedAt
  }
}
```

#### Lister les utilisateurs

```graphql
query Users {
  users {
    id
    email
    firstName
    lastName
    createdAt
  }
}
```

#### Récupérer un utilisateur par ID

```graphql
query User($id: ID!) {
  user(id: $id) {
    id
    email
    firstName
    lastName
  }
}
```

#### Mettre à jour un utilisateur

```graphql
mutation UpdateUser($id: ID!) {
  updateUser(id: $id, updateUserInput: { firstName: "Augusta" }) {
    id
    firstName
    lastName
    updatedAt
  }
}
```

#### Supprimer un utilisateur

```graphql
mutation RemoveUser($id: ID!) {
  removeUser(id: $id) {
    id
    email
  }
}
```

## Tests & qualité de code

```bash
# Tests unitaires
npm run test

# Tests e2e
npm run test:e2e

# Lint
npm run lint
```
