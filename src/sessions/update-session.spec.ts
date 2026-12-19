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
import { ScheduleSession } from './schedule-session';
import {
  CustomSessionDuration,
  DefaultSessionDuration,
  KeepSessionDuration,
  ReplaceSessionDuration,
} from './session-duration';
import { UpdateSession } from './update-session';

describe('UpdateSession', () => {
  it('S26 [SEAN-CYCL-003-v1] : Déplacer une séance existante vers une nouvelle date ou un nouvel horaire sans redéfinir sa durée conserve sa durée actuelle (micro-confirmation #2) et libère son ancien créneau', async () => {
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
    const updateSession = new UpdateSession(
      repository,
      catalog,
      new FixedDurationPolicy(),
    );
    const listClassSessions = new ListClassSessions(repository, catalog);

    const untouchedSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '14:00',
      new DefaultSessionDuration(),
    );
    const threeHourSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new CustomSessionDuration(180),
    );

    const shiftedSameDay = await updateSession.execute(
      threeHourSession.toView().id,
      '2026-09-14',
      '09:00',
      new KeepSessionDuration(),
    );
    expect(shiftedSameDay.toView()).toEqual({
      assignedTeacher: new NoAssignedTeacher(),
      id: threeHourSession.toView().id,
      classId: '4eme-A',
      courseId: 'course-math',
      date: '2026-09-14',
      startTime: '09:00',
      durationMinutes: 180,
    });

    const movedToNextDay = await updateSession.execute(
      threeHourSession.toView().id,
      '2026-09-15',
      '10:00',
      new KeepSessionDuration(),
    );
    expect(movedToNextDay.toView()).toEqual({
      assignedTeacher: new NoAssignedTeacher(),
      id: threeHourSession.toView().id,
      classId: '4eme-A',
      courseId: 'course-math',
      date: '2026-09-15',
      startTime: '10:00',
      durationMinutes: 180,
    });

    const page = await listClassSessions.execute('4eme-A', 1, 20);
    expect(page.elements.map((session) => session.toView())).toEqual([
      untouchedSession.toView(),
      {
        assignedTeacher: new NoAssignedTeacher(),
        id: threeHourSession.toView().id,
        classId: '4eme-A',
        courseId: 'course-math',
        date: '2026-09-15',
        startTime: '10:00',
        durationMinutes: 180,
      },
    ]);
    expect(page.total).toBe(2);

    const reusedFreedSlot = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    expect(reusedFreedSlot.toView().date).toBe('2026-09-14');
  });

  it("S27 [SEAN-CYCL-004-v1] : Modifier la durée d'une séance existante (allonger ou réduire) met à jour la séance et ajuste immédiatement le volume horaire programmé et restant sans double comptage", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 4 },
      { courseId: 'course-french', annualHours: 4 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const updateSession = new UpdateSession(
      repository,
      catalog,
      new FixedDurationPolicy(),
    );
    const getSummary = new GetTeachingHoursSummary(repository, catalog);

    await scheduleSession.execute(
      '4eme-A',
      'course-french',
      '2026-09-14',
      '13:00',
      new CustomSessionDuration(180),
    );
    const mathSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );

    const lengthened = await updateSession.execute(
      mathSession.toView().id,
      '2026-09-14',
      '08:00',
      new ReplaceSessionDuration(180),
    );
    expect(lengthened.toView().durationMinutes).toBe(180);

    const summaryAfterLengthening = await getSummary.execute(
      '4eme-A',
      'course-math',
    );
    expect(summaryAfterLengthening).toEqual({
      classId: '4eme-A',
      courseId: 'course-math',
      plannedMinutes: 240,
      scheduledMinutes: 180,
      remainingMinutes: 60,
    });

    const shortened = await updateSession.execute(
      mathSession.toView().id,
      '2026-09-14',
      '08:30',
      new ReplaceSessionDuration(120),
    );
    expect(shortened.toView().durationMinutes).toBe(120);

    const summaryAfterShortening = await getSummary.execute(
      '4eme-A',
      'course-math',
    );
    expect(summaryAfterShortening).toEqual({
      classId: '4eme-A',
      courseId: 'course-math',
      plannedMinutes: 240,
      scheduledMinutes: 120,
      remainingMinutes: 120,
    });
  });

  it("S28 [SEAN-CYCL-005-v1] : Tenter de modifier une séance avec une date, une heure, une durée invalide, un débordement de jour ou un dépassement du volume horaire annuel prévu est rejeté et préserve l'état antérieur", async () => {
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
    const updateSession = new UpdateSession(
      repository,
      catalog,
      new FixedDurationPolicy(),
    );
    const listClassSessions = new ListClassSessions(repository, catalog);

    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new CustomSessionDuration(180),
    );
    const secondSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-15',
      '08:00',
      new DefaultSessionDuration(),
    );

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        secondSession.toView().id,
        '2026-02-30',
        '08:00',
        new KeepSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_DATE_INVALID', 400);

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        secondSession.toView().id,
        '2026-09-15',
        '25:00',
        new KeepSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_START_TIME_INVALID', 400);

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        secondSession.toView().id,
        '2026-09-15',
        '08:00',
        new ReplaceSessionDuration(90),
      ),
    ).throwsCatalogError('TEACHING_SESSION_DURATION_TOO_SHORT', 400);

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        secondSession.toView().id,
        '2026-09-15',
        '22:30',
        new KeepSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_EXCEEDS_DAY', 400);

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        secondSession.toView().id,
        '2026-09-15',
        '08:00',
        new ReplaceSessionDuration(150),
      ),
    ).throwsCatalogError('TEACHING_SESSION_HOURS_EXCEEDED', 409);

    const page = await listClassSessions.execute('4eme-A', 1, 20);
    expect(page.elements[1].toView()).toEqual({
      assignedTeacher: new NoAssignedTeacher(),
      id: secondSession.toView().id,
      classId: '4eme-A',
      courseId: 'course-math',
      date: '2026-09-15',
      startTime: '08:00',
      durationMinutes: 120,
    });
  });

  it("S29 [SEAN-CYCL-006-v1] : Tenter de déplacer ou d'allonger une séance sur un créneau chevauchant une autre séance active de la même classe est rejeté avec TEACHING_SESSION_OVERLAP et conserve son créneau antérieur", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
      { courseId: 'course-french', annualHours: 10 },
    ]);
    const scheduleSession = new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    const updateSession = new UpdateSession(
      repository,
      catalog,
      new FixedDurationPolicy(),
    );
    const listClassSessions = new ListClassSessions(repository, catalog);

    await scheduleSession.execute(
      '4eme-A',
      'course-french',
      '2026-09-14',
      '10:00',
      new DefaultSessionDuration(),
    );
    const mathSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        mathSession.toView().id,
        '2026-09-14',
        '09:00',
        new KeepSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_OVERLAP', 409);

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        mathSession.toView().id,
        '2026-09-14',
        '08:00',
        new ReplaceSessionDuration(150),
      ),
    ).throwsCatalogError('TEACHING_SESSION_OVERLAP', 409);

    const page = await listClassSessions.execute('4eme-A', 1, 20);
    expect(page.elements[1].toView()).toEqual({
      assignedTeacher: new NoAssignedTeacher(),
      id: mathSession.toView().id,
      classId: '4eme-A',
      courseId: 'course-math',
      date: '2026-09-14',
      startTime: '08:00',
      durationMinutes: 120,
    });
  });

  it('S30 [SEAN-CYCL-007-v1] : Tenter de modifier une séance inexistante ou déjà annulée est rejeté avec TEACHING_SESSION_NOT_FOUND', async () => {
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
    const cancelSession = new CancelSession(repository);
    const updateSession = new UpdateSession(
      repository,
      catalog,
      new FixedDurationPolicy(),
    );

    await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const cancelledSession = await scheduleSession.execute(
      '4eme-A',
      'course-math',
      '2026-09-15',
      '08:00',
      new DefaultSessionDuration(),
    );
    await cancelSession.execute(cancelledSession.toView().id);

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        'session-999',
        '2026-09-16',
        '08:00',
        new KeepSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_NOT_FOUND', 404);

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        cancelledSession.toView().id,
        '2026-09-16',
        '08:00',
        new KeepSessionDuration(),
      ),
    ).throwsCatalogError('TEACHING_SESSION_NOT_FOUND', 404);
  });

  it("S-PARAM-3 : Relever la durée minimale n'empêche pas de déplacer une séance plus courte tant que sa durée ne change pas", async () => {
    const repository = new InMemorySessionRepository();
    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('4eme-A', [
      { courseId: 'course-math', annualHours: 10 },
    ]);
    const shortSession = await new ScheduleSession(
      repository,
      catalog,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(60, 60),
    ).execute(
      '4eme-A',
      'course-math',
      '2026-09-14',
      '08:00',
      new DefaultSessionDuration(),
    );
    const updateSession = new UpdateSession(
      repository,
      catalog,
      new FixedDurationPolicy(120, 120),
    );

    const moved = await updateSession.execute(
      shortSession.toView().id,
      '2026-09-16',
      '10:00',
      new KeepSessionDuration(),
    );
    expect(moved.toView().durationMinutes).toBe(60);
    expect(moved.toView().date).toBe('2026-09-16');

    await new ExpectedErrorAssertion(() =>
      updateSession.execute(
        shortSession.toView().id,
        '2026-09-16',
        '10:00',
        new ReplaceSessionDuration(60),
      ),
    ).throwsCatalogError('TEACHING_SESSION_DURATION_TOO_SHORT', 400);
  });
});
