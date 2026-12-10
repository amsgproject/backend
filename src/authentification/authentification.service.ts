import { ModifierMonProfilInput } from './dto/authentification.dto';
import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { ServiceCourriel } from '../commun/courriel/service-courriel';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { Horloge } from '../commun/temps/horloge';
import { Utilisateur } from '../utilisateurs/entities/utilisateur.entity';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import { ConfigurationAuthentification } from './configuration-authentification';
import { JetonsService } from './jetons.service';
import { verifierMotDePasse } from './politique-mot-de-passe';
import { SessionsRepository } from './sessions.repository';

export interface ContexteAppel {
  ip: string | null;
  agentUtilisateur: string | null;
}

export interface SessionEmise {
  accessToken: string;
  expireDans: number;
  jetonRafraichissement: string;
  utilisateur: Utilisateur;
}

const MOT_DE_PASSE_FACTICE = 'mot-de-passe-factice-pour-temps-constant';

@Injectable()
export class AuthentificationService {
  private readonly journal = new Logger(AuthentificationService.name);
  private hacheFactice?: Promise<string>;

  constructor(
    private readonly utilisateurs: UtilisateursService,
    private readonly sessions: SessionsRepository,
    private readonly jetons: JetonsService,
    private readonly hachage: ServiceHachage,
    private readonly courriel: ServiceCourriel,
    private readonly horloge: Horloge,
    private readonly configuration: ConfigurationAuthentification,
  ) {}

  /**
   * Même erreur pour compte inconnu, mauvais mot de passe, compte désactivé ou verrouillé,
   * et un hachage est toujours calculé : la réponse ne dit pas si le compte existe.
   */
  async connexion(
    email: string,
    motDePasse: string,
    contexte: ContexteAppel,
  ): Promise<SessionEmise> {
    const utilisateur = await this.utilisateurs.trouverPourConnexion(email);
    const maintenant = this.horloge.maintenant();

    const motDePasseValide = await this.hachage.verifier(
      motDePasse,
      utilisateur?.motDePasseHache ?? (await this.obtenirHacheFactice()),
    );
    const verrouille =
      !!utilisateur?.verrouilleJusqua &&
      utilisateur.verrouilleJusqua > maintenant;

    if (!utilisateur || verrouille || !motDePasseValide || !utilisateur.actif) {
      if (utilisateur && !verrouille && !motDePasseValide) {
        await this.enregistrerEchec(utilisateur, maintenant);
      }
      this.journal.warn(
        `[connexion] echec${utilisateur ? ` pour l'utilisateur ${utilisateur.id}` : ''}`,
      );
      throw erreur('IDENTIFIANTS_INVALIDES');
    }

    await this.utilisateurs.enregistrerConnexionReussie(utilisateur.id);
    if (
      utilisateur.motDePasseHache &&
      this.hachage.doitEtreRehache(utilisateur.motDePasseHache)
    ) {
      await this.utilisateurs.remplacerMotDePasseHache(
        utilisateur.id,
        await this.hachage.hacher(motDePasse),
      );
    }

    this.journal.log(`[connexion] utilisateur ${utilisateur.id} connecte`);
    return this.ouvrirSession(utilisateur, randomUUID(), contexte);
  }

  /** Rotation : chaque jeton ne sert qu'une fois. Un jeton déjà utilisé révoque toute la connexion. */
  async rafraichir(
    jetonBrut: string | undefined,
    contexte: ContexteAppel,
  ): Promise<SessionEmise> {
    if (!jetonBrut) throw erreur('SESSION_INVALIDE');
    const maintenant = this.horloge.maintenant();
    const session = await this.sessions.trouverParEmpreinte(
      this.hachage.empreinte(jetonBrut),
    );
    if (!session || session.revoqueLe || session.expireLe <= maintenant) {
      throw erreur('SESSION_INVALIDE');
    }

    const consommee =
      !session.utiliseLe &&
      (await this.sessions.marquerUtilisee(session.id, maintenant));
    if (!consommee) {
      await this.sessions.revoquerFamille(session.famille, maintenant);
      this.journal.warn(
        `[rafraichir] jeton reutilise : connexion de l'utilisateur ${session.utilisateurId} revoquee`,
      );
      throw erreur('SESSION_INVALIDE');
    }

    const utilisateur = await this.utilisateurs.trouverActif(
      session.utilisateurId,
    );
    const coupeLe = utilisateur?.sessionsValidesDepuis;
    if (!utilisateur || (coupeLe && session.creeLe < coupeLe)) {
      await this.sessions.revoquerFamille(session.famille, maintenant);
      throw erreur('SESSION_INVALIDE');
    }
    return this.ouvrirSession(utilisateur, session.famille, contexte);
  }

  async deconnecter(jetonBrut: string | undefined): Promise<void> {
    if (!jetonBrut) return;
    const session = await this.sessions.trouverParEmpreinte(
      this.hachage.empreinte(jetonBrut),
    );
    if (!session) return;
    await this.sessions.revoquerFamille(
      session.famille,
      this.horloge.maintenant(),
    );
    this.journal.log(
      `[deconnecter] utilisateur ${session.utilisateurId} deconnecte`,
    );
  }

