import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { GardePermissions } from './garde-permissions';
import { PermissionRequise } from './peut.decorateur';
import { Role } from './role.enum';

describe('GardePermissions', () => {
  const contexte = (role?: Role) => {
    jest.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({
        req: { utilisateur: role ? { id: 'u1', role } : undefined },
      }),
    } as GqlExecutionContext);
    return {
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
  };
  const creer = (requise?: PermissionRequise) =>
    new GardePermissions({
      getAllAndOverride: () => requise,
    } as unknown as Reflector);

  afterEach(() => jest.restoreAllMocks());

  it('laisse passer sans permission requise', () => {
    expect(creer().canActivate(contexte(Role.PROFESSEUR))).toBe(true);
  });

  it('laisse passer quand le rôle a le droit', () => {
    const garde = creer({ action: 'create', sujet: 'Cours' });

    expect(garde.canActivate(contexte(Role.GESTIONNAIRE))).toBe(true);
  });

  it('refuse quand le rôle n’a pas le droit', () => {
    const garde = creer({ action: 'create', sujet: 'Utilisateur' });

    expect(() => garde.canActivate(contexte(Role.GESTIONNAIRE))).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });

  it('refuse sans utilisateur authentifié', () => {
    const garde = creer({ action: 'read', sujet: 'Cours' });

    expect(() => garde.canActivate(contexte())).toThrow(
      expect.objectContaining({ status: 401 }),
    );
  });
});
