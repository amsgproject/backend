import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateUserInput } from './dto/update-user.input';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  // Stockage en mémoire à titre d'exemple (à remplacer par un ORM tel que Prisma ou TypeORM)
  private readonly users: User[] = [];

  create(createUserInput: CreateUserInput): User {
    const normalizedEmail = createUserInput.email.toLowerCase();
    const existingUser = this.users.find(
      (user) => user.email.toLowerCase() === normalizedEmail,
    );

    if (existingUser) {
      throw new ConflictException(
        `Un utilisateur avec l'adresse e-mail "${createUserInput.email}" existe déjà`,
      );
    }

    const now = new Date();
    const user: User = {
      id: randomUUID(),
      email: normalizedEmail,
      firstName: createUserInput.firstName.trim(),
      lastName: createUserInput.lastName.trim(),
      createdAt: now,
      updatedAt: now,
    };

    this.users.push(user);
    return user;
  }

  findAll(): User[] {
    return this.users;
  }

  findOne(id: string): User {
    const user = this.users.find((item) => item.id === id);
    if (!user) {
      throw new NotFoundException(`Utilisateur avec l'id "${id}" introuvable`);
    }
    return user;
  }

  update(id: string, updateUserInput: UpdateUserInput): User {
    const user = this.findOne(id);

    if (updateUserInput.email !== undefined) {
      const normalizedEmail = updateUserInput.email.toLowerCase();
      const emailTaken = this.users.some(
        (item) =>
          item.id !== id && item.email.toLowerCase() === normalizedEmail,
      );

      if (emailTaken) {
        throw new ConflictException(
          `Un utilisateur avec l'adresse e-mail "${updateUserInput.email}" existe déjà`,
        );
      }

      user.email = normalizedEmail;
    }

    if (updateUserInput.firstName !== undefined) {
      user.firstName = updateUserInput.firstName.trim();
    }

    if (updateUserInput.lastName !== undefined) {
      user.lastName = updateUserInput.lastName.trim();
    }

    user.updatedAt = new Date();
    return user;
  }

  remove(id: string): User {
    const index = this.users.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new NotFoundException(`Utilisateur avec l'id "${id}" introuvable`);
    }

    const [removedUser] = this.users.splice(index, 1);
    return removedUser;
  }
}
