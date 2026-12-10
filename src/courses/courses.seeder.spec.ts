import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CoursesSeeder, DEFAULT_COURSES } from './courses.seeder';
import { Course } from './entities/course.entity';

type MockCourseRepository = {
  find: jest.Mock;
  create: jest.Mock;
  save: jest.Mock;
  count: jest.Mock;
};

describe('CoursesSeeder', () => {
  let seeder: CoursesSeeder;
  let repository: MockCourseRepository;

  beforeEach(async () => {
    repository = {
      find: jest.fn(),
      create: jest.fn((items: Array<Pick<Course, 'title' | 'description'>>) =>
        items.map((item, index) => ({ id: index + 1, ...item })),
      ),
      save: jest.fn((entities: Course[]) => Promise.resolve(entities)),
      count: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesSeeder,
        {
          provide: getRepositoryToken(Course),
          useValue: repository,
        },
      ],
    }).compile();

    seeder = module.get<CoursesSeeder>(CoursesSeeder);
  });

  it('should insert all 5 default courses when database is empty', async () => {
    repository.find.mockResolvedValue([]);
    repository.count.mockResolvedValue(DEFAULT_COURSES.length);

    const result = await seeder.seed();

    expect(DEFAULT_COURSES).toHaveLength(5);
    expect(repository.create).toHaveBeenCalledWith(DEFAULT_COURSES);
    expect(repository.save).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ created: 5, skipped: 0, total: 5 });
  });

  it('should be idempotent and skip courses that already exist', async () => {
    repository.find.mockResolvedValue(
      DEFAULT_COURSES.slice(0, 2).map((course) => ({ title: course.title })),
    );
    repository.count.mockResolvedValue(DEFAULT_COURSES.length);

    const result = await seeder.seed();

    expect(repository.create).toHaveBeenCalledWith(DEFAULT_COURSES.slice(2));
    expect(repository.save).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ created: 3, skipped: 2, total: 5 });
  });

  it('should not save anything if all 5 courses already exist', async () => {
    repository.find.mockResolvedValue(
      DEFAULT_COURSES.map((course) => ({ title: course.title })),
    );
    repository.count.mockResolvedValue(DEFAULT_COURSES.length);

    const result = await seeder.seed();

    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
    expect(result).toEqual({ created: 0, skipped: 5, total: 5 });
  });
});
