import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Role } from '../commun/auth/role.enum';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';

/**
 * Crée le premier administrateur quand il n'y en a aucun, à partir de ADMIN_EMAIL.
 * Idempotent : sans effet dès qu'un administrateur actif existe. Si deux instances démarrent
 * ensemble, l'unicité de l'e-mail empêche le doublon et l'erreur est ignorée.
 */
@Injectable()
export class AmorcageAdminService implements OnApplicationBootstrap {
  private readonly journal = new Logger(AmorcageAdminService.name);

  constructor(private readonly utilisateurs: UtilisateursService) {}

  async onApplicationBootstrap(): Promise<void> {
    if ((await this.utilisateurs.compterAdminsActifs()) > 0) {
      this.journal.log(
        '[onApplicationBootstrap] un administrateur existe deja : aucun compte cree, aucun courriel envoye',
      );
      return;
    }

    const email = process.env.ADMIN_EMAIL?.trim();
    if (!email) {
      const message =
        'Aucun administrateur et ADMIN_EMAIL absent : impossible de se connecter';
      if (process.env.NODE_ENV === 'production') throw new Error(message);
      this.journal.warn(`[onApplicationBootstrap] ${message}`);
      return;
    }

    try {
      const { courrielEnvoye } = await this.utilisateurs.creer({
        email,
        prenom: 'Administrateur',
        nom: 'Principal',
        role: Role.ADMIN,
      });
      this.journal.warn(
        `[onApplicationBootstrap] premier administrateur cree (${email}), courriel ${courrielEnvoye ? 'envoye' : 'non envoye : voir les logs'}`,
      );
    } catch (e) {
      if (
        (e as { response?: { code?: string } }).response?.code !==
        'EMAIL_DEJA_UTILISE'
      )
        throw e;
      this.journal.warn(
        `[onApplicationBootstrap] ${email} existe deja mais n'est pas un administrateur actif : activez-le ou changez ADMIN_EMAIL`,
      );
    }
  }
}
