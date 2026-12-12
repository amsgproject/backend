import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PartialType, PickType } from '@nestjs/graphql';
import { CreateUserInput } from '../../utilisateurs/dto/creer-utilisateur.input';
import { User } from '../../utilisateurs/entities/utilisateur.entity';

@InputType()
export class LoginInput {
  @Field()
  @IsString()
  @MaxLength(254)
  email: string;

  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(256)
  password: string;
}

@ObjectType()
export class LoginResult {
  @Field({
    description: "JWT d'accès, à garder en mémoire (jamais en stockage local)",
  })
  accessToken: string;

  @Field(() => Int, {
    description: "Durée de validité du jeton d'accès, en secondes",
  })
  expiresIn: number;

  @Field(() => User)
  user: User;
}

@InputType({
  description:
    "Modification de son propre profil ; changer l'adresse e-mail exige le mot de passe actuel",
})
export class UpdateMyProfileInput extends PartialType(
  PickType(CreateUserInput, ['firstName', 'lastName', 'email'] as const),
) {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  currentPassword?: string;
}
