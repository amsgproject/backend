import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ADMIN_DEVELOPPEMENT, GardeRoles } from './garde-roles';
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

  const creerGarde = (
    rolesRequis: Role[] | undefined,
    environnement: Record<string, string> = {},
  ) => {
    const reflecteur = {
      getAllAndOverride: () => rolesRequis,
    } as unknown as Reflector;
    const configuration = {
      get: (cle: string) => environnement[cle],
    } as unknown as ConfigService;
    return new GardeRoles(reflecteur, configuration);
  };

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
      ).toThrow(ForbiddenException);
    },
  );

  it("refuse sans utilisateur quand l'authentification n'est pas simulée", () => {
    expect(() =>
      creerGarde([Role.ADMIN]).canActivate(contexteAvec({})),
    ).toThrow(UnauthorizedException);
  });

  it('simule un administrateur avec AUTH_DISABLED=true hors production', () => {
    const requete: { utilisateur?: UtilisateurAuthentifie } = {};
    const garde = creerGarde([Role.ADMIN], {
      AUTH_DISABLED: 'true',
      NODE_ENV: 'development',
    });

    expect(garde.canActivate(contexteAvec(requete))).toBe(true);
    expect(requete.utilisateur).toEqual(ADMIN_DEVELOPPEMENT);
  });

  it('ignore AUTH_DISABLED en production', () => {
    const garde = creerGarde([Role.ADMIN], {
      AUTH_DISABLED: 'true',
      NODE_ENV: 'production',
    });

    expect(() => garde.canActivate(contexteAvec({}))).toThrow(
      UnauthorizedException,
    );
  });

  it("ne remplace pas un utilisateur déjà authentifié par l'administrateur simulé", () => {
    const requete = { utilisateur: { id: 'prof', role: Role.PROFESSEUR } };
    const garde = creerGarde([Role.ADMIN], { AUTH_DISABLED: 'true' });

    expect(() => garde.canActivate(contexteAvec(requete))).toThrow(
      ForbiddenException,
    );
  });
});
