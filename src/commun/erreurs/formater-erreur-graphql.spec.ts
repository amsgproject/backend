import { BadRequestException, ConflictException } from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { formaterErreurGraphql } from './formater-erreur-graphql';

const erreurGraphql = (origine: Error) =>
  new GraphQLError(origine.message, { originalError: origine });

const formatee = {
  message: 'Erreur interne',
  extensions: { code: 'INTERNAL_SERVER_ERROR' },
};

describe('formaterErreurGraphql', () => {
  it('conserve le code métier et le message', () => {
    const erreur = erreurGraphql(
      new ConflictException({
        code: 'EMAIL_DEJA_UTILISE',
        message: 'E-mail déjà utilisé',
      }),
    );

    expect(formaterErreurGraphql(formatee, erreur)).toMatchObject({
      message: 'E-mail déjà utilisé',
      extensions: { code: 'EMAIL_DEJA_UTILISE', statut: 409 },
    });
  });

  it('déduit un code du statut HTTP et joint les messages de validation', () => {
    const erreur = erreurGraphql(
      new BadRequestException(['e-mail invalide', 'rôle inconnu']),
    );

    expect(formaterErreurGraphql(formatee, erreur)).toMatchObject({
      message: 'e-mail invalide, rôle inconnu',
      extensions: { code: 'REQUETE_INVALIDE' },
    });
  });

  it('ne touche pas aux erreurs techniques', () => {
    expect(
      formaterErreurGraphql(formatee, erreurGraphql(new Error('panne'))),
    ).toBe(formatee);
  });
});
