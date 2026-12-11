import {
  SettingDefinition,
  positiveIntegerFromEnvironment,
} from '../parametres/registre-parametres';

export const TERMINAL_QR_ROTATION = 'terminal.qrRotationSeconds';
export const TERMINAL_INACTIVITY = 'terminal.inactivityMinutes';

/** Les variables d'environnement restent les valeurs par défaut ; l'administrateur les remplace dans le paramétrage. */
export const TERMINAL_SETTINGS: readonly SettingDefinition[] = [
  {
    key: TERMINAL_QR_ROTATION,
    group: 'Bornes',
    label: 'Changement du QR code',
    description:
      'Durée pendant laquelle un QR code affiché sur une borne reste valable',
    unit: 'SECONDS',
    defaultValue: positiveIntegerFromEnvironment(
      'QR_BORNE_ROTATION_SECONDES',
      30,
    ),
    min: 10,
    max: 3600,
  },
  {
    key: TERMINAL_INACTIVITY,
    group: 'Bornes',
    label: "Déconnexion d'une borne inactive",
    description:
      'Délai sans aucune activité (appareil éteint ou hors ligne) après lequel la borne est déconnectée. Une borne allumée ne se déconnecte jamais',
    unit: 'MINUTES',
    defaultValue: positiveIntegerFromEnvironment(
      'INACTIVITE_BORNE_MINUTES',
      10_080,
    ),
    min: 5,
    max: 525_600,
  },
];
