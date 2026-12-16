import { UseGuards } from '@nestjs/common';
import {
  Args,
  Context,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import * as DataLoader from 'dataloader';
import { GraphqlContext } from '../../authentification/cookies';
import { GetSchoolClass } from '../../classes/get-school-class';
import { SchoolClassType } from '../../classes/graphql/school-class.graphql-types';
import { SchoolClass } from '../../classes/school-class';
import { PermissionsGuard } from '../../commun/auth/garde-permissions';
import { Can } from '../../commun/auth/peut.decorateur';
import { CancelSession } from '../cancel-session';
import { GetTeachingHoursSummary } from '../get-teaching-hours-summary';
import { ListClassSessions } from '../list-class-sessions';
import { ListTeachingSessions } from '../list-teaching-sessions';
import { ScheduleSession } from '../schedule-session';
import { UpdateSession } from '../update-session';
import {
  ScheduleSessionInput,
  SessionFilterInput,
  SessionPageType,
  SessionType,
  TeachingHoursSummaryType,
  UpdateSessionInput,
} from './session.graphql-types';

@Resolver(() => SessionType)
@UseGuards(PermissionsGuard)
export class SessionResolver {
  constructor(
    private readonly listClassSessions: ListClassSessions,
    private readonly listTeachingSessions: ListTeachingSessions,
    private readonly getTeachingHoursSummary: GetTeachingHoursSummary,
    private readonly scheduleSession: ScheduleSession,
    private readonly updateSession: UpdateSession,
    private readonly cancelSession: CancelSession,
    private readonly getSchoolClass: GetSchoolClass,
  ) {}

  @Can('read', 'SchoolClass')
  @Query(() => SessionPageType, {
    name: 'classSessions',
    description: "Liste paginée des séances actives d'une classe",
  })
  async findClassSessions(
    @Args('classId', { type: () => ID }) classId: string,
    @Args('filter', { nullable: true })
    filter: SessionFilterInput = new SessionFilterInput(),
    @Args('weekOf', { type: () => String, nullable: true }) weekOf?: string,
  ): Promise<SessionPageType> {
    const page = await this.listClassSessions.execute(
      classId,
      filter.page,
      filter.pageSize,
      weekOf ?? undefined,
    );
    return new SessionPageType(page.elements, page.total);
  }

  @Can('read', 'SchoolClass')
  @Query(() => SessionPageType, {
    name: 'teachingSessions',
    description:
      "Liste paginée des séances actives d'un enseignement pour une classe",
  })
  async findTeachingSessions(
    @Args('classId', { type: () => ID }) classId: string,
    @Args('courseId', { type: () => ID }) courseId: string,
    @Args('filter', { nullable: true })
    filter: SessionFilterInput = new SessionFilterInput(),
  ): Promise<SessionPageType> {
    const page = await this.listTeachingSessions.execute(
      classId,
      courseId,
      filter.page,
      filter.pageSize,
    );
    return new SessionPageType(page.elements, page.total);
  }

  @Can('read', 'SchoolClass')
  @Query(() => TeachingHoursSummaryType, {
    name: 'teachingHoursSummary',
    description:
      "Bilan horaire (prévu, programmé, restant en minutes) d'un enseignement pour une classe",
  })
  async findTeachingHoursSummary(
    @Args('classId', { type: () => ID }) classId: string,
    @Args('courseId', { type: () => ID }) courseId: string,
  ): Promise<TeachingHoursSummaryType> {
    const summary = await this.getTeachingHoursSummary.execute(
      classId,
      courseId,
    );
    return new TeachingHoursSummaryType(summary);
  }

  @Can('create', 'TeachingSession')
  @Mutation(() => SessionType, {
    name: 'scheduleSession',
    description:
      "Programmer une séance d'un enseignement pour une classe (durée par défaut du paramétrage)",
  })
  async handleScheduleSession(
    @Args('input') input: ScheduleSessionInput,
  ): Promise<SessionType> {
    const scheduled = await this.scheduleSession.execute(
      input.classId,
      input.courseId,
      input.date,
      input.startTime,
      input.toDurationChoice(),
      input.teacherUserId?.toLowerCase(),
    );
    return new SessionType(scheduled);
  }

  @Can('update', 'TeachingSession')
  @Mutation(() => SessionType, {
    name: 'updateSession',
    description: "Modifier le créneau ou le professeur d'une séance",
  })
  async handleUpdateSession(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateSessionInput,
  ): Promise<SessionType> {
    const updated = await this.updateSession.execute(
      id,
      input.date,
      input.startTime,
      input.toDurationUpdate(),
      input.teacherUserId?.toLowerCase(),
    );
    return new SessionType(updated);
  }

  @Can('delete', 'TeachingSession')
  @Mutation(() => SessionType, {
    name: 'cancelSession',
    description:
      'Annulation (suppression logique) de la séance et restitution du crédit horaire',
  })
  async handleCancelSession(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<SessionType> {
    const cancelled = await this.cancelSession.execute(id);
    return new SessionType(cancelled);
  }

  @ResolveField('schoolClass', () => SchoolClassType, {
    description: 'Classe à laquelle appartient la séance',
  })
  async resolveSchoolClass(
    @Parent() session: SessionType,
    @Context() context: GraphqlContext,
  ): Promise<SchoolClassType> {
    const schoolClass = await this.schoolClassesLoader(context).load(
      session.classId,
    );
    return new SchoolClassType(schoolClass);
  }

  private schoolClassesLoader(
    context: GraphqlContext,
  ): DataLoader<string, SchoolClass> {
    context.loaders ??= {};
    context.loaders['sessionClasses'] ??= new DataLoader<string, SchoolClass>(
      (classIds) =>
        Promise.all(
          classIds.map((classId) => this.getSchoolClass.execute(classId)),
        ),
    );
    return context.loaders['sessionClasses'] as DataLoader<string, SchoolClass>;
  }
}
