import { SetMetadata } from '@nestjs/common';
import { ActionPermission, SujetPermission } from './permissions';

export const CLE_PERMISSION = 'permission';

export interface PermissionRequise {
  action: ActionPermission;
  sujet: SujetPermission;
}

/** Exige le droit d'effectuer `action` sur `sujet`. Les conditions d'appartenance se vérifient dans les services. */
export const Peut = (action: ActionPermission, sujet: SujetPermission) =>
  SetMetadata(CLE_PERMISSION, { action, sujet } satisfies PermissionRequise);
