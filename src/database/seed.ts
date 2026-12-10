import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { getDatabaseConfig } from '../config/database.config';
import { CoursesModule } from '../courses/courses.module';
import { CoursesSeeder } from '../courses/courses.seeder';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: getDatabaseConfig,
    }),
    CoursesModule,
  ],
})
class SeedModule {}

async function bootstrap(): Promise<void> {
  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(SeedModule);

  try {
    const coursesSeeder = app.get(CoursesSeeder);
    await coursesSeeder.seed();
  } finally {
    await app.close();
  }

  logger.log('Seeding terminé avec succès.');
}

bootstrap().catch((error: unknown) => {
  console.error('Erreur lors du seeding :', error);
  process.exit(1);
});
