import { Field, InputType } from '@nestjs/graphql';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { Role } from '../../commun/auth/role.enum';
import {
  PaginationInput,
  TAILLE_PAGE_MAXIMALE,
} from '../../commun/pagination/pagination.input';

export { TAILLE_PAGE_MAXIMALE };

@InputType()
export class FiltreUtilisateursInput extends PaginationInput {
  @Field({
    nullable: true,
    description: "Recherche sur le nom, le prénom ou l'e-mail",
  })
  @IsOptional()
  @IsString()
  recherche?: string;

  @Field(() => Role, { nullable: true })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}
