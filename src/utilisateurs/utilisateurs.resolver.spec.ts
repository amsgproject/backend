import { GraphqlContext } from '../authentification/cookies';
import { Role } from '../commun/auth/role.enum';
import { TeachersRepository } from '../professeurs/professeurs.repository';
import { User } from './entities/utilisateur.entity';
import { UsersResolver } from './utilisateurs.resolver';
import { UsersService } from './utilisateurs.service';

const account = (id: string, role = Role.TEACHER) => ({ id, role }) as User;

describe('UtilisateursResolver.professeur', () => {
  let teachers: jest.Mocked<TeachersRepository>;
  let resolver: UsersResolver;
  let context: GraphqlContext;

  beforeEach(() => {
    teachers = {
      findByUserIds: jest.fn(async (ids: readonly string[]) =>
        ids
          .filter((id) => id !== 'sans-fiche')
          .map((id) => ({
            id: `fiche-${id}`,
            userId: id,
          })),
      ),
    } as unknown as jest.Mocked<TeachersRepository>;
    resolver = new UsersResolver({} as UsersService, teachers);
    context = {} as GraphqlContext;
  });

  it('charge les fiches de toute une liste en une seule requête', async () => {
    const profiles = await Promise.all(
      ['u1', 'u2', 'u3'].map((id) => resolver.teacher(account(id), context)),
    );

    expect(teachers.findByUserIds).toHaveBeenCalledTimes(1);
    expect(profiles.map((f) => f?.id)).toEqual([
      'fiche-u1',
      'fiche-u2',
      'fiche-u3',
    ]);
  });

  it('renvoie null sans fiche et pour un autre rôle, sans requête inutile', async () => {
    expect(await resolver.teacher(account('sans-fiche'), context)).toBeNull();
    expect(
      await resolver.teacher(account('g1', Role.MANAGER), context),
    ).toBeNull();
    expect(teachers.findByUserIds).toHaveBeenCalledTimes(1);
  });

  it('ne partage rien entre deux requêtes', async () => {
    await resolver.teacher(account('u1'), {} as GraphqlContext);
    await resolver.teacher(account('u1'), {} as GraphqlContext);

    expect(teachers.findByUserIds).toHaveBeenCalledTimes(2);
  });
});
