import { Module } from '@nestjs/common';
import { CoursesService } from './courses.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from './entities/course.entity';
import { CoursesResolver } from './courses.resolver';
import { CoursesSeeder } from './courses.seeder';

@Module({
  imports: [TypeOrmModule.forFeature([Course])],
  providers: [CoursesService, CoursesResolver, CoursesSeeder],
  exports: [CoursesService, CoursesSeeder],
})
export class CoursesModule {}
