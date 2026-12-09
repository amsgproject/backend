import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType({ description: 'Utilisateur du système Time Tracker' })
export class User {
  @Field(() => ID, { description: "Identifiant unique de l'utilisateur" })
  id: string;

  @Field({ description: "Adresse e-mail de l'utilisateur" })
  email: string;

  @Field({ description: "Prénom de l'utilisateur" })
  firstName: string;

  @Field({ description: "Nom de famille de l'utilisateur" })
  lastName: string;

  @Field({ description: 'Date de création du compte' })
  createdAt: Date;

  @Field({ description: 'Date de dernière mise à jour du compte' })
  updatedAt: Date;
}
