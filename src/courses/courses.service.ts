import { Injectable } from '@nestjs/common';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { Course } from './entities/course.entity';
import { CoursesRepository } from './courses.repository';
import { CreateCourseInput } from './dto/create-course.input';
import { UpdateCourseInput } from './dto/update-course.input';

@Injectable()
export class CoursesService {
  constructor(private readonly courses: CoursesRepository) {}

  findAll(): Promise<Course[]> {
    return this.courses.findAll();
  }

  async findOne(id: number): Promise<Course> {
    const course = await this.courses.findById(id);
    if (!course) throw error('COURSE_NOT_FOUND');
    return course;
  }

  async create(input: CreateCourseInput): Promise<Course> {
    const course = this.courses.create({
      title: input.title,
      description: input.description,
      hourlyRate: input.hourlyRate,
    });
    return this.courses.save(course);
  }

  async update(id: number, input: UpdateCourseInput): Promise<Course> {
    const course = await this.findOne(id);
    if (input.title !== undefined) course.title = input.title;
    if (input.description !== undefined) course.description = input.description;
    if (input.hourlyRate !== undefined) course.hourlyRate = input.hourlyRate;
    return this.courses.save(course);
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.courses.softDelete(id);
  }
}
