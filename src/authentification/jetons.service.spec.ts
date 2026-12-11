import { JwtService } from '@nestjs/jwt';
import { AuthenticationConfiguration } from './configuration-authentification';
import { TokensService } from './jetons.service';

const encode = (objet: object) =>
  Buffer.from(JSON.stringify(objet)).toString('base64url');

describe('TokensService', () => {
  let configuration: AuthenticationConfiguration;
  let service: TokensService;
  const jwt = new JwtService();

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'x'.repeat(48);
    configuration = new AuthenticationConfiguration();
    service = new TokensService(jwt, configuration);
  });

  afterEach(() => delete process.env.JWT_ACCESS_SECRET);

  it('signe puis vérifie un jeton, sans donnée personnelle dedans', async () => {
    const token = await service.signAccess('u1');

    await expect(service.verifyAccess(token)).resolves.toEqual({
      userId: 'u1',
      issuedAt: expect.any(Number),
    });
    const content = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString(),
    );
    expect(Object.keys(content).sort()).toEqual([
      'aud',
      'exp',
      'iat',
      'iss',
      'sub',
    ]);
  });

  it('refuse un jeton dont la signature est altérée', async () => {
    const token = await service.signAccess('u1');

    await expect(service.verifyAccess(`${token}x`)).resolves.toBeNull();
  });

  it('refuse un jeton signé avec un autre secret', async () => {
    const other = await jwt.signAsync(
      {},
      {
        subject: 'u1',
        secret: 'y'.repeat(48),
        issuer: configuration.issuer,
        audience: configuration.audience,
      },
    );

    await expect(service.verifyAccess(other)).resolves.toBeNull();
  });

  it('refuse un jeton sans signature (alg none)', async () => {
    const withoutSignature = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
      sub: 'u1',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 600,
      iss: configuration.issuer,
      aud: configuration.audience,
    })}.`;

    await expect(service.verifyAccess(withoutSignature)).resolves.toBeNull();
  });

  it.each([
    ['expiré', { expiresIn: -10 }],
    ['mauvaise audience', { audience: 'other' }],
    ['mauvais émetteur', { issuer: 'other' }],
  ])('refuse un jeton %s', async (_cas, override) => {
    const token = await jwt.signAsync(
      {},
      {
        subject: 'u1',
        secret: configuration.accessSecret,
        issuer: configuration.issuer,
        audience: configuration.audience,
        expiresIn: 600,
        ...override,
      },
    );

    await expect(service.verifyAccess(token)).resolves.toBeNull();
  });

  it('refuse une valeur qui n’est pas un jeton', async () => {
    await expect(service.verifyAccess('n-importe-quoi')).resolves.toBeNull();
  });
});

describe('AuthenticationConfiguration', () => {
  afterEach(() => {
    delete process.env.JWT_ACCESS_SECRET;
    process.env.NODE_ENV = 'test';
  });

  it('exige un secret en production', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_ACCESS_SECRET;

    expect(() => new AuthenticationConfiguration()).toThrow(
      'JWT_ACCESS_SECRET',
    );
  });

  it('refuse un secret trop court', () => {
    process.env.JWT_ACCESS_SECRET = 'court';

    expect(() => new AuthenticationConfiguration()).toThrow('32 octets');
  });

  it('génère un secret temporaire hors production', () => {
    delete process.env.JWT_ACCESS_SECRET;

    expect(
      new AuthenticationConfiguration().accessSecret.length,
    ).toBeGreaterThan(32);
  });
});
