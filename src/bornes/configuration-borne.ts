import { Injectable } from '@nestjs/common';

const readPositiveInteger = (name: string, byDefault: number): number => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : byDefault;
};

/** Durées de la borne : tout se règle par variable d'environnement, aucune valeur n'est écrite dans les règles. */
@Injectable()
export class TerminalConfiguration {
  /** Le QR affiché change à cette cadence. */
  readonly rotationQrMs =
    readPositiveInteger('QR_BORNE_ROTATION_SECONDES', 30) * 1000;
  /** Durée maximale d'une session d'appareil : ensuite, un nouveau code d'appairage est nécessaire. */
  readonly sessionDurationMs =
    readPositiveInteger('SESSION_BORNE_HEURES', 12) * 3_600_000;
  /** Une borne qui ne demande plus de QR depuis ce délai perd sa session (appareil éteint, volé ou déconnecté). */
  readonly inactivityMs =
    readPositiveInteger('INACTIVITE_BORNE_MINUTES', 30) * 60_000;
  readonly enProduction = process.env.NODE_ENV === 'production';
}
