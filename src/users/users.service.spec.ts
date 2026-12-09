import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

type MockRepository = {
  findOneBy: jest.Mock;
  create: jest.Mock;
  save: jest.Mock;
  find: jest.Mock;
  remove: jest.Mock;
};

describe('UsersService', () => {
  let service: UsersService;
  let repository: MockRepository;

  const baseUser: User = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'alice.martin@example.com',
    firstName: 'Alice',
    lastName: 'Martin',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(async () => {
    repository = {
      findOneBy: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: repository,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a user with normalized email and trimmed names', async () => {
    repository.findOneBy.mockResolvedValue(null);
    repository.create.mockReturnValue(baseUser);
    repository.save.mockResolvedValue(baseUser);

    const user = await service.create({
      email: 'Alice.Martin@Example.com',
      firstName: ' Alice ',
      lastName: ' Martin ',
    });

    expect(repository.findOneBy).toHaveBeenCalledWith({
      email: 'alice.martin@example.com',
    });
    expect(repository.create).toHaveBeenCalledWith({
      email: 'alice.martin@example.com',
      firstName: 'Alice',
      lastName: 'Martin',
    });
    expect(user).toEqual(baseUser);
  });

  it('should throw ConflictException when email already exists', async () => {
    repository.findOneBy.mockResolvedValue(baseUser);

    await expect(
      service.create({
        email: 'ALICE.MARTIN@example.com',
        firstName: 'Other',
        lastName: 'User',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should return all users ordered by creation date descending', async () => {
    repository.find.mockResolvedValue([baseUser]);

    const users = await service.findAll();

    expect(repository.find).toHaveBeenCalledWith({
      order: { createdAt: 'DESC' },
    });
    expect(users).toEqual([baseUser]);
  });

  it('should find one user by id', async () => {
    repository.findOneBy.mockResolvedValue(baseUser);

    const user = await service.findOne(baseUser.id);
    expect(user).toEqual(baseUser);
  });

  it('should throw NotFoundException when user does not exist', async () => {
    repository.findOneBy.mockResolvedValue(null);

    await expect(service.findOne('unknown-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should update an existing user', async () => {
    const existing = { ...baseUser };
    const saved = { ...baseUser, firstName: 'Alicia' };

    repository.findOneBy.mockResolvedValue(existing);
    repository.save.mockResolvedValue(saved);

    const updated = await service.update(baseUser.id, {
      firstName: ' Alicia ',
    });

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: 'Alicia' }),
    );
    expect(updated.firstName).toBe('Alicia');
  });

  it('should remove an existing user and return its copy with id', async () => {
    const existing = { ...baseUser };
    repository.findOneBy.mockResolvedValue(existing);
    repository.remove.mockImplementation((entity: Partial<User>) => {
      delete entity.id;
      return Promise.resolve(entity);
    });

    const removed = await service.remove(baseUser.id);

    expect(repository.remove).toHaveBeenCalledWith(existing);
    expect(removed).toEqual(baseUser);
  });
});
