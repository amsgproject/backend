import { Field, InputType } from '@nestjs/graphql';
import { IsDateString, IsNotEmpty, IsString, Matches } from 'class-validator';

@InputType()
export class CreateAcademicYearInput {
  @Field({ description: 'Ex : "2025-2026"' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{4}$/, { message: 'Le label doit être au format YYYY-YYYY' })
  label!: string;

  @Field({ description: 'Date de début YYYY-MM-DD' })
  @IsDateString()
  startDate!: string;

  @Field({ description: 'Date de fin YYYY-MM-DD' })
  @IsDateString()
  endDate!: string;
}
