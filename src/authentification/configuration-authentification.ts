import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

const MIN_SECRET_LENGTH = 32;

/** Réglages de l'authentification, lus et validés une fois au démarrage. */
@Injectable()
export class AuthenticationConfiguration {
  private readonly logger = new Logger(AuthenticationConfiguration.name);

  readonly accessSecret: string;
  readonly issuer = 'time-tracker-api';
  readonly audience = 'time-tracker-web';
  readonly accessDurationSeconds = this.integer(
    'JWT_ACCESS_DUREE_SECONDES',
    900,
  );
  readonly refreshDurationDays = this.integer('REFRESH_DUREE_JOURS', 7);
  readonly failuresBeforeLockout = 5;
  readonly lockoutDurationMs = 15 * 60_000;
  readonly resetDurationMs = 30 * 60_000;
  readonly resetsPerHour = 3;
  readonly enProduction = process.env.NODE_ENV === 'production';
  readonly origines = (
    process.env.ORIGINES_AUTORISEES ?? 'http://localhost:4200'
  )
    .split(',')
    .map((origine) => origine.trim())
    .filter(Boolean);
  readonly urlApplication = process.env.APP_URL ?? 'http://localhost:4200';

  constructor() {
    this.accessSecret = this.loadSecret();
  }

  get refreshDurationMs(): number {
    return this.refreshDurationDays * 24 * 3600_000;
  }

  private loadSecret(): string {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (secret) {
      if (Buffer.byteLength(secret) < MIN_SECRET_LENGTH) {
        throw new Error(
          `JWT_ACCESS_SECRET doit faire au moins ${MIN_SECRET_LENGTH} octets`,
        );
      }
      return secret;
    }
    if (this.enProduction) {
      throw new Error('JWT_ACCESS_SECRET est obligatoire en production');
    }
    this.logger.warn(
      '[loadSecret] JWT_ACCESS_SECRET absent : secret temporaire, les sessions seront perdues au redémarrage',
    );
    return randomBytes(48).toString('base64');
  }

  private integer(key: string, byDefault: number): number {
    const value = Number(process.env[key] ?? byDefault);
    return Number.isInteger(value) && value > 0 ? value : byDefault;
  }
}
