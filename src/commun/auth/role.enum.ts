import { registerEnumType } from '@nestjs/graphql';

export enum Role {
  ADMIN = 'ADMIN',
  TEACHER = 'TEACHER',
  MANAGER = 'MANAGER',
}

registerEnumType(Role, {
  name: 'Role',
  description: "Rôle d'un utilisateur (la borne n'est pas un utilisateur)",
});
