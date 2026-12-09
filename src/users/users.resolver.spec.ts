import { Test, TestingModule } from '@nestjs/testing';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateUserInput } from './dto/update-user.input';
import { UsersResolver } from './users.resolver';
import { UsersService } from './users.service';

describe('UsersResolver', () => {
  let resolver: UsersResolver;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersResolver, UsersService],
    }).compile();

    resolver = module.get<UsersResolver>(UsersResolver);
  });

  it('should be defined', () => {
    expect(resolver).toBeDefined();
  });

  it('should create, read, update, and remove a user', () => {
    const createInput: CreateUserInput = {
      email: 'jane.doe@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
    };

    const created = resolver.createUser(createInput);
    expect(created.email).toBe('jane.doe@example.com');

    expect(resolver.findAll()).toHaveLength(1);
    expect(resolver.findOne(created.id)).toEqual(created);

    const updateInput: UpdateUserInput = { lastName: 'Smith' };
    const updated = resolver.updateUser(created.id, updateInput);
    expect(updated.lastName).toBe('Smith');

    const removed = resolver.removeUser(created.id);
    expect(removed.id).toBe(created.id);
    expect(resolver.findAll()).toHaveLength(0);
  });
});
