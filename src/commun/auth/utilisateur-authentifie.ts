import { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Role } from './role.enum';

/** Ce que la couche d'authentification place sur `requete.utilisateur`. */
export interface AuthenticatedUser {
  id: string;
  role: Role;
}

export interface AuthenticatedRequest {
  user?: AuthenticatedUser;
  headers?: { authorization?: string };
}

export const requeteDu = (context: ExecutionContext): AuthenticatedRequest => {
  if (context.getType() === 'http') {
    return context.switchToHttp().getRequest<AuthenticatedRequest>();
  }
  return GqlExecutionContext.create(context).getContext<{
    req: AuthenticatedRequest;
  }>().req;
};
