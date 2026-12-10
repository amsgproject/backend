import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { GestionnaireTransaction } from '../commun/base-de-donnees/gestionnaire-transaction';
import { Role } from '../commun/auth/role.enum';
import { erreur } from '../commun/erreurs/catalogue-erreurs';
import {
  contrainteViolee,
  estViolationUnicite,
} from '../commun/erreurs/erreurs';
import { ServiceCourriel } from '../commun/courriel/service-courriel';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { ProfesseursRepository } from '../professeurs/professeurs.repository';
import {
  CreerUtilisateurInput,
  FicheProfesseurInput,
} from './dto/creer-utilisateur.input';
import { FiltreUtilisateursInput } from './dto/filtre-utilisateurs.input';
import { ModifierUtilisateurInput } from './dto/modifier-utilisateur.input';
import {
  PageUtilisateurs,
  ResultatEnvoiIdentifiants,
} from './dto/resultats-utilisateurs.type';
import { Utilisateur } from './entities/utilisateur.entity';
import { UtilisateursRepository } from './utilisateurs.repository';

@Injectable()
export class UtilisateursService {
  private readonly journal = new Logger(UtilisateursService.name);

  constructor(
    private readonly utilisateurs: UtilisateursRepository,
    private readonly professeurs: ProfesseursRepository,
    private readonly hachage: ServiceHachage,
    private readonly courriel: ServiceCourriel,
    private readonly transaction: GestionnaireTransaction,
  ) {}

  /** Un gestionnaire ne crée que des comptes de professeurs. */
  async creerPour(
    roleActeur: Role,
    entree: CreerUtilisateurInput,
  ): Promise<ResultatEnvoiIdentifiants> {
    if (roleActeur !== Role.ADMIN && entree.role !== Role.PROFESSEUR) {
      throw erreur('INTERDIT');
    }
    return this.creer(entree);
  }

  /** Un gestionnaire ne modifie que des professeurs et ne change aucun rôle. */
  async modifierPour(
    roleActeur: Role,
    id: string,
    entree: ModifierUtilisateurInput,
    acteurId: string,
  ): Promise<Utilisateur> {
    if (roleActeur !== Role.ADMIN) {
      await this.trouverPour(roleActeur, id);
      if (entree.role !== undefined && entree.role !== Role.PROFESSEUR) {
        throw erreur('INTERDIT');
      }
    }
    return this.modifier(id, entree, acteurId);
  }

  async creer(
    entree: CreerUtilisateurInput,
  ): Promise<ResultatEnvoiIdentifiants> {
    if (entree.professeur && entree.role !== Role.PROFESSEUR) {
      throw erreur('FICHE_PROFESSEUR_INTERDITE');
    }
    await this.verifierEmailLibre(entree.email);
    await this.verifierTelephoneLibre(entree.professeur?.telephone);

    const motDePasseTemporaire = this.hachage.genererMotDePasseTemporaire();
    const motDePasseHache = await this.hachage.hacher(motDePasseTemporaire);

    const utilisateur = await this.executerEnTraduisantUnicite(
      entree.email,
      entree.professeur?.telephone,
      () =>
        this.transaction.executer(async (manager) => {
          const cree = await this.utilisateurs.creer(
            {
              email: entree.email,
              prenom: entree.prenom,
              nom: entree.nom,
              role: entree.role,
              motDePasseHache,
            },
            manager,
          );
          if (entree.role === Role.PROFESSEUR) {
            await this.professeurs.creer(
              { utilisateurId: cree.id, ...entree.professeur },
              manager,
            );
          }
          return cree;
        }),
    );

    this.journal.log(
      `[creer] utilisateur ${utilisateur.id} cree avec le role ${utilisateur.role}`,
    );
    const courrielEnvoye = await this.envoyerIdentifiants(
      utilisateur,
      motDePasseTemporaire,
      'Votre compte a été créé',
    );
    return { utilisateur, courrielEnvoye };
  }

