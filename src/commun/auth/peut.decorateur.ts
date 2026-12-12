import { SetMetadata } from '@nestjs/common';
import { ActionPermission, PermissionSubject } from './permissions';

export const PERMISSION_KEY = 'permission';

export interface PermissionRequise {
  action: ActionPermission;
  subject: PermissionSubject;
}

/** Exige le droit d'effectuer `action` sur `sujet`. Les conditions d'appartenance se vérifient dans les services. */
export const Can = (action: ActionPermission, subject: PermissionSubject) =>
  SetMetadata(PERMISSION_KEY, { action, subject } satisfies PermissionRequise);
