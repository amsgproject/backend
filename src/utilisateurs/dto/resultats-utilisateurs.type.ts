import { Field, Int, ObjectType } from '@nestjs/graphql';
import { User } from '../entities/utilisateur.entity';

@ObjectType()
export class UsersPage {
  @Field(() => [User])
  elements: User[];

  @Field(() => Int)
  total: number;
}

@ObjectType({
  description:
    "Le mot de passe temporaire est envoyé par courriel et n'est jamais renvoyé par l'API",
})
export class CredentialsDeliveryResult {
  @Field(() => User)
  user: User;

  @Field({
    description:
      "Faux si le courriel n'a pas pu partir : réinitialiser le mot de passe pour réessayer",
  })
  emailSent: boolean;
}
