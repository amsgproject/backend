import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AssignProgram } from '../src/classes/assign-program';
import { NoClassDescription } from '../src/classes/class-description';
import { CreateSchoolClass } from '../src/classes/create-school-class';
import { DeleteSchoolClass } from '../src/classes/delete-school-class';
import { CommonModule } from '../src/commun/commun.module';
import { Course } from '../src/courses/entities/course.entity';
import { CreateProgram } from '../src/programs/create-program';
import { NoDescription } from '../src/programs/program-description';
import { CancelSession } from '../src/sessions/cancel-session';
import { GetTeachingHoursSummary } from '../src/sessions/get-teaching-hours-summary';
import { ListClassSessions } from '../src/sessions/list-class-sessions';
import { ListTeachingSessions } from '../src/sessions/list-teaching-sessions';
import { SessionOrmEntity } from '../src/sessions/persistence/session.orm-entity';
import { ScheduleSession } from '../src/sessions/schedule-session';
import {
  CustomSessionDuration,
  DefaultSessionDuration,
  KeepSessionDuration,
  ReplaceSessionDuration,
} from '../src/sessions/session-duration';
import { SessionsModule } from '../src/sessions/sessions.module';
import { TeacherAssignment } from '../src/sessions/assigned-teacher';
import { AssignSessionTeacher } from '../src/sessions/assign-session-teacher';
import { UnassignSessionTeacher } from '../src/sessions/unassign-session-teacher';
import { ListTeacherSessions } from '../src/sessions/list-teacher-sessions';
import { Teacher } from '../src/professeurs/entities/professeur.entity';
import { User } from '../src/utilisateurs/entities/utilisateur.entity';
import { Role } from '../src/commun/auth/role.enum';
import { UpdateSession } from '../src/sessions/update-session';
import { ExpectedErrorAssertion } from './support/expected-error-assertion';
import {
  PostgresTestContainer,
  RunningPostgresTestContainer,
} from './support/postgres-testcontainer';

