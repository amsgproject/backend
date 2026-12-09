import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { User } from './../src/users/entities/user.entity';
import { UsersResolver } from './../src/users/users.resolver';
import { UsersService } from './../src/users/users.service';

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: string;
  updatedAt: string;
}

const createInMemoryUserRepository = () => {
  const store: User[] = [];

  return {
    findOneBy: (where: Partial<User>) => {
      const found = store.find((user) =>
        Object.entries(where).every(
          ([key, value]) => user[key as keyof User] === value,
        ),
      );
      return Promise.resolve(found ?? null);
    },
    create: (partial: Partial<User>) => {
      const now = new Date();
      return {
        id: randomUUID(),
        email: partial.email ?? '',
        firstName: partial.firstName ?? '',
        lastName: partial.lastName ?? '',
        createdAt: now,
        updatedAt: now,
      } satisfies User;
    },
    save: (user: User) => {
      const index = store.findIndex((item) => item.id === user.id);
      if (index === -1) {
        store.push(user);
      } else {
        user.updatedAt = new Date();
        store[index] = user;
      }
      return Promise.resolve(user);
    },
    find: () => Promise.resolve([...store]),
    remove: (user: User) => {
      const index = store.findIndex((item) => item.id === user.id);
      if (index !== -1) {
        store.splice(index, 1);
      }
      return Promise.resolve(user);
    },
  };
};

describe('Users GraphQL (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          sortSchema: true,
          playground: false,
        }),
      ],
      providers: [
        UsersResolver,
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: createInMemoryUserRepository(),
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should create, query, update, and remove a user via GraphQL', async () => {
    const createMutation = `
      mutation CreateUser($input: CreateUserInput!) {
        createUser(createUserInput: $input) {
          id
          email
          firstName
          lastName
          createdAt
          updatedAt
        }
      }
    `;

    const createRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: createMutation,
        variables: {
          input: {
            email: 'ada.lovelace@example.com',
            firstName: 'Ada',
            lastName: 'Lovelace',
          },
        },
      })
      .expect(200);

    const createBody = createRes.body as GraphQLResponse<{
      createUser: UserDto;
    }>;
    expect(createBody.errors).toBeUndefined();
    const createdUser = createBody.data?.createUser;
    expect(createdUser).toBeDefined();
    expect(createdUser?.email).toBe('ada.lovelace@example.com');
    expect(createdUser?.firstName).toBe('Ada');

    const listQuery = `
      query {
        users {
          id
          email
          firstName
          lastName
        }
      }
    `;

    const listRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({ query: listQuery })
      .expect(200);

    const listBody = listRes.body as GraphQLResponse<{ users: UserDto[] }>;
    expect(listBody.data?.users).toHaveLength(1);

    const updateMutation = `
      mutation UpdateUser($id: ID!, $input: UpdateUserInput!) {
        updateUser(id: $id, updateUserInput: $input) {
          id
          firstName
          lastName
        }
      }
    `;

    const updateRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: updateMutation,
        variables: {
          id: createdUser?.id,
          input: {
            lastName: 'Byron',
          },
        },
      })
      .expect(200);

    const updateBody = updateRes.body as GraphQLResponse<{
      updateUser: UserDto;
    }>;
    expect(updateBody.data?.updateUser.lastName).toBe('Byron');

    const removeMutation = `
      mutation RemoveUser($id: ID!) {
        removeUser(id: $id) {
          id
        }
      }
    `;

    const removeRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: removeMutation,
        variables: { id: createdUser?.id },
      })
      .expect(200);

    const removeBody = removeRes.body as GraphQLResponse<{
      removeUser: { id: string };
    }>;
    expect(removeBody.data?.removeUser.id).toBe(createdUser?.id);
  });

  it('should reject invalid CreateUserInput via ValidationPipe', async () => {
    const createMutation = `
      mutation CreateUser($input: CreateUserInput!) {
        createUser(createUserInput: $input) {
          id
        }
      }
    `;

    const res = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: createMutation,
        variables: {
          input: {
            email: 'not-an-email',
            firstName: 'A',
            lastName: '',
          },
        },
      })
      .expect(200);

    const body = res.body as GraphQLResponse<{ createUser: UserDto }>;
    expect(body.errors).toBeDefined();
    expect(body.errors?.length).toBeGreaterThan(0);
  });
});
