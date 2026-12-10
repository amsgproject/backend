import { Field, InputType, Int } from '@nestjs/graphql';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Role } from '../../commun/auth/role.enum';

export const TAILLE_PAGE_MAXIMALE = 100;

@InputType()
export class FiltreUtilisateursInput {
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

  @Field(() => Int, { defaultValue: 1 })
  @IsInt()
  @Min(1)
  page = 1;

  @Field(() => Int, {
    defaultValue: 20,
    description: `Maximum ${TAILLE_PAGE_MAXIMALE}`,
  })
  @IsInt()
  @Min(1)
  @Max(TAILLE_PAGE_MAXIMALE)
  taillePage = 20;
}
