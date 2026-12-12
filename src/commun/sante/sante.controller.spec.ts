import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { HealthController } from './sante.controller';

describe('HealthController', () => {
  const database = { query: jest.fn() };
  const controller = new HealthController(database as unknown as DataSource);

  beforeEach(() => jest.clearAllMocks());

  it('répond ok quand la base répond', async () => {
    database.query.mockResolvedValue([{ '?column?': 1 }]);

    await expect(controller.verify()).resolves.toEqual({ status: 'ok' });
    expect(database.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('répond 503 quand la base est injoignable', async () => {
    database.query.mockRejectedValue(new Error('connexion refusée'));

    await expect(controller.verify()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
