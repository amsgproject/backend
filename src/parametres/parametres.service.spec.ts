import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Clock } from '../commun/temps/horloge';
import { Setting } from './entities/parametre.entity';
import { SettingsRepository } from './parametres.repository';
import { SETTINGS_CACHE_TTL_MS, SettingsService } from './parametres.service';
import { SettingsRegistry } from './registre-parametres';

const NOW = new Date('2026-12-11T08:00:00Z');
const KEY = 'terminal.qrRotationSeconds';

const row = (value: number): Setting =>
  ({ id: 's1', key: KEY, value, updatedBy: null }) as Setting;

describe('SettingsService', () => {
  let settings: jest.Mocked<SettingsRepository>;
  let clock: { now: () => Date };
  let service: SettingsService;

  beforeEach(() => {
    settings = {
      findAll: jest.fn().mockResolvedValue([]),
      findByKey: jest.fn().mockResolvedValue(null),
      create: jest.fn(async (data) => data as Setting),
      save: jest.fn(async (setting) => setting),
      softDelete: jest.fn(),
    } as unknown as jest.Mocked<SettingsRepository>;
    clock = { now: () => NOW };
    const registry = new SettingsRegistry();
    registry.register([
      {
        key: KEY,
        group: 'Bornes',
        label: 'Changement du QR code',
        description: 'd',
        unit: 'SECONDS',
        defaultValue: 30,
        min: 10,
        max: 3600,
      },
    ]);
    service = new SettingsService(registry, settings, clock as Clock);
  });

  describe('get', () => {
    it("rend la valeur par défaut tant que l'administrateur n'a rien choisi", async () => {
      await expect(service.get(KEY)).resolves.toBe(30);
    });

    it('rend la valeur choisie par l’administrateur', async () => {
      settings.findAll.mockResolvedValue([row(45)]);

      await expect(service.get(KEY)).resolves.toBe(45);
    });

    it('refuse un paramètre non déclaré', async () => {
      await expect(service.get('inconnu')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('lit la base une seule fois pendant la durée du cache', async () => {
      await service.get(KEY);
      await service.get(KEY);

      expect(settings.findAll).toHaveBeenCalledTimes(1);
    });

    it('relit la base une fois le cache expiré', async () => {
      await service.get(KEY);
      clock.now = () => new Date(NOW.getTime() + SETTINGS_CACHE_TTL_MS);
      await service.get(KEY);

      expect(settings.findAll).toHaveBeenCalledTimes(2);
    });

    it('ne garde pas un échec de lecture en cache', async () => {
      settings.findAll.mockRejectedValueOnce(new Error('base indisponible'));
      await expect(service.get(KEY)).rejects.toThrow('base indisponible');

      await expect(service.get(KEY)).resolves.toBe(30);
    });
  });

  describe('list', () => {
    it('décrit chaque paramètre avec sa valeur et son état', async () => {
      settings.findAll.mockResolvedValue([row(45)]);

      await expect(service.list()).resolves.toEqual([
        expect.objectContaining({
          key: KEY,
          group: 'Bornes',
          unit: 'SECONDS',
          value: 45,
          defaultValue: 30,
          min: 10,
          max: 3600,
          customized: true,
        }),
      ]);
    });

    it('signale un paramètre resté à sa valeur par défaut', async () => {
      const [item] = await service.list();

      expect(item).toMatchObject({ value: 30, customized: false });
    });
  });

  describe('update', () => {
    it('crée la valeur choisie, avec l’auteur du changement', async () => {
      await service.update(KEY, 60, 'admin-1');

      expect(settings.create).toHaveBeenCalledWith({
        key: KEY,
        value: 60,
        updatedBy: 'admin-1',
      });
    });

    it('modifie la valeur existante plutôt que d’en créer une seconde', async () => {
      const existing = row(45);
      settings.findByKey.mockResolvedValue(existing);

      await service.update(KEY, 60, 'admin-1');

      expect(settings.create).not.toHaveBeenCalled();
      expect(settings.save).toHaveBeenCalledWith(
        expect.objectContaining({ value: 60, updatedBy: 'admin-1' }),
      );
    });

    it('applique tout de suite la nouvelle valeur', async () => {
      settings.findAll.mockResolvedValueOnce([]).mockResolvedValue([row(60)]);
      await service.get(KEY);

      await service.update(KEY, 60, 'admin-1');

      await expect(service.get(KEY)).resolves.toBe(60);
    });

    it('reprend la valeur écrite en même temps par un autre administrateur', async () => {
      const concurrent = row(45);
      settings.findByKey
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(concurrent);
      settings.create.mockRejectedValue({ driverError: { code: '23505' } });

      await service.update(KEY, 60, 'admin-1');

      expect(settings.save).toHaveBeenCalledWith(
        expect.objectContaining({ key: KEY, value: 60 }),
      );
    });

    it.each([9, 3601, 12.5, Number.NaN])(
      'refuse la valeur %p hors des bornes du paramètre',
      async (value) => {
        const failure = service.update(KEY, value, 'admin-1');

        await expect(failure).rejects.toBeInstanceOf(BadRequestException);
        await expect(failure).rejects.toMatchObject({
          response: { code: 'SETTING_VALUE_INVALID' },
        });
        expect(settings.create).not.toHaveBeenCalled();
      },
    );

    it('accepte les valeurs pile aux bornes', async () => {
      await expect(service.update(KEY, 10, 'a')).resolves.toBeDefined();
      await expect(service.update(KEY, 3600, 'a')).resolves.toBeDefined();
    });

    it('refuse un paramètre non déclaré', async () => {
      await expect(service.update('inconnu', 5, 'a')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('reset', () => {
    it('supprime logiquement la valeur choisie et revient au défaut', async () => {
      const existing = row(45);
      settings.findByKey.mockResolvedValue(existing);

      const result = await service.reset(KEY);

      expect(settings.softDelete).toHaveBeenCalledWith(existing);
      expect(result).toMatchObject({ value: 30, customized: false });
    });

    it('ne fait rien si le paramètre est déjà à sa valeur par défaut', async () => {
      await service.reset(KEY);

      expect(settings.softDelete).not.toHaveBeenCalled();
    });
  });
});

describe('SettingsRegistry', () => {
  it('refuse deux paramètres avec la même clé', () => {
    const registry = new SettingsRegistry();
    const definition = {
      key: 'a',
      group: 'g',
      label: 'l',
      description: 'd',
      unit: 'MINUTES' as const,
      defaultValue: 1,
      min: 1,
      max: 2,
    };
    registry.register([definition]);

    expect(() => registry.register([definition])).toThrow(
      'Paramètre déjà déclaré : a',
    );
  });
});

describe('SettingsService : paramètres liés par un plancher', () => {
  const MINIMUM = 'sessions.minimum';
  const BY_DEFAULT = 'sessions.byDefault';
  let stored: Setting[];
  let service: SettingsService;

  const choose = (key: string, value: number): Setting =>
    ({ id: key, key, value, updatedBy: null }) as Setting;

  beforeEach(() => {
    stored = [];
    const repository = {
      findAll: jest.fn(async () => stored),
      findByKey: jest.fn(async (key: string) => {
        return stored.find((row) => row.key === key) ?? null;
      }),
      create: jest.fn(async (data) => {
        stored.push(data as Setting);
        return data as Setting;
      }),
      save: jest.fn(async (setting) => setting),
      softDelete: jest.fn(async (setting: Setting) => {
        stored = stored.filter((row) => row.key !== setting.key);
      }),
    } as unknown as SettingsRepository;
    const registry = new SettingsRegistry();
    registry.register([
      {
        key: MINIMUM,
        group: 'Séances',
        label: 'Durée minimale',
        description: 'd',
        unit: 'MINUTES',
        defaultValue: 120,
        min: 15,
        max: 720,
      },
      {
        key: BY_DEFAULT,
        group: 'Séances',
        label: 'Durée par défaut',
        description: 'd',
        unit: 'MINUTES',
        defaultValue: 120,
        min: 15,
        max: 720,
        atLeast: MINIMUM,
      },
    ]);
    service = new SettingsService(registry, repository, {
      now: () => NOW,
    } as Clock);
  });

  it('refuse une valeur inférieure au plancher', async () => {
    await expect(
      service.update(BY_DEFAULT, 90, 'admin-1'),
    ).rejects.toMatchObject({
      response: { code: 'SETTING_VALUE_INVALID' },
    });
  });

  it('accepte une valeur égale ou supérieure au plancher', async () => {
    await expect(
      service.update(BY_DEFAULT, 120, 'admin-1'),
    ).resolves.toMatchObject({
      value: 120,
    });
  });

  it('refuse de relever le plancher au-dessus du paramètre qui en dépend', async () => {
    await expect(service.update(MINIMUM, 180, 'admin-1')).rejects.toMatchObject(
      {
        response: { code: 'SETTING_VALUE_INVALID' },
      },
    );
  });

  it('permet de baisser le plancher puis la valeur dépendante', async () => {
    await service.update(MINIMUM, 90, 'admin-1');

    await expect(
      service.update(BY_DEFAULT, 90, 'admin-1'),
    ).resolves.toMatchObject({
      value: 90,
    });
  });

  it('permet de relever la valeur dépendante avant le plancher', async () => {
    await service.update(BY_DEFAULT, 180, 'admin-1');

    await expect(
      service.update(MINIMUM, 180, 'admin-1'),
    ).resolves.toMatchObject({
      value: 180,
    });
  });

  it('refuse un retour à la valeur par défaut qui romprait la relation', async () => {
    stored.push(choose(MINIMUM, 60), choose(BY_DEFAULT, 60));

    await expect(service.reset(MINIMUM)).rejects.toMatchObject({
      response: { code: 'SETTING_VALUE_INVALID' },
    });
  });
});
