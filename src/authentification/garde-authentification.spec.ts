import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Role } from '../commun/auth/role.enum';
import { Utilisateur } from '../utilisateurs/entities/utilisateur.entity';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import { GardeAuthentification } from './garde-authentification';
import { JetonsService } from './jetons.service';

type Requete = {
  headers: { authorization?: string };
  utilisateur?: { id: string; role: Role };
};

const codeDe = (code: string) =>
  expect.objectContaining({ response: expect.objectContaining({ code }) });

describe('GardeAuthentification', () => {
  let jetons: jest.Mocked<JetonsService>;
  let utilisateurs: jest.Mocked<UtilisateursService>;

  const creer = (metadonnees: { public?: boolean; sansChangement?: boolean }) =>
    new GardeAuthentification(
      {
        getAllAndOverride: (cle: string) =>
          cle === 'public' ? metadonnees.public : metadonnees.sansChangement,
      } as unknown as Reflector,
      jetons,
      utilisateurs,
    );

  const contexte = (requete: Requete, type = 'graphql') => {
    jest.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({ req: requete }),
    } as GqlExecutionContext);
    return {
      getType: () => type,
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
  };

  const compte = (surcharge: Partial<Utilisateur> = {}) =>
    ({
      id: 'u1',
      role: Role.PROFESSEUR,
      actif: true,
      doitChangerMotDePasse: false,
      sessionsValidesDepuis: null,
      ...surcharge,
    }) as Utilisateur;

  beforeEach(() => {
    jetons = {
      verifierAcces: jest.fn(),
    } as unknown as jest.Mocked<JetonsService>;
    utilisateurs = {
      trouverActif: jest.fn(),
    } as unknown as jest.Mocked<UtilisateursService>;
  });

  afterEach(() => jest.restoreAllMocks());

  it('laisse passer une opération publique sans jeton', async () => {
    await expect(
      creer({ public: true }).canActivate(contexte({ headers: {} })),
    ).resolves.toBe(true);
    expect(jetons.verifierAcces).not.toHaveBeenCalled();
  });

  it('laisse passer les routes HTTP non GraphQL (sondes)', async () => {
    await expect(
      creer({}).canActivate(contexte({ headers: {} }, 'http')),
    ).resolves.toBe(true);
  });

  it.each([
    ['sans en-tête', undefined],
    ['sans préfixe Bearer', 'jeton'],
    ['Bearer vide', 'Bearer '],
  ])('refuse %s', async (_cas, entete) => {
    await expect(
      creer({}).canActivate(contexte({ headers: { authorization: entete } })),
    ).rejects.toEqual(codeDe('NON_AUTHENTIFIE'));
  });

  it('refuse un jeton invalide', async () => {
    jetons.verifierAcces.mockResolvedValue(null);

    await expect(
      creer({}).canActivate(
        contexte({ headers: { authorization: 'Bearer faux' } }),
      ),
    ).rejects.toEqual(codeDe('NON_AUTHENTIFIE'));
  });

  it('place l’utilisateur sur la requête avec son rôle actuel en base', async () => {
    jetons.verifierAcces.mockResolvedValue({
      utilisateurId: 'u1',
      emisLe: 1_800_000_000,
    });
    utilisateurs.trouverActif.mockResolvedValue(compte({ role: Role.ADMIN }));
    const requete: Requete = { headers: { authorization: 'Bearer bon' } };

    await expect(creer({}).canActivate(contexte(requete))).resolves.toBe(true);

    expect(requete.utilisateur).toEqual({ id: 'u1', role: Role.ADMIN });
  });

  it('refuse un compte désactivé ou supprimé, même avec un jeton valide', async () => {
    jetons.verifierAcces.mockResolvedValue({ utilisateurId: 'u1', emisLe: 1 });
    utilisateurs.trouverActif.mockResolvedValue(null);

    await expect(
      creer({}).canActivate(
        contexte({ headers: { authorization: 'Bearer bon' } }),
      ),
    ).rejects.toEqual(codeDe('NON_AUTHENTIFIE'));
  });

  it('refuse un jeton émis avant la coupure des sessions du compte', async () => {
    const coupure = new Date('2026-12-10T10:00:00Z');
    jetons.verifierAcces.mockResolvedValue({
      utilisateurId: 'u1',
      emisLe: Math.floor(coupure.getTime() / 1000) - 5,
    });
    utilisateurs.trouverActif.mockResolvedValue(
      compte({ sessionsValidesDepuis: coupure }),
    );

    await expect(
      creer({}).canActivate(
        contexte({ headers: { authorization: 'Bearer ancien' } }),
      ),
    ).rejects.toEqual(codeDe('NON_AUTHENTIFIE'));
  });

  describe('mot de passe temporaire', () => {
    beforeEach(() => {
      jetons.verifierAcces.mockResolvedValue({
        utilisateurId: 'u1',
        emisLe: 1,
      });
      utilisateurs.trouverActif.mockResolvedValue(
        compte({ doitChangerMotDePasse: true }),
      );
    });

    it('bloque toute opération non autorisée', async () => {
      await expect(
        creer({}).canActivate(
          contexte({ headers: { authorization: 'Bearer bon' } }),
        ),
      ).rejects.toEqual(codeDe('CHANGEMENT_MOT_DE_PASSE_REQUIS'));
    });

    it('autorise les opérations marquées (moi, changement)', async () => {
      await expect(
        creer({ sansChangement: true }).canActivate(
          contexte({ headers: { authorization: 'Bearer bon' } }),
        ),
      ).resolves.toBe(true);
    });
  });
});
