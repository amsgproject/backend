import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import {
  PostgreSqlContainer,
  StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';

const POSTGRES_IMAGE = 'postgres:17-alpine';

export class PostgresTestContainer {
  private readonly image: string;

  constructor(image: string = POSTGRES_IMAGE) {
    this.image = image;
  }

  async start(): Promise<RunningPostgresTestContainer> {
    const started = await new PostgreSqlContainer(this.image)
      .withDatabase('time_tracker_test')
      .withUsername('postgres')
      .withPassword('postgres')
      .start();
    return new RunningPostgresTestContainer(started);
  }
}

export class RunningPostgresTestContainer {
  constructor(private readonly container: StartedPostgreSqlContainer) {}

  typeOrmOptions(): TypeOrmModuleOptions {
    return {
      type: 'postgres',
      host: this.container.getHost(),
      port: this.container.getPort(),
      username: this.container.getUsername(),
      password: this.container.getPassword(),
      database: this.container.getDatabase(),
      autoLoadEntities: true,
      synchronize: true,
      logging: false,
    };
  }

  async stop(): Promise<void> {
    await this.container.stop();
  }
}
