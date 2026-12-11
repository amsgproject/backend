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
import { SettingsResolver } from './../src/parametres/parametres.resolver';
import { SettingsService } from './../src/parametres/parametres.service';
import { UsersService } from './../src/utilisateurs/utilisateurs.service';

interface GraphqlResponse {
  errors?: { extensions: { code: string } }[];
  data?: Record<string, unknown>;
}

const LIST = `{ settings { key group unit value defaultValue min max customized } }`;
const UPDATE = `mutation ($input: UpdateSettingInput!) { updateSetting(input: $input) { key value customized } }`;
const RESET = `mutation { resetSetting(key: "terminal.qrRotationSeconds") { key value customized } }`;

describe('Paramétrage (e2e GraphQL, service simulé)', () => {
  let app: INestApplication<App>;
  let token: string | undefined;
  const settings = { list: jest.fn(), update: jest.fn(), reset: jest.fn() };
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
        SettingsResolver,
        RolesGuard,
        AuthenticationConfiguration,
        TokensService,
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: SettingsService, useValue: settings },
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
    query: string,
    variables: object = {},
  ): Promise<GraphqlResponse> => {
    const requete = request(app.getHttpServer()).post('/graphql');
    if (token) requete.set('Authorization', `Bearer ${token}`);
    const response = await requete.send({ query, variables });
    return response.body as GraphqlResponse;
  };

  afterEach(async () => {
    await app.close();
    jest.resetAllMocks();
  });

  describe('sans connexion', () => {
    beforeEach(() => start());

    it('refuse la lecture et la modification', async () => {
      for (const query of [LIST, RESET]) {
        const response = await send(query);
        expect(response.errors?.[0].extensions.code).toBe('NOT_AUTHENTICATED');
      }
      expect(settings.list).not.toHaveBeenCalled();
    });
  });

  describe.each([Role.TEACHER, Role.MANAGER])(
    'connecté en tant que %s',
    (role) => {
      beforeEach(() => start(role));

      it('refuse le paramétrage, réservé à l’administrateur', async () => {
        const response = await send(UPDATE, {
          input: { key: 'terminal.qrRotationSeconds', value: 60 },
        });

        expect(response.errors?.[0].extensions.code).toBe('FORBIDDEN');
        expect(settings.update).not.toHaveBeenCalled();
      });
    },
  );

  describe('connecté en tant que ADMIN', () => {
    beforeEach(() => start(Role.ADMIN));

    it('liste les paramètres', async () => {
      settings.list.mockResolvedValue([
        {
          key: 'terminal.qrRotationSeconds',
          group: 'Bornes',
          label: 'l',
          description: 'd',
          unit: 'SECONDS',
          value: 30,
          defaultValue: 30,
          min: 10,
          max: 3600,
          customized: false,
        },
      ]);

      const response = await send(LIST);

      expect(response.data?.settings).toEqual([
        {
          key: 'terminal.qrRotationSeconds',
          group: 'Bornes',
          unit: 'SECONDS',
          value: 30,
          defaultValue: 30,
          min: 10,
          max: 3600,
          customized: false,
        },
      ]);
    });

    it('modifie un paramètre en transmettant son auteur', async () => {
      settings.update.mockResolvedValue({
        key: 'terminal.qrRotationSeconds',
        value: 60,
        customized: true,
      });

      const response = await send(UPDATE, {
        input: { key: ' terminal.qrRotationSeconds ', value: 60 },
      });

      expect(settings.update).toHaveBeenCalledWith(
        'terminal.qrRotationSeconds',
        60,
        'actor',
      );
      expect(response.data?.updateSetting).toEqual({
        key: 'terminal.qrRotationSeconds',
        value: 60,
        customized: true,
      });
    });

    it('refuse une valeur qui n’est pas un entier', async () => {
      const response = await send(UPDATE, {
        input: { key: 'terminal.qrRotationSeconds', value: 12.5 },
      });

      expect(response.errors).toBeDefined();
      expect(settings.update).not.toHaveBeenCalled();
    });

    it('remet un paramètre à sa valeur par défaut', async () => {
      settings.reset.mockResolvedValue({
        key: 'terminal.qrRotationSeconds',
        value: 30,
        customized: false,
      });

      const response = await send(RESET);

      expect(settings.reset).toHaveBeenCalledWith('terminal.qrRotationSeconds');
      expect(response.data?.resetSetting).toMatchObject({ customized: false });
    });
  });
});
