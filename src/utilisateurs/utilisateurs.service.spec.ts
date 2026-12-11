import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Role } from '../commun/auth/role.enum';
import { TeachersRepository } from '../professeurs/professeurs.repository';
import { EmailService } from '../commun/courriel/service-courriel';
import { HashingService } from '../commun/securite/service-hachage';
import { TransactionManager } from '../commun/base-de-donnees/gestionnaire-transaction';
import { CreateUserInput } from './dto/creer-utilisateur.input';
import { UserFilterInput } from './dto/filtre-utilisateurs.input';
import { User } from './entities/utilisateur.entity';
import { UsersRepository } from './utilisateurs.repository';
import { UsersService } from './utilisateurs.service';

const manager = {} as EntityManager;
const ACTOR = 'acteur-1';

const aUser = (override: Partial<User> = {}): User =>
  ({
    id: 'u1',
    email: 'awa@ecole.sn',
    firstName: 'Awa',
    lastName: 'Ndiaye',
    role: Role.TEACHER,
    active: true,
    ...override,
  }) as User;

const anInput = (override: Partial<CreateUserInput> = {}): CreateUserInput => ({
  email: 'awa@ecole.sn',
  firstName: 'Awa',
  lastName: 'Ndiaye',
  role: Role.MANAGER,
  ...override,
});

const errorCode = (error: unknown) =>
  (error as { getResponse: () => { code: string } }).getResponse().code;

