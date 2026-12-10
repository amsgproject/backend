import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { GardeRoles } from './garde-roles';
import { Role } from './role.enum';
import { UtilisateurAuthentifie } from './utilisateur-authentifie';

describe('GardeRoles', () => {
  const contexteAvec = (requete: { utilisateur?: UtilisateurAuthentifie }) => {
    jest.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({ req: requete }),
    } as GqlExecutionContext);
    return {
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
  };

  const creerGarde = (rolesRequis: Role[] | undefined) =>
    new GardeRoles({
      getAllAndOverride: () => rolesRequis,
    } as unknown as Reflector);

  afterEach(() => jest.restoreAllMocks());

  it('laisse passer une action sans rôle requis', () => {
    expect(creerGarde(undefined).canActivate(contexteAvec({}))).toBe(true);
  });

  it('laisse passer le rôle autorisé', () => {
    const requete = { utilisateur: { id: 'a', role: Role.ADMIN } };

    expect(creerGarde([Role.ADMIN]).canActivate(contexteAvec(requete))).toBe(
      true,
    );
  });

  it.each([Role.PROFESSEUR, Role.GESTIONNAIRE])(
    'refuse le rôle %s sur une action ADMIN',
    (role) => {
      const requete = { utilisateur: { id: 'u', role } };

      expect(() =>
        creerGarde([Role.ADMIN]).canActivate(contexteAvec(requete)),
      ).toThrow(expect.objectContaining({ status: 403 }));
    },
  );

  it("refuse sans utilisateur authentifié (l'authentification n'a pas eu lieu)", () => {
    expect(() =>
      creerGarde([Role.ADMIN]).canActivate(contexteAvec({})),
    ).toThrow(expect.objectContaining({ status: 401 }));
  });
});
