import { randomBytes } from 'node:crypto';
import { ServiceChiffrement } from './service-chiffrement';

describe('ServiceChiffrement', () => {
  const env = { ...process.env };

  afterEach(() => {
    process.env = { ...env };
  });

  it('chiffre puis déchiffre, sans laisser le texte en clair', () => {
    process.env.CLE_CHIFFREMENT = randomBytes(32).toString('base64');
    const service = new ServiceChiffrement();

    const chiffre = service.chiffrer('CODE1234');

    expect(chiffre).not.toContain('CODE1234');
    expect(service.dechiffrer(chiffre)).toBe('CODE1234');
  });

  it('produit une valeur différente à chaque chiffrement', () => {
    process.env.CLE_CHIFFREMENT = randomBytes(32).toString('base64');
    const service = new ServiceChiffrement();

    expect(service.chiffrer('CODE1234')).not.toBe(service.chiffrer('CODE1234'));
  });

  it('refuse de déchiffrer avec une autre clé ou une valeur altérée', () => {
    process.env.CLE_CHIFFREMENT = randomBytes(32).toString('base64');
    const chiffre = new ServiceChiffrement().chiffrer('CODE1234');

    process.env.CLE_CHIFFREMENT = randomBytes(32).toString('base64');
    const autre = new ServiceChiffrement();

    expect(autre.dechiffrer(chiffre)).toBeNull();
    expect(autre.dechiffrer('n.importe.quoi')).toBeNull();
    expect(autre.dechiffrer('')).toBeNull();
  });

  it('rejette une clé de mauvaise taille', () => {
    process.env.CLE_CHIFFREMENT = Buffer.from('trop-courte').toString('base64');

    expect(() => new ServiceChiffrement()).toThrow('32 octets');
  });

  it('exige une clé en production', () => {
    delete process.env.CLE_CHIFFREMENT;
    process.env.NODE_ENV = 'production';

    expect(() => new ServiceChiffrement()).toThrow('obligatoire');
  });

  it('crée une clé temporaire hors production', () => {
    delete process.env.CLE_CHIFFREMENT;
    process.env.NODE_ENV = 'development';
    const service = new ServiceChiffrement();

    expect(service.dechiffrer(service.chiffrer('x'))).toBe('x');
  });
});
