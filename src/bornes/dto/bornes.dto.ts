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
import { Terminal } from '../entities/borne.entity';

const sanitize = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

@InputType()
export class CreateTerminalInput {
  @Field()
  @Transform(sanitize)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @Field({ nullable: true })
  @IsOptional()
  @Transform(sanitize)
  @IsString()
  @MaxLength(120)
  location?: string;
}

@InputType()
export class PairTerminalInput {
  @Field({ description: "Code d'appairage affiché à l'administrateur" })
  @Transform(sanitize)
  @IsString()
  @Length(8, 8)
  @Matches(/^[A-Za-z0-9]+$/)
  code: string;
}

@ObjectType({
  description: "Le code d'appairage n'est renvoyé qu'ici, une seule fois",
})
export class TerminalWithPairingCode {
  @Field(() => Terminal)
  terminal: Terminal;

  @Field()
  pairingCode: string;
}

@ObjectType({
  description:
    "Le jeton d'appareil n'est jamais renvoyé : il est posé dans un cookie HttpOnly",
})
export class PairingResult {
  @Field(() => Terminal)
  terminal: Terminal;

  @Field({ description: "Fin de la session de l'appareil" })
  sessionExpiresAt: Date;
}

@ObjectType({
  description: 'QR à afficher sur la borne ; il change à chaque rotation',
})
export class TerminalQr {
  @Field({ description: 'Contenu signé à encoder dans le QR' })
  content: string;

  @Field(() => Int, {
    description: 'Temps restant avant la rotation, calculé par le serveur',
  })
  expiresInMs: number;

  @Field(() => Int)
  rotationSeconds: number;

  @Field()
  terminalName: string;

  @Field(() => String, { nullable: true })
  terminalLocation: string | null;
}

@ObjectType({
  description:
    "Borne reconnue à partir d'un QR scanné ; aucun pointage n'est enregistré",
})
export class TerminalQrCheck {
  @Field()
  terminalName: string;

  @Field(() => String, { nullable: true })
  terminalLocation: string | null;
}

@InputType()
export class CheckTerminalQrInput {
  @Field({ description: 'Contenu lu dans le QR affiché par la borne' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  content: string;
}

@InputType()
export class TerminalFilterInput extends PaginationInput {}

@ObjectType()
export class TerminalsPage {
  @Field(() => [Terminal])
  elements: Terminal[];

  @Field(() => Int)
  total: number;
}
