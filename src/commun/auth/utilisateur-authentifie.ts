import { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Role } from './role.enum';

/** Ce que la couche d'authentification place sur `requete.utilisateur`. */
export interface UtilisateurAuthentifie {
  id: string;
  role: Role;
}

export interface RequeteAuthentifiee {
  utilisateur?: UtilisateurAuthentifie;
  headers?: { authorization?: string };
}

export const requeteDu = (contexte: ExecutionContext): RequeteAuthentifiee =>
  GqlExecutionContext.create(contexte).getContext<{
    req: RequeteAuthentifiee;
  }>().req;
