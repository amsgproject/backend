import { Field, Int, ObjectType } from '@nestjs/graphql';
import { Utilisateur } from '../entities/utilisateur.entity';

@ObjectType()
export class PageUtilisateurs {
  @Field(() => [Utilisateur])
  elements: Utilisateur[];

  @Field(() => Int)
  total: number;
}

@ObjectType({
  description:
    "Le mot de passe temporaire est envoyé par courriel et n'est jamais renvoyé par l'API",
})
export class ResultatEnvoiIdentifiants {
  @Field(() => Utilisateur)
  utilisateur: Utilisateur;

  @Field({
    description:
      "Faux si le courriel n'a pas pu partir : réinitialiser le mot de passe pour réessayer",
  })
  courrielEnvoye: boolean;
}
