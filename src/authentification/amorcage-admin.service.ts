import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Role } from '../commun/auth/role.enum';
import { UsersService } from '../utilisateurs/utilisateurs.service';

/**
 * Crée le premier administrateur quand il n'y en a aucun, à partir de ADMIN_EMAIL.
 * Idempotent : sans effet dès qu'un administrateur actif existe. Si deux instances démarrent
 * ensemble, l'unicité de l'e-mail empêche le doublon et l'erreur est ignorée.
 */
@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(private readonly users: UsersService) {}

  async onApplicationBootstrap(): Promise<void> {
    if ((await this.users.countActiveAdmins()) > 0) {
      this.logger.log(
        '[onApplicationBootstrap] un administrateur existe deja : aucun compte cree, aucun courriel envoye',
      );
      return;
    }

    const email = process.env.ADMIN_EMAIL?.trim();
    if (!email) {
      const message =
        'Aucun administrateur et ADMIN_EMAIL absent : impossible de se connecter';
      if (process.env.NODE_ENV === 'production') throw new Error(message);
      this.logger.warn(`[onApplicationBootstrap] ${message}`);
      return;
    }

    try {
      const { emailSent } = await this.users.create({
        email,
        firstName: 'Administrateur',
        lastName: 'Principal',
        role: Role.ADMIN,
      });
      this.logger.warn(
        `[onApplicationBootstrap] premier administrateur cree (${email}), courriel ${emailSent ? 'sent' : 'non envoye : voir les logs'}`,
      );
    } catch (e) {
      if (
        (e as { response?: { code?: string } }).response?.code !==
        'EMAIL_ALREADY_USED'
      )
        throw e;
      this.logger.warn(
        `[onApplicationBootstrap] ${email} existe deja mais n'est pas un administrateur actif : activez-le ou changez ADMIN_EMAIL`,
      );
    }
  }
}
