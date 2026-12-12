import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Role } from '../commun/auth/role.enum';
import { User } from '../utilisateurs/entities/utilisateur.entity';
import { UsersService } from '../utilisateurs/utilisateurs.service';
import { AuthenticationGuard } from './garde-authentification';
import { TokensService } from './jetons.service';

type Requete = {
  headers: { authorization?: string };
  user?: { id: string; role: Role };
};

const codeDe = (code: string) =>
  expect.objectContaining({ response: expect.objectContaining({ code }) });

describe('AuthenticationGuard', () => {
  let tokens: jest.Mocked<TokensService>;
  let users: jest.Mocked<UsersService>;

  const create = (metadata: { public?: boolean; withoutChange?: boolean }) =>
    new AuthenticationGuard(
      {
        getAllAndOverride: (key: string) =>
          key === 'public' ? metadata.public : metadata.withoutChange,
      } as unknown as Reflector,
      tokens,
      users,
    );

  const context = (requete: Requete, type = 'graphql') => {
    jest.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({ req: requete }),
    } as GqlExecutionContext);
    return {
      getType: () => type,
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
  };

  const account = (override: Partial<User> = {}) =>
    ({
      id: 'u1',
      role: Role.TEACHER,
      active: true,
      mustChangePassword: false,
      sessionsValidSince: null,
      ...override,
    }) as User;

  beforeEach(() => {
    tokens = {
      verifyAccess: jest.fn(),
    } as unknown as jest.Mocked<TokensService>;
    users = {
      findActive: jest.fn(),
    } as unknown as jest.Mocked<UsersService>;
  });

  afterEach(() => jest.restoreAllMocks());

  it('laisse passer une opération publique sans jeton', async () => {
    await expect(
      create({ public: true }).canActivate(context({ headers: {} })),
    ).resolves.toBe(true);
    expect(tokens.verifyAccess).not.toHaveBeenCalled();
  });

  it('laisse passer les routes HTTP non GraphQL (sondes)', async () => {
    await expect(
      create({}).canActivate(context({ headers: {} }, 'http')),
    ).resolves.toBe(true);
  });

  it.each([
    ['sans en-tête', undefined],
    ['sans préfixe Bearer', 'token'],
    ['Bearer vide', 'Bearer '],
  ])('refuse %s', async (_cas, header) => {
    await expect(
      create({}).canActivate(context({ headers: { authorization: header } })),
    ).rejects.toEqual(codeDe('NOT_AUTHENTICATED'));
  });

  it('refuse un jeton invalide', async () => {
    tokens.verifyAccess.mockResolvedValue(null);

    await expect(
      create({}).canActivate(
        context({ headers: { authorization: 'Bearer faux' } }),
      ),
    ).rejects.toEqual(codeDe('NOT_AUTHENTICATED'));
  });

  it('place l’utilisateur sur la requête avec son rôle actuel en base', async () => {
    tokens.verifyAccess.mockResolvedValue({
      userId: 'u1',
      issuedAt: 1_800_000_000,
    });
    users.findActive.mockResolvedValue(account({ role: Role.ADMIN }));
    const requete: Requete = { headers: { authorization: 'Bearer bon' } };

    await expect(create({}).canActivate(context(requete))).resolves.toBe(true);

    expect(requete.user).toEqual({ id: 'u1', role: Role.ADMIN });
  });

  it('refuse un compte désactivé ou supprimé, même avec un jeton valide', async () => {
    tokens.verifyAccess.mockResolvedValue({ userId: 'u1', issuedAt: 1 });
    users.findActive.mockResolvedValue(null);

    await expect(
      create({}).canActivate(
        context({ headers: { authorization: 'Bearer bon' } }),
      ),
    ).rejects.toEqual(codeDe('NOT_AUTHENTICATED'));
  });

  it('refuse un jeton émis avant la coupure des sessions du compte', async () => {
    const cut = new Date('2026-12-10T10:00:00Z');
    tokens.verifyAccess.mockResolvedValue({
      userId: 'u1',
      issuedAt: Math.floor(cut.getTime() / 1000) - 5,
    });
    users.findActive.mockResolvedValue(account({ sessionsValidSince: cut }));

    await expect(
      create({}).canActivate(
        context({ headers: { authorization: 'Bearer ancien' } }),
      ),
    ).rejects.toEqual(codeDe('NOT_AUTHENTICATED'));
  });

  describe('mot de passe temporaire', () => {
    beforeEach(() => {
      tokens.verifyAccess.mockResolvedValue({
        userId: 'u1',
        issuedAt: 1,
      });
      users.findActive.mockResolvedValue(account({ mustChangePassword: true }));
    });

    it('bloque toute opération non autorisée', async () => {
      await expect(
        create({}).canActivate(
          context({ headers: { authorization: 'Bearer bon' } }),
        ),
      ).rejects.toEqual(codeDe('PASSWORD_CHANGE_REQUIRED'));
    });

    it('autorise les opérations marquées (moi, changement)', async () => {
      await expect(
        create({ withoutChange: true }).canActivate(
          context({ headers: { authorization: 'Bearer bon' } }),
        ),
      ).resolves.toBe(true);
    });
  });
});
