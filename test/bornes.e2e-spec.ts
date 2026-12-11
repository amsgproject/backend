import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { JetonsService } from './../src/authentification/jetons.service';
import { GardeAuthentification } from './../src/authentification/garde-authentification';
import { ConfigurationBorne } from './../src/bornes/configuration-borne';
import { BornesService } from './../src/bornes/bornes.service';
import {
  AppareilBorneResolver,
  BornesResolver,
} from './../src/bornes/bornes.resolver';
import { GardeRoles } from './../src/commun/auth/garde-roles';
import { GardeDebit } from './../src/commun/debit/garde-debit';
import { FENETRES_DEBIT } from './../src/commun/debit/limites';
import { erreur } from './../src/commun/erreurs/catalogue-erreurs';
import { formaterErreurGraphql } from './../src/commun/erreurs/formater-erreur-graphql';
import { UtilisateursService } from './../src/utilisateurs/utilisateurs.service';

interface Reponse {
  errors?: { extensions: { code: string } }[];
  data?: Record<string, unknown>;
}

const APPAIRER = `mutation { appairerBorne(entree: { code: "ABCD2345" }) { sessionExpireLe borne { nom } } }`;
const QR = `{ qrBorne { contenu expireDansMs rotationSecondes nomBorne emplacementBorne } }`;

describe("Bornes : session d'appareil (e2e GraphQL, services simulés)", () => {
  let app: INestApplication<App>;
  const bornes = {
    appairer: jest.fn(),
    authentifierAppareil: jest.fn(),
    emettreQr: jest.fn(),
  };

  const envoyer = (query: string, cookie?: string) => {
    const requete = request(app.getHttpServer()).post('/graphql');
    if (cookie) requete.set('Cookie', cookie);
    return requete.send({ query });
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [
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
        AppareilBorneResolver,
        BornesResolver,
        ConfigurationBorne,
        { provide: APP_GUARD, useClass: GardeDebit },
        { provide: APP_GUARD, useClass: GardeAuthentification },
        { provide: APP_GUARD, useClass: GardeRoles },
        { provide: BornesService, useValue: bornes },
        { provide: JetonsService, useValue: {} },
        { provide: UtilisateursService, useValue: {} },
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
  });

  afterEach(async () => {
    await app.close();
    jest.resetAllMocks();
  });

  it("l'appairage est public, pose un cookie HttpOnly et ne renvoie jamais le jeton", async () => {
    bornes.appairer.mockResolvedValue({
      borne: { nom: 'Entrée', jetonExpireLe: new Date('2026-12-12T08:00:00Z') },
      jetonAppareil: 'jeton-secret',
    });

    const reponse = await envoyer(APPAIRER);
    const cookie = (reponse.headers['set-cookie'] as unknown as string[])[0];

    expect((reponse.body as Reponse).data).toEqual({
      appairerBorne: {
        sessionExpireLe: '2026-12-12T08:00:00.000Z',
        borne: { nom: 'Entrée' },
      },
    });
    expect(cookie).toContain('jeton_borne=jeton-secret');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/graphql');
    expect(cookie).toContain('Max-Age=43200');
    expect(JSON.stringify(reponse.body)).not.toContain('jeton-secret');
  });

  it('ne propose aucun champ jetonAppareil dans le schéma', async () => {
    const reponse = await envoyer(
      `mutation { appairerBorne(entree: { code: "ABCD2345" }) { jetonAppareil } }`,
    );

    expect((reponse.body as Reponse).errors).toBeDefined();
  });

  it('le QR est servi à la borne identifiée par son cookie, sans connexion humaine', async () => {
    bornes.authentifierAppareil.mockResolvedValue({ id: 'b1' });
    bornes.emettreQr.mockReturnValue({
      contenu: 'TT1.b1.5.sig',
      expireDansMs: 12_000,
      rotationSecondes: 30,
      nomBorne: 'Entrée',
      emplacementBorne: null,
    });

    const reponse = await envoyer(QR, 'jeton_borne=jeton-secret');

    expect(bornes.authentifierAppareil).toHaveBeenCalledWith('jeton-secret');
    expect((reponse.body as Reponse).data).toEqual({
      qrBorne: {
        contenu: 'TT1.b1.5.sig',
        expireDansMs: 12_000,
        rotationSecondes: 30,
        nomBorne: 'Entrée',
        emplacementBorne: null,
      },
    });
  });

  it('sans cookie, la borne reçoit SESSION_BORNE_INVALIDE', async () => {
    bornes.authentifierAppareil.mockRejectedValue(
      erreur('SESSION_BORNE_INVALIDE'),
    );

    const reponse = await envoyer(QR);

    expect(bornes.authentifierAppareil).toHaveBeenCalledWith(undefined);
    expect((reponse.body as Reponse).errors?.[0].extensions.code).toBe(
      'SESSION_BORNE_INVALIDE',
    );
  });

  it('après révocation, la même borne est refusée et son cookie est effacé', async () => {
    bornes.authentifierAppareil.mockRejectedValue(
      erreur('SESSION_BORNE_INVALIDE'),
    );

    const reponse = await envoyer(QR, 'jeton_borne=jeton-revoque');
    const cookie = (reponse.headers['set-cookie'] as unknown as string[])[0];

    expect((reponse.body as Reponse).errors?.[0].extensions.code).toBe(
      'SESSION_BORNE_INVALIDE',
    );
    expect(bornes.emettreQr).not.toHaveBeenCalled();
    expect(cookie).toMatch(/jeton_borne=;/);
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it("les opérations d'administration restent fermées à l'appareil", async () => {
    const reponse = await envoyer(
      '{ bornes { total } }',
      'jeton_borne=jeton-secret',
    );

    expect((reponse.body as Reponse).errors?.[0].extensions.code).toBe(
      'NON_AUTHENTIFIE',
    );
  });
});
