import { Injectable, Logger } from '@nestjs/common';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { EmailService } from '../commun/courriel/service-courriel';
import { HashingService } from '../commun/securite/service-hachage';
import { Clock } from '../commun/temps/horloge';
import { User } from '../utilisateurs/entities/utilisateur.entity';
import { UsersService } from '../utilisateurs/utilisateurs.service';
import { AuthenticationConfiguration } from './configuration-authentification';
import { verifyPassword } from './politique-mot-de-passe';
import { PasswordResetsRepository } from './reinitialisations.repository';

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly users: UsersService,
    private readonly tokens: PasswordResetsRepository,
    private readonly hashing: HashingService,
    private readonly email: EmailService,
    private readonly clock: Clock,
    private readonly configuration: AuthenticationConfiguration,
  ) {}

  /**
   * Ne dit jamais si le compte existe : mêmes réponse et même durée dans tous les cas.
   * Le courriel part après la réponse.
   */
  async request(email: string): Promise<void> {
    const user = await this.users.findActiveByEmail(email);
    if (!user) return;

    const now = this.clock.now();
    const anHour = new Date(now.getTime() - 3600_000);
    const recent = await this.tokens.countSince(user.id, anHour);
    if (recent >= this.configuration.resetsPerHour) {
      this.logger.warn(
        `[request] trop de demandes pour l'utilisateur ${user.id}, ignoree`,
      );
      return;
    }

    const rawToken = this.hashing.generateToken();
    await this.tokens.invalidateActiveOf(user.id, now);
    await this.tokens.create({
      userId: user.id,
      tokenHash: this.hashing.hash(rawToken),
      expiresAt: new Date(now.getTime() + this.configuration.resetDurationMs),
    });
    void this.sendLink(user, rawToken);
  }

  async reset(rawToken: string, newPassword: string): Promise<void> {
    const now = this.clock.now();
    const token = await this.tokens.findByHash(this.hashing.hash(rawToken));
    if (!token || token.usedAt || token.expiresAt <= now) {
      throw error('INVALID_RESET_TOKEN');
    }
    const user = await this.users.findActive(token.userId);
    if (!user) throw error('INVALID_RESET_TOKEN');

    // Politique avant consommation : un mot de passe refusé ne brûle pas le lien.
    verifyPassword(newPassword, user);
    if (!(await this.tokens.consume(token.id, now))) {
      throw error('INVALID_RESET_TOKEN');
    }

    await this.users.changePassword(user.id, newPassword);
    this.logger.log(
      `[reset] mot de passe de l'utilisateur ${user.id} reinitialise`,
    );
    void this.sendConfirmation(user);
  }

  private async sendLink(user: User, rawToken: string): Promise<void> {
    const minutes = this.configuration.resetDurationMs / 60_000;
    // Le jeton est dans le fragment : il n'est jamais envoyé au serveur web ni dans les en-têtes Referer.
    const link = `${this.configuration.urlApplication}/reinitialiser-mot-de-passe#jeton=${rawToken}`;
    await this.send(user, {
      subject: 'Réinitialisation de votre mot de passe',
      text:
        `Bonjour ${user.firstName},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien ` +
        `(valable ${minutes} minutes, utilisable une seule fois) :\n${link}\n\n` +
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
    });
  }

  private sendConfirmation(user: User): Promise<void> {
    return this.send(user, {
      subject: 'Votre mot de passe a été modifié',
      text:
        `Bonjour ${user.firstName},\n\nVotre mot de passe vient d'être réinitialisé et vos ` +
        "sessions ont été fermées.\nSi ce n'est pas vous, contactez immédiatement un administrateur.",
    });
  }

  private async send(
    user: User,
    content: { subject: string; text: string },
  ): Promise<void> {
    try {
      await this.email.send({
        recipient: user.email,
        ...content,
      });
    } catch (e) {
      this.logger.error(
        `[send] courriel non envoye a l'utilisateur ${user.id} : ${(e as Error).message}`,
      );
    }
  }
}
