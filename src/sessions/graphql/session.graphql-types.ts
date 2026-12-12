import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { PaginationInput } from '../../commun/pagination/pagination.input';
import { TeachingSession, TeachingHoursSummary } from '../session';
import {
  CustomSessionDuration,
  DefaultSessionDuration,
  KeepSessionDuration,
  ReplaceSessionDuration,
  SessionDurationChoice,
  SessionDurationUpdate,
} from '../session-duration';

@ObjectType('TeachingSession', {
  description: "Séance programmée d'un enseignement pour une classe",
})
export class SessionType {
  @Field(() => ID)
  readonly id: string;

  @Field(() => ID)
  readonly classId: string;

  @Field(() => ID)
  readonly courseId: string;

  @Field({ description: 'Date calendaire au format YYYY-MM-DD' })
  readonly date: string;

  @Field({ description: 'Heure de début au format HH:mm' })
  readonly startTime: string;

  @Field(() => Int, {
    description: 'Durée de la séance en minutes (120 par défaut et au minimum)',
  })
  readonly durationMinutes: number;

  constructor(session: TeachingSession) {
    const view = session.toView();
    this.id = view.id;
    this.classId = view.classId;
    this.courseId = view.courseId;
    this.date = view.date;
    this.startTime = view.startTime;
    this.durationMinutes = view.durationMinutes;
  }
}

@ObjectType('TeachingSessionPage', {
  description: 'Liste paginée des séances actives',
})
export class SessionPageType {
  @Field(() => [SessionType])
  readonly elements: ReadonlyArray<SessionType>;

  @Field(() => Int)
  readonly total: number;

  constructor(elements: ReadonlyArray<TeachingSession>, total: number) {
    this.elements = elements.map((session) => new SessionType(session));
    this.total = total;
  }
}

@ObjectType('TeachingHoursSummary', {
  description:
    "Bilan horaire en minutes d'un enseignement du programme suivi par une classe",
})
export class TeachingHoursSummaryType {
  @Field(() => ID)
  readonly classId: string;

  @Field(() => ID)
  readonly courseId: string;

  @Field(() => Int)
  readonly plannedMinutes: number;

  @Field(() => Int)
  readonly scheduledMinutes: number;

  @Field(() => Int)
  readonly remainingMinutes: number;

  constructor(summary: TeachingHoursSummary) {
    this.classId = summary.classId;
    this.courseId = summary.courseId;
    this.plannedMinutes = summary.plannedMinutes;
    this.scheduledMinutes = summary.scheduledMinutes;
    this.remainingMinutes = summary.remainingMinutes;
  }
}

@InputType('SessionFilterInput')
export class SessionFilterInput extends PaginationInput {}

@InputType('ScheduleSessionInput')
export class ScheduleSessionInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  classId!: string;

  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @Field()
  @IsString()
  date!: string;

  @Field()
  @IsString()
  startTime!: string;

  @Field(() => Int, {
    nullable: true,
    description: 'Durée en minutes (120 par défaut si omise)',
  })
  @IsOptional()
  @IsNumber()
  durationMinutes?: number;

  toDurationChoice(): SessionDurationChoice {
    return this.durationMinutes === undefined
      ? new DefaultSessionDuration()
      : new CustomSessionDuration(this.durationMinutes);
  }
}

@InputType('UpdateSessionInput')
export class UpdateSessionInput {
  @Field()
  @IsString()
  date!: string;

  @Field()
  @IsString()
  startTime!: string;

  @Field(() => Int, {
    nullable: true,
    description:
      'Nouvelle durée en minutes (conserve la durée actuelle si omise)',
  })
  @IsOptional()
  @IsNumber()
  durationMinutes?: number;

  toDurationUpdate(): SessionDurationUpdate {
    return this.durationMinutes === undefined
      ? new KeepSessionDuration()
      : new ReplaceSessionDuration(this.durationMinutes);
  }
}
