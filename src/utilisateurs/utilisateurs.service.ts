import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { TransactionManager } from '../commun/base-de-donnees/gestionnaire-transaction';
import { Role } from '../commun/auth/role.enum';
import { error } from '../commun/erreurs/catalogue-erreurs';
import {
  violatedConstraint,
  isUniquenessViolation,
} from '../commun/erreurs/erreurs';
import { EmailService } from '../commun/courriel/service-courriel';
import { HashingService } from '../commun/securite/service-hachage';
import { TeachersRepository } from '../professeurs/professeurs.repository';
import {
  CreateUserInput,
  TeacherProfileInput,
} from './dto/creer-utilisateur.input';
import { UserFilterInput } from './dto/filtre-utilisateurs.input';
import { UpdateUserInput } from './dto/modifier-utilisateur.input';
import {
  UsersPage,
  CredentialsDeliveryResult,
} from './dto/resultats-utilisateurs.type';
import { User } from './entities/utilisateur.entity';
import { UsersRepository } from './utilisateurs.repository';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly teachers: TeachersRepository,
    private readonly hashing: HashingService,
    private readonly email: EmailService,
    private readonly transaction: TransactionManager,
  ) {}

  /** Un gestionnaire ne crée que des comptes de professeurs. */
  async createFor(
    actorRole: Role,
    input: CreateUserInput,
  ): Promise<CredentialsDeliveryResult> {
    if (actorRole !== Role.ADMIN && input.role !== Role.TEACHER) {
      throw error('FORBIDDEN');
    }
    return this.create(input);
  }

  /** Un gestionnaire ne modifie que des professeurs et ne change aucun rôle. */
  async updateFor(
    actorRole: Role,
    id: string,
    input: UpdateUserInput,
    actorId: string,
  ): Promise<User> {
    if (actorRole !== Role.ADMIN) {
      await this.findFor(actorRole, id);
      if (input.role !== undefined && input.role !== Role.TEACHER) {
        throw error('FORBIDDEN');
      }
    }
    return this.update(id, input, actorId);
  }

  async create(input: CreateUserInput): Promise<CredentialsDeliveryResult> {
    if (input.teacher && input.role !== Role.TEACHER) {
      throw error('TEACHER_PROFILE_FORBIDDEN');
    }
    await this.verifyEmailAvailable(input.email);
    await this.verifyPhoneAvailable(input.teacher?.phone);

    const temporaryPassword = this.hashing.generateTemporaryPassword();
    const passwordHash = await this.hashing.hashPassword(temporaryPassword);

    const user = await this.executeTranslatingUniqueness(
      input.email,
      input.teacher?.phone,
      () =>
        this.transaction.execute(async (manager) => {
          const created = await this.users.create(
            {
              email: input.email,
              firstName: input.firstName,
              lastName: input.lastName,
              role: input.role,
              passwordHash,
            },
            manager,
          );
          if (input.role === Role.TEACHER) {
            await this.teachers.create(
              { userId: created.id, ...input.teacher },
              manager,
            );
          }
          return created;
        }),
    );

    this.logger.log(
      `[create] utilisateur ${user.id} cree avec le role ${user.role}`,
    );
    const emailSent = await this.sendCredentials(
      user,
      temporaryPassword,
      'Votre compte a été créé',
    );
    return { user, emailSent };
  }

  async list(filter: UserFilterInput): Promise<UsersPage> {
    return this.users.list(filter);
  }

  /** L'administrateur voit tous les comptes ; les autres rôles autorisés seulement les professeurs. */
  listFor(role: Role, filter: UserFilterInput): Promise<UsersPage> {
    if (role !== Role.ADMIN) filter.role = Role.TEACHER;
    return this.list(filter);
  }

  async findFor(role: Role, id: string): Promise<User> {
    const user = await this.find(id);
    if (role !== Role.ADMIN && user.role !== Role.TEACHER) {
      throw this.userNotFound();
    }
    return user;
  }

  async find(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw this.userNotFound();
    return user;
  }

  /** Réservé à l'authentification : seul chemin qui charge le mot de passe haché. */
  findForLogin(email: string): Promise<User | null> {
    return this.users.findByEmailWithPassword(email.trim().toLowerCase());
  }

  findForLoginById(id: string): Promise<User | null> {
    return this.users.findByIdWithPassword(id);
  }

  /** Compte actif correspondant à cette adresse (mot de passe oublié). */
  async findActiveByEmail(email: string): Promise<User | null> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    return user?.active ? user : null;
  }

  /** Compte utilisable pour une session : existant (non supprimé) et actif. */
  async findActive(id: string): Promise<User | null> {
    const user = await this.users.findById(id);
    return user?.active ? user : null;
  }

  recordLoginFailure(id: string): Promise<number> {
    return this.users.incrementLoginFailures(id);
  }

  lockLogin(id: string, until: Date): Promise<void> {
    return this.users.lock(id, until);
  }

  recordSuccessfulLogin(id: string): Promise<void> {
    return this.users.resetLoginFailures(id);
  }

  replacePasswordHash(id: string, passwordHash: string): Promise<void> {
    return this.users.replacePasswordHash(id, passwordHash);
  }

  countActiveAdmins(): Promise<number> {
    return this.users.countActiveAdmins();
  }

  async update(
    id: string,
    input: UpdateUserInput,
    actorId: string,
  ): Promise<User> {
    const { teacher, ...fields } = input;
    const user = await this.executeTranslatingUniqueness(
      input.email,
      teacher?.phone,
      () =>
        this.transaction.execute(async (manager) => {
          const existing = await this.findInTransaction(id, manager);

          if (input.email !== undefined && input.email !== existing.email) {
            await this.verifyEmailAvailable(input.email, id, manager);
          }
          if (input.role !== undefined && input.role !== existing.role) {
            if (existing.role === Role.ADMIN) {
              await this.verifyAdminRemovalPossible(existing, actorId, manager);
            }
            if (input.role === Role.TEACHER) {
              await this.ensureTeacherProfile(existing.id, manager);
            }
          }

          if (teacher) {
            if ((fields.role ?? existing.role) !== Role.TEACHER) {
              throw error('TEACHER_PROFILE_FORBIDDEN');
            }
            await this.updateProfile(existing.id, teacher, manager);
          }

          Object.assign(existing, this.definedFields(fields));
          return this.users.sauvegarder(existing, manager);
        }),
    );

    this.logger.log(`[update] utilisateur ${id} modifie par ${actorId}`);
    return user;
  }

  async changeActivation(
    id: string,
    active: boolean,
    actorId: string,
  ): Promise<User> {
    const user = await this.transaction.execute(async (manager) => {
      const existing = await this.findInTransaction(id, manager);
      if (!active)
        await this.verifyAdminRemovalPossible(existing, actorId, manager);

      existing.active = active;
      if (!active) await this.users.invalidateSessions(id, manager);
      return this.users.sauvegarder(existing, manager);
    });

    this.logger.log(
      `[changeActivation] utilisateur ${id} ${active ? 'reactive' : 'desactive'} par ${actorId}`,
    );
    return user;
  }

  async delete(id: string, actorId: string): Promise<User> {
    const user = await this.transaction.execute(async (manager) => {
      const existing = await this.findInTransaction(id, manager);
      await this.verifyAdminRemovalPossible(existing, actorId, manager);

      existing.active = false;
      await this.users.sauvegarder(existing, manager);
      await this.users.invalidateSessions(id, manager);
      await this.teachers.softDeleteByUserId(id, manager);
      await this.users.softDelete(existing, manager);
      return existing;
    });

    this.logger.log(
      `[delete] utilisateur ${id} supprime logiquement par ${actorId}`,
    );
    return user;
  }

  async resetPassword(id: string): Promise<CredentialsDeliveryResult> {
    const user = await this.find(id);
    const temporaryPassword = this.hashing.generateTemporaryPassword();
    const passwordHash = await this.hashing.hashPassword(temporaryPassword);

    await this.users.updatePassword(id, passwordHash, true);

    this.logger.log(
      `[resetPassword] mot de passe de l'utilisateur ${id} reinitialise`,
    );
    const emailSent = await this.sendCredentials(
      user,
      temporaryPassword,
      'Votre mot de passe a été réinitialisé',
    );
    return { user, emailSent };
  }

  /** Appelé par l'authentification quand l'utilisateur choisit son mot de passe. */
  async changePassword(id: string, newPassword: string): Promise<void> {
    const passwordHash = await this.hashing.hashPassword(newPassword);
    await this.users.updatePassword(id, passwordHash, false);
    this.logger.log(
      `[changePassword] mot de passe de l'utilisateur ${id} change`,
    );
  }

  private async sendCredentials(
    user: User,
    temporaryPassword: string,
    subject: string,
  ): Promise<boolean> {
    const link = process.env.APP_URL
      ? `\nConnexion : ${process.env.APP_URL}\n`
      : '';
    try {
      await this.email.send({
        recipient: user.email,
        subject,
        text:
          `Bonjour ${user.firstName},\n\n${subject}.\n` +
          `Adresse e-mail : ${user.email}\n` +
          `Mot de passe temporaire : ${temporaryPassword}\n${link}\n` +
          'Vous devrez le changer à votre première connexion.',
      });
      return true;
    } catch (error) {
      this.logger.error(
        `[sendCredentials] courriel non envoye pour l'utilisateur ${user.id} : ${(error as Error).message}`,
      );
      return false;
    }
  }

  private async findInTransaction(
    id: string,
    manager: EntityManager,
  ): Promise<User> {
    const user = await this.users.findById(id, manager);
    if (!user) throw this.userNotFound();
    return user;
  }

  private async verifyEmailAvailable(
    email: string,
    excludeId?: string,
    manager?: EntityManager,
  ): Promise<void> {
    const existing = await this.users.findByEmail(email, manager);
    if (existing && existing.id !== excludeId) throw this.emailAlreadyUsed();
  }

  /** Interdit d'agir sur soi-même et de retirer le dernier administrateur actif. */
  private async verifyAdminRemovalPossible(
    user: User,
    actorId: string,
    manager: EntityManager,
  ): Promise<void> {
    if (user.id === actorId) {
      throw error('ACTION_ON_SELF_FORBIDDEN');
    }
    if (user.role !== Role.ADMIN || !user.active) return;

    const activeAdmins = await this.users.lockActiveAdmins(manager);
    if (activeAdmins.length <= 1) {
      throw error('LAST_ADMIN');
    }
  }

  private async ensureTeacherProfile(userId: string, manager: EntityManager) {
    const profile = await this.teachers.findByUserId(userId, manager);
    if (!profile) await this.teachers.create({ userId }, manager);
  }

  /** Deux créations simultanées passent le contrôle : l'index unique tranche, on traduit son erreur. */
  private async executeTranslatingUniqueness<T>(
    email: string | undefined,
    phone: string | undefined,
    operation: () => Promise<T>,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (isUniquenessViolation(error)) {
        if (phone && violatedConstraint(error)?.includes('phone'))
          throw this.phoneAlreadyUsed();
        if (email) throw this.emailAlreadyUsed();
      }
      throw error;
    }
  }

  private async updateProfile(
    userId: string,
    entry: TeacherProfileInput,
    manager: EntityManager,
  ): Promise<void> {
    const profile =
      (await this.teachers.findByUserId(userId, manager)) ??
      (await this.teachers.create({ userId }, manager));

    if (entry.phone !== undefined && entry.phone !== profile.phone) {
      const other = await this.teachers.findByPhone(entry.phone, manager);
      if (other && other.id !== profile.id) {
        throw this.phoneAlreadyUsed();
      }
      profile.phone = entry.phone;
    }
    await this.teachers.sauvegarder(profile, manager);
  }

  private definedFields(
    input: Omit<UpdateUserInput, 'teacher'>,
  ): Partial<User> {
    return Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined),
    );
  }

  private userNotFound() {
    return error('USER_NOT_FOUND');
  }

  private async verifyPhoneAvailable(phone?: string): Promise<void> {
    if (!phone) return;
    const existing = await this.teachers.findByPhone(phone);
    if (existing) throw this.phoneAlreadyUsed();
  }

  private phoneAlreadyUsed() {
    return error('PHONE_ALREADY_USED');
  }

  private emailAlreadyUsed() {
    return error('EMAIL_ALREADY_USED');
  }
}
