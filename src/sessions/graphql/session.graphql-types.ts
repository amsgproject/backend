import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { PaginationInput } from '../../commun/pagination/pagination.input';
import { Session, TeachingHoursSummary } from '../session';
import {
  AssignedTeacher,
  NoAssignedTeacher,
  TeacherAssignment,
} from '../assigned-teacher';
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

  @Field(() => ID, {
    nullable: true,
    description: 'Identifiant de la fiche professeur affectée',
  })
  readonly teacherId: string | undefined;

  constructor(session: Session) {
    const view = session.toView();
    this.id = view.id;
    this.classId = view.classId;
    this.courseId = view.courseId;
    this.date = view.date;
    this.startTime = view.startTime;
    this.durationMinutes = view.durationMinutes;
    this.teacherId = view.assignedTeacher.fold<string | undefined>(
      () => undefined,
      (id) => id,
    );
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

  constructor(elements: ReadonlyArray<Session>, total: number) {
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

@InputType('UnassignSessionTeacherInput')
export class UnassignSessionTeacherInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  sessionId!: string;
}

@InputType('AssignSessionTeacherInput')
export class AssignSessionTeacherInput extends UnassignSessionTeacherInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  teacherId!: string;
}

@InputType('ScheduleSessionInput')
export class ScheduleSessionInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  teacherId?: string;

  toAssignedTeacher(): AssignedTeacher {
    return this.teacherId == null
      ? new NoAssignedTeacher()
      : new TeacherAssignment(this.teacherId);
  }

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
