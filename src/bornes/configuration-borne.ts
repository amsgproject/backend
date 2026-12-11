import { Injectable } from '@nestjs/common';

const lireEntierPositif = (nom: string, parDefaut: number): number => {
  const valeur = Number(process.env[nom]);
  return Number.isInteger(valeur) && valeur > 0 ? valeur : parDefaut;
};

/** Durées de la borne : tout se règle par variable d'environnement, aucune valeur n'est écrite dans les règles. */
@Injectable()
export class ConfigurationBorne {
  /** Le QR affiché change à cette cadence. */
  readonly rotationQrMs =
    lireEntierPositif('QR_BORNE_ROTATION_SECONDES', 30) * 1000;
  /** Durée maximale d'une session d'appareil : ensuite, un nouveau code d'appairage est nécessaire. */
  readonly dureeSessionMs =
    lireEntierPositif('SESSION_BORNE_HEURES', 12) * 3_600_000;
  /** Une borne qui ne demande plus de QR depuis ce délai perd sa session (appareil éteint, volé ou déconnecté). */
  readonly inactiviteMs =
    lireEntierPositif('INACTIVITE_BORNE_MINUTES', 30) * 60_000;
  readonly enProduction = process.env.NODE_ENV === 'production';
}
