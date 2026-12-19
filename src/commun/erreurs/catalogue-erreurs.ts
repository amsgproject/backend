import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

/**
 * Source unique des erreurs de l'API : code stable, statut HTTP et message par défaut.
 * `docs/CODES-ERREUR.csv` doit rester identique (vérifié par catalogue-erreurs.spec.ts).
 */
export const ERROR_CATALOG = {
  INVALID_REQUEST: {
    status: 400,
    message: 'Les données envoyées sont invalides',
  },
  NOT_AUTHENTICATED: { status: 401, message: 'Authentification requise' },
  FORBIDDEN: {
    status: 403,
    message: "Vous n'avez pas le droit d'effectuer cette action",
  },
  NOT_FOUND: { status: 404, message: 'Ressource introuvable' },
  CONFLICT: {
    status: 409,
    message: "Conflit avec l'état actuel de la ressource",
  },
  EMAIL_ALREADY_USED: {
    status: 409,
    message: 'Un utilisateur avec cette adresse e-mail existe déjà',
  },
  PHONE_ALREADY_USED: {
    status: 409,
    message: 'Ce numéro de téléphone est déjà utilisé par un autre professeur',
  },
  USER_NOT_FOUND: { status: 404, message: 'Utilisateur introuvable' },
  TEACHER_PROFILE_FORBIDDEN: {
    status: 403,
    message: 'La fiche professeur est réservée aux professeurs',
  },
  ACTION_ON_SELF_FORBIDDEN: {
    status: 403,
    message:
      'Vous ne pouvez pas effectuer cette action sur votre propre compte',
  },
  LAST_ADMIN: {
    status: 403,
    message: 'Il doit rester au moins un administrateur actif',
  },
  TERMINAL_NOT_FOUND: { status: 404, message: 'Borne introuvable' },
  TERMINAL_REVOKED: {
    status: 409,
    message: 'Cette borne est révoquée : créez-en une nouvelle',
  },
  PAIRING_CODE_INVALID: {
    status: 400,
    message: "Code d'appairage invalide ou déjà utilisé",
  },
  TERMINAL_SESSION_INVALID: {
    status: 401,
    message:
      'La session de la borne a expiré ou la borne a été révoquée : saisissez un nouveau code',
  },
  TERMINAL_QR_INVALID: {
    status: 400,
    message: 'QR de borne invalide ou expiré',
  },
  SETTING_NOT_FOUND: { status: 404, message: 'Paramètre introuvable' },
  SETTING_VALUE_INVALID: {
    status: 400,
    message: 'La valeur du paramètre est invalide',
  },
  INVALID_CREDENTIALS: {
    status: 401,
    message: 'Adresse e-mail ou mot de passe incorrect',
  },
  INVALID_SESSION: {
    status: 401,
    message: 'Session expirée ou invalide, reconnectez-vous',
  },
  PASSWORD_CHANGE_REQUIRED: {
    status: 403,
    message: 'Vous devez changer votre mot de passe avant de continuer',
  },
  WEAK_PASSWORD: {
    status: 400,
    message: 'Le mot de passe ne respecte pas les règles de sécurité',
  },
  OLD_PASSWORD_INCORRECT: {
    status: 400,
    message: "L'ancien mot de passe est incorrect",
  },
  INVALID_RESET_TOKEN: {
    status: 400,
    message: 'Ce lien de réinitialisation est invalide ou expiré',
  },
  TOO_MANY_REQUESTS: {
    status: 429,
    message: 'Trop de tentatives, réessayez dans quelques instants',
  },
  PROGRAM_TITLE_INVALID: {
    status: 400,
    message: 'Le libellé du programme ne peut pas être vide',
  },
  PROGRAM_NOT_FOUND: {
    status: 404,
    message: 'Programme introuvable',
  },
  ANNUAL_HOURS_INVALID: {
    status: 400,
    message: 'Le volume horaire annuel doit être un entier strictement positif',
  },
  COURSE_ALREADY_IN_PROGRAM: {
    status: 409,
    message: 'Cette matière est déjà associée à ce programme',
  },
  COURSE_NOT_FOUND: {
    status: 404,
    message: 'Matière introuvable',
  },
  COURSE_NOT_IN_PROGRAM: {
    status: 404,
    message: "Cette matière n'est pas associée à ce programme",
  },
  ACADEMIC_YEAR_NOT_FOUND: {
    status: 404,
    message: 'Année scolaire introuvable',
  },
  ACADEMIC_YEAR_ALREADY_ACTIVE: {
    status: 409,
    message: 'Une autre année scolaire est déjà active',
  },
  ROOM_NOT_FOUND: { status: 404, message: 'Salle introuvable' },
  ROOM_NAME_TAKEN: { status: 409, message: 'Ce nom de salle est déjà utilisé' },
  AFFECTATION_NOT_FOUND: {
    status: 404,
    message: 'Affectation introuvable',
  },
  AFFECTATION_TEACHER_CONFLICT: {
    status: 409,
    message: 'Ce professeur a déjà un cours sur ce créneau',
  },
  AFFECTATION_CLASS_CONFLICT: {
    status: 409,
    message: 'Cette classe a déjà un cours sur ce créneau',
  },
  AFFECTATION_ROOM_CONFLICT: {
    status: 409,
    message: 'Cette salle est déjà occupée sur ce créneau',
  },
  CLASS_NAME_INVALID: {
    status: 400,
    message: 'Le nom de la classe ne peut pas être vide',
  },
  CLASS_NAME_ALREADY_USED: {
    status: 409,
    message: 'Une classe avec ce nom existe déjà',
  },
  CLASS_NOT_FOUND: {
    status: 404,
    message: 'Classe introuvable',
  },
  CLASS_ALREADY_HAS_PROGRAM: {
    status: 409,
    message: 'Cette classe suit déjà un programme',
  },
  CLASS_WITHOUT_PROGRAM: {
    status: 409,
    message: "Cette classe n'a aucun programme attribué",
  },
  TEACHING_SESSION_DATE_INVALID: {
    status: 400,
    message: 'La date de la séance est invalide',
  },
  TEACHING_SESSION_START_TIME_INVALID: {
    status: 400,
    message: "L'heure de début de la séance est invalide",
  },
  TEACHING_SESSION_DURATION_INVALID: {
    status: 400,
    message:
      'La durée de la séance doit être un nombre entier de minutes strictement positif',
  },
  TEACHING_SESSION_DURATION_TOO_SHORT: {
    status: 400,
    message:
      'La durée de la séance est inférieure à la durée minimale autorisée',
  },
  TEACHING_SESSION_EXCEEDS_DAY: {
    status: 400,
    message: 'La séance doit se terminer dans la même journée',
  },
  TEACHING_SESSION_HOURS_EXCEEDED: {
    status: 409,
    message:
      'La durée des séances dépasse le volume horaire prévu pour cet enseignement',
  },
  TEACHING_SESSION_OVERLAP: {
    status: 409,
    message:
      'Cette séance chevauche une autre séance déjà programmée pour cette classe',
  },
  TEACHING_SESSION_TEACHER_UNAVAILABLE: {
    status: 400,
    message: 'Sélectionnez un compte professeur actif',
  },
  TEACHING_SESSION_TEACHER_OVERLAP: {
    status: 409,
    message: 'Ce professeur a déjà une séance sur ce créneau',
  },
  TEACHING_SESSION_NOT_FOUND: {
    status: 404,
    message: 'Séance introuvable',
  },
  SEANCE_INTROUVABLE: {
    status: 404,
    message: 'Séance introuvable',
  },
  PROFESSEUR_INTROUVABLE: {
    status: 404,
    message: 'Professeur introuvable',
  },
  SEANCE_A_DEJA_UN_PROFESSEUR: {
    status: 409,
    message: 'Un professeur est déjà affecté à cette séance',
  },
  SEANCE_SANS_PROFESSEUR: {
    status: 409,
    message: "Aucun professeur n'est affecté à cette séance",
  },
  PROFESSEUR_CHEVAUCHEMENT_HORAIRE: {
    status: 409,
    message: 'Ce professeur est déjà affecté à une autre séance sur ce créneau',
  },
  POINTAGE_AUCUNE_SEANCE: {
    status: 404,
    message: 'Aucune séance affectée ne correspond au créneau actuel',
  },
  POINTAGE_HORS_CRENEAU: {
    status: 400,
    message: 'Le créneau de pointage de cette séance est terminé',
  },
  POINTAGE_DEJA_EFFECTUE: {
    status: 409,
    message: 'Cette séance a déjà été pointée',
  },
  SEANCE_DEJA_POINTEE: {
    status: 409,
    message: 'Cette séance a déjà été pointée et ne peut plus être modifiée',
  },
} as const satisfies Record<string, { status: number; message: string }>;

export type ErrorCode = keyof typeof ERROR_CATALOG;

const EXCEPTION_BY_STATUS: Record<
  number,
  new (body: Record<string, unknown>) => HttpException
> = {
  400: BadRequestException,
  401: UnauthorizedException,
  403: ForbiddenException,
  404: NotFoundException,
  409: ConflictException,
};

/** Point de création unique : le statut et le message viennent du catalogue. */
export const error = (
  code: ErrorCode,
  details: Record<string, unknown> = {},
): HttpException => {
  const { status, message } = ERROR_CATALOG[code];
  const body = { code, message, ...details };
  const Exception = EXCEPTION_BY_STATUS[status];
  return Exception ? new Exception(body) : new HttpException(body, status);
};
