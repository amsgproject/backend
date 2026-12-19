import {
  FixedDurationPolicy,
  InMemoryClassTeachingCatalog,
  InMemorySessionRepository,
  InMemoryTeacherCatalog,
  SequentialSessionIdGenerator,
} from './in-memory-session-adapters';
import { ScheduleSession } from './schedule-session';
import {
  DefaultSessionDuration,
  ReplaceSessionDuration,
} from './session-duration';
import { NoAssignedTeacher, TeacherAssignment } from './assigned-teacher';
import { AssignSessionTeacher } from './assign-session-teacher';
import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { UnassignSessionTeacher } from './unassign-session-teacher';
import { UpdateSession } from './update-session';
import { ListTeacherSessions } from './list-teacher-sessions';
import { GetTeachingHoursSummary } from './get-teaching-hours-summary';

describe('Teacher assignment', () => {
  let sessions: InMemorySessionRepository;
  let classes: InMemoryClassTeachingCatalog;
  let teachers: InMemoryTeacherCatalog;
  let schedule: ScheduleSession;
  beforeEach(() => {
    sessions = new InMemorySessionRepository();
    classes = new InMemoryClassTeachingCatalog();
    teachers = new InMemoryTeacherCatalog();
    schedule = new ScheduleSession(
      sessions,
      classes,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
      teachers,
    );
    ['A', 'B', 'C'].forEach((id) =>
      classes.registerClassWithProgram(id, [
        { courseId: 'math', annualHours: 100 },
        { courseId: 'art', annualHours: 100 },
      ]),
    );
    teachers.registerActiveTeacher('alice');
    teachers.registerActiveTeacher('bob');
    teachers.registerActiveTeacher('charlie');
    teachers.registerActiveTeacher('deleted');
    teachers.deleteTeacher('deleted');
    teachers.registerActiveTeacher('inactive');
    teachers.deactivateTeacher('inactive');
  });
  it('T1 initializes a scheduled session without a teacher', async () => {
    const session = await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
    );
    expect(session.toView().assignedTeacher).toEqual(new NoAssignedTeacher());
  });
  it('T2 assigns and persists an active teacher', async () => {
    await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
    );
    const session = await new AssignSessionTeacher(sessions, teachers).execute(
      'session-1',
      'alice',
    );
    expect(session.isAssignedToTeacher('alice')).toBe(true);
    expect(
      (await sessions.getById('session-1')).isAssignedToTeacher('alice'),
    ).toBe(true);
  });
  it('T3 selects another teacher regardless of the subject', async () => {
    const session = await schedule.execute(
      'A',
      'art',
      '2026-09-02',
      '08:00',
      new DefaultSessionDuration(),
    );
    const assigned = await new AssignSessionTeacher(sessions, teachers).execute(
      session.toView().id,
      'bob',
    );
    expect(
      assigned.toView().assignedTeacher.fold(
        () => '',
        (id) => id,
      ),
    ).toBe('bob');
    expect(assigned.isAssignedToTeacher('alice')).toBe(false);
  });
  it('T4 assigns one teacher across distinct slots and preserves other sessions', async () => {
    await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    await schedule.execute(
      'A',
      'art',
      '2026-09-02',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('bob'),
    );
    const other = await schedule.execute(
      'B',
      'art',
      '2026-09-03',
      '08:00',
      new DefaultSessionDuration(),
    );
    await new AssignSessionTeacher(sessions, teachers).execute(
      other.toView().id,
      'alice',
    );
    expect((await sessions.findActiveByTeacherId('alice')).length).toBe(2);
    expect(
      (await sessions.getById('session-2')).isAssignedToTeacher('bob'),
    ).toBe(true);
  });
  it('T5 rejects replacement or repeated assignment without changing the teacher', async () => {
    await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    for (const teacher of ['alice', 'bob']) {
      await new ExpectedErrorAssertion(() =>
        new AssignSessionTeacher(sessions, teachers).execute(
          'session-1',
          teacher,
        ),
      ).throwsCatalogError('SEANCE_A_DEJA_UN_PROFESSEUR', 409);
    }
    expect(
      (await sessions.getById('session-1')).isAssignedToTeacher('alice'),
    ).toBe(true);
  });
  it('T6 rejects unknown, deleted and inactive teachers without assigning', async () => {
    teachers.registerActiveTeacher('deleted');
    teachers.deleteTeacher('deleted');
    teachers.registerActiveTeacher('inactive');
    teachers.deactivateTeacher('inactive');
    const session = await schedule.execute(
      'A',
      'math',
      '2026-09-04',
      '08:00',
      new DefaultSessionDuration(),
    );
    for (const teacher of ['unknown', 'deleted', 'inactive']) {
      await new ExpectedErrorAssertion(() =>
        new AssignSessionTeacher(sessions, teachers).execute(
          session.toView().id,
          teacher,
        ),
      ).throwsCatalogError('PROFESSEUR_INTROUVABLE', 404);
    }
    expect(
      (await sessions.getById(session.toView().id))
        .toView()
        .assignedTeacher.fold(
          () => 'unassigned',
          () => 'assigned',
        ),
    ).toBe('unassigned');
  });
  it('T7 rejects missing or cancelled sessions', async () => {
    const session = await schedule.execute(
      'A',
      'math',
      '2026-09-05',
      '08:00',
      new DefaultSessionDuration(),
    );
    await sessions.delete(session.toView().id);
    for (const id of ['missing', session.toView().id]) {
      await new ExpectedErrorAssertion(() =>
        new AssignSessionTeacher(sessions, teachers).execute(id, 'alice'),
      ).throwsCatalogError('SEANCE_INTROUVABLE', 404);
    }
  });
  it('T8 removes a teacher and permits reassignment while preserving other sessions', async () => {
    await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    await schedule.execute(
      'A',
      'art',
      '2026-09-02',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('bob'),
    );
    await schedule.execute(
      'B',
      'art',
      '2026-09-03',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    const removed = await new UnassignSessionTeacher(sessions).execute(
      'session-1',
    );
    expect(removed.isAssignedToTeacher('alice')).toBe(false);
    expect(
      (await sessions.getById('session-3')).isAssignedToTeacher('alice'),
    ).toBe(true);
    await new AssignSessionTeacher(sessions, teachers).execute(
      'session-1',
      'bob',
    );
    expect(
      (await sessions.getById('session-1')).isAssignedToTeacher('bob'),
    ).toBe(true);
  });
  it('T9 rejects removal when no teacher is assigned', async () => {
    const session = await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
    );
    await new ExpectedErrorAssertion(() =>
      new UnassignSessionTeacher(sessions).execute(session.toView().id),
    ).throwsCatalogError('SEANCE_SANS_PROFESSEUR', 409);
  });
  it('T10 rejects removal from missing and cancelled sessions', async () => {
    const session = await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    await sessions.delete(session.toView().id);
    for (const id of ['missing', session.toView().id]) {
      await new ExpectedErrorAssertion(() =>
        new UnassignSessionTeacher(sessions).execute(id),
      ).throwsCatalogError('SEANCE_INTROUVABLE', 404);
    }
  });
  it('T11 rejects overlapping teacher assignment across classes atomically', async () => {
    await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('bob'),
    );
    const session = await schedule.execute(
      'B',
      'math',
      '2026-09-01',
      '09:00',
      new DefaultSessionDuration(),
    );
    await new ExpectedErrorAssertion(() =>
      new AssignSessionTeacher(sessions, teachers).execute(
        session.toView().id,
        'bob',
      ),
    ).throwsCatalogError('PROFESSEUR_CHEVAUCHEMENT_HORAIRE', 409);
    expect(
      (await sessions.getById(session.toView().id)).isAssignedToTeacher('bob'),
    ).toBe(false);
  });
  it('T12 permits consecutive slots in either direction and simultaneous distinct teachers', async () => {
    await schedule.execute(
      'A',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('bob'),
    );
    const next = await schedule.execute(
      'C',
      'math',
      '2026-09-01',
      '10:00',
      new DefaultSessionDuration(),
    );
    const previous = await schedule.execute(
      'C',
      'math',
      '2026-09-01',
      '06:00',
      new DefaultSessionDuration(),
    );
    const assign = new AssignSessionTeacher(sessions, teachers);
    await assign.execute(next.toView().id, 'bob');
    await assign.execute(previous.toView().id, 'bob');
    const simultaneous = await schedule.execute(
      'B',
      'math',
      '2026-09-01',
      '08:00',
      new DefaultSessionDuration(),
    );
    await assign.execute(simultaneous.toView().id, 'alice');
    expect((await sessions.findActiveByTeacherId('bob')).length).toBe(3);
  });
  it('T13 schedules immediately with the selected teacher', async () => {
    const created = await schedule.execute(
      'B',
      'art',
      '2026-10-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    expect(created.isAssignedToTeacher('alice')).toBe(true);
  });
  it('T14 rejects unavailable teachers without saving or consuming hours', async () => {
    const before = await sessions.findPageByClassId('C', 1, 100);
    const hours = new GetTeachingHoursSummary(sessions, classes);
    const previousBalance = await hours.execute('C', 'art');
    const withoutCatalog = new ScheduleSession(
      sessions,
      classes,
      new SequentialSessionIdGenerator(),
      new FixedDurationPolicy(),
    );
    await new ExpectedErrorAssertion(() =>
      withoutCatalog.execute(
        'C',
        'art',
        '2026-10-02',
        '08:00',
        new DefaultSessionDuration(),
        new TeacherAssignment('alice'),
      ),
    ).throwsCatalogError('PROFESSEUR_INTROUVABLE', 404);
    for (const teacher of ['unknown', 'deleted', 'inactive']) {
      await new ExpectedErrorAssertion(() =>
        schedule.execute(
          'C',
          'art',
          '2026-10-02',
          '08:00',
          new DefaultSessionDuration(),
          new TeacherAssignment(teacher),
        ),
      ).throwsCatalogError('PROFESSEUR_INTROUVABLE', 404);
    }
    expect(await sessions.findPageByClassId('C', 1, 100)).toEqual(before);
    expect(await hours.execute('C', 'art')).toEqual(previousBalance);
  });
  it('T15 rejects occupied teachers at creation without saving or consuming hours', async () => {
    await schedule.execute(
      'B',
      'art',
      '2026-10-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    const before = await sessions.findPageByClassId('C', 1, 100);
    const hours = new GetTeachingHoursSummary(sessions, classes);
    const previousBalance = await hours.execute('C', 'art');
    await new ExpectedErrorAssertion(() =>
      schedule.execute(
        'C',
        'art',
        '2026-10-01',
        '09:00',
        new DefaultSessionDuration(),
        new TeacherAssignment('alice'),
      ),
    ).throwsCatalogError('PROFESSEUR_CHEVAUCHEMENT_HORAIRE', 409);
    expect(await sessions.findPageByClassId('C', 1, 100)).toEqual(before);
    expect(await hours.execute('C', 'art')).toEqual(previousBalance);
  });
  it('T16 releases teacher slots on removal and cancellation', async () => {
    const original = await schedule.execute(
      'B',
      'art',
      '2026-10-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    await new UnassignSessionTeacher(sessions).execute(original.toView().id);
    const replacement = await schedule.execute(
      'C',
      'art',
      '2026-10-01',
      '09:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    await sessions.delete(replacement.toView().id);
    const another = await schedule.execute(
      'A',
      'art',
      '2026-10-01',
      '09:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    expect(another.isAssignedToTeacher('alice')).toBe(true);
  });
  it('T17 preserves teacher assignment and excludes its own previous slot when updating', async () => {
    const current = await schedule.execute(
      'A',
      'art',
      '2026-11-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    const updated = await new UpdateSession(sessions, classes, new FixedDurationPolicy()).execute(
      current.toView().id,
      '2026-11-01',
      '08:30',
      new ReplaceSessionDuration(180),
    );
    expect(updated.isAssignedToTeacher('alice')).toBe(true);
    expect(updated.toView().durationMinutes).toBe(180);
  });
  it('T18 rejects teacher conflicts on date, time and duration changes without modifying the session', async () => {
    const current = await schedule.execute(
      'A',
      'math',
      '2026-11-02',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('bob'),
    );
    await schedule.execute(
      'B',
      'math',
      '2026-11-02',
      '10:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('bob'),
    );
    await schedule.execute(
      'B',
      'math',
      '2026-11-03',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('bob'),
    );
    const update = new UpdateSession(sessions, classes, new FixedDurationPolicy());
    for (const [date, time, duration] of [
      ['2026-11-03', '08:00', 120],
      ['2026-11-02', '09:00', 120],
      ['2026-11-02', '08:00', 121],
    ] as const) {
      await new ExpectedErrorAssertion(() =>
        update.execute(
          current.toView().id,
          date,
          time,
          new ReplaceSessionDuration(duration),
        ),
      ).throwsCatalogError('PROFESSEUR_CHEVAUCHEMENT_HORAIRE', 409);
      expect((await sessions.getById(current.toView().id)).toView()).toEqual(
        current.toView(),
      );
    }
  });
  it('T19 lists an empty planning for an active teacher without sessions', async () => {
    teachers.registerActiveTeacher('charlie');
    expect(
      await new ListTeacherSessions(sessions, teachers).execute(
        'charlie',
        1,
        20,
      ),
    ).toEqual({ elements: [], total: 0 });
  });
  it('T20 lists only currently assigned active sessions sorted by date then start time', async () => {
    await schedule.execute(
      'B',
      'art',
      '2026-12-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('alice'),
    );
    const later = await schedule.execute(
      'A',
      'math',
      '2026-12-03',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('charlie'),
    );
    const afternoon = await schedule.execute(
      'A',
      'math',
      '2026-12-01',
      '14:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('charlie'),
    );
    const morning = await schedule.execute(
      'A',
      'math',
      '2026-12-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('charlie'),
    );
    const cancelled = await schedule.execute(
      'A',
      'math',
      '2026-12-04',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('charlie'),
    );
    const removed = await schedule.execute(
      'A',
      'math',
      '2026-12-05',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('charlie'),
    );
    await sessions.delete(cancelled.toView().id);
    await new UnassignSessionTeacher(sessions).execute(removed.toView().id);
    expect(
      await new ListTeacherSessions(sessions, teachers).execute(
        'charlie',
        1,
        20,
      ),
    ).toEqual({ elements: [morning, afternoon, later], total: 3 });
  });
  it('T21 paginates chronological results retaining the total', async () => {
    await schedule.execute(
      'A',
      'math',
      '2026-12-03',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('charlie'),
    );
    await schedule.execute(
      'A',
      'math',
      '2026-12-01',
      '14:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('charlie'),
    );
    await schedule.execute(
      'A',
      'math',
      '2026-12-01',
      '08:00',
      new DefaultSessionDuration(),
      new TeacherAssignment('charlie'),
    );
    const list = new ListTeacherSessions(sessions, teachers);
    const all = await list.execute('charlie', 1, 20);
    expect(await list.execute('charlie', 2, 1)).toEqual({
      elements: [all.elements[1]],
      total: 3,
    });
    expect(await list.execute('charlie', 4, 1)).toEqual({
      elements: [],
      total: 3,
    });
  });
  it('T22 rejects planning for unknown, deleted or inactive teachers', async () => {
    for (const teacher of ['unknown', 'deleted', 'inactive']) {
      await new ExpectedErrorAssertion(() =>
        new ListTeacherSessions(sessions, teachers).execute(teacher, 1, 20),
      ).throwsCatalogError('PROFESSEUR_INTROUVABLE', 404);
    }
  });
});
