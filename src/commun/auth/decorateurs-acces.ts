import { SetMetadata } from '@nestjs/common';

export const CLE_PUBLIC = 'public';
export const CLE_SANS_CHANGEMENT_MOT_DE_PASSE = 'sans_changement_mot_de_passe';

/** Opération ouverte sans connexion. Tout le reste est fermé par défaut. */
export const Public = () => SetMetadata(CLE_PUBLIC, true);

/** Opération autorisée même si le mot de passe temporaire n'a pas encore été changé. */
export const AutoriserSansChangementMotDePasse = () =>
  SetMetadata(CLE_SANS_CHANGEMENT_MOT_DE_PASSE, true);
