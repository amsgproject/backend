import { randomBytes } from 'node:crypto';
import { EncryptionService } from './service-chiffrement';

describe('EncryptionService', () => {
  const env = { ...process.env };

  afterEach(() => {
    process.env = { ...env };
  });

  it('chiffre puis déchiffre, sans laisser le texte en clair', () => {
    process.env.CLE_CHIFFREMENT = randomBytes(32).toString('base64');
    const service = new EncryptionService();

    const encrypted = service.encrypt('CODE1234');

    expect(encrypted).not.toContain('CODE1234');
    expect(service.decrypt(encrypted)).toBe('CODE1234');
  });

  it('produit une valeur différente à chaque chiffrement', () => {
    process.env.CLE_CHIFFREMENT = randomBytes(32).toString('base64');
    const service = new EncryptionService();

    expect(service.encrypt('CODE1234')).not.toBe(service.encrypt('CODE1234'));
  });

  it('refuse de déchiffrer avec une autre clé ou une valeur altérée', () => {
    process.env.CLE_CHIFFREMENT = randomBytes(32).toString('base64');
    const encrypted = new EncryptionService().encrypt('CODE1234');

    process.env.CLE_CHIFFREMENT = randomBytes(32).toString('base64');
    const other = new EncryptionService();

    expect(other.decrypt(encrypted)).toBeNull();
    expect(other.decrypt('n.importe.quoi')).toBeNull();
    expect(other.decrypt('')).toBeNull();
  });

  it('rejette une clé de mauvaise taille', () => {
    process.env.CLE_CHIFFREMENT = Buffer.from('trop-courte').toString('base64');

    expect(() => new EncryptionService()).toThrow('32 octets');
  });

  it('exige une clé en production', () => {
    delete process.env.CLE_CHIFFREMENT;
    process.env.NODE_ENV = 'production';

    expect(() => new EncryptionService()).toThrow('obligatoire');
  });

  it('crée une clé temporaire hors production', () => {
    delete process.env.CLE_CHIFFREMENT;
    process.env.NODE_ENV = 'development';
    const service = new EncryptionService();

    expect(service.decrypt(service.encrypt('x'))).toBe('x');
  });

  describe('signer', () => {
    const create = (key = randomBytes(32).toString('base64')) => {
      process.env.CLE_CHIFFREMENT = key;
      return new EncryptionService();
    };

    it('est stable pour une même clé, un même usage et les mêmes données', () => {
      const key = randomBytes(32).toString('base64');

      expect(create(key).signer('qr', 'a.1')).toBe(
        create(key).signer('qr', 'a.1'),
      );
    });

    it("change avec les données, avec l'usage et avec la clé", () => {
      const service = create();
      const reference = service.signer('qr', 'a.1');

      expect(service.signer('qr', 'a.2')).not.toBe(reference);
      expect(service.signer('other', 'a.1')).not.toBe(reference);
      expect(create().signer('qr', 'a.1')).not.toBe(reference);
    });

    it('produit du base64url sans point, utilisable dans un QR', () => {
      expect(create().signer('qr', 'a.1')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });
  });
});
