import { Field, InputType, ObjectType } from '@nestjs/graphql';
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
  description: "Le jeton d'appareil n'est renvoyé qu'ici, une seule fois",
})
export class ResultatAppairage {
  @Field(() => Borne)
  borne: Borne;

  @Field()
  jetonAppareil: string;
}
