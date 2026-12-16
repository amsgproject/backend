import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { GetTeachingHoursSummary } from './get-teaching-hours-summary';
import {
  FixedDurationPolicy,
  InMemoryClassTeachingCatalog,
  InMemorySessionRepository,
  SequentialSessionIdGenerator,
} from './in-memory-session-adapters';
import { ScheduleSession } from './schedule-session';
import {
  CustomSessionDuration,
  DefaultSessionDuration,
} from './session-duration';

describe('GetTeachingHoursSummary', () => {
  it("S18 [SEAN-SUIV-001-v1] : Consulter le récapitulatif horaire d'un enseignement sans aucune séance programmée retourne le volume prévu en minutes, 0 minute programmée et l'intégralité en restant", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 4 },
    ]);
    const getSummary = new GetTeachingHoursSummary(repository, catalog);

    const summary = await getSummary.execute('4eme-A', 'course-math');

    expect(summary).toEqual({
      classId: '4eme-A',
      courseId: 'course-math',
      plannedMinutes: 240,
      scheduledMinutes: 0,
      remainingMinutes: 240,
    });
  });

  it('S19 [SEAN-SUIV-002-v1] : Consulter le récapitulatif horaire après programmation de séances restitue le cumul programmé exact et le reliquat restant à programmer', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 5 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const getSummary = new GetTeachingHoursSummary(repository, catalog);

    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const partialSummary = await getSummary.execute('4eme-A', 'course-math');
    expect(partialSummary).toEqual({
      classId: '4eme-A',
      courseId: 'course-math',
      plannedMinutes: 300,
      scheduledMinutes: 120,
      remainingMinutes: 180,
    });

    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-15',
      '08:00',
      new CustomSessionDuration(180),
    );
    const fullSummary = await getSummary.execute('4eme-A', 'course-math');
    expect(fullSummary).toEqual({
      classId: '4eme-A',
      courseId: 'course-math',
      plannedMinutes: 300,
      scheduledMinutes: 300,
      remainingMinutes: 0,
    });
  });

  it("S21 [SEAN-SUIV-003-v1] : Le récapitulatif horaire d'un enseignement n'inclut ni les séances d'une autre matière de la classe ni celles de la même matière dans une autre classe", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 4 },
      { courseId: 'course-french', annualHours: 6 },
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
    const getSummary = new GetTeachingHoursSummary(repository, catalog);

    await scheduleSession.execute(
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
      '13:00',
      new CustomSessionDuration(180),
    );
    await scheduleSession.execute(
      '4eme-B',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );

    const mathSummary = await getSummary.execute('4eme-A', 'course-math');
    expect(mathSummary).toEqual({
      classId: '4eme-A',
      courseId: 'course-math',
      plannedMinutes: 240,
      scheduledMinutes: 120,
      remainingMinutes: 120,
    });

    const frenchSummary = await getSummary.execute('4eme-A', 'course-french');
    expect(frenchSummary).toEqual({
      classId: '4eme-A',
      courseId: 'course-french',
      plannedMinutes: 360,
      scheduledMinutes: 180,
      remainingMinutes: 180,
    });
  });

  it("S22 [SEAN-SUIV-004-v1] : Consulter le récapitulatif horaire d'une matière absente du programme ou d'une classe sans programme est rejeté avec l'erreur correspondante", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 4 },
    ]);
    catalog.registerUnassignedClass('4eme-sans-prog');
    const getSummary = new GetTeachingHoursSummary(repository, catalog);

    await new ExpectedErrorAssertion(() =>
      getSummary.execute('4eme-A', 'course-history'),
    ).throwsCatalogError('COURSE_NOT_IN_PROGRAM', 404);

    await new ExpectedErrorAssertion(() =>
      getSummary.execute('4eme-sans-prog', 'course-math'),
    ).throwsCatalogError('CLASS_WITHOUT_PROGRAM', 409);
  });

  it('S23 [SEAN-SUIV-005-v1] : Consulter le récapitulatif horaire pour une classe inexistante ou supprimée logiquement est rejeté avec CLASS_NOT_FOUND', async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 4 },
    ]);
    catalog.registerClassWithProgram('4eme-supprimee', [
      { courseId: 'course-math', annualHours: 4 },
    ]);
    catalog.deleteClass('4eme-supprimee');
    const getSummary = new GetTeachingHoursSummary(repository, catalog);

    await new ExpectedErrorAssertion(() =>
      getSummary.execute('class-999', 'course-math'),
    ).throwsCatalogError('CLASS_NOT_FOUND', 404);

    await new ExpectedErrorAssertion(() =>
      getSummary.execute('4eme-supprimee', 'course-math'),
    ).throwsCatalogError('CLASS_NOT_FOUND', 404);
  });
});
