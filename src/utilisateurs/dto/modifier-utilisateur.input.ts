import { Field, InputType, OmitType, PartialType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';
import {
  CreerUtilisateurInput,
  FicheProfesseurInput,
} from './creer-utilisateur.input';

@InputType({ description: "Modification d'un utilisateur (champs optionnels)" })
export class ModifierUtilisateurInput extends PartialType(
  OmitType(CreerUtilisateurInput, ['professeur'] as const),
) {
  @Field(() => FicheProfesseurInput, {
    nullable: true,
    description: 'Fiche professeur : téléphone et taux horaire',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => FicheProfesseurInput)
  professeur?: FicheProfesseurInput;
}
