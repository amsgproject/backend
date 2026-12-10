import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Utilisateur } from '../../utilisateurs/entities/utilisateur.entity';

@InputType()
export class ConnexionInput {
  @Field()
  @IsString()
  @MaxLength(254)
  email: string;

  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(256)
  motDePasse: string;
}

@ObjectType()
export class ResultatConnexion {
  @Field({
    description: "JWT d'accès, à garder en mémoire (jamais en stockage local)",
  })
  accessToken: string;

  @Field(() => Int, {
    description: "Durée de validité du jeton d'accès, en secondes",
  })
  expireDans: number;

  @Field(() => Utilisateur)
  utilisateur: Utilisateur;
}
