import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AuthentificationResolver } from './../src/authentification/authentification.resolver';
import { AuthentificationService } from './../src/authentification/authentification.service';
import { ConfigurationAuthentification } from './../src/authentification/configuration-authentification';
import { GardeAuthentification } from './../src/authentification/garde-authentification';
import { JetonsService } from './../src/authentification/jetons.service';
import { ReinitialisationService } from './../src/authentification/reinitialisation.service';
import { GardeRoles } from './../src/commun/auth/garde-roles';
import { Role } from './../src/commun/auth/role.enum';
import { GardeDebit } from './../src/commun/debit/garde-debit';
import { FENETRES_DEBIT } from './../src/commun/debit/limites';
import { formaterErreurGraphql } from './../src/commun/erreurs/formater-erreur-graphql';
import { ProfesseursRepository } from './../src/professeurs/professeurs.repository';
import { UtilisateursService } from './../src/utilisateurs/utilisateurs.service';

interface Reponse {
  errors?: { extensions: { code: string; reessayerDansSecondes?: number } }[];
  data?: Record<string, unknown>;
}

const CONNEXION = `mutation { connexion(entree: { email: "awa@ecole.sn", motDePasse: "Secret-Solide-2026" }) { accessToken expireDans } }`;

describe('Authentification (e2e GraphQL, services simulés)', () => {
  let app: INestApplication<App>;
  const authentification = {
    connexion: jest.fn(),
    rafraichir: jest.fn(),
    deconnecter: jest.fn(),
    changerMotDePasse: jest.fn(),
  };
  const reinitialisation = { demander: jest.fn(), reinitialiser: jest.fn() };
  const utilisateurs = { trouverActif: jest.fn(), trouver: jest.fn() };
  const professeurs = { trouverParUtilisateurId: jest.fn() };

  const session = {
    accessToken: 'jwt',
    expireDans: 900,
    jetonRafraichissement: 'refresh-secret',
    utilisateur: { id: 'u1', role: Role.ADMIN },
  };

  const envoyer = (query: string, entetes: Record<string, string> = {}) => {
    const requete = request(app.getHttpServer()).post('/graphql');
    Object.entries(entetes).forEach(([cle, valeur]) => {
      requete.set(cle, valeur);
    });
    return requete.send({ query });
  };

  beforeEach(async () => {
    process.env.JWT_ACCESS_SECRET = 'x'.repeat(48);
    const module = await Test.createTestingModule({
      imports: [
        JwtModule.register({}),
        ThrottlerModule.forRoot({ throttlers: FENETRES_DEBIT }),
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          context: ({ req, res }: { req: unknown; res: unknown }) => ({
            req,
            res,
          }),
          formatError: formaterErreurGraphql,
        }),
      ],
      providers: [
        AuthentificationResolver,
        ConfigurationAuthentification,
        JetonsService,
        { provide: APP_GUARD, useClass: GardeDebit },
        { provide: APP_GUARD, useClass: GardeAuthentification },
        { provide: APP_GUARD, useClass: GardeRoles },
        { provide: AuthentificationService, useValue: authentification },
        { provide: ReinitialisationService, useValue: reinitialisation },
        { provide: UtilisateursService, useValue: utilisateurs },
        { provide: ProfesseursRepository, useValue: professeurs },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    authentification.connexion.mockResolvedValue(session);
  });

  afterEach(async () => {
    await app.close();
    jest.resetAllMocks();
    delete process.env.JWT_ACCESS_SECRET;
  });

  it('la connexion est publique et pose un cookie de rafraîchissement sécurisé', async () => {
    const reponse = await envoyer(CONNEXION);
    const cookie = (reponse.headers['set-cookie'] as unknown as string[])[0];

    expect((reponse.body as Reponse).data).toEqual({
      connexion: { accessToken: 'jwt', expireDans: 900 },
    });
    expect(cookie).toContain('jeton_rafraichissement=refresh-secret');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/graphql');
    expect(JSON.stringify(reponse.body)).not.toContain('refresh-secret');
  });

  it('refuse `moi` sans jeton : tout est fermé par défaut', async () => {
    const reponse = await envoyer('{ moi { email } }');

    expect((reponse.body as Reponse).errors?.[0].extensions.code).toBe(
      'NON_AUTHENTIFIE',
    );
  });

  it('transmet le cookie de rafraîchissement au service et le fait tourner', async () => {
    authentification.rafraichir.mockResolvedValue({
      ...session,
      jetonRafraichissement: 'nouveau-secret',
    });

    const reponse = await envoyer(
      'mutation { rafraichirSession { expireDans } }',
      {
        Cookie: 'jeton_rafraichissement=ancien-secret',
        Origin: 'http://localhost:4200',
      },
    );

    expect(authentification.rafraichir).toHaveBeenCalledWith(
      'ancien-secret',
      expect.anything(),
    );
    expect((reponse.headers['set-cookie'] as unknown as string[])[0]).toContain(
      'nouveau-secret',
    );
  });

  it('refuse le rafraîchissement depuis une origine étrangère', async () => {
    const reponse = await envoyer(
      'mutation { rafraichirSession { expireDans } }',
      {
        Cookie: 'jeton_rafraichissement=ancien-secret',
        Origin: 'http://evil.example',
      },
    );

    expect((reponse.body as Reponse).errors?.[0].extensions.code).toBe(
      'INTERDIT',
    );
    expect(authentification.rafraichir).not.toHaveBeenCalled();
  });

  it('la déconnexion efface le cookie', async () => {
    const reponse = await envoyer('mutation { deconnexion }', {
      Cookie: 'jeton_rafraichissement=secret',
    });

    expect(authentification.deconnecter).toHaveBeenCalledWith('secret');
    expect((reponse.headers['set-cookie'] as unknown as string[])[0]).toContain(
      'jeton_rafraichissement=;',
    );
  });

  it('le mot de passe oublié répond toujours true', async () => {
    const reponse = await envoyer(
      'mutation { demanderReinitialisationMotDePasse(email: "x@ecole.sn") }',
    );

    expect((reponse.body as Reponse).data).toEqual({
      demanderReinitialisationMotDePasse: true,
    });
  });

  describe('limitation de débit', () => {
    it('bloque la sixième connexion de la minute avec un délai pour réessayer', async () => {
      const reponses: Reponse[] = [];
      for (let i = 0; i < 6; i++) {
        reponses.push((await envoyer(CONNEXION)).body as Reponse);
      }

      expect(reponses.slice(0, 5).every((r) => !r.errors)).toBe(true);
      expect(reponses[5].errors?.[0].extensions.code).toBe('TROP_DE_REQUETES');
      expect(
        reponses[5].errors?.[0].extensions.reessayerDansSecondes,
      ).toBeGreaterThan(0);
      expect(authentification.connexion).toHaveBeenCalledTimes(5);
    });

    it('limite le mot de passe oublié à trois demandes', async () => {
      const mutation =
        'mutation { demanderReinitialisationMotDePasse(email: "x@ecole.sn") }';
      const codes: (string | undefined)[] = [];
      for (let i = 0; i < 4; i++) {
        const corps = (await envoyer(mutation)).body as Reponse;
        codes.push(corps.errors?.[0].extensions.code);
      }

      expect(codes).toEqual([
        undefined,
        undefined,
        undefined,
        'TROP_DE_REQUETES',
      ]);
      expect(reinitialisation.demander).toHaveBeenCalledTimes(3);
    });
  });
});
