import { Field, InputType } from '@nestjs/graphql';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { Role } from '../../commun/auth/role.enum';
import {
  PaginationInput,
  MAX_PAGE_SIZE,
} from '../../commun/pagination/pagination.input';

export { MAX_PAGE_SIZE };

@InputType()
export class UserFilterInput extends PaginationInput {
  @Field({
    nullable: true,
    description: "Recherche sur le nom, le prénom ou l'e-mail",
  })
  @IsOptional()
  @IsString()
  search?: string;

  @Field(() => Role, { nullable: true })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
