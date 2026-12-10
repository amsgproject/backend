import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

@InputType({
  description: "Données d'entrée pour la création d'un cours",
})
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
}
