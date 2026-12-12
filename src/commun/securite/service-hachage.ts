import { Injectable } from '@nestjs/common';
import {
  createHash,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';

interface ScryptParameters {
  N: number;
  r: number;
  p: number;
}

/** Paramètres actuels : coût mémoire 128 * N * r = 64 Mio. Les anciens hachés restent vérifiables. */
const CURRENT_PARAMETERS: ScryptParameters = { N: 65536, r: 8, p: 1 };
/** Format historique `scrypt$sel$cle`, calculé avec les valeurs par défaut de Node. */
const LEGACY_PARAMETERS: ScryptParameters = { N: 16384, r: 8, p: 1 };

const deriveKey = (
  secret: string,
  salt: Buffer,
  length: number,
  parameters: ScryptParameters,
): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scrypt(
      secret,
      salt,
      length,
      { ...parameters, maxmem: 256 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );

interface DecodedHash {
  parameters: ScryptParameters;
  salt: string;
  key: string;
}

/** Lit `scrypt$N$r$p$sel$cle` (actuel) ou `scrypt$sel$cle` (historique). */
const decoder = (hashed: string): DecodedHash | null => {
  const [algorithme, ...fields] = hashed.split('$');
  if (algorithme !== ALGORITHME) return null;
  if (fields.length === 2) {
    return {
      parameters: LEGACY_PARAMETERS,
      salt: fields[0],
      key: fields[1],
    };
  }
  if (fields.length !== 5) return null;
  const [N, r, p, salt, key] = fields;
  const parameters = { N: Number(N), r: Number(r), p: Number(p) };
  if (Object.values(parameters).some((v) => !Number.isInteger(v) || v < 1))
    return null;
  return { parameters, salt, key };
};

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;
const ALGORITHME = 'scrypt';
// Sans caractères ambigus (0/O, 1/l/I) pour pouvoir être recopié ou dicté.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/**
 * Hachage sans dépendance externe (module `crypto` de Node).
 * - mots de passe : scrypt salé, lent volontairement ;
 * - codes et jetons aléatoires : empreinte SHA-256 (le secret est déjà imprévisible).
 */
@Injectable()
export class HashingService {
  async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(SALT_LENGTH);
    const key = await deriveKey(password, salt, KEY_LENGTH, CURRENT_PARAMETERS);
    const { N, r, p } = CURRENT_PARAMETERS;
    return [
      ALGORITHME,
      N,
      r,
      p,
      salt.toString('base64'),
      key.toString('base64'),
    ].join('$');
  }

  /** Vrai si le haché a été calculé avec d'anciens paramètres : à recalculer après une connexion réussie. */
  mustBeRehashed(passwordHash: string): boolean {
    const decode = decoder(passwordHash);
    return (
      !decode ||
      Object.entries(CURRENT_PARAMETERS).some(
        ([key, value]) =>
          decode.parameters[key as keyof ScryptParameters] !== value,
      )
    );
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    const decode = decoder(passwordHash);
    if (!decode?.salt || !decode.key) return false;

    const expected = Buffer.from(decode.key, 'base64');
    const computed = await deriveKey(
      password,
      Buffer.from(decode.salt, 'base64'),
      expected.length,
      decode.parameters,
    );
    return timingSafeEqual(expected, computed);
  }

  hash(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  generateTemporaryPassword(length = 14): string {
    return this.generateRandomText(length);
  }

  generatePairingCode(length = 8): string {
    return this.generateRandomText(length);
  }

  generateToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private generateRandomText(length: number): string {
    return Array.from(
      { length: length },
      () => ALPHABET[randomInt(ALPHABET.length)],
    ).join('');
  }
}
