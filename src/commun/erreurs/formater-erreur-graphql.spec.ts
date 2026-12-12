import { BadRequestException, ConflictException } from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { formatGraphqlError } from './formater-erreur-graphql';

const graphqlError = (origine: Error) =>
  new GraphQLError(origine.message, { originalError: origine });

const formatted = {
  message: 'Erreur interne',
  extensions: { code: 'INTERNAL_SERVER_ERROR' },
};

describe('formatGraphqlError', () => {
  it('conserve le code métier et le message', () => {
    const error = graphqlError(
      new ConflictException({
        code: 'EMAIL_ALREADY_USED',
        message: 'E-mail déjà utilisé',
      }),
    );

    expect(formatGraphqlError(formatted, error)).toMatchObject({
      message: 'E-mail déjà utilisé',
      extensions: { code: 'EMAIL_ALREADY_USED', status: 409 },
    });
  });

  it('déduit un code du statut HTTP et joint les messages de validation', () => {
    const error = graphqlError(
      new BadRequestException(['e-mail invalide', 'rôle inconnu']),
    );

    expect(formatGraphqlError(formatted, error)).toMatchObject({
      message: 'e-mail invalide, rôle inconnu',
      extensions: { code: 'INVALID_REQUEST' },
    });
  });

  it('ne touche pas aux erreurs techniques', () => {
    expect(
      formatGraphqlError(formatted, graphqlError(new Error('panne'))),
    ).toBe(formatted);
  });
});
