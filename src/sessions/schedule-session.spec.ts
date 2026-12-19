import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { NoAssignedTeacher } from './assigned-teacher';
import {
  FixedDurationPolicy,
  InMemoryClassTeachingCatalog,
  InMemorySessionRepository,
  SequentialSessionIdGenerator,
} from './in-memory-session-adapters';
import { ListClassSessions } from './list-class-sessions';
import { ScheduleSession } from './schedule-session';
import {
  CustomSessionDuration,
  DefaultSessionDuration,
} from './session-duration';

describe('ScheduleSession', () => {
  it('S2 [SEAN-PROG-001-v1] : Programmer une séance sans durée explicite lui attribue par défaut 120 minutes (2h) et la restitue parmi les séances de la classe', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const listClassSessions = new ListClassSessions(repository, catalog);

    const created = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );

    expect(created.toView()).toEqual({
      assignedTeacher: new NoAssignedTeacher(),
      id: 'session-1',
      classId: '4eme-A',
      courseId: 'course-math',
      date: '2026-09-14',
      startTime: '08:00',
      durationMinutes: 120,
    });
    const page = await listClassSessions.execute('4eme-A', 1, 20);
    expect(page.elements.map((session) => session.toView())).toEqual([
      {
        assignedTeacher: new NoAssignedTeacher(),
        id: 'session-1',
        classId: '4eme-A',
        courseId: 'course-math',
        date: '2026-09-14',
        startTime: '08:00',
        durationMinutes: 120,
      },
    ]);
    expect(page.total).toBe(1);
  });

  it('S3 [SEAN-PROG-002-v1] : Programmer une séance avec une durée explicite supérieure à 120 minutes (ex. 180 minutes / 3h) enregistre exactement la durée choisie', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    const created = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-15',
      '13:30',
      new CustomSessionDuration(180),
    );

    expect(created.toView()).toEqual({
      assignedTeacher: new NoAssignedTeacher(),
      id: 'session-1',
      classId: '4eme-A',
      courseId: 'course-math',
      date: '2026-09-15',
      startTime: '13:30',
      durationMinutes: 180,
    });
  });

  it('S4 [SEAN-PROG-003-v1] : Tenter de programmer une séance avec une date mal formée ou calendairement inexistante est rejeté avec TEACHING_SESSION_DATE_INVALID sans persister de séance', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const listClassSessions = new ListClassSessions(repository, catalog);
    const invalidDates = [
      '',
      '14/09/2026',
      '202-09-14',
      '12026-09-14',
      '2026-9-14',
      '2026-009-14',
      '2026-09-4',
      '2026-09-014',
      ' 2026-09-14',
      '2026-09-14 ',
      '2026-13-01',
      '2026-00-10',
      '2026-02-30',
      '2026-02-29',
      '2026-09-00',
      '2026-09-31',
    ];

    await Promise.all(
      invalidDates.map((invalidDate) =>
        new ExpectedErrorAssertion(() =>
          scheduleSession.execute(
            '4eme-A',
            'course-math',
            invalidDate,
            '08:00',
            new DefaultSessionDuration(),
          ),
        ).throwsCatalogError('TEACHING_SESSION_DATE_INVALID', 400),
      ),
    );

    const emptyPage = await listClassSessions.execute('4eme-A', 1, 20);
    expect(emptyPage.total).toBe(0);

    const leapYearSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2028-02-29',
      '08:00',
      new DefaultSessionDuration(),
    );
    expect(leapYearSession.toView().date).toBe('2028-02-29');
  });

  it("S5 [SEAN-PROG-004-v1] : Tenter de programmer une séance avec une heure de début invalide est rejeté avec TEACHING_SESSION_START_TIME_INVALID, tandis qu'une minute borne 08:59 est acceptée", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const listClassSessions = new ListClassSessions(repository, catalog);
    const invalidTimes = [
      '',
      '08h00',
      '8:00',
      '008:00',
      '08:5',
      '08:005',
      ' 08:00',
      '08:00 ',
      '24:00',
      '25:00',
      '08:60',
    ];

    await Promise.all(
      invalidTimes.map((invalidTime) =>
        new ExpectedErrorAssertion(() =>
          scheduleSession.execute(
            '4eme-A',
            'course-math',
            '2026-09-14',
            invalidTime,
            new DefaultSessionDuration(),
          ),
        ).throwsCatalogError('TEACHING_SESSION_START_TIME_INVALID', 400),
      ),
    );

    const emptyPage = await listClassSessions.execute('4eme-A', 1, 20);
    expect(emptyPage.total).toBe(0);

    const boundaryMinuteSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:59',
      new DefaultSessionDuration(),
    );
    expect(boundaryMinuteSession.toView().startTime).toBe('08:59');
  });

  it('S6 [SEAN-PROG-005-v1] : Tenter de programmer une séance avec une durée strictement inférieure à la durée minimale (120 minutes ici) est rejeté avec TEACHING_SESSION_DURATION_TOO_SHORT', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    await Promise.all(
      [119, 60, 0, -120].map((tooShort) =>
        new ExpectedErrorAssertion(() =>
          scheduleSession.execute(
            '4eme-A',
            'course-math',
            '2026-09-14',
            '08:00',
            new CustomSessionDuration(tooShort),
          ),
        ).throwsCatalogError('TEACHING_SESSION_DURATION_TOO_SHORT', 400),
      ),
    );
  });

  it('S7 [SEAN-PROG-006-v1] : Tenter de programmer une séance avec une durée non entière en minutes est rejeté avec TEACHING_SESSION_DURATION_INVALID', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    await Promise.all(
      [120.5, 180.25].map((nonInteger) =>
        new ExpectedErrorAssertion(() =>
          scheduleSession.execute(
            '4eme-A',
            'course-math',
            '2026-09-14',
            '08:00',
            new CustomSessionDuration(nonInteger),
          ),
        ).throwsCatalogError('TEACHING_SESSION_DURATION_INVALID', 400),
      ),
    );
  });

  it("S8 [SEAN-PROG-007-v1] : Tenter de programmer une séance qui déborde sur le lendemain est rejeté avec TEACHING_SESSION_EXCEEDS_DAY, tandis qu'une fin exacte à minuit (22:00 pour 120 min) est acceptée", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-A',
        'course-math',
        '2026-09-14',
        '22:01',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_EXCEEDS_DAY', 400);

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-A',
        'course-math',
        '2026-09-14',
        '23:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_EXCEEDS_DAY', 400);

    const endingAtMidnight = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '22:00',
      new DefaultSessionDuration(),
    );
    expect(endingAtMidnight.toView().startTime).toBe('22:00');
  });

  it('S9 [SEAN-PROG-008-v1] : Programmer une séance pour une classe inexistante ou supprimée logiquement est rejeté avec CLASS_NOT_FOUND', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    catalog.registerClassWithProgram('4eme-supprimee', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    catalog.deleteClass('4eme-supprimee');
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        'class-999',
        'course-math',
        '2026-09-14',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('CLASS_NOT_FOUND', 404);

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-supprimee',
        'course-math',
        '2026-09-14',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('CLASS_NOT_FOUND', 404);
  });

  it('S10 [SEAN-PROG-009-v1] : Programmer une séance pour une classe active sans programme attribué est rejeté avec CLASS_WITHOUT_PROGRAM', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    catalog.registerUnassignedClass('4eme-sans-prog');
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-sans-prog',
        'course-math',
        '2026-09-14',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('CLASS_WITHOUT_PROGRAM', 409);
  });

  it('S11 [SEAN-PROG-010-v1] : Programmer une séance sur une matière absente du programme suivi par la classe est rejeté avec COURSE_NOT_IN_PROGRAM', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-A',
        'course-history',
        '2026-09-14',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('COURSE_NOT_IN_PROGRAM', 404);
  });

  it("S12 [SEAN-PROG-011-v1] : Programmer plusieurs séances jusqu'à atteindre exactement la totalité du volume horaire annuel prévu pour l'enseignement est accepté indépendamment des autres matières et classes", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 4 },
      { courseId: 'course-french', annualHours: 4 },
    ]);
    catalog.registerClassWithProgram('4eme-B', [
      { courseId: 'course-math', annualHours: 4 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    await scheduleSession.execute(
      '4eme-A',
      'course-french',
      '2026-09-14',
      '13:00',
      new CustomSessionDuration(240),
    );
    await scheduleSession.execute(
      '4eme-B',
      'course-math',
      '2026-09-14',
      '08:00',
      new CustomSessionDuration(240),
    );
    const firstMath = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const secondMath = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-15',
      '08:00',
      new DefaultSessionDuration(),
    );

    expect(firstMath.toView().id).toBe('session-3');
    expect(secondMath.toView().id).toBe('session-4');
  });

  it("S13 [SEAN-PROG-012-v1] : Tenter de dépasser le volume horaire annuel prévu pour l'enseignement (en une seule séance ou en cumulé) est rejeté avec TEACHING_SESSION_HOURS_EXCEEDED sans enregistrer la séance excédentaire", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-art', annualHours: 2 },
      { courseId: 'course-math', annualHours: 4 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const listClassSessions = new ListClassSessions(repository, catalog);

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-A',
        'course-art',
        '2026-09-14',
        '08:00',
        new CustomSessionDuration(180),
      ),
    ).throwsCatalogError('TEACHING_SESSION_HOURS_EXCEEDED', 409);

    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-A',
        'course-math',
        '2026-09-15',
        '08:00',
        new CustomSessionDuration(121),
      ),
    ).throwsCatalogError('TEACHING_SESSION_HOURS_EXCEEDED', 409);

    const page = await listClassSessions.execute('4eme-A', 1, 20);
    expect(page.total).toBe(1);
  });

  it('S15 [SEAN-PROG-013-v1] : Programmer une séance dont le créneau chevauche une séance active déjà programmée le même jour pour la même classe (même matière ou autre matière) est rejeté avec TEACHING_SESSION_OVERLAP', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 20 },
      { courseId: 'course-french', annualHours: 20 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const listClassSessions = new ListClassSessions(repository, catalog);

    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '09:00',
      new DefaultSessionDuration(),
    );

    const conflictingSlots = [
      { startTime: '09:00', duration: 120, courseId: 'course-math' },
      { startTime: '10:00', duration: 120, courseId: 'course-french' },
      { startTime: '08:00', duration: 120, courseId: 'course-french' },
      { startTime: '08:30', duration: 180, courseId: 'course-math' },
    ];
    await Promise.all(
      conflictingSlots.map((conflict) =>
        new ExpectedErrorAssertion(() =>
          scheduleSession.execute(
            '4eme-A',
            conflict.courseId,
            '2026-09-14',
            conflict.startTime,
            new CustomSessionDuration(conflict.duration),
          ),
        ).throwsCatalogError('TEACHING_SESSION_OVERLAP', 409),
      ),
    );

    const page = await listClassSessions.execute('4eme-A', 1, 20);
    expect(page.total).toBe(1);
  });

  it('S16 [SEAN-PROG-014-v1] : Programmer des séances consécutives adjacentes sans chevauchement le même jour pour la même classe (avant et après une séance existante) est accepté', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 20 },
      { courseId: 'course-french', annualHours: 20 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    const middle = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '10:00',
      new DefaultSessionDuration(),
    );
    const before = await scheduleSession.execute(
      '4eme-A',
      'course-french',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const after = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '12:00',
      new DefaultSessionDuration(),
    );

    expect(middle.toView().startTime).toBe('10:00');
    expect(before.toView().startTime).toBe('08:00');
    expect(after.toView().startTime).toBe('12:00');
  });

  it('S17 [SEAN-PROG-015-v1] : Programmer une séance au même horaire un autre jour pour la même classe ou le même jour au même horaire pour une autre classe est accepté', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 20 },
    ]);
    catalog.registerClassWithProgram('4eme-B', [
      { courseId: 'course-math', annualHours: 20 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );

    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const otherDaySameClass = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-15',
      '08:00',
      new DefaultSessionDuration(),
    );
    const sameSlotOtherClass = await scheduleSession.execute(
      '4eme-B',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );

    expect(otherDaySameClass.toView().date).toBe('2026-09-15');
    expect(sameSlotOtherClass.toView().classId).toBe('4eme-B');
  });

  it('S-PARAM-1 : La durée minimale et la durée par défaut viennent du paramétrage : avec 90 minutes, une séance de 90 minutes est acceptée et une de 60 minutes refusée', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(90, 90),
    );

    const byDefault = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    expect(byDefault.toView().durationMinutes).toBe(90);

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-A',
        'course-math',
        '2026-09-15',
        '08:00',
        new CustomSessionDuration(60),
      ),
    ).throwsCatalogError('TEACHING_SESSION_DURATION_TOO_SHORT', 400);
  });

  it('S-PARAM-2 : Une durée par défaut inférieure à la durée minimale est refusée comme n’importe quelle autre durée', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(120, 60),
    );

    await new ExpectedErrorAssertion(() =>
      scheduleSession.execute(
        '4eme-A',
        'course-math',
        '2026-09-14',
        '08:00',
        new DefaultSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_DURATION_TOO_SHORT', 400);
  });
});
