import { Field, ID, InputType, Int, PartialType } from '@nestjs/graphql';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

@InputType()
export class CreateAffectationInput {
  @Field(() => ID)
  @IsUUID()
  academicYearId!: string;

  @Field(() => ID)
  @IsUUID()
  teacherId!: string;

  @Field(() => ID)
  @IsUUID()
  classId!: string;

  @Field({ description: 'ID du cours' })
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @Field(() => ID)
  @IsUUID()
  roomId!: string;

  @Field(() => Int, { description: '1=Lundi … 6=Samedi' })
  @IsInt()
  @IsIn([1, 2, 3, 4, 5, 6])
  dayOfWeek!: number;

  @Field({ description: 'Heure de début HH:mm' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Format HH:mm requis' })
  startTime!: string;

  @Field(() => Int, {
    nullable: true,
    description:
      'Durée en minutes (défaut : paramètre timetable.defaultDurationMinutes)',
  })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(480)
  durationMinutes?: number;
}

@InputType()
export class UpdateAffectationInput extends PartialType(CreateAffectationInput) {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  override academicYearId?: string;
}

@InputType()
export class AffectationsFilterInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  classId?: string;
}