  async lister(filtre: FiltreUtilisateursInput): Promise<PageUtilisateurs> {
    return this.utilisateurs.lister(filtre);
  }

  /** L'administrateur voit tous les comptes ; les autres rôles autorisés seulement les professeurs. */
  listerPour(
    role: Role,
    filtre: FiltreUtilisateursInput,
  ): Promise<PageUtilisateurs> {
    if (role !== Role.ADMIN) filtre.role = Role.PROFESSEUR;
    return this.lister(filtre);
  }

  async trouverPour(role: Role, id: string): Promise<Utilisateur> {
    const utilisateur = await this.trouver(id);
    if (role !== Role.ADMIN && utilisateur.role !== Role.PROFESSEUR) {
      throw this.utilisateurIntrouvable();
    }
    return utilisateur;
  }

  async trouver(id: string): Promise<Utilisateur> {
    const utilisateur = await this.utilisateurs.trouverParId(id);
    if (!utilisateur) throw this.utilisateurIntrouvable();
    return utilisateur;
  }

  /** Réservé à l'authentification : seul chemin qui charge le mot de passe haché. */
  trouverPourConnexion(email: string): Promise<Utilisateur | null> {
    return this.utilisateurs.trouverParEmailAvecMotDePasse(
      email.trim().toLowerCase(),
    );
  }

  trouverPourConnexionParId(id: string): Promise<Utilisateur | null> {
    return this.utilisateurs.trouverParIdAvecMotDePasse(id);
  }

  /** Compte actif correspondant à cette adresse (mot de passe oublié). */
  async trouverActifParEmail(email: string): Promise<Utilisateur | null> {
    const utilisateur = await this.utilisateurs.trouverParEmail(
      email.trim().toLowerCase(),
    );
    return utilisateur?.actif ? utilisateur : null;
  }

  /** Compte utilisable pour une session : existant (non supprimé) et actif. */
  async trouverActif(id: string): Promise<Utilisateur | null> {
    const utilisateur = await this.utilisateurs.trouverParId(id);
    return utilisateur?.actif ? utilisateur : null;
  }

  enregistrerEchecConnexion(id: string): Promise<number> {
    return this.utilisateurs.incrementerEchecsConnexion(id);
  }

  verrouillerConnexion(id: string, jusqua: Date): Promise<void> {
    return this.utilisateurs.verrouiller(id, jusqua);
  }

  enregistrerConnexionReussie(id: string): Promise<void> {
    return this.utilisateurs.reinitialiserEchecsConnexion(id);
  }

  remplacerMotDePasseHache(id: string, motDePasseHache: string): Promise<void> {
    return this.utilisateurs.remplacerMotDePasseHache(id, motDePasseHache);
  }

  compterAdminsActifs(): Promise<number> {
    return this.utilisateurs.compterAdminsActifs();
  }

  async modifier(
    id: string,
    entree: ModifierUtilisateurInput,
    acteurId: string,
  ): Promise<Utilisateur> {
    const { professeur, ...champs } = entree;
    const utilisateur = await this.executerEnTraduisantUnicite(
      entree.email,
      professeur?.telephone,
      () =>
        this.transaction.executer(async (manager) => {
          const existant = await this.trouverDansTransaction(id, manager);

          if (entree.email !== undefined && entree.email !== existant.email) {
            await this.verifierEmailLibre(entree.email, id, manager);
          }
          if (entree.role !== undefined && entree.role !== existant.role) {
            if (existant.role === Role.ADMIN) {
              await this.verifierRetraitAdminPossible(
                existant,
                acteurId,
                manager,
              );
            }
            if (entree.role === Role.PROFESSEUR) {
              await this.assurerFicheProfesseur(existant.id, manager);
            }
          }

          if (professeur) {
            if ((champs.role ?? existant.role) !== Role.PROFESSEUR) {
              throw erreur('FICHE_PROFESSEUR_INTERDITE');
            }
            await this.mettreAJourFiche(existant.id, professeur, manager);
          }

          Object.assign(existant, this.champsDefinis(champs));
          return this.utilisateurs.sauvegarder(existant, manager);
        }),
    );

    this.journal.log(`[modifier] utilisateur ${id} modifie par ${acteurId}`);
    return utilisateur;
  }

