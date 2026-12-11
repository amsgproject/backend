import { UpdateMyProfileInput } from './dto/authentification.dto';
import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { EmailService } from '../commun/courriel/service-courriel';
import { HashingService } from '../commun/securite/service-hachage';
import { Clock } from '../commun/temps/horloge';
import { User } from '../utilisateurs/entities/utilisateur.entity';
import { UsersService } from '../utilisateurs/utilisateurs.service';
import { AuthenticationConfiguration } from './configuration-authentification';
import { TokensService } from './jetons.service';
import { verifyPassword } from './politique-mot-de-passe';
import { SessionsRepository } from './sessions.repository';

export interface CallContext {
  ip: string | null;
  userAgent: string | null;
}

export interface IssuedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  user: User;
}

const FAKE_PASSWORD = 'mot-de-passe-factice-pour-temps-constant';

@Injectable()
export class AuthenticationService {
  private readonly logger = new Logger(AuthenticationService.name);
  private fakeHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsRepository,
    private readonly tokens: TokensService,
    private readonly hashing: HashingService,
    private readonly email: EmailService,
    private readonly clock: Clock,
    private readonly configuration: AuthenticationConfiguration,
  ) {}

  /**
   * Même erreur pour compte inconnu, mauvais mot de passe, compte désactivé ou verrouillé,
   * et un hachage est toujours calculé : la réponse ne dit pas si le compte existe.
   */
  async login(
    email: string,
    password: string,
    context: CallContext,
  ): Promise<IssuedSession> {
    const user = await this.users.findForLogin(email);
    const now = this.clock.now();

    const validPassword = await this.hashing.verify(
      password,
      user?.passwordHash ?? (await this.getFakeHash()),
    );
    const locked = !!user?.lockedUntil && user.lockedUntil > now;

    if (!user || locked || !validPassword || !user.active) {
      if (user && !locked && !validPassword) {
        await this.recordFailure(user, now);
      }
      this.logger.warn(
        `[login] echec${user ? ` pour l'utilisateur ${user.id}` : ''}`,
      );
      throw error('INVALID_CREDENTIALS');
    }

    await this.users.recordSuccessfulLogin(user.id);
    if (user.passwordHash && this.hashing.mustBeRehashed(user.passwordHash)) {
      await this.users.replacePasswordHash(
        user.id,
        await this.hashing.hashPassword(password),
      );
    }

    this.logger.log(`[login] utilisateur ${user.id} connecte`);
    return this.openSession(user, randomUUID(), context);
  }

  /** Rotation : chaque jeton ne sert qu'une fois. Un jeton déjà utilisé révoque toute la connexion. */
  async refresh(
    rawToken: string | undefined,
    context: CallContext,
  ): Promise<IssuedSession> {
    if (!rawToken) throw error('INVALID_SESSION');
    const now = this.clock.now();
    const session = await this.sessions.findByHash(this.hashing.hash(rawToken));
    if (!session || session.revokedAt || session.expiresAt <= now) {
      throw error('INVALID_SESSION');
    }

    const consumed =
      !session.usedAt && (await this.sessions.markUsed(session.id, now));
    if (!consumed) {
      await this.sessions.revokeFamily(session.family, now);
      this.logger.warn(
        `[refresh] jeton reutilise : connexion de l'utilisateur ${session.userId} revoquee`,
      );
      throw error('INVALID_SESSION');
    }

    const user = await this.users.findActive(session.userId);
    const cutoffAt = user?.sessionsValidSince;
    if (!user || (cutoffAt && session.createdAt < cutoffAt)) {
      await this.sessions.revokeFamily(session.family, now);
      throw error('INVALID_SESSION');
    }
    return this.openSession(user, session.family, context);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const session = await this.sessions.findByHash(this.hashing.hash(rawToken));
    if (!session) return;
    await this.sessions.revokeFamily(session.family, this.clock.now());
    this.logger.log(`[logout] utilisateur ${session.userId} deconnecte`);
  }

  /** Coupe toutes les anciennes sessions puis en ouvre une nouvelle : l'utilisateur reste connecté ici. */
  async changePassword(
    userId: string,
    oldPassword: string | null | undefined,
    newPassword: string,
    context: CallContext,
  ): Promise<IssuedSession> {
    const existing = await this.users.findForLoginById(userId);
    if (!existing?.active || !existing.passwordHash) {
      throw error('NOT_AUTHENTICATED');
    }
    // Premier changement : le mot de passe temporaire vient d'être saisi à la connexion.
    if (!existing.mustChangePassword) {
      if (
        !oldPassword ||
        !(await this.hashing.verify(oldPassword, existing.passwordHash))
      ) {
        throw error('OLD_PASSWORD_INCORRECT');
      }
    }
    verifyPassword(newPassword, existing);
    if (await this.hashing.verify(newPassword, existing.passwordHash)) {
      throw error('WEAK_PASSWORD', {
        detail: "Le nouveau mot de passe doit différer de l'ancien",
      });
    }

    await this.users.changePassword(userId, newPassword);
    await this.notifyChange(existing);
    const user = await this.users.find(userId);
    return this.openSession(user, randomUUID(), context);
  }

  /** Prénom, nom, e-mail du compte connecté ; changer d'e-mail exige le mot de passe actuel. */
  async updateMyProfile(
    userId: string,
    input: UpdateMyProfileInput,
  ): Promise<User> {
    const existing = await this.users.findForLoginById(userId);
    if (!existing?.active || !existing.passwordHash) {
      throw error('NOT_AUTHENTICATED');
    }
    const { currentPassword, ...fields } = input;
    const changeEmail =
      fields.email !== undefined && fields.email !== existing.email;
    if (
      changeEmail &&
      (!currentPassword ||
        !(await this.hashing.verify(currentPassword, existing.passwordHash)))
    ) {
      throw error('OLD_PASSWORD_INCORRECT');
    }

    const updated = await this.users.update(userId, fields, userId);
    if (changeEmail) await this.notifyEmailChange(existing, updated.email);
    return updated;
  }

  private async notifyEmailChange(
    old: User,
    newAddress: string,
  ): Promise<void> {
    try {
      await this.email.send({
        recipient: old.email,
        subject: 'Votre adresse e-mail a été modifiée',
        text:
          `Bonjour ${old.firstName},\n\nL'adresse e-mail de votre compte est maintenant ${newAddress}.\n` +
          "Si ce n'est pas vous, contactez immédiatement un administrateur.",
      });
    } catch (e) {
      this.logger.error(
        `[notifyEmailChange] courriel non envoye a l'utilisateur ${old.id} : ${(e as Error).message}`,
      );
    }
  }

  private async openSession(
    user: User,
    family: string,
    context: CallContext,
  ): Promise<IssuedSession> {
    const refreshToken = this.hashing.generateToken();
    await this.sessions.create({
      userId: user.id,
      family,
      tokenHash: this.hashing.hash(refreshToken),
      expiresAt: new Date(
        this.clock.now().getTime() + this.configuration.refreshDurationMs,
      ),
      userAgent: context.userAgent?.slice(0, 255) ?? null,
      ip: context.ip,
    });
    return {
      accessToken: await this.tokens.signAccess(user.id),
      expiresIn: this.configuration.accessDurationSeconds,
      refreshToken,
      user,
    };
  }

  private async recordFailure(user: User, now: Date): Promise<void> {
    const failures = await this.users.recordLoginFailure(user.id);
    if (failures >= this.configuration.failuresBeforeLockout) {
      await this.users.lockLogin(
        user.id,
        new Date(now.getTime() + this.configuration.lockoutDurationMs),
      );
      this.logger.warn(`[recordFailure] utilisateur ${user.id} verrouille`);
    }
  }

  private getFakeHash(): Promise<string> {
    this.fakeHash ??= this.hashing.hashPassword(FAKE_PASSWORD);
    return this.fakeHash;
  }

  private async notifyChange(user: User): Promise<void> {
    try {
      await this.email.send({
        recipient: user.email,
        subject: 'Votre mot de passe a été modifié',
        text:
          `Bonjour ${user.firstName},\n\nVotre mot de passe vient d'être modifié ` +
          "et vos autres sessions ont été fermées.\nSi ce n'est pas vous, " +
          'contactez immédiatement un administrateur.',
      });
    } catch (e) {
      this.logger.error(
        `[notifyChange] courriel non envoye a l'utilisateur ${user.id} : ${(e as Error).message}`,
      );
    }
  }
}
