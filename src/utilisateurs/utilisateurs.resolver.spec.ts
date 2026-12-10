import { ContexteGraphql } from '../authentification/cookies';
import { Role } from '../commun/auth/role.enum';
import { ProfesseursRepository } from '../professeurs/professeurs.repository';
import { Utilisateur } from './entities/utilisateur.entity';
import { UtilisateursResolver } from './utilisateurs.resolver';
import { UtilisateursService } from './utilisateurs.service';

const compte = (id: string, role = Role.PROFESSEUR) =>
  ({ id, role }) as Utilisateur;

describe('UtilisateursResolver.professeur', () => {
  let professeurs: jest.Mocked<ProfesseursRepository>;
  let resolver: UtilisateursResolver;
  let contexte: ContexteGraphql;

  beforeEach(() => {
    professeurs = {
      trouverParUtilisateurIds: jest.fn(async (ids: readonly string[]) =>
        ids
          .filter((id) => id !== 'sans-fiche')
          .map((id) => ({
            id: `fiche-${id}`,
            utilisateurId: id,
          })),
      ),
    } as unknown as jest.Mocked<ProfesseursRepository>;
    resolver = new UtilisateursResolver({} as UtilisateursService, professeurs);
    contexte = {} as ContexteGraphql;
  });

  it('charge les fiches de toute une liste en une seule requête', async () => {
    const fiches = await Promise.all(
      ['u1', 'u2', 'u3'].map((id) => resolver.professeur(compte(id), contexte)),
    );

    expect(professeurs.trouverParUtilisateurIds).toHaveBeenCalledTimes(1);
    expect(fiches.map((f) => f?.id)).toEqual([
      'fiche-u1',
      'fiche-u2',
      'fiche-u3',
    ]);
  });

  it('renvoie null sans fiche et pour un autre rôle, sans requête inutile', async () => {
    expect(
      await resolver.professeur(compte('sans-fiche'), contexte),
    ).toBeNull();
    expect(
      await resolver.professeur(compte('g1', Role.GESTIONNAIRE), contexte),
    ).toBeNull();
    expect(professeurs.trouverParUtilisateurIds).toHaveBeenCalledTimes(1);
  });

  it('ne partage rien entre deux requêtes', async () => {
    await resolver.professeur(compte('u1'), {} as ContexteGraphql);
    await resolver.professeur(compte('u1'), {} as ContexteGraphql);

    expect(professeurs.trouverParUtilisateurIds).toHaveBeenCalledTimes(2);
  });
});
