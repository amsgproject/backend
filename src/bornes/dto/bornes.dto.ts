import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationInput } from '../../commun/pagination/pagination.input';
import { Borne } from '../entities/borne.entity';

const nettoyer = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

@InputType()
export class CreerBorneInput {
  @Field()
  @Transform(nettoyer)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(80)
  nom: string;

  @Field({ nullable: true })
  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @MaxLength(120)
  emplacement?: string;
}

@InputType()
export class AppairerBorneInput {
  @Field({ description: "Code d'appairage affiché à l'administrateur" })
  @Transform(nettoyer)
  @IsString()
  @Length(8, 8)
  @Matches(/^[A-Za-z0-9]+$/)
  code: string;
}

@ObjectType({
  description: "Le code d'appairage n'est renvoyé qu'ici, une seule fois",
})
export class BorneAvecCodeAppairage {
  @Field(() => Borne)
  borne: Borne;

  @Field()
  codeAppairage: string;
}

@ObjectType({
  description:
    "Le jeton d'appareil n'est jamais renvoyé : il est posé dans un cookie HttpOnly",
})
export class ResultatAppairage {
  @Field(() => Borne)
  borne: Borne;

  @Field({ description: "Fin de la session de l'appareil" })
  sessionExpireLe: Date;
}

@ObjectType({
  description: 'QR à afficher sur la borne ; il change à chaque rotation',
})
export class QrBorne {
  @Field({ description: 'Contenu signé à encoder dans le QR' })
  contenu: string;

  @Field(() => Int, {
    description: 'Temps restant avant la rotation, calculé par le serveur',
  })
  expireDansMs: number;

  @Field(() => Int)
  rotationSecondes: number;

  @Field()
  nomBorne: string;

  @Field(() => String, { nullable: true })
  emplacementBorne: string | null;
}

@InputType()
export class FiltreBornesInput extends PaginationInput {}

@ObjectType()
export class PageBornes {
  @Field(() => [Borne])
  elements: Borne[];

  @Field(() => Int)
  total: number;
}
