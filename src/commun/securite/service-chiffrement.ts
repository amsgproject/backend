import { Injectable, Logger } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from 'node:crypto';

const ALGORITHME = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const SEPARATOR = '.';

/**
 * Chiffrement réversible (AES-256-GCM) pour les rares secrets que l'administrateur
 * doit pouvoir relire, comme un code d'appairage encore valable.
 * La clé vient de CLE_CHIFFREMENT (32 octets en base64) ; sans elle, hors production,
 * une clé temporaire est créée : les valeurs chiffrées deviennent illisibles au redémarrage.
 */
@Injectable()
export class EncryptionService {
  private readonly logger = new Logger(EncryptionService.name);
  private readonly key: Buffer;

  constructor() {
    this.key = this.loadKey();
  }

  encrypt(text: string): string {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHME, this.key, iv);
    const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), data]
      .map((part) => part.toString('base64url'))
      .join(SEPARATOR);
  }

  /** Signature HMAC-SHA256 : la clé est dérivée par usage, elle ne sert jamais telle quelle à signer. */
  signer(usage: string, data: string): string {
    const derivedKey = createHmac('sha256', this.key).update(usage).digest();
    return createHmac('sha256', derivedKey).update(data).digest('base64url');
  }

  /** Renvoie null si la valeur est illisible (clé changée, donnée altérée). */
  decrypt(value: string): string | null {
    const [iv, authTag, data] = value
      .split(SEPARATOR)
      .map((part) => Buffer.from(part, 'base64url'));
    if (!iv || !authTag || !data) return null;
    try {
      const decipher = createDecipheriv(ALGORITHME, this.key, iv);
      decipher.setAuthTag(authTag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString(
        'utf8',
      );
    } catch {
      return null;
    }
  }

  private loadKey(): Buffer {
    const configuree = process.env.CLE_CHIFFREMENT;
    if (configuree) {
      const key = Buffer.from(configuree, 'base64');
      if (key.length !== KEY_LENGTH)
        throw new Error(
          'CLE_CHIFFREMENT doit contenir 32 octets encodés en base64',
        );
      return key;
    }
    if (process.env.NODE_ENV === 'production')
      throw new Error('CLE_CHIFFREMENT est obligatoire en production');

    this.logger.warn(
      '[loadKey] CLE_CHIFFREMENT absente : clé temporaire, les codes affichés seront illisibles après un redémarrage',
    );
    return randomBytes(KEY_LENGTH);
  }
}
