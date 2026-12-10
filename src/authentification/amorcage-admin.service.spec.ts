import { Role } from '../commun/auth/role.enum';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import { AmorcageAdminService } from './amorcage-admin.service';

describe('AmorcageAdminService', () => {
  let utilisateurs: jest.Mocked<UtilisateursService>;
  let service: AmorcageAdminService;

  beforeEach(() => {
    utilisateurs = {
      compterAdminsActifs: jest.fn(),
      creer: jest.fn().mockResolvedValue({ courrielEnvoye: true }),
    } as unknown as jest.Mocked<UtilisateursService>;
    service = new AmorcageAdminService(utilisateurs);
  });

  afterEach(() => {
    delete process.env.ADMIN_EMAIL;
    process.env.NODE_ENV = 'test';
  });

  it('ne fait rien quand un administrateur actif existe déjà', async () => {
    utilisateurs.compterAdminsActifs.mockResolvedValue(1);
    process.env.ADMIN_EMAIL = 'admin@ecole.sn';

    await service.onApplicationBootstrap();

    expect(utilisateurs.creer).not.toHaveBeenCalled();
  });

  it('crée le premier administrateur à partir de ADMIN_EMAIL', async () => {
    utilisateurs.compterAdminsActifs.mockResolvedValue(0);
    process.env.ADMIN_EMAIL = ' admin@ecole.sn ';

    await service.onApplicationBootstrap();

    expect(utilisateurs.creer).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'admin@ecole.sn', role: Role.ADMIN }),
    );
  });

  it('avertit sans échouer en développement quand ADMIN_EMAIL manque', async () => {
    utilisateurs.compterAdminsActifs.mockResolvedValue(0);

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
    expect(utilisateurs.creer).not.toHaveBeenCalled();
  });

  it('refuse de démarrer en production sans administrateur ni ADMIN_EMAIL', async () => {
    utilisateurs.compterAdminsActifs.mockResolvedValue(0);
    process.env.NODE_ENV = 'production';

    await expect(service.onApplicationBootstrap()).rejects.toThrow(
      'ADMIN_EMAIL',
    );
  });

  it('ignore le conflit quand un autre démarrage a déjà créé le compte', async () => {
    utilisateurs.compterAdminsActifs.mockResolvedValue(0);
    process.env.ADMIN_EMAIL = 'admin@ecole.sn';
    utilisateurs.creer.mockRejectedValue({
      response: { code: 'EMAIL_DEJA_UTILISE' },
    });

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
  });

  it('propage les autres erreurs', async () => {
    utilisateurs.compterAdminsActifs.mockResolvedValue(0);
    process.env.ADMIN_EMAIL = 'admin@ecole.sn';
    utilisateurs.creer.mockRejectedValue(new Error('base indisponible'));

    await expect(service.onApplicationBootstrap()).rejects.toThrow(
      'base indisponible',
    );
  });
});