  async changerActivation(
    id: string,
    actif: boolean,
    acteurId: string,
  ): Promise<Utilisateur> {
    const utilisateur = await this.transaction.executer(async (manager) => {
      const existant = await this.trouverDansTransaction(id, manager);
      if (!actif)
        await this.verifierRetraitAdminPossible(existant, acteurId, manager);

      existant.actif = actif;
      if (!actif) await this.utilisateurs.invaliderSessions(id, manager);
      return this.utilisateurs.sauvegarder(existant, manager);
    });

    this.journal.log(
      `[changerActivation] utilisateur ${id} ${actif ? 'reactive' : 'desactive'} par ${acteurId}`,
    );
    return utilisateur;
  }

  async supprimer(id: string, acteurId: string): Promise<Utilisateur> {
    const utilisateur = await this.transaction.executer(async (manager) => {
      const existant = await this.trouverDansTransaction(id, manager);
      await this.verifierRetraitAdminPossible(existant, acteurId, manager);

      existant.actif = false;
      await this.utilisateurs.sauvegarder(existant, manager);
      await this.utilisateurs.invaliderSessions(id, manager);
      await this.professeurs.supprimerLogiquementParUtilisateurId(id, manager);
      await this.utilisateurs.supprimerLogiquement(existant, manager);
      return existant;
    });

    this.journal.log(
      `[supprimer] utilisateur ${id} supprime logiquement par ${acteurId}`,
    );
    return utilisateur;
  }

  async reinitialiserMotDePasse(
    id: string,
  ): Promise<ResultatEnvoiIdentifiants> {
    const utilisateur = await this.trouver(id);
    const motDePasseTemporaire = this.hachage.genererMotDePasseTemporaire();
    const motDePasseHache = await this.hachage.hacher(motDePasseTemporaire);

    await this.utilisateurs.mettreAJourMotDePasse(id, motDePasseHache, true);

    this.journal.log(
      `[reinitialiserMotDePasse] mot de passe de l'utilisateur ${id} reinitialise`,
    );
    const courrielEnvoye = await this.envoyerIdentifiants(
      utilisateur,
      motDePasseTemporaire,
      'Votre mot de passe a été réinitialisé',
    );
    return { utilisateur, courrielEnvoye };
  }

  /** Appelé par l'authentification quand l'utilisateur choisit son mot de passe. */
  async changerMotDePasse(
    id: string,
    nouveauMotDePasse: string,
  ): Promise<void> {
    const motDePasseHache = await this.hachage.hacher(nouveauMotDePasse);
    await this.utilisateurs.mettreAJourMotDePasse(id, motDePasseHache, false);
    this.journal.log(
      `[changerMotDePasse] mot de passe de l'utilisateur ${id} change`,
    );
  }

  private async envoyerIdentifiants(
    utilisateur: Utilisateur,
    motDePasseTemporaire: string,
    sujet: string,
  ): Promise<boolean> {
    const lien = process.env.APP_URL
      ? `\nConnexion : ${process.env.APP_URL}\n`
      : '';
    try {
      await this.courriel.envoyer({
        destinataire: utilisateur.email,
        sujet,
        texte:
          `Bonjour ${utilisateur.prenom},\n\n${sujet}.\n` +
          `Adresse e-mail : ${utilisateur.email}\n` +
          `Mot de passe temporaire : ${motDePasseTemporaire}\n${lien}\n` +
          'Vous devrez le changer à votre première connexion.',
      });
      return true;
    } catch (erreur) {
      this.journal.error(
        `[envoyerIdentifiants] courriel non envoye pour l'utilisateur ${utilisateur.id} : ${(erreur as Error).message}`,
      );
      return false;
    }
  }

