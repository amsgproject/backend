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

export type SujetPermission =
  | 'all'
  | 'Utilisateur'
  | 'Professeur'
  | 'Cours'
  | 'Programme'
  | 'Classe'
  | 'Affectation'
  | 'Seance'
  | 'Pointage'
  | 'Facture'
  | 'Borne'
  | 'Parametre';

/** Un sujet est un nom de ressource, ou une ressource précise (`subject('Pointage', pointage)`) pour tester les conditions. */
export type Permissions = MongoAbility<
  [
    ActionPermission,
    SujetPermission | ForcedSubject<Exclude<SujetPermission, 'all'>>,
  ]
>;
export type RegleBrute = RawRuleOf<Permissions>;

export interface ProfilPermissions {
  role: Role;
  /** Identifiant de la fiche professeur : sert aux conditions « ses propres données ». */
  professeurId?: string;
}

/** Source unique des droits. Le front reçoit les mêmes règles via `moi.permissions`. */
export function definirPermissions(profil: ProfilPermissions): Permissions {
  const { can, build } = new AbilityBuilder<Permissions>(createMongoAbility);

  switch (profil.role) {
    case Role.ADMIN:
      can('manage', 'all');
      break;
    case Role.GESTIONNAIRE:
      can('read', [
        'Professeur',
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
        ['Professeur', 'Cours', 'Programme', 'Classe', 'Affectation', 'Seance'],
      );
      break;
    case Role.PROFESSEUR: {
      const siens = { professeurId: profil.professeurId ?? null };
      can('read', ['Seance', 'Pointage', 'Facture'], siens);
      break;
    }
  }
  return build();
}
