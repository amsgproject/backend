import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from './entities/course.entity';
import { CoursesRepository } from './courses.repository';
import { CoursesService } from './courses.service';
import { CoursesResolver } from './courses.resolver';
import { CoursesSeeder } from './courses.seeder';

@Module({
  imports: [TypeOrmModule.forFeature([Course])],
  providers: [CoursesRepository, CoursesService, CoursesResolver, CoursesSeeder],
  exports: [CoursesService, CoursesRepository, CoursesSeeder],
})
export class CoursesModule {}
