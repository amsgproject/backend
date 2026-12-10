import {
  Args,
  Context,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { Throttle } from '@nestjs/throttler';
import {
  AutoriserSansChangementMotDePasse,
  Public,
} from '../commun/auth/decorateurs-acces';
import { definirPermissions } from '../commun/auth/permissions';
import { UtilisateurAuthentifie } from '../commun/auth/utilisateur-authentifie';
import { UtilisateurCourant } from '../commun/auth/utilisateur-courant.decorateur';
import { LIMITES } from '../commun/debit/limites';
import { ProfesseursRepository } from '../professeurs/professeurs.repository';
import { Utilisateur } from '../utilisateurs/entities/utilisateur.entity';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import {
  AuthentificationService,
  ContexteAppel,
  SessionEmise,
} from './authentification.service';
import { ConfigurationAuthentification } from './configuration-authentification';
import {
  ContexteGraphql,
  effacerCookieRafraichissement,
  lireCookieRafraichissement,
  poserCookieRafraichissement,
  verifierOrigine,
} from './cookies';
import {
  ConnexionInput,
  ModifierMonProfilInput,
  ResultatConnexion,
} from './dto/authentification.dto';
import { ReinitialisationService } from './reinitialisation.service';

@Resolver(() => Utilisateur)
export class AuthentificationResolver {
  constructor(
    private readonly authentification: AuthentificationService,
    private readonly reinitialisation: ReinitialisationService,
    private readonly utilisateurs: UtilisateursService,
    private readonly professeurs: ProfesseursRepository,
    private readonly configuration: ConfigurationAuthentification,
  ) {}

  @Public()
  @Throttle(LIMITES.connexion)
  @Mutation(() => ResultatConnexion)
  async connexion(
    @Args('entree') entree: ConnexionInput,
    @Context() contexte: ContexteGraphql,
  ): Promise<ResultatConnexion> {
    const session = await this.authentification.connexion(
      entree.email,
      entree.motDePasse,
      this.contexteAppel(contexte),
    );
    return this.repondre(session, contexte);
  }

  @Public()
  @Throttle(LIMITES.rafraichir)
  @Mutation(() => ResultatConnexion, {
    description: 'Renouvelle la session à partir du cookie de rafraîchissement',
  })
  async rafraichirSession(
    @Context() contexte: ContexteGraphql,
  ): Promise<ResultatConnexion> {
    verifierOrigine(contexte.req, this.configuration);
    try {
      const session = await this.authentification.rafraichir(
        lireCookieRafraichissement(contexte.req),
        this.contexteAppel(contexte),
      );
      return this.repondre(session, contexte);
    } catch (e) {
      effacerCookieRafraichissement(contexte.res, this.configuration);
      throw e;
    }
  }

  @Public()
  @Mutation(() => Boolean)
  async deconnexion(@Context() contexte: ContexteGraphql): Promise<boolean> {
    verifierOrigine(contexte.req, this.configuration);
    await this.authentification.deconnecter(
      lireCookieRafraichissement(contexte.req),
    );
    effacerCookieRafraichissement(contexte.res, this.configuration);
    return true;
  }

  @AutoriserSansChangementMotDePasse()
  @Query(() => Utilisateur, { description: "L'utilisateur connecté" })
  moi(@UtilisateurCourant() courant: UtilisateurAuthentifie) {
    return this.utilisateurs.trouver(courant.id);
  }

  @Throttle(LIMITES.changerMotDePasse)
  @Mutation(() => Utilisateur, {
    description:
      "Modifie son prénom, son nom ou son e-mail (l'e-mail exige le mot de passe actuel)",
  })
  modifierMonProfil(
    @UtilisateurCourant() courant: UtilisateurAuthentifie,
    @Args('entree') entree: ModifierMonProfilInput,
  ): Promise<Utilisateur> {
    return this.authentification.modifierMonProfil(courant.id, entree);
  }

  @AutoriserSansChangementMotDePasse()
  @Throttle(LIMITES.changerMotDePasse)
  @Mutation(() => ResultatConnexion, {
    description:
      "Change son mot de passe ; l'ancien n'est requis que hors premier changement. Les autres sessions sont fermées, celle-ci reste ouverte",
  })
  async changerMonMotDePasse(
    @UtilisateurCourant() courant: UtilisateurAuthentifie,
    @Args('ancienMotDePasse', { type: () => String, nullable: true })
    ancienMotDePasse: string | null,
    @Args('nouveauMotDePasse') nouveauMotDePasse: string,
    @Context() contexte: ContexteGraphql,
  ): Promise<ResultatConnexion> {
    const session = await this.authentification.changerMotDePasse(
      courant.id,
      ancienMotDePasse,
      nouveauMotDePasse,
      this.contexteAppel(contexte),
    );
    return this.repondre(session, contexte);
  }

  @Public()
  @Throttle(LIMITES.motDePasseOublie)
  @Mutation(() => Boolean, {
    description: 'Répond toujours true : ne révèle pas si le compte existe',
  })
  async demanderReinitialisationMotDePasse(
    @Args('email') email: string,
  ): Promise<boolean> {
    await this.reinitialisation.demander(email);
    return true;
  }

  @Public()
  @Throttle(LIMITES.reinitialiser)
  @Mutation(() => Boolean)
  async reinitialiserMotDePasse(
    @Args('jeton') jeton: string,
    @Args('nouveauMotDePasse') nouveauMotDePasse: string,
  ): Promise<boolean> {
    await this.reinitialisation.reinitialiser(jeton, nouveauMotDePasse);
    return true;
  }

  @ResolveField(() => String, {
    description:
      'Droits (règles CASL, JSON) : sert à masquer les actions interdites, l’API refuse de toute façon',
  })
  async permissions(@Parent() utilisateur: Utilisateur): Promise<string> {
    const fiche = await this.professeurs.trouverParUtilisateurId(
      utilisateur.id,
    );
    const droits = definirPermissions({
      role: utilisateur.role,
      professeurId: fiche?.id,
    });
    return JSON.stringify(droits.rules);
  }

  private repondre(
    session: SessionEmise,
    contexte: ContexteGraphql,
  ): ResultatConnexion {
    poserCookieRafraichissement(
      contexte.res,
      session.jetonRafraichissement,
      this.configuration,
    );
    return {
      accessToken: session.accessToken,
      expireDans: session.expireDans,
      utilisateur: session.utilisateur,
    };
  }

  private contexteAppel(contexte: ContexteGraphql): ContexteAppel {
    return {
      ip: contexte.req.ip ?? null,
      agentUtilisateur: contexte.req.headers['user-agent'] ?? null,
    };
  }
}
