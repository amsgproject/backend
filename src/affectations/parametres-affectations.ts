import {
  SettingDefinition,
  positiveIntegerFromEnvironment,
} from '../parametres/registre-parametres';

export const TIMETABLE_DEFAULT_DURATION = 'timetable.defaultDurationMinutes';

export const AFFECTATION_SETTINGS: readonly SettingDefinition[] = [
  {
    key: TIMETABLE_DEFAULT_DURATION,
    group: 'Emploi du temps',
    label: 'Durée par défaut des cours',
    description:
      "Durée appliquée quand aucune durée spécifique n'est précisée lors de la création d'une affectation",
    unit: 'MINUTES',
    defaultValue: positiveIntegerFromEnvironment(
      'TIMETABLE_DEFAULT_DURATION_MINUTES',
      180,
    ),
    min: 30,
    max: 480,
  },
];
