import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { GraphQLModule } from '@nestjs/graphql';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AddSessionClockings1797130000000 } from '../src/migrations/1797130000000-AddSessionClockings';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { CommonModule } from '../src/commun/commun.module';
import { Clock } from '../src/commun/temps/horloge';
import { Role } from '../src/commun/auth/role.enum';
import { User } from '../src/utilisateurs/entities/utilisateur.entity';
import { Teacher } from '../src/professeurs/entities/professeur.entity';
import { Terminal, TerminalStatus } from '../src/bornes/entities/borne.entity';
import { TerminalsService } from '../src/bornes/bornes.service';
import { SettingsService } from '../src/parametres/parametres.service';
import {
  CLOCKING_WINDOW_AFTER,
  CLOCKING_WINDOW_BEFORE,
} from '../src/parametres/parametres-pointage';
import { ClockingModule } from '../src/pointages/pointage.module';
import { ClockingService } from '../src/pointages/pointage.service';
import { ClockingAttemptEntity } from '../src/pointages/pointage.entity';
import { SessionOrmEntity } from '../src/sessions/persistence/session.orm-entity';
import { TypeOrmSessionRepository } from '../src/sessions/persistence/typeorm-session-repository';
import { KeepSessionDuration } from '../src/sessions/session-duration';
import {
  PostgresTestContainer,
  RunningPostgresTestContainer,
} from './support/postgres-testcontainer';

class ControlledClock extends Clock {
  instant = new Date('2026-12-13T08:00:00Z');
  now(): Date {
    return new Date(this.instant);
  }
}

