import { DataSource } from 'typeorm';
import { TemporaryAdminReset } from './reinitialisation-admin-temporaire.service';

describe('TemporaryAdminReset', () => {
  const requetes: string[] = [];
  const manager = {
    query: jest.fn((requete: string) => {
      requetes.push(requete);
      return Promise.resolve(
        requete.startsWith('DELETE FROM utilisateurs') ? [[], 1] : [],
      );
    }),
  };
  const database = {
    transaction: jest.fn((work: (m: typeof manager) => Promise<number>) =>
      work(manager),
    ),
  };
  let service: TemporaryAdminReset;
  const environnement = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    requetes.length = 0;
    process.env = { ...environnement };
    delete process.env.REINITIALISER_ADMIN;
    service = new TemporaryAdminReset(database as unknown as DataSource);
  });

  afterAll(() => {
    process.env = environnement;
  });

  it('ne fait rien sans la variable REINITIALISER_ADMIN', async () => {
    process.env.ADMIN_EMAIL = 'admin@exemple.test';

    await service.onModuleInit();

    expect(database.transaction).not.toHaveBeenCalled();
  });

  it('ne supprime rien sans ADMIN_EMAIL (personne ne pourrait se reconnecter)', async () => {
    process.env.REINITIALISER_ADMIN = 'oui';
    delete process.env.ADMIN_EMAIL;

    await service.onModuleInit();

    expect(database.transaction).not.toHaveBeenCalled();
  });

  it('supprime les sessions, les jetons puis les comptes ADMIN dans une transaction', async () => {
    process.env.REINITIALISER_ADMIN = 'oui';
    process.env.ADMIN_EMAIL = 'admin@exemple.test';

    await service.onModuleInit();

    expect(database.transaction).toHaveBeenCalledTimes(1);
    expect(requetes).toHaveLength(3);
    expect(requetes[0]).toContain('DELETE FROM sessions');
    expect(requetes[1]).toContain('DELETE FROM password_reset_tokens');
    expect(requetes[2]).toBe("DELETE FROM users WHERE role = 'ADMIN'");
  });
});
