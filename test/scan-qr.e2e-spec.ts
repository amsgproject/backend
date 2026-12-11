import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { GraphQLModule } from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AuthenticationConfiguration } from './../src/authentification/configuration-authentification';
import { AuthenticationGuard } from './../src/authentification/garde-authentification';
import { TokensService } from './../src/authentification/jetons.service';
import { RolesGuard } from './../src/commun/auth/garde-roles';
import { Role } from './../src/commun/auth/role.enum';
import { formatGraphqlError } from './../src/commun/erreurs/formater-erreur-graphql';
import { TerminalScanResolver } from './../src/bornes/bornes.resolver';
import { TerminalsService } from './../src/bornes/bornes.service';
import { error } from './../src/commun/erreurs/catalogue-erreurs';
import { UsersService } from './../src/utilisateurs/utilisateurs.service';

interface GraphqlResponse {
  errors?: { extensions: { code: string } }[];
  data?: Record<string, unknown>;
}

const CHECK = `query ($input: CheckTerminalQrInput!) { checkTerminalQr(input: $input) { terminalName terminalLocation } }`;
const input = { content: 'TT1.b1.5.signature' };

describe('Scan du QR de la borne (e2e GraphQL, service simulé)', () => {
  let app: INestApplication<App>;
  let token: string | undefined;
  const terminals = { checkQr: jest.fn() };
  const users = { findActive: jest.fn() };

  const start = async (role?: Role) => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        JwtModule.register({}),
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
        TerminalScanResolver,
        RolesGuard,
        AuthenticationConfiguration,
        TokensService,
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: TerminalsService, useValue: terminals },
        { provide: UsersService, useValue: users },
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

    token = undefined;
    if (role) {
      users.findActive.mockResolvedValue({
        id: 'actor',
        role,
        active: true,
        mustChangePassword: false,
        sessionsValidSince: null,
      } as never);
      token = await module.get(TokensService).signAccess('actor');
    }
  };

  const send = async (
    variables: object = { input },
  ): Promise<GraphqlResponse> => {
    const requete = request(app.getHttpServer()).post('/graphql');
    if (token) requete.set('Authorization', `Bearer ${token}`);
    const response = await requete.send({ query: CHECK, variables });
    return response.body as GraphqlResponse;
  };

  afterEach(async () => {
    await app.close();
    jest.resetAllMocks();
  });

  it('refuse sans connexion', async () => {
    await start();

    const response = await send();

    expect(response.errors?.[0].extensions.code).toBe('NOT_AUTHENTICATED');
    expect(terminals.checkQr).not.toHaveBeenCalled();
  });

  it('refuse un gestionnaire : le scan est réservé aux professeurs', async () => {
    await start(Role.MANAGER);

    const response = await send();

    expect(response.errors?.[0].extensions.code).toBe('FORBIDDEN');
    expect(terminals.checkQr).not.toHaveBeenCalled();
  });

  it.each([Role.TEACHER, Role.ADMIN])(
    'renvoie la borne reconnue à un %s',
    async (role) => {
      await start(role);
      terminals.checkQr.mockResolvedValue({
        terminalName: 'Entrée',
        terminalLocation: 'Hall',
      });

      const response = await send();

      expect(terminals.checkQr).toHaveBeenCalledWith('TT1.b1.5.signature');
      expect(response.data?.checkTerminalQr).toEqual({
        terminalName: 'Entrée',
        terminalLocation: 'Hall',
      });
    },
  );

  it('renvoie TERMINAL_QR_INVALID pour un QR refusé', async () => {
    await start(Role.TEACHER);
    terminals.checkQr.mockRejectedValue(error('TERMINAL_QR_INVALID'));

    const response = await send();

    expect(response.errors?.[0].extensions.code).toBe('TERMINAL_QR_INVALID');
  });

  it('refuse un contenu vide ou démesuré sans interroger le service', async () => {
    await start(Role.TEACHER);

    for (const content of ['', 'x'.repeat(301)]) {
      const response = await send({ input: { content } });
      expect(response.errors).toBeDefined();
    }
    expect(terminals.checkQr).not.toHaveBeenCalled();
  });
});
