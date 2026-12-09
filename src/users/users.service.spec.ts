import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a user with normalized email', () => {
    const user = service.create({
      email: 'Alice.Martin@Example.com',
      firstName: ' Alice ',
      lastName: ' Martin ',
    });

    expect(user.id).toBeDefined();
    expect(user.email).toBe('alice.martin@example.com');
    expect(user.firstName).toBe('Alice');
    expect(user.lastName).toBe('Martin');
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('should throw ConflictException when email already exists', () => {
    service.create({
      email: 'alice@example.com',
      firstName: 'Alice',
      lastName: 'Martin',
    });

    expect(() =>
      service.create({
        email: 'ALICE@example.com',
        firstName: 'Other',
        lastName: 'User',
      }),
    ).toThrow(ConflictException);
  });

  it('should return all users and find one by id', () => {
    const created = service.create({
      email: 'bob@example.com',
      firstName: 'Bob',
      lastName: 'Dupont',
    });

    expect(service.findAll()).toHaveLength(1);
    expect(service.findOne(created.id)).toEqual(created);
  });

  it('should throw NotFoundException when user does not exist', () => {
    expect(() => service.findOne('unknown-id')).toThrow(NotFoundException);
  });

  it('should update an existing user', () => {
    const created = service.create({
      email: 'charlie@example.com',
      firstName: 'Charlie',
      lastName: 'Durand',
    });

    const updated = service.update(created.id, {
      firstName: 'Charles',
    });

    expect(updated.firstName).toBe('Charles');
    expect(updated.lastName).toBe('Durand');
    expect(updated.email).toBe('charlie@example.com');
  });

  it('should remove an existing user', () => {
    const created = service.create({
      email: 'diana@example.com',
      firstName: 'Diana',
      lastName: 'Prince',
    });

    const removed = service.remove(created.id);
    expect(removed).toEqual(created);
    expect(service.findAll()).toHaveLength(0);
  });
});
