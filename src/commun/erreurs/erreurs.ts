import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

export enum CodeErreur {
  NonAuthentifie = 'NON_AUTHENTIFIE',
  Interdit = 'INTERDIT',
  EmailDejaUtilise = 'EMAIL_DEJA_UTILISE',
  TelephoneDejaUtilise = 'TELEPHONE_DEJA_UTILISE',
  UtilisateurIntrouvable = 'UTILISATEUR_INTROUVABLE',
  FicheProfesseurInterdite = 'FICHE_PROFESSEUR_INTERDITE',
  ActionSurSoiInterdite = 'ACTION_SUR_SOI_INTERDITE',
  DernierAdmin = 'DERNIER_ADMIN',
  BorneIntrouvable = 'BORNE_INTROUVABLE',
  BorneRevoquee = 'BORNE_REVOQUEE',
  CodeAppairageInvalide = 'CODE_APPAIRAGE_INVALIDE',
}

const CODE_VIOLATION_UNICITE = '23505';

export const conflit = (code: CodeErreur, message: string) =>
  new ConflictException({ code, message });

export const introuvable = (code: CodeErreur, message: string) =>
  new NotFoundException({ code, message });

export const interdit = (code: CodeErreur, message: string) =>
  new ForbiddenException({ code, message });

export const requeteInvalide = (code: CodeErreur, message: string) =>
  new BadRequestException({ code, message });

export const estViolationUnicite = (erreur: unknown): boolean =>
  (erreur as { driverError?: { code?: string } })?.driverError?.code ===
  CODE_VIOLATION_UNICITE;

export const contrainteViolee = (erreur: unknown): string | undefined =>
  (erreur as { driverError?: { constraint?: string } })?.driverError
    ?.constraint;
