import { Injectable, NotFoundException } from '@nestjs/common';
import { Course } from './entities/course.entity';
import { CreateCourseInput } from './dto/create-course.input';
import { UpdateCourseInput } from './dto/update-course.input';

@Injectable()
export class CoursesService {
  private courses: Course[] = [];
  private nextId = 1;
    create(createCourseDto: CreateCourseInput) {
    const course: Course = {
      id: this.nextId++,
      ...createCourseDto,
    };

    this.courses.push(course);
    return course;
  }

  findAll() {
    return this.courses;
  }

  findOne(id: number) {
    const course = this.courses.find(course => course.id === id);

    if (!course) {
      throw new NotFoundException('Cours introuvable');
    }

    return course;
  }

  update(id: number, updateCourseDto: UpdateCourseInput) {
    const course = this.findOne(id);
    Object.assign(course, updateCourseDto);
    return course;
  }

  remove(id: number) {
    const course = this.findOne(id);
    this.courses = this.courses.filter(course => course.id !== id);
    return { message: 'Cours supprimé avec succès' };
  }
}
