import { randomBytes, scryptSync } from 'node:crypto';
import { HashingService } from './service-hachage';

describe('HashingService', () => {
  const service = new HashingService();

  describe('mots de passe', () => {
    it('ne stocke jamais le mot de passe en clair et sale chaque hachage', async () => {
      const first = await service.hashPassword('Secret123');
      const second = await service.hashPassword('Secret123');

      expect(first).not.toContain('Secret123');
      expect(first).not.toBe(second);
    });

    it('vérifie le bon mot de passe et refuse le mauvais', async () => {
      const hashed = await service.hashPassword('Secret123');

      await expect(service.verify('Secret123', hashed)).resolves.toBe(true);
      await expect(service.verify('other', hashed)).resolves.toBe(false);
    });

    it('écrit les paramètres dans le haché (format versionné)', async () => {
      const hashed = await service.hashPassword('Secret123');

      expect(hashed).toMatch(/^scrypt\$65536\$8\$1\$/);
      expect(service.mustBeRehashed(hashed)).toBe(false);
    });

    it("vérifie encore l'ancien format et demande son ré-hachage", async () => {
      const salt = randomBytes(16);
      const key = scryptSync('Ancien123', salt, 64);
      const old = `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;

      await expect(service.verify('Ancien123', old)).resolves.toBe(true);
      await expect(service.verify('other', old)).resolves.toBe(false);
      expect(service.mustBeRehashed(old)).toBe(true);
    });

    it.each([
      '',
      'inconnu',
      'bcrypt$a$b',
      'scrypt$seulement',
      'scrypt$0$8$1$c2Vs$Y2xl',
    ])('refuse proprement un haché invalide : "%s"', async (invalidHash) => {
      await expect(service.verify('Secret123', invalidHash)).resolves.toBe(
        false,
      );
    });
  });

  describe('codes et jetons', () => {
    it('génère un mot de passe temporaire de 14 caractères sans caractères ambigus', () => {
      const password = service.generateTemporaryPassword();

      expect(password).toHaveLength(14);
      expect(password).toMatch(/^[A-HJ-NP-Za-km-z2-9]+$/);
    });

    it("génère un code d'appairage de 8 caractères, différent à chaque appel", () => {
      const codes = new Set(
        Array.from({ length: 50 }, () => service.generatePairingCode()),
      );

      expect(codes.size).toBe(50);
      [...codes].forEach((code) => expect(code).toHaveLength(8));
    });

    it('génère des jetons longs et uniques', () => {
      expect(service.generateToken()).not.toBe(service.generateToken());
      expect(service.generateToken().length).toBeGreaterThanOrEqual(43);
    });

    it('calcule une empreinte stable qui ne contient pas le secret', () => {
      const hash = service.hash('CODE1234');

      expect(hash).toBe(service.hash('CODE1234'));
      expect(hash).toHaveLength(64);
      expect(hash).not.toContain('CODE1234');
    });
  });
});
