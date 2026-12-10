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

const nettoyer = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const nettoyerTelephone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\s.\-()]/g, '') : value;

const nettoyerEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

@InputType()
export class FicheProfesseurInput {
  @Field({ nullable: true })
  @IsOptional()
  @Transform(nettoyerTelephone)
  @Matches(/^\+?\d{8,15}$/, { message: 'Le numéro de téléphone est invalide' })
  telephone?: string;

  @Field({
    nullable: true,
    description: 'Montant décimal en texte, par exemple "4000.00"',
  })
  @IsOptional()
  @Matches(/^\d{1,10}(\.\d{1,2})?$/, {
    message: 'Le taux horaire est invalide',
  })
  tauxHoraire?: string;
}

@InputType({ description: "Création d'un utilisateur" })
export class CreerUtilisateurInput {
  @Field()
  @Transform(nettoyerEmail)
  @IsEmail({}, { message: "L'adresse e-mail est invalide" })
  email: string;

  @Field()
  @Transform(nettoyer)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(80)
  prenom: string;

  @Field()
  @Transform(nettoyer)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(80)
  nom: string;

  @Field(() => Role)
  @IsEnum(Role, { message: 'Rôle inconnu' })
  role: Role;

  @Field(() => FicheProfesseurInput, {
    nullable: true,
    description: 'Réservé au rôle PROFESSEUR',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => FicheProfesseurInput)
  professeur?: FicheProfesseurInput;
}
