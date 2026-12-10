import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PartialType, PickType } from '@nestjs/graphql';
import { CreerUtilisateurInput } from '../../utilisateurs/dto/creer-utilisateur.input';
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

@InputType({
  description:
    "Modification de son propre profil ; changer l'adresse e-mail exige le mot de passe actuel",
})
export class ModifierMonProfilInput extends PartialType(
  PickType(CreerUtilisateurInput, ['prenom', 'nom', 'email'] as const),
) {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  motDePasseActuel?: string;
}
