import { HttpException, HttpStatus } from '@nestjs/common';
import { GraphQLError, GraphQLFormattedError } from 'graphql';

const CODE_PAR_STATUT: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'REQUETE_INVALIDE',
  [HttpStatus.UNAUTHORIZED]: 'NON_AUTHENTIFIE',
  [HttpStatus.FORBIDDEN]: 'INTERDIT',
  [HttpStatus.NOT_FOUND]: 'INTROUVABLE',
  [HttpStatus.CONFLICT]: 'CONFLIT',
};

interface CorpsErreur {
  code?: string;
  message?: string | string[];
  detail?: string;
  reessayerDansSecondes?: number;
}

/** Sans ce formateur, les erreurs métier ressortent en INTERNAL_SERVER_ERROR et perdent leur code. */
export const formaterErreurGraphql = (
  erreurFormatee: GraphQLFormattedError,
  erreur: unknown,
): GraphQLFormattedError => {
  const origine = (erreur as GraphQLError)?.originalError;
  if (!(origine instanceof HttpException)) return erreurFormatee;

  const statut = origine.getStatus();
  const reponse = origine.getResponse();
  const corps: CorpsErreur =
    typeof reponse === 'string' ? { message: reponse } : reponse;
  const message = Array.isArray(corps.message)
    ? corps.message.join(', ')
    : corps.message;

  return {
    ...erreurFormatee,
    message: message ?? erreurFormatee.message,
    extensions: {
      code:
        corps.code ??
        CODE_PAR_STATUT[statut] ??
        erreurFormatee.extensions?.code,
      statut,
      ...(corps.detail && { detail: corps.detail }),
      ...(corps.reessayerDansSecondes !== undefined && {
        reessayerDansSecondes: corps.reessayerDansSecondes,
      }),
    },
  };
};
