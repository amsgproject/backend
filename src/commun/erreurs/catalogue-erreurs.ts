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
  LIBELLE_PROGRAMME_INVALIDE: {
    status: 400,
    message: 'Le libellé du programme ne peut pas être vide',
  },
  PROGRAMME_INTROUVABLE: {
    status: 404,
    message: 'Programme introuvable',
  },
  VOLUME_HORAIRE_INVALIDE: {
    status: 400,
    message: 'Le volume horaire annuel doit être un entier strictement positif',
  },
  MATIERE_DEJA_DANS_PROGRAMME: {
    status: 409,
    message: 'Cette matière est déjà associée à ce programme',
  },
  MATIERE_INTROUVABLE: {
    status: 404,
    message: 'Matière introuvable',
  },
  MATIERE_ABSENTE_DU_PROGRAMME: {
    status: 404,
    message: "Cette matière n'est pas associée à ce programme",
  },
  CLASSE_NOM_INVALIDE: {
    status: 400,
    message: 'Le nom de la classe ne peut pas être vide',
  },
  CLASSE_NOM_DEJA_UTILISE: {
    status: 409,
    message: 'Une classe avec ce nom existe déjà',
  },
  CLASSE_INTROUVABLE: {
    status: 404,
    message: 'Classe introuvable',
  },
  CLASSE_A_DEJA_UN_PROGRAMME: {
    status: 409,
    message: 'Cette classe suit déjà un programme',
  },
  CLASSE_SANS_PROGRAMME: {
    status: 409,
    message: "Cette classe n'a aucun programme attribué",
  },
  SEANCE_DATE_INVALIDE: {
    status: 400,
    message: 'La date de la séance est invalide',
  },
  SEANCE_HEURE_DEBUT_INVALIDE: {
    status: 400,
    message: "L'heure de début de la séance est invalide",
  },
  SEANCE_DUREE_INVALIDE: {
    status: 400,
    message:
      'La durée de la séance doit être un nombre entier de minutes supérieur ou égal à 120',
  },
  SEANCE_DEBORDEMENT_JOUR: {
    status: 400,
    message: 'La séance doit se terminer dans la même journée',
  },
  SEANCE_VOLUME_HORAIRE_DEPASSE: {
    status: 409,
    message:
      'La durée des séances dépasse le volume horaire prévu pour cet enseignement',
  },
  SEANCE_CHEVAUCHEMENT_HORAIRE: {
    status: 409,
    message:
      'Cette séance chevauche une autre séance déjà programmée pour cette classe',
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
