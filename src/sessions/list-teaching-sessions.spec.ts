import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import {
  FixedDurationPolicy,
  InMemoryClassTeachingCatalog,
  InMemorySessionRepository,
  SequentialSessionIdGenerator,
} from './in-memory-session-adapters';
import { ListTeachingSessions } from './list-teaching-sessions';
import { ScheduleSession } from './schedule-session';
import { DefaultSessionDuration } from './session-duration';

describe('ListTeachingSessions', () => {
  it("S14 [SEAN-CONS-002-v1] : Consulter les séances d'un enseignement d'une classe retourne uniquement les séances actives de cette matière pour cette classe", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
      { courseId: 'course-french', annualHours: 10 },
    ]);
    catalog.registerClassWithProgram('4eme-B', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const listTeachingSessions = new ListTeachingSessions(repository, catalog);

    const initialPage = await listTeachingSessions.execute(
      '4eme-A',
      'course-math',
      1,
      20,
    );
    expect(initialPage.elements).toEqual([]);
    expect(initialPage.total).toBe(0);

    const mathFirst = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    await scheduleSession.execute(
      '4eme-A',
      'course-french',
      '2026-09-14',
      '10:00',
      new DefaultSessionDuration(),
    );
    await scheduleSession.execute(
      '4eme-B',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const mathSecond = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-15',
      '08:00',
      new DefaultSessionDuration(),
    );

    const page = await listTeachingSessions.execute(
      '4eme-A',
      'course-math',
      1,
      20,
    );

    expect(page.elements.map((session) => session.toView().id)).toEqual([
      mathFirst.toView().id,
      mathSecond.toView().id,
    ]);
    expect(page.total).toBe(2);
  });

  it("Micro-confirmation #1 : Consulter les séances d'un enseignement rejette une classe introuvable, une classe sans programme ou une matière absente du programme", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    catalog.registerUnassignedClass('4eme-sans-prog');
    catalog.registerClassWithProgram('4eme-supprimee', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    catalog.deleteClass('4eme-supprimee');
    const listTeachingSessions = new ListTeachingSessions(repository, catalog);

    await new ExpectedErrorAssertion(() =>
      listTeachingSessions.execute('class-999', 'course-math', 1, 20),
    ).throwsCatalogError('CLASS_NOT_FOUND', 404);

    await new ExpectedErrorAssertion(() =>
      listTeachingSessions.execute('4eme-supprimee', 'course-math', 1, 20),
    ).throwsCatalogError('CLASS_NOT_FOUND', 404);

    await new ExpectedErrorAssertion(() =>
      listTeachingSessions.execute('4eme-sans-prog', 'course-math', 1, 20),
    ).throwsCatalogError('CLASS_WITHOUT_PROGRAM', 409);

    await new ExpectedErrorAssertion(() =>
      listTeachingSessions.execute('4eme-A', 'course-history', 1, 20),
    ).throwsCatalogError('COURSE_NOT_IN_PROGRAM', 404);
  });

  it("Contrat de pagination : la consultation des séances d'un enseignement retourne la page demandée et le total des séances actives de cet enseignement", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 20 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const listTeachingSessions = new ListTeachingSessions(repository, catalog);
    const dates = [
      '2026-09-14',
      '2026-09-15',
      '2026-09-16',
      '2026-09-17',
      '2026-09-18',
    ];
    await Promise.all(
      dates.map((date) =>
        scheduleSession.execute(
          '4eme-A',
          'course-math',
          date,
          '08:00',
          new DefaultSessionDuration(),
        ),
      ),
    );

    const page = await listTeachingSessions.execute(
      '4eme-A',
      'course-math',
      2,
      2,
    );

    expect(page.elements.map((session) => session.toView().date)).toEqual([
      '2026-09-16',
      '2026-09-17',
    ]);
    expect(page.total).toBe(5);
  });
});
