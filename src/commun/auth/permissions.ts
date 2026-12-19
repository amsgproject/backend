import {
  AbilityBuilder,
  ForcedSubject,
  createMongoAbility,
  MongoAbility,
  RawRuleOf,
} from '@casl/ability';
import { Role } from './role.enum';

export type ActionPermission =
  'manage' | 'read' | 'create' | 'update' | 'delete' | 'activate' | 'validate';

export type PermissionSubject =
  | 'all'
  | 'User'
  | 'Teacher'
  | 'Course'
  | 'Program'
  | 'SchoolClass'
  | 'Assignment'
  | 'AcademicYear'
  | 'Room'
  | 'TeachingSession'
  | 'Clocking'
  | 'Invoice'
  | 'Terminal'
  | 'Setting';

/** Un sujet est un nom de ressource, ou une ressource précise (`subject('Clocking', pointage)`) pour tester les conditions. */
export type Permissions = MongoAbility<
  [
    ActionPermission,
    PermissionSubject | ForcedSubject<Exclude<PermissionSubject, 'all'>>,
  ]
>;
export type RawRule = RawRuleOf<Permissions>;

export interface PermissionsProfile {
  role: Role;
  /** Identifiant de la fiche professeur : sert aux conditions « ses propres données ». */
  teacherId?: string;
}

/** Source unique des droits. Le front reçoit les mêmes règles via `moi.permissions`. */
export function definePermissions(profile: PermissionsProfile): Permissions {
  const { can, build } = new AbilityBuilder<Permissions>(createMongoAbility);

  switch (profile.role) {
    case Role.ADMIN:
      can('manage', 'all');
      break;
    case Role.MANAGER:
      can('read', [
        'Teacher',
        'Course',
        'Program',
        'SchoolClass',
        'Assignment',
        'TeachingSession',
        'Clocking',
        'Invoice',
      ]);
      can(
        ['create', 'update'],
        [
          'Teacher',
          'Course',
          'Program',
          'SchoolClass',
          'TeachingSession',
        ],
      );
      break;
    case Role.TEACHER: {
      const own = { teacherId: profile.teacherId ?? null };
      can('read', ['TeachingSession', 'Clocking', 'Invoice'], own);
      can('read', ['Course', 'AcademicYear']);
      break;
    }
  }
  return build();
}
