import { DataSource } from 'typeorm';
import { AddSessionTeacher1797110000000 } from '../src/migrations/1797110000000-AddSessionTeacher';
import {
  PostgresTestContainer,
  RunningPostgresTestContainer,
} from './support/postgres-testcontainer';

describe('Migration affectation professeur (PostgreSQL)', () => {
  let postgres: RunningPostgresTestContainer;
  let source: DataSource;

  beforeAll(async () => {
    postgres = await new PostgresTestContainer().start();
    const options = postgres.typeOrmOptions();
    if (options.type !== 'postgres') throw new Error('PostgreSQL attendu');
    source = await new DataSource({
      type: 'postgres',
      host: options.host,
      port: options.port,
      username: options.username,
      password: options.password,
      database: options.database as string,
    }).initialize();
  });

  afterAll(async () => {
    await source?.destroy();
    await postgres?.stop();
  });

  it('crée le stockage absent puis conserve les séances existantes lors de la migration', async () => {
    const runner = source.createQueryRunner();
    const migration = new AddSessionTeacher1797110000000();
    try {
      await migration.up(runner);
      await runner.query(`INSERT INTO teaching_sessions (id, class_id, course_id, session_date, start_time, duration_minutes)
        VALUES ('00000000-0000-4000-8000-000000000001', 'class-1', 'course-1', '2026-09-14', '08:00', 120)`);
      await migration.down(runner);
      await migration.up(runner);
      const rows: { teacher_id: string; duration_minutes: number }[] =
        await runner.query(
          'SELECT teacher_id, duration_minutes FROM teaching_sessions',
        );
      expect(rows).toEqual([{ teacher_id: '', duration_minutes: 120 }]);
      const table = await runner.getTable('teaching_sessions');
      expect(table?.indices.map((index) => index.name)).toEqual(
        expect.arrayContaining([
          'IDX_teaching_sessions_class_date',
          'IDX_teaching_sessions_class_course',
          'IDX_teaching_sessions_teacher_date',
        ]),
      );
    } finally {
      await runner.release();
    }
  });
});
