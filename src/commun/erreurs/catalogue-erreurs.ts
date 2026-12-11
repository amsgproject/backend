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
export const CATALOGUE_ERREURS = {
  REQUETE_INVALIDE: {
    statut: 400,
    message: 'Les données envoyées sont invalides',
  },
  NON_AUTHENTIFIE: { statut: 401, message: 'Authentification requise' },
  INTERDIT: {
    statut: 403,
    message: "Vous n'avez pas le droit d'effectuer cette action",
  },
  INTROUVABLE: { statut: 404, message: 'Ressource introuvable' },
  CONFLIT: {
    statut: 409,
    message: "Conflit avec l'état actuel de la ressource",
  },
  EMAIL_DEJA_UTILISE: {
    statut: 409,
    message: 'Un utilisateur avec cette adresse e-mail existe déjà',
  },
  TELEPHONE_DEJA_UTILISE: {
    statut: 409,
    message: 'Ce numéro de téléphone est déjà utilisé par un autre professeur',
  },
  UTILISATEUR_INTROUVABLE: { statut: 404, message: 'Utilisateur introuvable' },
  FICHE_PROFESSEUR_INTERDITE: {
    statut: 403,
    message: 'La fiche professeur est réservée au rôle PROFESSEUR',
  },
  ACTION_SUR_SOI_INTERDITE: {
    statut: 403,
    message:
      'Vous ne pouvez pas effectuer cette action sur votre propre compte',
  },
  DERNIER_ADMIN: {
    statut: 403,
    message: 'Il doit rester au moins un administrateur actif',
  },
  BORNE_INTROUVABLE: { statut: 404, message: 'Borne introuvable' },
  BORNE_REVOQUEE: {
    statut: 409,
    message: 'Cette borne est révoquée : créez-en une nouvelle',
  },
  CODE_APPAIRAGE_INVALIDE: {
    statut: 400,
    message: "Code d'appairage invalide ou déjà utilisé",
  },
  SESSION_BORNE_INVALIDE: {
    statut: 401,
    message:
      'La session de la borne a expiré ou la borne a été révoquée : saisissez un nouveau code',
  },
  QR_BORNE_INVALIDE: {
    statut: 400,
    message: 'QR de borne invalide ou expiré',
  },
  IDENTIFIANTS_INVALIDES: {
    statut: 401,
    message: 'Adresse e-mail ou mot de passe incorrect',
  },
  SESSION_INVALIDE: {
    statut: 401,
    message: 'Session expirée ou invalide, reconnectez-vous',
  },
  CHANGEMENT_MOT_DE_PASSE_REQUIS: {
    statut: 403,
    message: 'Vous devez changer votre mot de passe avant de continuer',
  },
  MOT_DE_PASSE_FAIBLE: {
    statut: 400,
    message: 'Le mot de passe ne respecte pas les règles de sécurité',
  },
  ANCIEN_MOT_DE_PASSE_INCORRECT: {
    statut: 400,
    message: "L'ancien mot de passe est incorrect",
  },
  JETON_REINITIALISATION_INVALIDE: {
    statut: 400,
    message: 'Ce lien de réinitialisation est invalide ou expiré',
  },
  TROP_DE_REQUETES: {
    statut: 429,
    message: 'Trop de tentatives, réessayez dans quelques instants',
  },
  LIBELLE_PROGRAMME_INVALIDE: {
    statut: 400,
    message: 'Le libellé du programme ne peut pas être vide',
  },
  PROGRAMME_INTROUVABLE: {
    statut: 404,
    message: 'Programme introuvable',
  },
  VOLUME_HORAIRE_INVALIDE: {
    statut: 400,
    message: 'Le volume horaire annuel doit être un entier strictement positif',
  },
  MATIERE_DEJA_DANS_PROGRAMME: {
    statut: 409,
    message: 'Cette matière est déjà associée à ce programme',
  },
  MATIERE_INTROUVABLE: {
    statut: 404,
    message: 'Matière introuvable',
  },
  MATIERE_ABSENTE_DU_PROGRAMME: {
    statut: 404,
    message: "Cette matière n'est pas associée à ce programme",
  },
  CLASSE_NOM_INVALIDE: {
    statut: 400,
    message: 'Le nom de la classe ne peut pas être vide',
  },
  CLASSE_NOM_DEJA_UTILISE: {
    statut: 409,
    message: 'Une classe avec ce nom existe déjà',
  },
  CLASSE_INTROUVABLE: {
    statut: 404,
    message: 'Classe introuvable',
  },
  CLASSE_A_DEJA_UN_PROGRAMME: {
    statut: 409,
    message: 'Cette classe suit déjà un programme',
  },
  CLASSE_SANS_PROGRAMME: {
    statut: 409,
    message: "Cette classe n'a aucun programme attribué",
  },
} as const satisfies Record<string, { statut: number; message: string }>;

export type CodeErreur = keyof typeof CATALOGUE_ERREURS;

const EXCEPTION_PAR_STATUT: Record<
  number,
  new (corps: Record<string, unknown>) => HttpException
> = {
  400: BadRequestException,
  401: UnauthorizedException,
  403: ForbiddenException,
  404: NotFoundException,
  409: ConflictException,
};

/** Point de création unique : le statut et le message viennent du catalogue. */
export const erreur = (
  code: CodeErreur,
  details: Record<string, unknown> = {},
): HttpException => {
  const { statut, message } = CATALOGUE_ERREURS[code];
  const corps = { code, message, ...details };
  const Exception = EXCEPTION_PAR_STATUT[statut];
  return Exception ? new Exception(corps) : new HttpException(corps, statut);
};
