import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';

@ObjectType()
export class BillingLineType {
  @Field(() => ID)
  clockingId!: string;

  @Field()
  clockingDate!: string;

  @Field(() => ID)
  affectationId!: string;

  @Field(() => ID)
  teacherId!: string;

  @Field()
  teacherFirstName!: string;

  @Field()
  teacherLastName!: string;

  @Field()
  courseId!: string;

  @Field()
  courseTitle!: string;

  @Field(() => Int)
  durationMinutes!: number;

  @Field(() => Int)
  hourlyRate!: number;

  @Field(() => Int)
  amountFcfa!: number;
}

@ObjectType()
export class TeacherBillingSummaryType {
  @Field(() => ID)
  teacherId!: string;

  @Field()
  teacherFirstName!: string;

  @Field()
  teacherLastName!: string;

  @Field(() => [BillingLineType])
  lines!: BillingLineType[];

  @Field(() => Int)
  totalAmountFcfa!: number;

  @Field(() => Int)
  totalMinutes!: number;
}

@InputType()
export class BillingFilterInput {
  @Field({ description: 'Date de début YYYY-MM-DD' })
  @IsDateString()
  fromDate!: string;

  @Field({ description: 'Date de fin YYYY-MM-DD' })
  @IsDateString()
  toDate!: string;

  @Field(() => ID, { nullable: true, description: 'Filtrer par professeur' })
  @IsOptional()
  @IsUUID()
  teacherId?: string;
}
