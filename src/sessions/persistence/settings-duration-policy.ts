import { Injectable } from '@nestjs/common';
import { SettingsService } from '../../parametres/parametres.service';
import { TeachingSessionDurationPolicy } from '../session-duration';
import {
  TEACHING_SESSION_DEFAULT_DURATION,
  TEACHING_SESSION_MINIMUM_DURATION,
} from '../teaching-session-settings';

/** Durées des séances : lues dans le paramétrage de l'école, jamais écrites dans les règles. */
@Injectable()
export class SettingsDurationPolicy implements TeachingSessionDurationPolicy {
  constructor(private readonly settings: SettingsService) {}

  minimumMinutes(): Promise<number> {
    return this.settings.get(TEACHING_SESSION_MINIMUM_DURATION);
  }

  defaultMinutes(): Promise<number> {
    return this.settings.get(TEACHING_SESSION_DEFAULT_DURATION);
  }
}
