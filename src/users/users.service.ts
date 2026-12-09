import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateUserInput } from './dto/update-user.input';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async create(createUserInput: CreateUserInput): Promise<User> {
    const normalizedEmail = createUserInput.email.toLowerCase();
    const existingUser = await this.usersRepository.findOneBy({
      email: normalizedEmail,
    });

    if (existingUser) {
      throw new ConflictException(
        `Un utilisateur avec l'adresse e-mail "${createUserInput.email}" existe déjà`,
      );
    }

    const user = this.usersRepository.create({
      email: normalizedEmail,
      firstName: createUserInput.firstName.trim(),
      lastName: createUserInput.lastName.trim(),
    });

    return this.usersRepository.save(user);
  }

  findAll(): Promise<User[]> {
    return this.usersRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.usersRepository.findOneBy({ id });
    if (!user) {
      throw new NotFoundException(`Utilisateur avec l'id "${id}" introuvable`);
    }
    return user;
  }

  async update(id: string, updateUserInput: UpdateUserInput): Promise<User> {
    const user = await this.findOne(id);

    if (updateUserInput.email !== undefined) {
      const normalizedEmail = updateUserInput.email.toLowerCase();
      const existingUser = await this.usersRepository.findOneBy({
        email: normalizedEmail,
      });

      if (existingUser && existingUser.id !== id) {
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

    return this.usersRepository.save(user);
  }

  async remove(id: string): Promise<User> {
    const user = await this.findOne(id);
    const removedUser = { ...user };
    await this.usersRepository.remove(user);
    return removedUser;
  }
}
