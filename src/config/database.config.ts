import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { join } from 'node:path';

export const getDatabaseConfig = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  const isProduction = configService.get<string>('NODE_ENV') === 'production';
  const synchronize =
    !isProduction &&
    configService.get<string>('DB_SYNCHRONIZE', 'true') === 'true';

  return {
    type: 'postgres',
    host: configService.get<string>('DB_HOST', 'localhost'),
    port: Number(configService.get<string>('DB_PORT', '5432')),
    username: configService.get<string>('DB_USERNAME', 'postgres'),
    password: configService.get<string>('DB_PASSWORD', 'postgres'),
    database: configService.get<string>('DB_NAME', 'time_tracker'),
    autoLoadEntities: true,
    synchronize,
    // Sans synchronisation automatique (production), le schéma vient des migrations.
    migrations: [join(__dirname, '..', 'migrations', '*.{ts,js}')],
    migrationsRun: !synchronize,
    logging: configService.get<string>('DB_LOGGING', 'false') === 'true',
  };
};
