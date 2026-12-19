import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { NoAssignedTeacher } from './assigned-teacher';
import { CancelSession } from './cancel-session';
import { GetTeachingHoursSummary } from './get-teaching-hours-summary';
import {
  FixedDurationPolicy,
  InMemoryClassTeachingCatalog,
  InMemorySessionRepository,
  SequentialSessionIdGenerator,
} from './in-memory-session-adapters';
import { ListClassSessions } from './list-class-sessions';
import { ListTeachingSessions } from './list-teaching-sessions';
import { ScheduleSession } from './schedule-session';
import { DefaultSessionDuration } from './session-duration';

describe('CancelSession', () => {
  it('S24 [SEAN-CYCL-001-v1] : Annuler une séance programmée la retire des consultations et libère immédiatement son volume horaire ainsi que son créneau pour la classe', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 4 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const cancelSession = new CancelSession(repository);
    const listClassSessions = new ListClassSessions(repository, catalog);
    const listTeachingSessions = new ListTeachingSessions(repository, catalog);
    const getSummary = new GetTeachingHoursSummary(repository, catalog);

    const firstSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const secondSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '10:00',
      new DefaultSessionDuration(),
    );

    const cancelled = await cancelSession.execute(secondSession.toView().id);

    expect(cancelled.toView().id).toBe(secondSession.toView().id);

    const classPage = await listClassSessions.execute('4eme-A', 1, 20);
    expect(classPage.elements.map((session) => session.toView().id)).toEqual([
      firstSession.toView().id,
    ]);
    expect(classPage.total).toBe(1);

    const coursePage = await listTeachingSessions.execute(
      '4eme-A',
      'course-math',
      1,
      20,
    );
    expect(coursePage.elements.map((session) => session.toView().id)).toEqual([
      firstSession.toView().id,
    ]);
    expect(coursePage.total).toBe(1);

    const summaryAfterCancel = await getSummary.execute(
      '4eme-A',
      'course-math',
    );
    expect(summaryAfterCancel).toEqual({
      classId: '4eme-A',
      courseId: 'course-math',
      plannedMinutes: 240,
      scheduledMinutes: 120,
      remainingMinutes: 120,
    });

    const replacementSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '10:00',
      new DefaultSessionDuration(),
    );
    expect(replacementSession.toView()).toEqual({
      assignedTeacher: new NoAssignedTeacher(),
      id: 'session-3',
      classId: '4eme-A',
      courseId: 'course-math',
      date: '2026-09-14',
      startTime: '10:00',
      durationMinutes: 120,
    });
  });

  it("S25 [SEAN-CYCL-002-v1] : Tenter d'annuler une séance inexistante ou déjà annulée est rejeté avec TEACHING_SESSION_NOT_FOUND", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 4 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const cancelSession = new CancelSession(repository);
    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const toCancel = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-15',
      '08:00',
      new DefaultSessionDuration(),
    );
    await cancelSession.execute(toCancel.toView().id);

    await new ExpectedErrorAssertion(() =>
      cancelSession.execute('session-999'),
    ).throwsCatalogError('TEACHING_SESSION_NOT_FOUND', 404);

    await new ExpectedErrorAssertion(() =>
      cancelSession.execute(toCancel.toView().id),
    ).throwsCatalogError('TEACHING_SESSION_NOT_FOUND', 404);
  });
});
