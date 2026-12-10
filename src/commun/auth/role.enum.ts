import { registerEnumType } from '@nestjs/graphql';

export enum Role {
  ADMIN = 'ADMIN',
  PROFESSEUR = 'PROFESSEUR',
  GESTIONNAIRE = 'GESTIONNAIRE',
}

registerEnumType(Role, {
  name: 'Role',
  description: "Rôle d'un utilisateur (la borne n'est pas un utilisateur)",
});
