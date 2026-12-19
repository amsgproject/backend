import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsNotEmpty, IsString, Min, MinLength } from 'class-validator';

@InputType({ description: "Données d'entrée pour la création d'un cours" })
export class CreateCourseInput {
  @Field({ description: 'Titre du cours' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  title!: string;

  @Field({ description: 'Description du cours' })
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  description!: string;

  @Field(() => Int, { description: 'Taux horaire en FCFA' })
  @IsInt()
  @Min(0)
  hourlyRate!: number;
}
