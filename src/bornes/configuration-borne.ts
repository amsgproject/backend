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
  /**
   * Une borne allumée ne perd jamais sa session : chaque demande de QR la prolonge. Elle ne s'arrête
   * qu'après ce délai sans aucune demande (appareil éteint, volé ou oublié) : 7 jours par défaut.
   */
  readonly inactivityMs =
    readPositiveInteger('INACTIVITE_BORNE_MINUTES', 10_080) * 60_000;
  readonly enProduction = process.env.NODE_ENV === 'production';
}
