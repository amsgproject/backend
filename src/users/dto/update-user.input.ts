import { InputType, PartialType } from '@nestjs/graphql';
import { CreateUserInput } from './create-user.input';

@InputType({
  description: "Données d'entrée pour la mise à jour d'un utilisateur",
})
export class UpdateUserInput extends PartialType(CreateUserInput) {}
