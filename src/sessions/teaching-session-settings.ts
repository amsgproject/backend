import { SettingDefinition } from '../parametres/registre-parametres';

export const TEACHING_SESSION_MINIMUM_DURATION =
  'teachingSession.minimumDurationMinutes';
export const TEACHING_SESSION_DEFAULT_DURATION =
  'teachingSession.defaultDurationMinutes';

export const TEACHING_SESSION_SETTINGS: readonly SettingDefinition[] = [
  {
    key: TEACHING_SESSION_MINIMUM_DURATION,
    group: 'Séances',
    label: "Durée minimale d'une séance",
    description:
      'Durée en dessous de laquelle une séance ne peut pas être programmée. Les séances déjà programmées plus courtes restent déplaçables tant que leur durée ne change pas',
    unit: 'MINUTES',
    defaultValue: 120,
    min: 15,
    max: 720,
  },
  {
    key: TEACHING_SESSION_DEFAULT_DURATION,
    group: 'Séances',
    label: "Durée par défaut d'une séance",
    description:
      "Durée retenue lorsqu'une séance est programmée sans durée explicite. Elle ne peut pas être inférieure à la durée minimale",
    unit: 'MINUTES',
    defaultValue: 120,
    min: 15,
    max: 720,
    atLeast: TEACHING_SESSION_MINIMUM_DURATION,
  },
];