describe('Clockings PostgreSQL', () => {
  let postgres: RunningPostgresTestContainer;
  let moduleRef: TestingModule;
  let app: INestApplication<App>;
  let source: DataSource;
  let service: ClockingService;
  let terminals: TerminalsService;
  let settings: SettingsService;
  let repository: TypeOrmSessionRepository;
  let user: User;
  let teacher: Teacher;
  let terminal: Terminal;
  let session: SessionOrmEntity;
  const clock = new ControlledClock();

  beforeAll(async () => {
    postgres = await new PostgresTestContainer().start();
    moduleRef = await Test.createTestingModule({
      imports: [
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          context: ({ req }: { req: { headers: Record<string, string> } }) => ({
            req: {
              ...req,
              user: req.headers['x-test-role']
                ? {
                    id: req.headers['x-test-user'],
                    role: req.headers['x-test-role'],
                  }
                : undefined,
            },
          }),
        }),
        TypeOrmModule.forRoot(postgres.typeOrmOptions()),
        TypeOrmModule.forFeature([User]),
        CommonModule,
        ClockingModule,
      ],
    })
      .overrideProvider(Clock)
      .useValue(clock)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    source = moduleRef.get(DataSource);
    service = moduleRef.get(ClockingService);
    terminals = moduleRef.get(TerminalsService);
    settings = moduleRef.get(SettingsService);
    repository = new TypeOrmSessionRepository(
      source.getRepository(SessionOrmEntity),
      source,
      clock,
    );
  });
  afterAll(async () => {
    await app?.close();
    await postgres?.stop();
  });
  beforeEach(async () => {
    clock.instant = new Date('2026-12-13T08:00:00Z');
    user = await source.getRepository(User).save({
      email: `${randomUUID()}@test.local`,
      firstName: 'Ada',
      lastName: 'Test',
      role: Role.TEACHER,
    });
    teacher = await source.getRepository(Teacher).save({ userId: user.id });
    terminal = await source
      .getRepository(Terminal)
      .save({ name: 'Entrance', status: TerminalStatus.ACTIVE });
    session = await source.getRepository(SessionOrmEntity).save({
      id: randomUUID(),
      classId: randomUUID(),
      courseId: 'math',
      teacherId: teacher.id,
      date: '2026-12-13',
      startTime: '08:00',
      durationMinutes: 120,
    });
    await settings.reset(CLOCKING_WINDOW_BEFORE);
    await settings.reset(CLOCKING_WINDOW_AFTER);
  });

  it('records one arrival under simultaneous scans and persists the duplicate refusal', async () => {
    const qr = await terminals.emitQr(terminal);
    const results = await Promise.all([
      service.clockIn(user.id, qr.content),
      service.clockIn(user.id, qr.content),
    ]);
    expect(results.filter((result) => result.accepted)).toHaveLength(1);
    expect(results.find((result) => !result.accepted)?.rejectionCode).toBe(
      'POINTAGE_DEJA_EFFECTUE',
    );
    expect(await service.listMine(user.id, 1, 20)).toMatchObject({
      total: 1,
      elements: [
        {
          teacherId: teacher.id,
          sessionId: session.id,
          scheduledMinutes: 120,
          creditedMinutes: 120,
          recordedAt: clock.now(),
        },
      ],
    });
    expect(
      await source
        .getRepository(ClockingAttemptEntity)
        .findBy({ userId: user.id }),
    ).toMatchObject([{ rejectionCode: 'POINTAGE_DEJA_EFFECTUE' }]);
  });

  it('cancels credit atomically while retaining the trace and forbids any later reassignment', async () => {
    const qr = await terminals.emitQr(terminal);
    const result = await service.clockIn(user.id, qr.content);
    expect(result.accepted).toBe(true);
    const previous = await repository.getById(session.id);
    await expect(
      repository.save(
        previous.reschedule('2026-12-14', '08:00', new KeepSessionDuration()),
      ),
    ).rejects.toThrow();
    await repository.delete(session.id);
    expect(await service.listMine(user.id, 1, 20)).toMatchObject({
      total: 1,
      elements: [
        { creditedMinutes: 0, scheduledMinutes: 120, cancelledAt: clock.now() },
      ],
    });
    await expect(repository.save(previous)).rejects.toThrow();
    expect((await service.clockIn(user.id, qr.content)).rejectionCode).toBe(
      'POINTAGE_AUCUNE_SEANCE',
    );
  });

  it('never leaves credited attendance after a concurrent cancellation', async () => {
    const qr = await terminals.emitQr(terminal);
    await Promise.all([
      service.clockIn(user.id, qr.content),
      repository.delete(session.id),
    ]);
    const page = await service.listMine(user.id, 1, 20);
    expect(
      page.elements.every(
        (record) => record.creditedMinutes === 0 && record.cancelledAt !== null,
      ),
    ).toBe(true);
    expect(
      await source
        .getRepository(SessionOrmEntity)
        .findOneBy({ id: session.id }),
    ).toBeNull();
  });

  it('selects the nearest unrecorded session and allows the second scan, with isolated pagination', async () => {
    await settings.update(CLOCKING_WINDOW_BEFORE, 120, user.id);
    await settings.update(CLOCKING_WINDOW_AFTER, 120, user.id);
    const second = await source
      .getRepository(SessionOrmEntity)
      .save({ ...session, id: randomUUID(), startTime: '10:00' });
    clock.instant = new Date('2026-12-13T09:10:00Z');
    const qr = await terminals.emitQr(terminal);
    expect(
      (await service.clockIn(user.id, qr.content)).clocking?.sessionId,
    ).toBe(second.id);
    expect(
      (await service.clockIn(user.id, qr.content)).clocking?.sessionId,
    ).toBe(session.id);
    expect((await service.listMine(user.id, 1, 1)).elements).toHaveLength(1);
    expect(await service.listMine(user.id, 3, 1)).toEqual({
      elements: [],
      total: 2,
    });
    const otherUser = await source.getRepository(User).save({
      email: `${randomUUID()}@test.local`,
      firstName: 'Other',
      lastName: 'Teacher',
      role: Role.TEACHER,
    });
    await source.getRepository(Teacher).save({ userId: otherUser.id });
    expect(await service.listMine(otherUser.id, 1, 20)).toEqual({
      elements: [],
      total: 0,
    });
  });

  it('rejects and audits altered, expired and revoked terminal QR codes without storing QR content', async () => {
    const qr = await terminals.emitQr(terminal);
    expect(
      (await service.clockIn(user.id, `${qr.content}.extra`)).rejectionCode,
    ).toBe('TERMINAL_QR_INVALID');
    expect(
      (await service.clockIn(user.id, `${qr.content}tampered`)).rejectionCode,
    ).toBe('TERMINAL_QR_INVALID');
    clock.instant = new Date('2026-12-13T08:02:00Z');
    expect((await service.clockIn(user.id, qr.content)).rejectionCode).toBe(
      'TERMINAL_QR_INVALID',
    );
    const fresh = await terminals.emitQr(terminal);
    await terminals.revoke(terminal.id);
    expect((await service.clockIn(user.id, fresh.content)).rejectionCode).toBe(
      'TERMINAL_QR_INVALID',
    );
    const attempts = await source
      .getRepository(ClockingAttemptEntity)
      .findBy({ userId: user.id });
    expect(attempts).toHaveLength(4);
    expect(JSON.stringify(attempts)).not.toContain('TT1.');
  });

  it('refuses inactive and missing teacher profiles', async () => {
    const qr = await terminals.emitQr(terminal);
    await source.getRepository(User).update(user.id, { active: false });
    expect((await service.clockIn(user.id, qr.content)).rejectionCode).toBe(
      'PROFESSEUR_INTROUVABLE',
    );
    await source.getRepository(User).update(user.id, { active: true });
    await source.getRepository(Teacher).softDelete(teacher.id);
    expect((await service.clockIn(user.id, qr.content)).rejectionCode).toBe(
      'PROFESSEUR_INTROUVABLE',
    );
  });

  it('serializes session edits with clock-in and never credits the moved out-of-window session', async () => {
    const qr = await terminals.emitQr(terminal);
    const runner = source.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await runner.manager.getRepository(SessionOrmEntity).findOne({
        where: { id: session.id },
        lock: { mode: 'pessimistic_write' },
      });
      const scan = service.clockIn(user.id, qr.content);
      await runner.manager
        .getRepository(SessionOrmEntity)
        .update(session.id, { startTime: '14:00' });
      await runner.commitTransaction();
      expect((await scan).accepted).toBe(false);
      expect(await service.listMine(user.id, 1, 20)).toEqual({
        elements: [],
        total: 0,
      });
    } finally {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      await runner.release();
    }
  });

  it('exposes a teacher-only GraphQL result, rejects identity spoofing and bounds pagination', async () => {
    const qr = await terminals.emitQr(terminal);
    const query =
      'mutation($input:ClockInInput!){clockIn(input:$input){accepted rejectionCode message clocking{sessionId creditedMinutes}}}';
    const denied = await request(app.getHttpServer())
      .post('/graphql')
      .send({ query, variables: { input: { content: qr.content } } });
    expect((denied.body as { errors: unknown[] }).errors).toBeDefined();
    const forbidden = await request(app.getHttpServer())
      .post('/graphql')
      .set('x-test-user', user.id)
      .set('x-test-role', Role.ADMIN)
      .send({ query, variables: { input: { content: qr.content } } });
    expect((forbidden.body as { errors: unknown[] }).errors).toBeDefined();
    const spoofed = await request(app.getHttpServer())
      .post('/graphql')
      .set('x-test-user', user.id)
      .set('x-test-role', Role.TEACHER)
      .send({
        query,
        variables: { input: { content: qr.content, teacherId: randomUUID() } },
      });
    expect((spoofed.body as { errors: unknown[] }).errors).toBeDefined();
    const accepted = await request(app.getHttpServer())
      .post('/graphql')
      .set('x-test-user', user.id)
      .set('x-test-role', Role.TEACHER)
      .send({ query, variables: { input: { content: qr.content } } });
    expect(accepted.body).toMatchObject({
      data: {
        clockIn: {
          accepted: true,
          clocking: { sessionId: session.id, creditedMinutes: 120 },
        },
      },
    });
    const tooLarge = await request(app.getHttpServer())
      .post('/graphql')
      .set('x-test-user', user.id)
      .set('x-test-role', Role.TEACHER)
      .send({ query: '{myClockings(filter:{page:1,pageSize:101}){total}}' });
    expect((tooLarge.body as { errors: unknown[] }).errors).toBeDefined();
    const history = await request(app.getHttpServer())
      .post('/graphql')
      .set('x-test-user', user.id)
      .set('x-test-role', Role.TEACHER)
      .send({ query: '{myClockings{total elements{sessionId}}}' });
    expect(history.body).toMatchObject({
      data: {
        myClockings: { total: 1, elements: [{ sessionId: session.id }] },
      },
    });
  });

  it('applies the clocking migration to an empty schema and preserves cancelled-session uniqueness', async () => {
    const runner = source.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await runner.query('CREATE SCHEMA clocking_migration_test');
      await runner.query('SET LOCAL search_path TO clocking_migration_test');
      const migration = new AddSessionClockings1797130000000();
      await migration.up(runner);
      await migration.up(runner);
      await runner.query(
        'INSERT INTO session_clockings(session_id,teacher_id,terminal_id,recorded_at,scheduled_minutes,credited_minutes,cancelled_at) VALUES($1,$2,$3,$4,120,0,$4)',
        [session.id, teacher.id, terminal.id, clock.now()],
      );
      await expect(
        runner.query(
          'INSERT INTO session_clockings(session_id,teacher_id,terminal_id,recorded_at,scheduled_minutes,credited_minutes) VALUES($1,$2,$3,$4,120,120)',
          [session.id, teacher.id, terminal.id, clock.now()],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23505' } });
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  });
});
