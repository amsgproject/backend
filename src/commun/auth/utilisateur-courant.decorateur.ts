import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { requeteDu, AuthenticatedUser } from './utilisateur-authentifie';

export const CurrentUser = createParamDecorator(
  (_donnee: unknown, context: ExecutionContext): AuthenticatedUser =>
    requeteDu(context).user as AuthenticatedUser,
);
