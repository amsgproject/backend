import { TERMINAL_SETTINGS } from '../bornes/parametres-borne';
import {
  BILLING_HOURLY_RATE,
  BILLING_SETTINGS,
} from './parametres-facturation';
import { CLOCKING_SETTINGS } from './parametres-pointage';
import { SettingsRegistry } from './registre-parametres';

const ALL = [...TERMINAL_SETTINGS, ...CLOCKING_SETTINGS, ...BILLING_SETTINGS];

describe('définitions des paramètres', () => {
  it('ont des clés uniques', () => {
    expect(() => new SettingsRegistry().register(ALL)).not.toThrow();
  });

  it.each(ALL.map((definition) => [definition.key, definition] as const))(
    '%s : valeur par défaut entière, comprise entre le minimum et le maximum',
    (_key, definition) => {
      expect(Number.isInteger(definition.defaultValue)).toBe(true);
      expect(definition.min).toBeLessThanOrEqual(definition.defaultValue);
      expect(definition.defaultValue).toBeLessThanOrEqual(definition.max);
    },
  );

  it("fixent le prix de l'heure à 10 000 par défaut, pour tous les cours", () => {
    const rate = BILLING_SETTINGS.find((s) => s.key === BILLING_HOURLY_RATE);

    expect(rate).toMatchObject({
      defaultValue: 10_000,
      unit: 'CURRENCY_PER_HOUR',
    });
  });

  it('règlent la déconnexion des bornes en jours, 7 par défaut', () => {
    const inactivity = TERMINAL_SETTINGS.find(
      (s) => s.key === 'terminal.inactivityDays',
    );

    expect(inactivity).toMatchObject({
      unit: 'DAYS',
      defaultValue: 7,
      min: 1,
      max: 365,
    });
  });
});
