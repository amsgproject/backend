import { SettingDefinition } from './registre-parametres';

export const BILLING_HOURLY_RATE = 'billing.hourlyRate';

/** Prix de l'heure : le même pour tous les cours et tous les professeurs. */
export const BILLING_SETTINGS: readonly SettingDefinition[] = [
  {
    key: BILLING_HOURLY_RATE,
    group: 'Facturation',
    label: "Prix de l'heure",
    description:
      "Montant facturé pour une heure de cours. Il s'applique à tous les cours et à tous les professeurs : une séance pointée est facturée sa durée planifiée multipliée par ce prix",
    unit: 'CURRENCY_PER_HOUR',
    defaultValue: 10_000,
    min: 1,
    max: 10_000_000,
  },
];
