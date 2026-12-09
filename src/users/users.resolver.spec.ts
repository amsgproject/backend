import { Test, TestingModule } from '@nestjs/testing';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateUserInput } from './dto/update-user.input';
import { User } from './entities/user.entity';
import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';

describe('UsersResolver', () => {
  let resolver: UsersResolver;
  let usersService: jest.Mocked<UsersService>;

  const sampleUser: User = {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'jane.doe@example.com',
    firstName: 'Jane',
    lastName: 'Doe',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(async () => {
    const mockUsersService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersResolver,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    }).compile();

    resolver = module.get<UsersResolver>(UsersResolver);
    usersService = module.get(UsersService);
  });

  it('should be defined', () => {
    expect(resolver).toBeDefined();
  });

  it('should delegate create, read, update, and remove operations to UsersService', async () => {
    const createInput: CreateUserInput = {
      email: 'jane.doe@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
    };
    const updateInput: UpdateUserInput = { lastName: 'Smith' };
    const updatedUser: User = { ...sampleUser, lastName: 'Smith' };

    usersService.create.mockResolvedValue(sampleUser);
    usersService.findAll.mockResolvedValue([sampleUser]);
    usersService.findOne.mockResolvedValue(sampleUser);
    usersService.update.mockResolvedValue(updatedUser);
    usersService.remove.mockResolvedValue(updatedUser);

    expect(await resolver.createUser(createInput)).toEqual(sampleUser);
    expect(await resolver.findAll()).toEqual([sampleUser]);
    expect(await resolver.findOne(sampleUser.id)).toEqual(sampleUser);
    expect(await resolver.updateUser(sampleUser.id, updateInput)).toEqual(
      updatedUser,
    );
    expect(await resolver.removeUser(sampleUser.id)).toEqual(updatedUser);
  });
});