  /** Coupe toutes les anciennes sessions puis en ouvre une nouvelle : l'utilisateur reste connecté ici. */
  async changerMotDePasse(
    utilisateurId: string,
    ancienMotDePasse: string | null | undefined,
    nouveauMotDePasse: string,
    contexte: ContexteAppel,
  ): Promise<SessionEmise> {
    const existant =
      await this.utilisateurs.trouverPourConnexionParId(utilisateurId);
    if (!existant?.actif || !existant.motDePasseHache) {
      throw erreur('NON_AUTHENTIFIE');
    }
    // Premier changement : le mot de passe temporaire vient d'être saisi à la connexion.
    if (!existant.doitChangerMotDePasse) {
      if (
        !ancienMotDePasse ||
        !(await this.hachage.verifier(
          ancienMotDePasse,
          existant.motDePasseHache,
        ))
      ) {
        throw erreur('ANCIEN_MOT_DE_PASSE_INCORRECT');
      }
    }
    verifierMotDePasse(nouveauMotDePasse, existant);
    if (
      await this.hachage.verifier(nouveauMotDePasse, existant.motDePasseHache)
    ) {
      throw erreur('MOT_DE_PASSE_FAIBLE', {
        detail: "Le nouveau mot de passe doit différer de l'ancien",
      });
    }

    await this.utilisateurs.changerMotDePasse(utilisateurId, nouveauMotDePasse);
    await this.notifierChangement(existant);
    const utilisateur = await this.utilisateurs.trouver(utilisateurId);
    return this.ouvrirSession(utilisateur, randomUUID(), contexte);
  }

  /** Prénom, nom, e-mail du compte connecté ; changer d'e-mail exige le mot de passe actuel. */
  async modifierMonProfil(
    utilisateurId: string,
    entree: ModifierMonProfilInput,
  ): Promise<Utilisateur> {
    const existant =
      await this.utilisateurs.trouverPourConnexionParId(utilisateurId);
    if (!existant?.actif || !existant.motDePasseHache) {
      throw erreur('NON_AUTHENTIFIE');
    }
    const { motDePasseActuel, ...champs } = entree;
    const changeEmail =
      champs.email !== undefined && champs.email !== existant.email;
    if (
      changeEmail &&
      (!motDePasseActuel ||
        !(await this.hachage.verifier(
          motDePasseActuel,
          existant.motDePasseHache,
        )))
    ) {
      throw erreur('ANCIEN_MOT_DE_PASSE_INCORRECT');
    }

    const modifie = await this.utilisateurs.modifier(
      utilisateurId,
      champs,
      utilisateurId,
    );
    if (changeEmail)
      await this.notifierChangementEmail(existant, modifie.email);
    return modifie;
  }

  private async notifierChangementEmail(
    ancien: Utilisateur,
    nouvelleAdresse: string,
  ): Promise<void> {
    try {
      await this.courriel.envoyer({
        destinataire: ancien.email,
        sujet: 'Votre adresse e-mail a été modifiée',
        texte:
          `Bonjour ${ancien.prenom},\n\nL'adresse e-mail de votre compte est maintenant ${nouvelleAdresse}.\n` +
          "Si ce n'est pas vous, contactez immédiatement un administrateur.",
      });
    } catch (e) {
      this.journal.error(
        `[notifierChangementEmail] courriel non envoye a l'utilisateur ${ancien.id} : ${(e as Error).message}`,
      );
    }
  }

  private async ouvrirSession(
    utilisateur: Utilisateur,
    famille: string,
    contexte: ContexteAppel,
  ): Promise<SessionEmise> {
    const jetonRafraichissement = this.hachage.genererJeton();
    await this.sessions.creer({
      utilisateurId: utilisateur.id,
      famille,
      empreinteJeton: this.hachage.empreinte(jetonRafraichissement),
      expireLe: new Date(
        this.horloge.maintenant().getTime() +
          this.configuration.dureeRafraichissementMs,
      ),
      agentUtilisateur: contexte.agentUtilisateur?.slice(0, 255) ?? null,
      ip: contexte.ip,
    });
    return {
      accessToken: await this.jetons.signerAcces(utilisateur.id),
      expireDans: this.configuration.dureeAccesSecondes,
      jetonRafraichissement,
      utilisateur,
    };
  }

  private async enregistrerEchec(
    utilisateur: Utilisateur,
    maintenant: Date,
  ): Promise<void> {
    const echecs = await this.utilisateurs.enregistrerEchecConnexion(
      utilisateur.id,
    );
    if (echecs >= this.configuration.echecsAvantVerrouillage) {
      await this.utilisateurs.verrouillerConnexion(
        utilisateur.id,
        new Date(maintenant.getTime() + this.configuration.dureeVerrouillageMs),
      );
      this.journal.warn(
        `[enregistrerEchec] utilisateur ${utilisateur.id} verrouille`,
      );
    }
  }

  private obtenirHacheFactice(): Promise<string> {
    this.hacheFactice ??= this.hachage.hacher(MOT_DE_PASSE_FACTICE);
    return this.hacheFactice;
  }

  private async notifierChangement(utilisateur: Utilisateur): Promise<void> {
    try {
      await this.courriel.envoyer({
        destinataire: utilisateur.email,
        sujet: 'Votre mot de passe a été modifié',
        texte:
          `Bonjour ${utilisateur.prenom},\n\nVotre mot de passe vient d'être modifié ` +
          "et vos autres sessions ont été fermées.\nSi ce n'est pas vous, " +
          'contactez immédiatement un administrateur.',
      });
    } catch (e) {
      this.journal.error(
        `[notifierChangement] courriel non envoye a l'utilisateur ${utilisateur.id} : ${(e as Error).message}`,
      );
    }
  }
}
