import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, Max, Min } from 'class-validator';

export const TAILLE_PAGE_MAXIMALE = 100;
export const TAILLE_PAGE_PAR_DEFAUT = 20;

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
    defaultValue: TAILLE_PAGE_PAR_DEFAUT,
    description: `Maximum ${TAILLE_PAGE_MAXIMALE}`,
  })
  @IsInt()
  @Min(1)
  @Max(TAILLE_PAGE_MAXIMALE)
  taillePage = TAILLE_PAGE_PAR_DEFAUT;
}
