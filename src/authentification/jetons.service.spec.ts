import { JwtService } from '@nestjs/jwt';
import { ConfigurationAuthentification } from './configuration-authentification';
import { JetonsService } from './jetons.service';

const encoder = (objet: object) =>
  Buffer.from(JSON.stringify(objet)).toString('base64url');

describe('JetonsService', () => {
  let configuration: ConfigurationAuthentification;
  let service: JetonsService;
  const jwt = new JwtService();

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'x'.repeat(48);
    configuration = new ConfigurationAuthentification();
    service = new JetonsService(jwt, configuration);
  });

  afterEach(() => delete process.env.JWT_ACCESS_SECRET);

  it('signe puis vérifie un jeton, sans donnée personnelle dedans', async () => {
    const jeton = await service.signerAcces('u1');

    await expect(service.verifierAcces(jeton)).resolves.toEqual({
      utilisateurId: 'u1',
      emisLe: expect.any(Number),
    });
    const contenu = JSON.parse(
      Buffer.from(jeton.split('.')[1], 'base64url').toString(),
    );
    expect(Object.keys(contenu).sort()).toEqual([
      'aud',
      'exp',
      'iat',
      'iss',
      'sub',
    ]);
  });

  it('refuse un jeton dont la signature est altérée', async () => {
    const jeton = await service.signerAcces('u1');

    await expect(service.verifierAcces(`${jeton}x`)).resolves.toBeNull();
  });

  it('refuse un jeton signé avec un autre secret', async () => {
    const autre = await jwt.signAsync(
      {},
      {
        subject: 'u1',
        secret: 'y'.repeat(48),
        issuer: configuration.emetteur,
        audience: configuration.audience,
      },
    );

    await expect(service.verifierAcces(autre)).resolves.toBeNull();
  });

  it('refuse un jeton sans signature (alg none)', async () => {
    const sansSignature = `${encoder({ alg: 'none', typ: 'JWT' })}.${encoder({
      sub: 'u1',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 600,
      iss: configuration.emetteur,
      aud: configuration.audience,
    })}.`;

    await expect(service.verifierAcces(sansSignature)).resolves.toBeNull();
  });

  it.each([
    ['expiré', { expiresIn: -10 }],
    ['mauvaise audience', { audience: 'autre' }],
    ['mauvais émetteur', { issuer: 'autre' }],
  ])('refuse un jeton %s', async (_cas, surcharge) => {
    const jeton = await jwt.signAsync(
      {},
      {
        subject: 'u1',
        secret: configuration.secretAcces,
        issuer: configuration.emetteur,
        audience: configuration.audience,
        expiresIn: 600,
        ...surcharge,
      },
    );

    await expect(service.verifierAcces(jeton)).resolves.toBeNull();
  });

  it('refuse une valeur qui n’est pas un jeton', async () => {
    await expect(service.verifierAcces('n-importe-quoi')).resolves.toBeNull();
  });
});

describe('ConfigurationAuthentification', () => {
  afterEach(() => {
    delete process.env.JWT_ACCESS_SECRET;
    process.env.NODE_ENV = 'test';
  });

  it('exige un secret en production', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_ACCESS_SECRET;

    expect(() => new ConfigurationAuthentification()).toThrow(
      'JWT_ACCESS_SECRET',
    );
  });

  it('refuse un secret trop court', () => {
    process.env.JWT_ACCESS_SECRET = 'court';

    expect(() => new ConfigurationAuthentification()).toThrow('32 octets');
  });

  it('génère un secret temporaire hors production', () => {
    delete process.env.JWT_ACCESS_SECRET;

    expect(
      new ConfigurationAuthentification().secretAcces.length,
    ).toBeGreaterThan(32);
  });
});
