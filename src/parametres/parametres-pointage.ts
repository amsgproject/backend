import { SettingDefinition } from './registre-parametres';

export const CLOCKING_WINDOW_BEFORE = 'clocking.windowBeforeMinutes';
export const CLOCKING_WINDOW_AFTER = 'clocking.windowAfterMinutes';

/** Plage pendant laquelle un professeur peut pointer autour du début de sa séance. Le serveur seul la fait respecter. */
export const CLOCKING_SETTINGS: readonly SettingDefinition[] = [
  {
    key: CLOCKING_WINDOW_BEFORE,
    group: 'Pointage',
    label: 'Pointage ouvert avant le début',
    description:
      'Nombre de minutes avant le début de la séance à partir duquel le professeur peut pointer',
    unit: 'MINUTES',
    defaultValue: 30,
    min: 0,
    max: 240,
  },
  {
    key: CLOCKING_WINDOW_AFTER,
    group: 'Pointage',
    label: 'Pointage ouvert après le début',
    description:
      "Nombre de minutes après le début de la séance jusqu'auquel le professeur peut encore pointer",
    unit: 'MINUTES',
    defaultValue: 30,
    min: 0,
    max: 240,
  },
];
