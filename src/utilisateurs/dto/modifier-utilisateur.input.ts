import { InputType, OmitType, PartialType } from '@nestjs/graphql';
import { CreerUtilisateurInput } from './creer-utilisateur.input';

@InputType({ description: "Modification d'un utilisateur (champs optionnels)" })
export class ModifierUtilisateurInput extends PartialType(
  OmitType(CreerUtilisateurInput, ['professeur'] as const),
) {}
