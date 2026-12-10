import { Injectable, Logger } from '@nestjs/common';
import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { ServiceCourriel } from '../commun/courriel/service-courriel';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { Horloge } from '../commun/temps/horloge';
import { Utilisateur } from '../utilisateurs/entities/utilisateur.entity';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import { ConfigurationAuthentification } from './configuration-authentification';
import { verifierMotDePasse } from './politique-mot-de-passe';
import { ReinitialisationsRepository } from './reinitialisations.repository';

@Injectable()
export class ReinitialisationService {
  private readonly journal = new Logger(ReinitialisationService.name);

  constructor(
    private readonly utilisateurs: UtilisateursService,
    private readonly jetons: ReinitialisationsRepository,
    private readonly hachage: ServiceHachage,
    private readonly courriel: ServiceCourriel,
    private readonly horloge: Horloge,
    private readonly configuration: ConfigurationAuthentification,
  ) {}

  /**
   * Ne dit jamais si le compte existe : mêmes réponse et même durée dans tous les cas.
   * Le courriel part après la réponse.
   */
  async demander(email: string): Promise<void> {
    const utilisateur = await this.utilisateurs.trouverActifParEmail(email);
    if (!utilisateur) return;

    const maintenant = this.horloge.maintenant();
    const uneHeure = new Date(maintenant.getTime() - 3600_000);
    const recentes = await this.jetons.compterDepuis(utilisateur.id, uneHeure);
    if (recentes >= this.configuration.reinitialisationsParHeure) {
      this.journal.warn(
        `[demander] trop de demandes pour l'utilisateur ${utilisateur.id}, ignoree`,
      );
      return;
    }

    const jetonBrut = this.hachage.genererJeton();
    await this.jetons.invaliderActifsDe(utilisateur.id, maintenant);
    await this.jetons.creer({
      utilisateurId: utilisateur.id,
      empreinteJeton: this.hachage.empreinte(jetonBrut),
      expireLe: new Date(
        maintenant.getTime() + this.configuration.dureeReinitialisationMs,
      ),
    });
    void this.envoyerLien(utilisateur, jetonBrut);
  }

  async reinitialiser(
    jetonBrut: string,
    nouveauMotDePasse: string,
  ): Promise<void> {
    const maintenant = this.horloge.maintenant();
    const jeton = await this.jetons.trouverParEmpreinte(
      this.hachage.empreinte(jetonBrut),
    );
    if (!jeton || jeton.utiliseLe || jeton.expireLe <= maintenant) {
      throw erreur('JETON_REINITIALISATION_INVALIDE');
    }
    const utilisateur = await this.utilisateurs.trouverActif(
      jeton.utilisateurId,
    );
    if (!utilisateur) throw erreur('JETON_REINITIALISATION_INVALIDE');

    // Politique avant consommation : un mot de passe refusé ne brûle pas le lien.
    verifierMotDePasse(nouveauMotDePasse, utilisateur);
    if (!(await this.jetons.consommer(jeton.id, maintenant))) {
      throw erreur('JETON_REINITIALISATION_INVALIDE');
    }

    await this.utilisateurs.changerMotDePasse(
      utilisateur.id,
      nouveauMotDePasse,
    );
    this.journal.log(
      `[reinitialiser] mot de passe de l'utilisateur ${utilisateur.id} reinitialise`,
    );
    void this.envoyerConfirmation(utilisateur);
  }

  private async envoyerLien(
    utilisateur: Utilisateur,
    jetonBrut: string,
  ): Promise<void> {
    const minutes = this.configuration.dureeReinitialisationMs / 60_000;
    // Le jeton est dans le fragment : il n'est jamais envoyé au serveur web ni dans les en-têtes Referer.
    const lien = `${this.configuration.urlApplication}/reinitialiser-mot-de-passe#jeton=${jetonBrut}`;
    await this.envoyer(utilisateur, {
      sujet: 'Réinitialisation de votre mot de passe',
      texte:
        `Bonjour ${utilisateur.prenom},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien ` +
        `(valable ${minutes} minutes, utilisable une seule fois) :\n${lien}\n\n` +
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
    });
  }

  private envoyerConfirmation(utilisateur: Utilisateur): Promise<void> {
    return this.envoyer(utilisateur, {
      sujet: 'Votre mot de passe a été modifié',
      texte:
        `Bonjour ${utilisateur.prenom},\n\nVotre mot de passe vient d'être réinitialisé et vos ` +
        "sessions ont été fermées.\nSi ce n'est pas vous, contactez immédiatement un administrateur.",
    });
  }

  private async envoyer(
    utilisateur: Utilisateur,
    contenu: { sujet: string; texte: string },
  ): Promise<void> {
    try {
      await this.courriel.envoyer({
        destinataire: utilisateur.email,
        ...contenu,
      });
    } catch (e) {
      this.journal.error(
        `[envoyer] courriel non envoye a l'utilisateur ${utilisateur.id} : ${(e as Error).message}`,
      );
    }
  }
}
