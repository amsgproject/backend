import { randomBytes, scryptSync } from 'node:crypto';
import { ServiceHachage } from './service-hachage';

describe('ServiceHachage', () => {
  const service = new ServiceHachage();

  describe('mots de passe', () => {
    it('ne stocke jamais le mot de passe en clair et sale chaque hachage', async () => {
      const premier = await service.hacher('Secret123');
      const second = await service.hacher('Secret123');

      expect(premier).not.toContain('Secret123');
      expect(premier).not.toBe(second);
    });

    it('vérifie le bon mot de passe et refuse le mauvais', async () => {
      const hache = await service.hacher('Secret123');

      await expect(service.verifier('Secret123', hache)).resolves.toBe(true);
      await expect(service.verifier('autre', hache)).resolves.toBe(false);
    });

    it('écrit les paramètres dans le haché (format versionné)', async () => {
      const hache = await service.hacher('Secret123');

      expect(hache).toMatch(/^scrypt\$65536\$8\$1\$/);
      expect(service.doitEtreRehache(hache)).toBe(false);
    });

    it("vérifie encore l'ancien format et demande son ré-hachage", async () => {
      const sel = randomBytes(16);
      const cle = scryptSync('Ancien123', sel, 64);
      const ancien = `scrypt$${sel.toString('base64')}$${cle.toString('base64')}`;

      await expect(service.verifier('Ancien123', ancien)).resolves.toBe(true);
      await expect(service.verifier('autre', ancien)).resolves.toBe(false);
      expect(service.doitEtreRehache(ancien)).toBe(true);
    });

    it.each([
      '',
      'inconnu',
      'bcrypt$a$b',
      'scrypt$seulement',
      'scrypt$0$8$1$c2Vs$Y2xl',
    ])('refuse proprement un haché invalide : "%s"', async (hacheInvalide) => {
      await expect(service.verifier('Secret123', hacheInvalide)).resolves.toBe(
        false,
      );
    });
  });

  describe('codes et jetons', () => {
    it('génère un mot de passe temporaire de 14 caractères sans caractères ambigus', () => {
      const motDePasse = service.genererMotDePasseTemporaire();

      expect(motDePasse).toHaveLength(14);
      expect(motDePasse).toMatch(/^[A-HJ-NP-Za-km-z2-9]+$/);
    });

    it("génère un code d'appairage de 8 caractères, différent à chaque appel", () => {
      const codes = new Set(
        Array.from({ length: 50 }, () => service.genererCodeAppairage()),
      );

      expect(codes.size).toBe(50);
      [...codes].forEach((code) => expect(code).toHaveLength(8));
    });

    it('génère des jetons longs et uniques', () => {
      expect(service.genererJeton()).not.toBe(service.genererJeton());
      expect(service.genererJeton().length).toBeGreaterThanOrEqual(43);
    });

    it('calcule une empreinte stable qui ne contient pas le secret', () => {
      const empreinte = service.empreinte('CODE1234');

      expect(empreinte).toBe(service.empreinte('CODE1234'));
      expect(empreinte).toHaveLength(64);
      expect(empreinte).not.toContain('CODE1234');
    });
  });
});