describe('UsersService', () => {
  let users: jest.Mocked<UsersRepository>;
  let teachers: jest.Mocked<TeachersRepository>;
  let hashing: jest.Mocked<HashingService>;
  let email: jest.Mocked<EmailService>;
  let service: UsersService;

  beforeEach(() => {
    users = {
      create: jest.fn(async (data) => aUser({ ...data, id: 'nouveau' })),
      findById: jest.fn(),
      findByEmail: jest.fn().mockResolvedValue(null),
      findByEmailWithPassword: jest.fn(),
      list: jest.fn(),
      sauvegarder: jest.fn(async (user) => user),
      softDelete: jest.fn(),
      updatePassword: jest.fn(),
      lockActiveAdmins: jest.fn(),
      invalidateSessions: jest.fn(),
    } as unknown as jest.Mocked<UsersRepository>;
    teachers = {
      create: jest.fn(),
      findByUserId: jest.fn().mockResolvedValue(null),
      findByPhone: jest.fn().mockResolvedValue(null),
      sauvegarder: jest.fn(async (profile) => profile),
      softDeleteByUserId: jest.fn(),
    } as unknown as jest.Mocked<TeachersRepository>;
    hashing = {
      generateTemporaryPassword: jest.fn().mockReturnValue('Temporaire123'),
      hashPassword: jest.fn(async (text: string) => `hache:${text}`),
    } as unknown as jest.Mocked<HashingService>;
    email = {
      send: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<EmailService>;
    const transaction = {
      execute: jest.fn((work) => work(manager)),
    } as unknown as TransactionManager;

    service = new UsersService(users, teachers, hashing, email, transaction);
  });

  describe('create', () => {
    it('refuse un téléphone déjà utilisé par un professeur', async () => {
      teachers.findByPhone.mockResolvedValue({} as never);

      await expect(
        service.create(
          anInput({
            role: Role.TEACHER,
            teacher: { phone: '770000000' },
          }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'PHONE_ALREADY_USED' },
      });
      expect(users.create).not.toHaveBeenCalled();
    });

    it('traduit une violation concurrente sur le téléphone', async () => {
      users.create.mockRejectedValue({
        driverError: {
          code: '23505',
          constraint: 'UQ_professeurs_telephone_non_supprime',
        },
      });

      await expect(
        service.create(
          anInput({
            role: Role.TEACHER,
            teacher: { phone: '770000000' },
          }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'PHONE_ALREADY_USED' },
      });
    });

    it("garde le compte et signale l'échec quand le courriel ne part pas", async () => {
      email.send.mockRejectedValue(new Error('hors ligne'));

      const result = await service.create(anInput({ role: Role.ADMIN }));

      expect(result.emailSent).toBe(false);
      expect(users.create).toHaveBeenCalled();
    });

    it.each([Role.ADMIN, Role.MANAGER])(
      'cree un %s avec un mot de passe temporaire haché et à changer',
      async (role) => {
        const result = await service.create(anInput({ role }));

        expect(result.emailSent).toBe(true);
        expect(email.send).toHaveBeenCalledWith(
          expect.objectContaining({
            recipient: 'awa@ecole.sn',
            text: expect.stringContaining('Temporaire123') as string,
          }),
        );
        expect(users.create).toHaveBeenCalledWith(
          expect.objectContaining({
            role,
            passwordHash: 'hache:Temporaire123',
          }),
          manager,
        );
        expect(teachers.create).not.toHaveBeenCalled();
      },
    );

    it('cree la fiche professeur dans la même transaction', async () => {
      await service.create(
        anInput({
          role: Role.TEACHER,
          teacher: { phone: '770000000' },
        }),
      );

      expect(teachers.create).toHaveBeenCalledWith(
        {
          userId: 'nouveau',
          phone: '770000000',
        },
        manager,
      );
    });

    it('refuse une fiche professeur pour un autre rôle', async () => {
      const failure = service.create(
        anInput({ role: Role.ADMIN, teacher: { phone: '77' } }),
      );

      await expect(failure).rejects.toBeInstanceOf(ForbiddenException);
      await expect(failure).rejects.toMatchObject({
        response: { code: 'TEACHER_PROFILE_FORBIDDEN' },
      });
      expect(users.create).not.toHaveBeenCalled();
    });

    it('refuse un e-mail déjà utilisé', async () => {
      users.findByEmail.mockResolvedValue(aUser());

      const failure = service.create(anInput());

      await expect(failure).rejects.toBeInstanceOf(ConflictException);
      expect(users.create).not.toHaveBeenCalled();
    });

    it("traduit la violation de l'index unique en e-mail déjà utilisé", async () => {
      users.create.mockRejectedValue({ driverError: { code: '23505' } });

      await expect(service.create(anInput())).rejects.toMatchObject({
        response: { code: 'EMAIL_ALREADY_USED' },
      });
    });

    it('ne laisse pas passer les autres erreurs', async () => {
      users.create.mockRejectedValue(new Error('panne'));

      await expect(service.create(anInput())).rejects.toThrow('panne');
    });
  });

  describe('lister et trouver', () => {
    it('délègue la liste filtrée au dépôt', async () => {
      const filter = Object.assign(new UserFilterInput(), {
        role: Role.TEACHER,
      });
      users.list.mockResolvedValue({
        elements: [aUser()],
        total: 1,
      });

      const page = await service.list(filter);

      expect(users.list).toHaveBeenCalledWith(filter);
      expect(page.total).toBe(1);
    });

    it('limite un gestionnaire à la liste des professeurs', async () => {
      users.list.mockResolvedValue({ elements: [], total: 0 });
      const filter = Object.assign(new UserFilterInput(), {
        role: Role.ADMIN,
      });

      await service.listFor(Role.MANAGER, filter);

      expect(users.list).toHaveBeenCalledWith(
        expect.objectContaining({ role: Role.TEACHER }),
      );
    });

    it("laisse l'administrateur filtrer tous les rôles", async () => {
      users.list.mockResolvedValue({ elements: [], total: 0 });
      const filter = Object.assign(new UserFilterInput(), {
        role: Role.MANAGER,
      });

      await service.listFor(Role.ADMIN, filter);

      expect(users.list).toHaveBeenCalledWith(
        expect.objectContaining({ role: Role.MANAGER }),
      );
    });

    it('cache un compte non professeur à un gestionnaire', async () => {
      users.findById.mockResolvedValue(aUser({ role: Role.ADMIN }));

      await expect(service.findFor(Role.MANAGER, 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(service.findFor(Role.ADMIN, 'u1')).resolves.toMatchObject({
        id: 'u1',
      });
    });

    it('montre un professeur à un gestionnaire', async () => {
      users.findById.mockResolvedValue(aUser({ role: Role.TEACHER }));

      await expect(service.findFor(Role.MANAGER, 'u1')).resolves.toMatchObject({
        id: 'u1',
      });
    });

    it('renvoie un utilisateur existant', async () => {
      users.findById.mockResolvedValue(aUser());

      await expect(service.find('u1')).resolves.toMatchObject({ id: 'u1' });
    });

    it('signale un utilisateur inconnu ou supprimé', async () => {
      users.findById.mockResolvedValue(null);

      await expect(service.find('x')).rejects.toBeInstanceOf(NotFoundException);
    });

    it("normalise l'e-mail pour la connexion", async () => {
      await service.findForLogin('  Awa@Ecole.SN ');

      expect(users.findByEmailWithPassword).toHaveBeenCalledWith(
        'awa@ecole.sn',
      );
    });
  });

  describe('droits du gestionnaire', () => {
    it('crée un compte de professeur', async () => {
      await expect(
        service.createFor(Role.MANAGER, anInput({ role: Role.TEACHER })),
      ).resolves.toBeDefined();
    });

    it.each([Role.ADMIN, Role.MANAGER])(
      'ne crée pas de compte %s',
      async (role) => {
        await expect(
          service.createFor(Role.MANAGER, anInput({ role })),
        ).rejects.toMatchObject({ response: { code: 'FORBIDDEN' } });
        expect(users.create).not.toHaveBeenCalled();
      },
    );

    it("l'administrateur crée tous les rôles", async () => {
      await expect(
        service.createFor(Role.ADMIN, anInput({ role: Role.ADMIN })),
      ).resolves.toBeDefined();
    });

    it('modifie un professeur sans changer son rôle', async () => {
      users.findById.mockResolvedValue(aUser());

      await expect(
        service.updateFor(Role.MANAGER, 'u1', { firstName: 'Fatou' }, ACTOR),
      ).resolves.toMatchObject({ firstName: 'Fatou' });
      await expect(
        service.updateFor(Role.MANAGER, 'u1', { role: Role.ADMIN }, ACTOR),
      ).rejects.toMatchObject({ response: { code: 'FORBIDDEN' } });
    });

    it('ne voit ni ne modifie un compte qui n’est pas un professeur', async () => {
      users.findById.mockResolvedValue(aUser({ role: Role.ADMIN }));

      await expect(
        service.updateFor(Role.MANAGER, 'u1', { firstName: 'X' }, ACTOR),
      ).rejects.toMatchObject({
        response: { code: 'USER_NOT_FOUND' },
      });
      expect(users.sauvegarder).not.toHaveBeenCalled();
    });
  });

  describe('fiche professeur', () => {
    beforeEach(() => users.findById.mockResolvedValue(aUser()));

    it('met à jour le téléphone', async () => {
      const profile = { id: 'f1', phone: '770000001' };
      teachers.findByUserId.mockResolvedValue(profile as never);

      await service.update('u1', { teacher: { phone: '770000002' } }, ACTOR);

      expect(teachers.sauvegarder).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: '770000002',
        }),
        manager,
      );
    });

    it('refuse un téléphone déjà pris par un autre professeur', async () => {
      teachers.findByUserId.mockResolvedValue({
        id: 'f1',
        phone: null,
      } as never);
      teachers.findByPhone.mockResolvedValue({ id: 'f2' } as never);

      await expect(
        service.update('u1', { teacher: { phone: '770000002' } }, ACTOR),
      ).rejects.toMatchObject({ response: { code: 'PHONE_ALREADY_USED' } });
    });

    it('crée la fiche si elle manque', async () => {
      teachers.findByUserId.mockResolvedValue(null);
      teachers.create.mockResolvedValue({
        id: 'f1',
        phone: null,
      } as never);

      await service.update('u1', { teacher: { phone: '770000009' } }, ACTOR);

      expect(teachers.create).toHaveBeenCalled();
      expect(teachers.sauvegarder).toHaveBeenCalled();
    });

    it('refuse une fiche pour un compte qui n’est pas professeur', async () => {
      users.findById.mockResolvedValue(aUser({ role: Role.MANAGER }));

      await expect(
        service.update('u1', { teacher: { phone: '770000009' } }, ACTOR),
      ).rejects.toMatchObject({
        response: { code: 'TEACHER_PROFILE_FORBIDDEN' },
      });
    });
  });

  describe('update', () => {
    beforeEach(() => users.findById.mockResolvedValue(aUser()));

    it('applique uniquement les champs fournis', async () => {
      const updated = await service.update('u1', { firstName: 'Fatou' }, ACTOR);

      expect(updated).toMatchObject({
        firstName: 'Fatou',
        lastName: 'Ndiaye',
        email: 'awa@ecole.sn',
      });
    });

    it('refuse un e-mail pris par un autre compte', async () => {
      users.findByEmail.mockResolvedValue(aUser({ id: 'other' }));

      await expect(
        service.update('u1', { email: 'pris@ecole.sn' }, ACTOR),
      ).rejects.toMatchObject({
        response: { code: 'EMAIL_ALREADY_USED' },
      });
    });

    it('accepte de garder son propre e-mail', async () => {
      await expect(
        service.update('u1', { email: 'awa@ecole.sn' }, ACTOR),
      ).resolves.toBeDefined();
      expect(users.findByEmail).not.toHaveBeenCalled();
    });

    it('crée la fiche professeur quand le rôle devient TEACHER', async () => {
      users.findById.mockResolvedValue(aUser({ role: Role.MANAGER }));

      await service.update('u1', { role: Role.TEACHER }, ACTOR);

      expect(teachers.create).toHaveBeenCalledWith({ userId: 'u1' }, manager);
    });

    it('refuse de retirer le rôle du dernier administrateur actif', async () => {
      const admin = aUser({ role: Role.ADMIN });
      users.findById.mockResolvedValue(admin);
      users.lockActiveAdmins.mockResolvedValue([admin]);

      await expect(
        service.update('u1', { role: Role.MANAGER }, ACTOR),
      ).rejects.toMatchObject({
        response: { code: 'LAST_ADMIN' },
      });
    });
  });

  describe('changeActivation', () => {
    it('désactive puis réactive un compte', async () => {
      users.findById.mockResolvedValue(aUser());

      expect((await service.changeActivation('u1', false, ACTOR)).active).toBe(
        false,
      );
      expect((await service.changeActivation('u1', true, ACTOR)).active).toBe(
        true,
      );
    });

    it('refuse à un administrateur de se désactiver lui-même', async () => {
      users.findById.mockResolvedValue(aUser({ id: ACTOR, role: Role.ADMIN }));

      await expect(
        service.changeActivation(ACTOR, false, ACTOR),
      ).rejects.toMatchObject({
        response: { code: 'ACTION_ON_SELF_FORBIDDEN' },
      });
    });

    it('refuse de désactiver le dernier administrateur actif', async () => {
      const admin = aUser({ role: Role.ADMIN });
      users.findById.mockResolvedValue(admin);
      users.lockActiveAdmins.mockResolvedValue([admin]);

      await expect(
        service.changeActivation('u1', false, ACTOR),
      ).rejects.toMatchObject({
        response: { code: 'LAST_ADMIN' },
      });
    });

    it("autorise de désactiver un administrateur s'il en reste un autre", async () => {
      const admin = aUser({ role: Role.ADMIN });
      users.findById.mockResolvedValue(admin);
      users.lockActiveAdmins.mockResolvedValue([admin, aUser({ id: 'a2' })]);

      await expect(
        service.changeActivation('u1', false, ACTOR),
      ).resolves.toMatchObject({ active: false });
    });

    it('réactiver ne contrôle pas le dernier administrateur', async () => {
      users.findById.mockResolvedValue(
        aUser({ role: Role.ADMIN, active: false }),
      );

      await service.changeActivation('u1', true, ACTOR);

      expect(users.lockActiveAdmins).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('supprime logiquement le compte et sa fiche professeur', async () => {
      const teacher = aUser();
      users.findById.mockResolvedValue(teacher);

      const deleted = await service.delete('u1', ACTOR);

      expect(deleted.active).toBe(false);
      expect(teachers.softDeleteByUserId).toHaveBeenCalledWith('u1', manager);
      expect(users.softDelete).toHaveBeenCalledWith(teacher, manager);
    });

    it('refuse de supprimer son propre compte', async () => {
      users.findById.mockResolvedValue(aUser({ id: ACTOR }));

      await expect(service.delete(ACTOR, ACTOR)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(users.softDelete).not.toHaveBeenCalled();
    });

    it('refuse de supprimer le dernier administrateur actif', async () => {
      const admin = aUser({ role: Role.ADMIN });
      users.findById.mockResolvedValue(admin);
      users.lockActiveAdmins.mockResolvedValue([admin]);

      await expect(service.delete('u1', ACTOR)).rejects.toMatchObject({
        response: { code: 'LAST_ADMIN' },
      });
    });

    it('signale un compte inconnu', async () => {
      users.findById.mockResolvedValue(null);

      await expect(service.delete('x', ACTOR)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('mots de passe', () => {
    it('réinitialise avec un nouveau mot de passe temporaire à changer', async () => {
      users.findById.mockResolvedValue(aUser());

      const result = await service.resetPassword('u1');

      expect(result.emailSent).toBe(true);
      expect(users.updatePassword).toHaveBeenCalledWith(
        'u1',
        'hache:Temporaire123',
        true,
      );
    });

    it("enregistre le mot de passe choisi et lève l'obligation de le changer", async () => {
      await service.changePassword('u1', 'MonNouveauSecret');

      expect(users.updatePassword).toHaveBeenCalledWith(
        'u1',
        'hache:MonNouveauSecret',
        false,
      );
    });
  });

  it('expose un code stable dans les erreurs', async () => {
    users.findById.mockResolvedValue(null);

    const error = await service.find('x').catch((e) => e);

    expect(errorCode(error)).toBe('USER_NOT_FOUND');
  });
});
