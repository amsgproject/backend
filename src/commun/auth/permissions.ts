import {
  AbilityBuilder,
  ForcedSubject,
  createMongoAbility,
  MongoAbility,
  RawRuleOf,
} from '@casl/ability';
import { Role } from './role.enum';

export type ActionPermission =
  'manage' | 'read' | 'create' | 'update' | 'delete' | 'activer' | 'valider';

export type PermissionSubject =
  | 'all'
  | 'User'
  | 'Teacher'
  | 'Cours'
  | 'Programme'
  | 'Classe'
  | 'Affectation'
  | 'Seance'
  | 'Pointage'
  | 'Facture'
  | 'Terminal'
  | 'Parametre';

/** Un sujet est un nom de ressource, ou une ressource précise (`subject('Pointage', pointage)`) pour tester les conditions. */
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
        'Cours',
        'Programme',
        'Classe',
        'Affectation',
        'Seance',
        'Pointage',
        'Facture',
      ]);
      can(
        ['create', 'update'],
        ['Teacher', 'Cours', 'Programme', 'Classe', 'Affectation', 'Seance'],
      );
      break;
    case Role.TEACHER: {
      const own = { teacherId: profile.teacherId ?? null };
      can('read', ['Seance', 'Pointage', 'Facture'], own);
      break;
    }
  }
  return build();
}
