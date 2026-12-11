import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { RolesGuard } from './garde-roles';
import { Role } from './role.enum';
import { AuthenticatedUser } from './utilisateur-authentifie';

describe('RolesGuard', () => {
  const contextWith = (requete: { user?: AuthenticatedUser }) => {
    jest.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({ req: requete }),
    } as GqlExecutionContext);
    return {
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
  };

  const createGuard = (rolesRequis: Role[] | undefined) =>
    new RolesGuard({
      getAllAndOverride: () => rolesRequis,
    } as unknown as Reflector);

  afterEach(() => jest.restoreAllMocks());

  it('laisse passer une action sans rôle requis', () => {
    expect(createGuard(undefined).canActivate(contextWith({}))).toBe(true);
  });

  it('laisse passer le rôle autorisé', () => {
    const requete = { user: { id: 'a', role: Role.ADMIN } };

    expect(createGuard([Role.ADMIN]).canActivate(contextWith(requete))).toBe(
      true,
    );
  });

  it.each([Role.TEACHER, Role.MANAGER])(
    'refuse le rôle %s sur une action ADMIN',
    (role) => {
      const requete = { user: { id: 'u', role } };

      expect(() =>
        createGuard([Role.ADMIN]).canActivate(contextWith(requete)),
      ).toThrow(expect.objectContaining({ status: 403 }));
    },
  );

  it("refuse sans utilisateur authentifié (l'authentification n'a pas eu lieu)", () => {
    expect(() =>
      createGuard([Role.ADMIN]).canActivate(contextWith({})),
    ).toThrow(expect.objectContaining({ status: 401 }));
  });
});
