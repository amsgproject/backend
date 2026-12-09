import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

@InputType({
  description: "Données d'entrée pour la création d'un utilisateur",
})
export class CreateUserInput {
  @Field({ description: "Adresse e-mail unique de l'utilisateur" })
  @IsEmail()
  email: string;

  @Field({ description: "Prénom de l'utilisateur" })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  firstName: string;

  @Field({ description: "Nom de famille de l'utilisateur" })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  lastName: string;
}
