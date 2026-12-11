import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { TokensService } from './../src/authentification/jetons.service';
import { AuthenticationGuard } from './../src/authentification/garde-authentification';
import { TerminalConfiguration } from './../src/bornes/configuration-borne';
import { TerminalsService } from './../src/bornes/bornes.service';
import {
  TerminalDeviceResolver,
  TerminalsResolver,
} from './../src/bornes/bornes.resolver';
import { RolesGuard } from './../src/commun/auth/garde-roles';
import { ThrottleGuard } from './../src/commun/debit/garde-debit';
import { THROTTLE_WINDOWS } from './../src/commun/debit/limites';
import { error } from './../src/commun/erreurs/catalogue-erreurs';
import { formatGraphqlError } from './../src/commun/erreurs/formater-erreur-graphql';
import { SettingsService } from './../src/parametres/parametres.service';
import { UsersService } from './../src/utilisateurs/utilisateurs.service';

interface GraphqlResponse {
  errors?: { extensions: { code: string } }[];
  data?: Record<string, unknown>;
}

const PAIR = `mutation { pairTerminal(input: { code: "ABCD2345" }) { sessionExpiresAt terminal { name } } }`;
const QR = `{ qrTerminal { content expiresInMs rotationSeconds terminalName terminalLocation } }`;

describe("Bornes : session d'appareil (e2e GraphQL, services simulés)", () => {
  let app: INestApplication<App>;
  const terminals = {
    pair: jest.fn(),
    authenticateDevice: jest.fn(),
    emitQr: jest.fn(),
    disconnect: jest.fn(),
  };

  const send = (query: string, cookie?: string) => {
    const requete = request(app.getHttpServer()).post('/graphql');
    if (cookie) requete.set('Cookie', cookie);
    return requete.send({ query });
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({ throttlers: THROTTLE_WINDOWS }),
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          context: ({ req, res }: { req: unknown; res: unknown }) => ({
            req,
            res,
          }),
          formatError: formatGraphqlError,
        }),
      ],
      providers: [
        TerminalDeviceResolver,
        TerminalsResolver,
        TerminalConfiguration,
        { provide: APP_GUARD, useClass: ThrottleGuard },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: TerminalsService, useValue: terminals },
        { provide: SettingsService, useValue: { get: jest.fn() } },
        { provide: TokensService, useValue: {} },
        { provide: UsersService, useValue: {} },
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
    terminals.pair.mockResolvedValue({
      terminal: {
        name: 'Entrée',
        tokenExpiresAt: new Date('2026-12-12T08:00:00Z'),
      },
      deviceToken: 'jeton-secret',
    });

    const response = await send(PAIR);
    const cookie = (response.headers['set-cookie'] as unknown as string[])[0];

    expect((response.body as GraphqlResponse).data).toEqual({
      pairTerminal: {
        sessionExpiresAt: '2026-12-12T08:00:00.000Z',
        terminal: { name: 'Entrée' },
      },
    });
    expect(cookie).toContain('jeton_borne=jeton-secret');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/graphql');
    expect(cookie).toContain('Max-Age=34560000');
    expect(JSON.stringify(response.body)).not.toContain('jeton-secret');
  });

  it('ne propose aucun champ jetonAppareil dans le schéma', async () => {
    const response = await send(
      `mutation { pairTerminal(input: { code: "ABCD2345" }) { deviceToken } }`,
    );

    expect((response.body as GraphqlResponse).errors).toBeDefined();
  });

  it('le QR est servi à la borne identifiée par son cookie, sans connexion humaine', async () => {
    terminals.authenticateDevice.mockResolvedValue({ id: 'b1' });
    terminals.emitQr.mockResolvedValue({
      content: 'TT1.b1.5.sig',
      expiresInMs: 12_000,
      rotationSeconds: 30,
      terminalName: 'Entrée',
      terminalLocation: null,
    });

    const response = await send(QR, 'jeton_borne=jeton-secret');

    expect(terminals.authenticateDevice).toHaveBeenCalledWith('jeton-secret');
    expect((response.body as GraphqlResponse).data).toEqual({
      qrTerminal: {
        content: 'TT1.b1.5.sig',
        expiresInMs: 12_000,
        rotationSeconds: 30,
        terminalName: 'Entrée',
        terminalLocation: null,
      },
    });
  });

  it('sans cookie, la borne reçoit TERMINAL_SESSION_INVALID', async () => {
    terminals.authenticateDevice.mockRejectedValue(
      error('TERMINAL_SESSION_INVALID'),
    );

    const response = await send(QR);

    expect(terminals.authenticateDevice).toHaveBeenCalledWith(undefined);
    expect((response.body as GraphqlResponse).errors?.[0].extensions.code).toBe(
      'TERMINAL_SESSION_INVALID',
    );
  });

  it('après révocation, la même borne est refusée et son cookie est effacé', async () => {
    terminals.authenticateDevice.mockRejectedValue(
      error('TERMINAL_SESSION_INVALID'),
    );

    const response = await send(QR, 'jeton_borne=jeton-revoque');
    const cookie = (response.headers['set-cookie'] as unknown as string[])[0];

    expect((response.body as GraphqlResponse).errors?.[0].extensions.code).toBe(
      'TERMINAL_SESSION_INVALID',
    );
    expect(terminals.emitQr).not.toHaveBeenCalled();
    expect(cookie).toMatch(/jeton_borne=;/);
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it("les opérations d'administration restent fermées à l'appareil", async () => {
    const response = await send(
      '{ terminals { total } }',
      'jeton_borne=jeton-secret',
    );

    expect((response.body as GraphqlResponse).errors?.[0].extensions.code).toBe(
      'NOT_AUTHENTICATED',
    );
  });

  it("la déconnexion d'une borne est réservée à l'admin, pas à l'appareil", async () => {
    const response = await send(
      'mutation { disconnectTerminal(id: "b1") { id } }',
      'jeton_borne=jeton-secret',
    );

    expect((response.body as GraphqlResponse).errors?.[0].extensions.code).toBe(
      'NOT_AUTHENTICATED',
    );
    expect(terminals.disconnect).not.toHaveBeenCalled();
  });
});
