import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import {
  FixedDurationPolicy,
  InMemoryClassTeachingCatalog,
  InMemorySessionRepository,
  SequentialSessionIdGenerator,
} from './in-memory-session-adapters';
import { ListClassSessions } from './list-class-sessions';
import { ScheduleSession } from './schedule-session';
import { DefaultSessionDuration } from './session-duration';

describe('ListClassSessions', () => {
  it("S1 [SEAN-CONS-001-v1] : Consulter les séances actives d'une classe active pour laquelle aucune séance n'a encore été programmée retourne une liste vide", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    catalog.registerClassWithProgram('4eme-B', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const listClassSessions = new ListClassSessions(repository, catalog);

    const page = await listClassSessions.execute('4eme-A', 1, 20);

    expect(page.elements).toEqual([]);
    expect(page.total).toBe(0);
  });

  it("Micro-confirmation #1 : Consulter les séances d'une classe active sans programme attribué retourne une page vide (0 séance)", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerUnassignedClass('4eme-sans-prog');
    const listClassSessions = new ListClassSessions(repository, catalog);

    const page = await listClassSessions.execute('4eme-sans-prog', 1, 20);

    expect(page.elements).toEqual([]);
    expect(page.total).toBe(0);
  });

  it('Isolation par classe : Consulter les séances de 4ème A retourne uniquement les séances de 4ème A sans inclure celles de 4ème B', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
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
    const listClassSessions = new ListClassSessions(repository, catalog);
    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    await scheduleSession.execute(
      '4eme-B',
      'course-math',
      '2026-09-14',
      '10:00',
      new DefaultSessionDuration(),
    );

    const page = await listClassSessions.execute('4eme-A', 1, 20);

    expect(page.elements.map((session) => session.toView().id)).toEqual([
      'session-1',
    ]);
    expect(page.total).toBe(1);
  });

  it("S20 [SEAN-CONS-003-v1] : Consulter les séances d'une classe inexistante ou supprimée logiquement est rejeté avec CLASS_NOT_FOUND", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    catalog.registerClassWithProgram('4eme-supprimee', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    catalog.deleteClass('4eme-supprimee');
    const listClassSessions = new ListClassSessions(repository, catalog);

    await new ExpectedErrorAssertion(() =>
      listClassSessions.execute('class-999', 1, 20),
    ).throwsCatalogError('CLASS_NOT_FOUND', 404);

    await new ExpectedErrorAssertion(() =>
      listClassSessions.execute('4eme-supprimee', 1, 20),
    ).throwsCatalogError('CLASS_NOT_FOUND', 404);
  });

  it("Contrat de pagination : la consultation des séances d'une classe retourne la page demandée et le total des séances actives", async () => {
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
    const listClassSessions = new ListClassSessions(repository, catalog);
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

    const page = await listClassSessions.execute('4eme-A', 2, 2);

    expect(page.elements.map((session) => session.toView().date)).toEqual([
      '2026-09-16',
      '2026-09-17',
    ]);
    expect(page.total).toBe(5);
  });
});