  private async trouverDansTransaction(
    id: string,
    manager: EntityManager,
  ): Promise<Utilisateur> {
    const utilisateur = await this.utilisateurs.trouverParId(id, manager);
    if (!utilisateur) throw this.utilisateurIntrouvable();
    return utilisateur;
  }

  private async verifierEmailLibre(
    email: string,
    exclureId?: string,
    manager?: EntityManager,
  ): Promise<void> {
    const existant = await this.utilisateurs.trouverParEmail(email, manager);
    if (existant && existant.id !== exclureId) throw this.emailDejaUtilise();
  }

  /** Interdit d'agir sur soi-même et de retirer le dernier administrateur actif. */
  private async verifierRetraitAdminPossible(
    utilisateur: Utilisateur,
    acteurId: string,
    manager: EntityManager,
  ): Promise<void> {
    if (utilisateur.id === acteurId) {
      throw erreur('ACTION_SUR_SOI_INTERDITE');
    }
    if (utilisateur.role !== Role.ADMIN || !utilisateur.actif) return;

    const adminsActifs =
      await this.utilisateurs.verrouillerAdminsActifs(manager);
    if (adminsActifs.length <= 1) {
      throw erreur('DERNIER_ADMIN');
    }
  }

  private async assurerFicheProfesseur(
    utilisateurId: string,
    manager: EntityManager,
  ) {
    const fiche = await this.professeurs.trouverParUtilisateurId(
      utilisateurId,
      manager,
    );
    if (!fiche) await this.professeurs.creer({ utilisateurId }, manager);
  }

  /** Deux créations simultanées passent le contrôle : l'index unique tranche, on traduit son erreur. */
  private async executerEnTraduisantUnicite<T>(
    email: string | undefined,
    telephone: string | undefined,
    operation: () => Promise<T>,
  ): Promise<T> {
    try {
      return await operation();
    } catch (erreur) {
      if (estViolationUnicite(erreur)) {
        if (telephone && contrainteViolee(erreur)?.includes('telephone'))
          throw this.telephoneDejaUtilise();
        if (email) throw this.emailDejaUtilise();
      }
      throw erreur;
    }
  }

  private async mettreAJourFiche(
    utilisateurId: string,
    saisie: FicheProfesseurInput,
    manager: EntityManager,
  ): Promise<void> {
    const fiche =
      (await this.professeurs.trouverParUtilisateurId(
        utilisateurId,
        manager,
      )) ?? (await this.professeurs.creer({ utilisateurId }, manager));

    if (
      saisie.telephone !== undefined &&
      saisie.telephone !== fiche.telephone
    ) {
      const autre = await this.professeurs.trouverParTelephone(
        saisie.telephone,
        manager,
      );
      if (autre && autre.id !== fiche.id) {
        throw this.telephoneDejaUtilise();
      }
      fiche.telephone = saisie.telephone;
    }
    await this.professeurs.sauvegarder(fiche, manager);
  }

  private champsDefinis(
    entree: Omit<ModifierUtilisateurInput, 'professeur'>,
  ): Partial<Utilisateur> {
    return Object.fromEntries(
      Object.entries(entree).filter(([, valeur]) => valeur !== undefined),
    );
  }

  private utilisateurIntrouvable() {
    return erreur('UTILISATEUR_INTROUVABLE');
  }

  private async verifierTelephoneLibre(telephone?: string): Promise<void> {
    if (!telephone) return;
    const existant = await this.professeurs.trouverParTelephone(telephone);
    if (existant) throw this.telephoneDejaUtilise();
  }

  private telephoneDejaUtilise() {
    return erreur('TELEPHONE_DEJA_UTILISE');
  }

  private emailDejaUtilise() {
    return erreur('EMAIL_DEJA_UTILISE');
  }
}
