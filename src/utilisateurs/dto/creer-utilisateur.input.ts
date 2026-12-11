import { Field, InputType } from '@nestjs/graphql';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Role } from '../../commun/auth/role.enum';

const sanitize = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const sanitizePhone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\s.\-()]/g, '') : value;

const sanitizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

@InputType()
export class TeacherProfileInput {
  @Field({ nullable: true })
  @IsOptional()
  @Transform(sanitizePhone)
  @Matches(/^\+?\d{8,15}$/, { message: 'Le numéro de téléphone est invalide' })
  phone?: string;
}

@InputType({ description: "Création d'un utilisateur" })
export class CreateUserInput {
  @Field()
  @Transform(sanitizeEmail)
  @IsEmail({}, { message: "L'adresse e-mail est invalide" })
  email: string;

  @Field()
  @Transform(sanitize)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(80)
  firstName: string;

  @Field()
  @Transform(sanitize)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(80)
  lastName: string;

  @Field(() => Role)
  @IsEnum(Role, { message: 'Rôle inconnu' })
  role: Role;

  @Field(() => TeacherProfileInput, {
    nullable: true,
    description: 'Réservé au rôle TEACHER',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TeacherProfileInput)
  teacher?: TeacherProfileInput;
}
