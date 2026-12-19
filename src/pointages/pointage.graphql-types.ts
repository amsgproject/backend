import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, MaxLength, Matches } from 'class-validator';
import { PaginationInput } from '../commun/pagination/pagination.input';

@InputType()
export class ClockInInput {
  @Field({ description: 'QR signé affiché par la borne' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  content!: string;
}

@ObjectType()
export class ClockingType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  affectationId!: string;

  @Field(() => ID)
  teacherId!: string;

  @Field(() => ID)
  terminalId!: string;

  @Field()
  clockingDate!: string;

  @Field()
  recordedAt!: Date;
}

@InputType()
export class ClockingsFilterInput extends PaginationInput {}

@InputType()
export class ClockingsAdminFilterInput {
  @Field({ description: 'Date de début (YYYY-MM-DD)' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fromDate!: string;

  @Field({ description: 'Date de fin (YYYY-MM-DD)' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  toDate!: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  teacherId?: string;
}

@ObjectType()
export class ClockingDetailType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  affectationId!: string;

  @Field(() => ID)
  teacherId!: string;

  @Field(() => ID)
  terminalId!: string;

  @Field()
  clockingDate!: string;

  @Field()
  recordedAt!: Date;

  @Field()
  teacherFirstName!: string;

  @Field()
  teacherLastName!: string;

  @Field()
  courseId!: string;

  @Field()
  startTime!: string;

  @Field(() => Int)
  durationMinutes!: number;

  @Field()
  roomName!: string;
}

@ObjectType()
export class ClockingsPage {
  @Field(() => [ClockingType])
  elements!: ClockingType[];
  @Field(() => Int)
  total!: number;
}

@ObjectType()
export class ClockInResult {
  @Field()
  accepted!: boolean;
  @Field(() => String, { nullable: true })
  rejectionCode!: string | null;
  @Field()
  message!: string;
  @Field(() => ClockingType, { nullable: true })
  clocking!: ClockingType | null;
}
