import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, Max, Min } from 'class-validator';

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 20;

/**
 * Toute requête qui renvoie une liste étend ce filtre : pas de liste sans pagination.
 * La réponse suit la forme `{ elements, total }`.
 */
@InputType({ isAbstract: true })
export class PaginationInput {
  @Field(() => Int, { defaultValue: 1 })
  @IsInt()
  @Min(1)
  page = 1;

  @Field(() => Int, {
    defaultValue: DEFAULT_PAGE_SIZE,
    description: `Maximum ${MAX_PAGE_SIZE}`,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize = DEFAULT_PAGE_SIZE;
}
