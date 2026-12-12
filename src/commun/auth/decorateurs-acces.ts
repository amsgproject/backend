import { SetMetadata } from '@nestjs/common';

export const PUBLIC_KEY = 'public';
export const WITHOUT_PASSWORD_CHANGE_KEY = 'sans_changement_mot_de_passe';

/** Opération ouverte sans connexion. Tout le reste est fermé par défaut. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/** Opération autorisée même si le mot de passe temporaire n'a pas encore été changé. */
export const AllowWithoutPasswordChange = () =>
  SetMetadata(WITHOUT_PASSWORD_CHANGE_KEY, true);
