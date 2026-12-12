import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AuthenticationResolver } from './../src/authentification/authentification.resolver';
import { AuthenticationService } from './../src/authentification/authentification.service';
import { AuthenticationConfiguration } from './../src/authentification/configuration-authentification';
import { AuthenticationGuard } from './../src/authentification/garde-authentification';
import { TokensService } from './../src/authentification/jetons.service';
import { PasswordResetService } from './../src/authentification/reinitialisation.service';
import { RolesGuard } from './../src/commun/auth/garde-roles';
import { Role } from './../src/commun/auth/role.enum';
import { ThrottleGuard } from './../src/commun/debit/garde-debit';
import { THROTTLE_WINDOWS } from './../src/commun/debit/limites';
import { formatGraphqlError } from './../src/commun/erreurs/formater-erreur-graphql';
import { TeachersRepository } from './../src/professeurs/professeurs.repository';
import { UsersService } from './../src/utilisateurs/utilisateurs.service';

interface GraphqlResponse {
  errors?: { extensions: { code: string; retryInSeconds?: number } }[];
  data?: Record<string, unknown>;
}

const LOGIN = `mutation { login(input: { email: "awa@ecole.sn", password: "Secret-Solide-2026" }) { accessToken expiresIn } }`;

describe('Authentification (e2e GraphQL, services simulés)', () => {
  let app: INestApplication<App>;
  const authentication = {
    login: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
    changePassword: jest.fn(),
  };
  const reset = { request: jest.fn(), reset: jest.fn() };
  const users = { findActive: jest.fn(), find: jest.fn() };
  const teachers = { findByUserId: jest.fn() };

  const session = {
    accessToken: 'jwt',
    expiresIn: 900,
    refreshToken: 'refresh-secret',
    user: { id: 'u1', role: Role.ADMIN },
  };

  const send = (query: string, entetes: Record<string, string> = {}) => {
    const requete = request(app.getHttpServer()).post('/graphql');
    Object.entries(entetes).forEach(([key, value]) => {
      requete.set(key, value);
    });
    return requete.send({ query });
  };

  beforeEach(async () => {
    process.env.JWT_ACCESS_SECRET = 'x'.repeat(48);
    const module = await Test.createTestingModule({
      imports: [
        JwtModule.register({}),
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
        AuthenticationResolver,
        AuthenticationConfiguration,
        TokensService,
        { provide: APP_GUARD, useClass: ThrottleGuard },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: AuthenticationService, useValue: authentication },
        { provide: PasswordResetService, useValue: reset },
        { provide: UsersService, useValue: users },
        { provide: TeachersRepository, useValue: teachers },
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
    authentication.login.mockResolvedValue(session);
  });

  afterEach(async () => {
    await app.close();
    jest.resetAllMocks();
    delete process.env.JWT_ACCESS_SECRET;
  });

  it('la connexion est publique et pose un cookie de rafraîchissement sécurisé', async () => {
    const response = await send(LOGIN);
    const cookie = (response.headers['set-cookie'] as unknown as string[])[0];

    expect((response.body as GraphqlResponse).data).toEqual({
      login: { accessToken: 'jwt', expiresIn: 900 },
    });
    expect(cookie).toContain('jeton_rafraichissement=refresh-secret');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/graphql');
    expect(JSON.stringify(response.body)).not.toContain('refresh-secret');
  });

  it('refuse `moi` sans jeton : tout est fermé par défaut', async () => {
    const response = await send('{ me { email } }');

    expect((response.body as GraphqlResponse).errors?.[0].extensions.code).toBe(
      'NOT_AUTHENTICATED',
    );
  });

  it('transmet le cookie de rafraîchissement au service et le fait tourner', async () => {
    authentication.refresh.mockResolvedValue({
      ...session,
      refreshToken: 'nouveau-secret',
    });

    const response = await send('mutation { refreshSession { expiresIn } }', {
      Cookie: 'jeton_rafraichissement=ancien-secret',
      Origin: 'http://localhost:4200',
    });

    expect(authentication.refresh).toHaveBeenCalledWith(
      'ancien-secret',
      expect.anything(),
    );
    expect(
      (response.headers['set-cookie'] as unknown as string[])[0],
    ).toContain('nouveau-secret');
  });

  it('refuse le rafraîchissement depuis une origine étrangère', async () => {
    const response = await send('mutation { refreshSession { expiresIn } }', {
      Cookie: 'jeton_rafraichissement=ancien-secret',
      Origin: 'http://evil.example',
    });

    expect((response.body as GraphqlResponse).errors?.[0].extensions.code).toBe(
      'FORBIDDEN',
    );
    expect(authentication.refresh).not.toHaveBeenCalled();
  });

  it('la déconnexion efface le cookie', async () => {
    const response = await send('mutation { logout }', {
      Cookie: 'jeton_rafraichissement=secret',
    });

    expect(authentication.logout).toHaveBeenCalledWith('secret');
    expect(
      (response.headers['set-cookie'] as unknown as string[])[0],
    ).toContain('jeton_rafraichissement=;');
  });

  it('le mot de passe oublié répond toujours true', async () => {
    const response = await send(
      'mutation { requestPasswordReset(email: "x@ecole.sn") }',
    );

    expect((response.body as GraphqlResponse).data).toEqual({
      requestPasswordReset: true,
    });
  });

  describe('limitation de débit', () => {
    it('bloque la sixième connexion de la minute avec un délai pour réessayer', async () => {
      const responses: GraphqlResponse[] = [];
      for (let i = 0; i < 6; i++) {
        responses.push((await send(LOGIN)).body as GraphqlResponse);
      }

      expect(responses.slice(0, 5).every((r) => !r.errors)).toBe(true);
      expect(responses[5].errors?.[0].extensions.code).toBe(
        'TOO_MANY_REQUESTS',
      );
      expect(
        responses[5].errors?.[0].extensions.retryInSeconds,
      ).toBeGreaterThan(0);
      expect(authentication.login).toHaveBeenCalledTimes(5);
    });

    it('limite le mot de passe oublié à trois demandes', async () => {
      const mutation = 'mutation { requestPasswordReset(email: "x@ecole.sn") }';
      const codes: (string | undefined)[] = [];
      for (let i = 0; i < 4; i++) {
        const body = (await send(mutation)).body as GraphqlResponse;
        codes.push(body.errors?.[0].extensions.code);
      }

      expect(codes).toEqual([
        undefined,
        undefined,
        undefined,
        'TOO_MANY_REQUESTS',
      ]);
      expect(reset.request).toHaveBeenCalledTimes(3);
    });
  });
});
