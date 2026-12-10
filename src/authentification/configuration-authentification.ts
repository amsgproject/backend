import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

const LONGUEUR_MIN_SECRET = 32;

/** Réglages de l'authentification, lus et validés une fois au démarrage. */
@Injectable()
export class ConfigurationAuthentification {
  private readonly journal = new Logger(ConfigurationAuthentification.name);

  readonly secretAcces: string;
  readonly emetteur = 'time-tracker-api';
  readonly audience = 'time-tracker-web';
  readonly dureeAccesSecondes = this.entier('JWT_ACCESS_DUREE_SECONDES', 900);
  readonly dureeRafraichissementJours = this.entier('REFRESH_DUREE_JOURS', 7);
  readonly echecsAvantVerrouillage = 5;
  readonly dureeVerrouillageMs = 15 * 60_000;
  readonly dureeReinitialisationMs = 30 * 60_000;
  readonly reinitialisationsParHeure = 3;
  readonly enProduction = process.env.NODE_ENV === 'production';
  readonly origines = (
    process.env.ORIGINES_AUTORISEES ?? 'http://localhost:4200'
  )
    .split(',')
    .map((origine) => origine.trim())
    .filter(Boolean);
  readonly urlApplication = process.env.APP_URL ?? 'http://localhost:4200';

  constructor() {
    this.secretAcces = this.chargerSecret();
  }

  get dureeRafraichissementMs(): number {
    return this.dureeRafraichissementJours * 24 * 3600_000;
  }

  private chargerSecret(): string {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (secret) {
      if (Buffer.byteLength(secret) < LONGUEUR_MIN_SECRET) {
        throw new Error(
          `JWT_ACCESS_SECRET doit faire au moins ${LONGUEUR_MIN_SECRET} octets`,
        );
      }
      return secret;
    }
    if (this.enProduction) {
      throw new Error('JWT_ACCESS_SECRET est obligatoire en production');
    }
    this.journal.warn(
      '[chargerSecret] JWT_ACCESS_SECRET absent : secret temporaire, les sessions seront perdues au redémarrage',
    );
    return randomBytes(48).toString('base64');
  }

  private entier(cle: string, parDefaut: number): number {
    const valeur = Number(process.env[cle] ?? parDefaut);
    return Number.isInteger(valeur) && valeur > 0 ? valeur : parDefaut;
  }
}