describe('Sessions TypeORM Persistence (Testcontainers PostgreSQL)', () => {
  let postgres: RunningPostgresTestContainer;
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let createProgram: CreateProgram;
  let createSchoolClass: CreateSchoolClass;
  let deleteSchoolClass: DeleteSchoolClass;
  let assignProgram: AssignProgram;
  let scheduleSession: ScheduleSession;
  let updateSession: UpdateSession;
  let cancelSession: CancelSession;
  let listClassSessions: ListClassSessions;
  let listTeachingSessions: ListTeachingSessions;
  let getTeachingHoursSummary: GetTeachingHoursSummary;

  beforeAll(async () => {
    postgres = await new PostgresTestContainer().start();
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot(postgres.typeOrmOptions()),
        TypeOrmModule.forFeature([User]),
        CommonModule,
        SessionsModule,
      ],
    }).compile();

    dataSource = moduleRef.get(DataSource);
    createProgram = moduleRef.get(CreateProgram, { strict: false });
    createSchoolClass = moduleRef.get(CreateSchoolClass, { strict: false });
    deleteSchoolClass = moduleRef.get(DeleteSchoolClass, { strict: false });
    assignProgram = moduleRef.get(AssignProgram, { strict: false });
    scheduleSession = moduleRef.get(ScheduleSession);
    updateSession = moduleRef.get(UpdateSession);
    cancelSession = moduleRef.get(CancelSession);
    listClassSessions = moduleRef.get(ListClassSessions);
    listTeachingSessions = moduleRef.get(ListTeachingSessions);
    getTeachingHoursSummary = moduleRef.get(GetTeachingHoursSummary);

    const courses = dataSource.getRepository(Course);
    await courses.save([
      courses.create({ title: 'Mathématiques', description: 'Maths' }),
      courses.create({ title: 'Français', description: 'Langue' }),
    ]);
  }, 120_000);

  afterAll(async () => {
    await moduleRef?.close();
    await postgres?.stop();
  });

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE TABLE teaching_sessions, classes, program_teachings, programs CASCADE',
    );
  });

  it('persiste le professeur et son planning, rejette les conflits et les comptes inactifs ou supprimés', async () => {
    const users = dataSource.getRepository(User);
    const teachers = dataSource.getRepository(Teacher);
    const user = await users.save(
      users.create({
        email: 'planning@ecole.test',
        firstName: 'Ada',
        lastName: 'Diallo',
        role: Role.TEACHER,
      }),
    );
    const teacher = await teachers.save(teachers.create({ userId: user.id }));
    const program = await createProgram.execute(
      'Programme planning',
      new NoDescription(),
      [{ courseId: '1', annualHours: 20 }],
    );
    const firstClass = await createSchoolClass.execute(
      'Planning A',
      new NoClassDescription(),
    );
    const secondClass = await createSchoolClass.execute(
      'Planning B',
      new NoClassDescription(),
    );
    await assignProgram.execute(firstClass.toView().id, program.toView().id);
    await assignProgram.execute(secondClass.toView().id, program.toView().id);
    const first = await scheduleSession.execute(
      firstClass.toView().id,
      '1',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment(teacher.id),
    );
    const list = moduleRef.get(ListTeacherSessions);
    const assign = moduleRef.get(AssignSessionTeacher);
    const unassign = moduleRef.get(UnassignSessionTeacher);
    await new ExpectedErrorAssertion(() =>
      list.execute('professeur-inconnu', 1, 10),
    ).throwsCatalogError('PROFESSEUR_INTROUVABLE', 404);
    const page = await list.execute(teacher.id, 1, 1);
    expect(page.total).toBe(1);
    expect(page.elements[0].isAssignedToTeacher(teacher.id)).toBe(true);
    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        secondClass.toView().id,
        '1',
        '2026-09-14',
        '09:00',
        new DefaultSessionDuration(),
        new TeacherAssignment(teacher.id),
      ),
    ).throwsCatalogError('PROFESSEUR_CHEVAUCHEMENT_HORAIRE', 409);
    expect(
      (await listClassSessions.execute(secondClass.toView().id, 1, 10)).total,
    ).toBe(0);
    await unassign.execute(first.toView().id);
    expect((await list.execute(teacher.id, 1, 10)).total).toBe(0);
    const second = await scheduleSession.execute(
      secondClass.toView().id,
      '1',
      '2026-09-14',
      '09:00',
      new DefaultSessionDuration(),
      new TeacherAssignment(teacher.id),
    );
    await cancelSession.execute(second.toView().id);
    await assign.execute(first.toView().id, teacher.id);
    expect(
      (await list.execute(teacher.id, 1, 10)).elements.map(
        (session) => session.toView().id,
      ),
    ).toEqual([first.toView().id]);
    await unassign.execute(first.toView().id);
    await users.update(user.id, { active: false });
    await new ExpectedErrorAssertion(() =>
      assign.execute(first.toView().id, teacher.id),
    ).throwsCatalogError('PROFESSEUR_INTROUVABLE', 404);
    await users.update(user.id, { active: true });
    await users.softDelete(user.id);
    await new ExpectedErrorAssertion(() =>
      list.execute(teacher.id, 1, 10),
    ).throwsCatalogError('PROFESSEUR_INTROUVABLE', 404);
    await users.restore(user.id);
    await teachers.softDelete(teacher.id);
    await new ExpectedErrorAssertion(() =>
      assign.execute(first.toView().id, teacher.id),
    ).throwsCatalogError('PROFESSEUR_INTROUVABLE', 404);
  });

  it('programme, consulte, modifie et annule des séances en isolant le volume horaire par classe', async () => {
    const program = await createProgram.execute(
      'Programme 4ème',
      new NoDescription(),
      [
        { courseId: '1', annualHours: 4 },
        { courseId: '2', annualHours: 5 },
      ],
    );
    const fourthA = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    const fourthB = await createSchoolClass.execute(
      '4ème B',
      new NoClassDescription(),
    );
    const classA = fourthA.toView().id;
    const classB = fourthB.toView().id;
    await assignProgram.execute(classA, program.toView().id);
    await assignProgram.execute(classB, program.toView().id);

    const first = await scheduleSession.execute(
      classA,
      '1',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    await scheduleSession.execute(
      classA,
      '1',
      '2026-09-14',
      '10:00',
      new DefaultSessionDuration(),
    );
    await scheduleSession.execute(
      classA,
      '2',
      '2026-09-15',
      '08:00',
      new CustomSessionDuration(180),
    );
    await scheduleSession.execute(
      classB,
      '1',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        classA,
        '1',
        '2026-09-16',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('SEANCE_VOLUME_HORAIRE_DEPASSE', 409);
    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        classA,
        '2',
        '2026-09-14',
        '09:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('SEANCE_CHEVAUCHEMENT_HORAIRE', 409);

    expect(await getTeachingHoursSummary.execute(classA, '1')).toEqual({
      classId: classA,
      courseId: '1',
      plannedMinutes: 240,
      scheduledMinutes: 240,
      remainingMinutes: 0,
    });
    expect(
      (await getTeachingHoursSummary.execute(classB, '1')).remainingMinutes,
    ).toBe(120);

    const classPage = await listClassSessions.execute(classA, 1, 10);
    expect(classPage.total).toBe(3);
    const mathPage = await listTeachingSessions.execute(classA, '1', 1, 10);
    expect(
      mathPage.elements.map((session) => session.toView().startTime),
    ).toEqual(['08:00', '10:00']);

    const moved = await updateSession.execute(
      first.toView().id,
      '2026-09-16',
      '14:00',
      new KeepSessionDuration(),
    );
    expect(moved.toView()).toMatchObject({
      date: '2026-09-16',
      startTime: '14:00',
      durationMinutes: 120,
    });
    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        first.toView().id,
        '2026-09-16',
        '14:00',
        new ReplaceSessionDuration(180),
      ),
    ).throwsCatalogError('SEANCE_VOLUME_HORAIRE_DEPASSE', 409);

    await cancelSession.execute(first.toView().id);
    expect(
      (await getTeachingHoursSummary.execute(classA, '1')).remainingMinutes,
    ).toBe(120);
    await new ExpectedErrorAssertion(() =>
      cancelSession.execute(first.toView().id),
    ).throwsCatalogError('SEANCE_INTROUVABLE', 404);

    const softDeleted = await dataSource
      .getRepository(SessionOrmEntity)
      .createQueryBuilder('s')
      .withDeleted()
      .where('s.id = :id AND s.deleted_at IS NOT NULL', {
        id: first.toView().id,
      })
      .getCount();
    expect(softDeleted).toBe(1);
  });

  it('rejette les prérequis classe, programme et matière via les modules classes et programmes', async () => {
    const program = await createProgram.execute(
      'Programme Maths',
      new NoDescription(),
      [{ courseId: '1', annualHours: 4 }],
    );
    const withProgram = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    const withoutProgram = await createSchoolClass.execute(
      '4ème C',
      new NoClassDescription(),
    );
    const deleted = await createSchoolClass.execute(
      '4ème D',
      new NoClassDescription(),
    );
    await assignProgram.execute(withProgram.toView().id, program.toView().id);
    await deleteSchoolClass.execute(deleted.toView().id);

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        deleted.toView().id,
        '1',
        '2026-09-14',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('CLASSE_INTROUVABLE', 404);
    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        withoutProgram.toView().id,
        '1',
        '2026-09-14',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('CLASSE_SANS_PROGRAMME', 409);
    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        withProgram.toView().id,
        '2',
        '2026-09-14',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('MATIERE_ABSENTE_DU_PROGRAMME', 404);

    const emptyPage = await listClassSessions.execute(
      withoutProgram.toView().id,
      1,
      10,
    );
    expect(emptyPage).toEqual({ elements: [], total: 0 });
  });
});
