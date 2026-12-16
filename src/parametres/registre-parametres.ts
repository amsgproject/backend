import { Injectable } from '@nestjs/common';

export type SettingUnit = 'SECONDS' | 'MINUTES' | 'DAYS' | 'CURRENCY_PER_HOUR';

/** Un paramètre global à l'école, déclaré une seule fois par la fonctionnalité qui l'utilise. */
export interface SettingDefinition {
  key: string;
  group: string;
  label: string;
  description: string;
  unit: SettingUnit;
  /** Valeur appliquée tant que l'administrateur n'en a pas choisi une autre. */
  defaultValue: number;
  min: number;
  max: number;
  /** Clé d'un autre paramètre dont la valeur est un plancher : celui-ci ne peut pas passer en dessous. */
  atLeast?: string;
}

/** Lit un entier strictement positif dans l'environnement : sert de valeur par défaut au paramètre. */
export const positiveIntegerFromEnvironment = (
  name: string,
  byDefault: number,
): number => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : byDefault;
};

/** Registre où chaque fonctionnalité déclare ses paramètres : aucune valeur n'est écrite dans les règles. */
@Injectable()
export class SettingsRegistry {
  private readonly definitions = new Map<string, SettingDefinition>();

  register(definitions: readonly SettingDefinition[]): void {
    for (const definition of definitions) {
      if (this.definitions.has(definition.key)) {
        throw new Error(`Paramètre déjà déclaré : ${definition.key}`);
      }
      this.definitions.set(definition.key, definition);
    }
  }

  find(key: string): SettingDefinition | undefined {
    return this.definitions.get(key);
  }

  all(): SettingDefinition[] {
    return [...this.definitions.values()];
  }
}
