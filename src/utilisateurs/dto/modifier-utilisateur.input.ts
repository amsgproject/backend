import { Field, InputType, OmitType, PartialType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';
import {
  CreateUserInput,
  TeacherProfileInput,
} from './creer-utilisateur.input';

@InputType({ description: "Modification d'un utilisateur (champs optionnels)" })
export class UpdateUserInput extends PartialType(
  OmitType(CreateUserInput, ['teacher'] as const),
) {
  @Field(() => TeacherProfileInput, {
    nullable: true,
    description: 'Fiche professeur : téléphone et taux horaire',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TeacherProfileInput)
  teacher?: TeacherProfileInput;
}
