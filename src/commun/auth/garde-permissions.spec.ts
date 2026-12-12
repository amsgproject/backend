import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { PermissionsGuard } from './garde-permissions';
import { PermissionRequise } from './peut.decorateur';
import { Role } from './role.enum';

describe('PermissionsGuard', () => {
  const context = (role?: Role) => {
    jest.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({
        req: { user: role ? { id: 'u1', role } : undefined },
      }),
    } as GqlExecutionContext);
    return {
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
  };
  const create = (requise?: PermissionRequise) =>
    new PermissionsGuard({
      getAllAndOverride: () => requise,
    } as unknown as Reflector);

  afterEach(() => jest.restoreAllMocks());

  it('laisse passer sans permission requise', () => {
    expect(create().canActivate(context(Role.TEACHER))).toBe(true);
  });

  it('laisse passer quand le rôle a le droit', () => {
    const guard = create({ action: 'create', subject: 'Course' });

    expect(guard.canActivate(context(Role.MANAGER))).toBe(true);
  });

  it('refuse quand le rôle n’a pas le droit', () => {
    const guard = create({ action: 'create', subject: 'User' });

    expect(() => guard.canActivate(context(Role.MANAGER))).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });

  it('refuse sans utilisateur authentifié', () => {
    const guard = create({ action: 'read', subject: 'Course' });

    expect(() => guard.canActivate(context())).toThrow(
      expect.objectContaining({ status: 401 }),
    );
  });
});
