import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Course } from './entities/course.entity';

@Injectable()
export class CoursesRepository {
  constructor(
    @InjectRepository(Course)
    private readonly repo: Repository<Course>,
  ) {}

  findAll(): Promise<Course[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (this.repo as any).find({ order: { title: 'ASC' } }) as Promise<Course[]>;
  }

  findById(id: number): Promise<Course | null> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (this.repo as any).findOneBy({ id }) as Promise<Course | null>;
  }

  findActiveByIds(ids: number[]): Promise<Course[]> {
    if (ids.length === 0) return Promise.resolve([]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (this.repo as any).findBy({ id: In(ids) }) as Promise<Course[]>;
  }

  save(course: Course): Promise<Course> {
    return this.repo.save(course);
  }

  create(data: Partial<Course>): Course {
    return this.repo.create(data);
  }

  async softDelete(id: number): Promise<void> {
    await this.repo.softDelete(id);
  }
}
