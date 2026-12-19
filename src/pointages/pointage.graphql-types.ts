import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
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
  sessionId!: string;

  @Field(() => ID)
  teacherId!: string;

  @Field(() => ID)
  terminalId!: string;

  @Field()
  recordedAt!: Date;

  @Field(() => Int)
  scheduledMinutes!: number;

  @Field(() => Int)
  creditedMinutes!: number;

  @Field(() => Date, { nullable: true })
  cancelledAt!: Date | null;
}

@InputType()
export class ClockingsFilterInput extends PaginationInput {}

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
