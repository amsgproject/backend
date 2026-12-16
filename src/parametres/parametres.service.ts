import { Injectable, Logger } from '@nestjs/common';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { isUniquenessViolation } from '../commun/erreurs/erreurs';
import { Clock } from '../commun/temps/horloge';
import { SettingView } from './dto/parametres.dto';
import { Setting } from './entities/parametre.entity';
import { SettingsRepository } from './parametres.repository';
import { SettingDefinition, SettingsRegistry } from './registre-parametres';

/** Les valeurs sont relues à cette cadence : une valeur changée par une autre instance s'applique vite. */
export const SETTINGS_CACHE_TTL_MS = 30_000;

interface CachedValues {
  values: Map<string, number>;
  loadedAt: number;
}

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);
  private cache?: Promise<CachedValues>;

  constructor(
    private readonly registry: SettingsRegistry,
    private readonly settings: SettingsRepository,
    private readonly clock: Clock,
  ) {}

  /** Valeur appliquée : celle de l'administrateur, sinon la valeur par défaut du registre. */
  async get(key: string): Promise<number> {
    const definition = this.definition(key);
    const { values } = await this.loaded();
    return values.get(key) ?? definition.defaultValue;
  }

  async list(): Promise<SettingView[]> {
    const { values } = await this.loaded();
    return this.registry
      .all()
      .map((definition) => this.view(definition, values));
  }

  async update(
    key: string,
    value: number,
    userId: string,
  ): Promise<SettingView> {
    const definition = this.definition(key);
    if (
      !Number.isInteger(value) ||
      value < definition.min ||
      value > definition.max
    ) {
      throw error('SETTING_VALUE_INVALID', {
        message: `La valeur de « ${definition.label} » doit être un entier entre ${definition.min} et ${definition.max}`,
      });
    }

    await this.ensureConsistent(definition, value);
    await this.store(key, value, userId);
    this.cache = undefined;
    this.logger.log(`[update] parametre ${key} regle a ${value}`);
    return this.viewOf(definition);
  }

  /** Revient à la valeur par défaut : la valeur choisie est supprimée logiquement. */
  async reset(key: string): Promise<SettingView> {
    const definition = this.definition(key);
    await this.ensureConsistent(definition, definition.defaultValue);
    const existing = await this.settings.findByKey(key);
    if (existing) await this.settings.softDelete(existing);
    this.cache = undefined;

    this.logger.log(`[reset] parametre ${key} remis a sa valeur par defaut`);
    return this.viewOf(definition);
  }

  /** Un paramètre ne passe pas sous son plancher, et un plancher ne dépasse pas les paramètres qui en dépendent. */
  private async ensureConsistent(
    definition: SettingDefinition,
    value: number,
  ): Promise<void> {
    const { values } = await this.loaded();
    const currentOf = (other: SettingDefinition) =>
      values.get(other.key) ?? other.defaultValue;

    if (definition.atLeast) {
      const floor = this.definition(definition.atLeast);
      if (value < currentOf(floor)) {
        throw error('SETTING_VALUE_INVALID', {
          message: `La valeur de « ${definition.label} » ne peut pas être inférieure à celle de « ${floor.label} » (${currentOf(floor)})`,
        });
      }
    }
    for (const dependent of this.registry.all()) {
      if (
        dependent.atLeast === definition.key &&
        currentOf(dependent) < value
      ) {
        throw error('SETTING_VALUE_INVALID', {
          message: `La valeur de « ${definition.label} » ne peut pas dépasser celle de « ${dependent.label} » (${currentOf(dependent)})`,
        });
      }
    }
  }

  private async store(key: string, value: number, userId: string) {
    const existing = await this.settings.findByKey(key);
    if (existing)
      return this.settings.save(
        Object.assign(existing, { value, updatedBy: userId }),
      );

    try {
      return await this.settings.create({ key, value, updatedBy: userId });
    } catch (e) {
      if (!isUniquenessViolation(e)) throw e;
      const concurrent = await this.settings.findByKey(key);
      if (!concurrent) throw e;
      return this.settings.save(
        Object.assign(concurrent, { value, updatedBy: userId }),
      );
    }
  }

  private async viewOf(definition: SettingDefinition): Promise<SettingView> {
    const { values } = await this.loaded();
    return this.view(definition, values);
  }

  private view(
    definition: SettingDefinition,
    values: Map<string, number>,
  ): SettingView {
    const chosen = values.get(definition.key);
    return {
      key: definition.key,
      group: definition.group,
      label: definition.label,
      description: definition.description,
      unit: definition.unit,
      value: chosen ?? definition.defaultValue,
      defaultValue: definition.defaultValue,
      min: definition.min,
      max: definition.max,
      customized: chosen !== undefined,
    };
  }

  private definition(key: string): SettingDefinition {
    const definition = this.registry.find(key);
    if (!definition) throw error('SETTING_NOT_FOUND');
    return definition;
  }

  private async loaded(): Promise<CachedValues> {
    const now = this.clock.now().getTime();
    const current = this.cache && (await this.cache);
    if (current && now - current.loadedAt < SETTINGS_CACHE_TTL_MS)
      return current;

    const loading = this.settings.findAll().then((rows: Setting[]) => ({
      values: new Map(rows.map((row) => [row.key, row.value])),
      loadedAt: now,
    }));
    this.cache = loading;
    try {
      return await loading;
    } catch (e) {
      this.cache = undefined;
      throw e;
    }
  }
}
