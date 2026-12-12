import { HttpException, HttpStatus } from '@nestjs/common';
import { GraphQLError, GraphQLFormattedError } from 'graphql';

const CODE_BY_STATUS: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'INVALID_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'NOT_AUTHENTICATED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
};

interface ErrorBody {
  code?: string;
  message?: string | string[];
  detail?: string;
  retryInSeconds?: number;
}

/** Sans ce formateur, les erreurs métier ressortent en INTERNAL_SERVER_ERROR et perdent leur code. */
export const formatGraphqlError = (
  formattedError: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError => {
  const origine = (error as GraphQLError)?.originalError;
  if (!(origine instanceof HttpException)) return formattedError;

  const status = origine.getStatus();
  const response = origine.getResponse();
  const body: ErrorBody =
    typeof response === 'string' ? { message: response } : response;
  const message = Array.isArray(body.message)
    ? body.message.join(', ')
    : body.message;

  return {
    ...formattedError,
    message: message ?? formattedError.message,
    extensions: {
      code:
        body.code ?? CODE_BY_STATUS[status] ?? formattedError.extensions?.code,
      status,
      ...(body.detail && { detail: body.detail }),
      ...(body.retryInSeconds !== undefined && {
        retryInSeconds: body.retryInSeconds,
      }),
    },
  };
};
