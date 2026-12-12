import { Role } from '../commun/auth/role.enum';
import { UsersService } from '../utilisateurs/utilisateurs.service';
import { AdminBootstrapService } from './amorcage-admin.service';

describe('AdminBootstrapService', () => {
  let users: jest.Mocked<UsersService>;
  let service: AdminBootstrapService;

  beforeEach(() => {
    users = {
      countActiveAdmins: jest.fn(),
      create: jest.fn().mockResolvedValue({ emailSent: true }),
    } as unknown as jest.Mocked<UsersService>;
    service = new AdminBootstrapService(users);
  });

  afterEach(() => {
    delete process.env.ADMIN_EMAIL;
    process.env.NODE_ENV = 'test';
  });

  it('ne fait rien quand un administrateur actif existe déjà', async () => {
    users.countActiveAdmins.mockResolvedValue(1);
    process.env.ADMIN_EMAIL = 'admin@ecole.sn';

    await service.onApplicationBootstrap();

    expect(users.create).not.toHaveBeenCalled();
  });

  it('crée le premier administrateur à partir de ADMIN_EMAIL', async () => {
    users.countActiveAdmins.mockResolvedValue(0);
    process.env.ADMIN_EMAIL = ' admin@ecole.sn ';

    await service.onApplicationBootstrap();

    expect(users.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'admin@ecole.sn', role: Role.ADMIN }),
    );
  });

  it('avertit sans échouer en développement quand ADMIN_EMAIL manque', async () => {
    users.countActiveAdmins.mockResolvedValue(0);

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
    expect(users.create).not.toHaveBeenCalled();
  });

  it('refuse de démarrer en production sans administrateur ni ADMIN_EMAIL', async () => {
    users.countActiveAdmins.mockResolvedValue(0);
    process.env.NODE_ENV = 'production';

    await expect(service.onApplicationBootstrap()).rejects.toThrow(
      'ADMIN_EMAIL',
    );
  });

  it('ignore le conflit quand un autre démarrage a déjà créé le compte', async () => {
    users.countActiveAdmins.mockResolvedValue(0);
    process.env.ADMIN_EMAIL = 'admin@ecole.sn';
    users.create.mockRejectedValue({
      response: { code: 'EMAIL_ALREADY_USED' },
    });

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
  });

  it('propage les autres erreurs', async () => {
    users.countActiveAdmins.mockResolvedValue(0);
    process.env.ADMIN_EMAIL = 'admin@ecole.sn';
    users.create.mockRejectedValue(new Error('base indisponible'));

    await expect(service.onApplicationBootstrap()).rejects.toThrow(
      'base indisponible',
    );
  });
});
