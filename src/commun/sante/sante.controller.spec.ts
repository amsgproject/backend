import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SanteController } from './sante.controller';

describe('SanteController', () => {
  const baseDeDonnees = { query: jest.fn() };
  const controleur = new SanteController(
    baseDeDonnees as unknown as DataSource,
  );

  beforeEach(() => jest.clearAllMocks());

  it('répond ok quand la base répond', async () => {
    baseDeDonnees.query.mockResolvedValue([{ '?column?': 1 }]);

    await expect(controleur.verifier()).resolves.toEqual({ statut: 'ok' });
    expect(baseDeDonnees.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('répond 503 quand la base est injoignable', async () => {
    baseDeDonnees.query.mockRejectedValue(new Error('connexion refusée'));

    await expect(controleur.verifier()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
