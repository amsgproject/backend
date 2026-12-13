import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Course } from './entities/course.entity';
import { CreateCourseInput } from './dto/create-course.input';
import { UpdateCourseInput } from './dto/update-course.input';

@Injectable()
export class CoursesService {
  constructor(@InjectRepository(Course) private readonly repository: Repository<Course>) {}

  create(createCourseDto: CreateCourseInput): Promise<Course> {
    return this.repository.save(this.repository.create(createCourseDto));
  }

  findAll(): Promise<Course[]> {
    return this.repository.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number): Promise<Course> {
    const course = await this.repository.findOneBy({ id });

    if (!course) {
      throw new NotFoundException('Cours introuvable');
    }

    return course;
  }

  async update(id: number, updateCourseDto: UpdateCourseInput): Promise<Course> {
    const course = await this.findOne(id);
    Object.assign(course, updateCourseDto);
    return this.repository.save(course);
  }

  async remove(id: number): Promise<boolean> {
    await this.findOne(id);
    await this.repository.delete(id);
    return true;
  }
}
