import { Injectable } from '@nestjs/common';
import { SettingsService } from '../parametres/parametres.service';
import { TERMINAL_INACTIVITY, TERMINAL_QR_ROTATION } from './parametres-borne';

const MS_PER_DAY = 86_400_000;

/** Durées de la borne : lues dans le paramétrage de l'école, jamais écrites dans les règles. */
@Injectable()
export class TerminalConfiguration {
  readonly enProduction = process.env.NODE_ENV === 'production';

  constructor(private readonly settings: SettingsService) {}

  /** Le QR affiché change à cette cadence. */
  async rotationQrMs(): Promise<number> {
    return (await this.settings.get(TERMINAL_QR_ROTATION)) * 1000;
  }

  /**
   * Une borne allumée ne perd jamais sa session : chaque demande de QR la prolonge. Elle ne s'arrête
   * qu'après ce délai sans aucune demande (appareil éteint, volé ou oublié).
   */
  async inactivityMs(): Promise<number> {
    return (await this.settings.get(TERMINAL_INACTIVITY)) * MS_PER_DAY;
  }
}
