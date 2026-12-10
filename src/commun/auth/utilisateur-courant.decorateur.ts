import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { requeteDu, UtilisateurAuthentifie } from './utilisateur-authentifie';

export const UtilisateurCourant = createParamDecorator(
  (_donnee: unknown, contexte: ExecutionContext): UtilisateurAuthentifie =>
    requeteDu(contexte).utilisateur as UtilisateurAuthentifie,
);
