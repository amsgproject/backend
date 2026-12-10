import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { GestionnaireTransaction } from '../commun/base-de-donnees/gestionnaire-transaction';
import { ServiceChiffrement } from '../commun/securite/service-chiffrement';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { Horloge } from '../commun/temps/horloge';
import { BornesRepository } from './bornes.repository';
import { BornesService, DELAI_HORS_LIGNE_MS } from './bornes.service';
import { FiltreBornesInput } from './dto/bornes.dto';
import { Borne, StatutBorne } from './entities/borne.entity';

const MAINTENANT = new Date('2026-12-10T08:00:00Z');
const manager = {} as EntityManager;

const uneBorne = (surcharge: Partial<Borne> = {}): Borne =>
  ({
    id: 'b1',
    nom: 'Entrée principale',
    emplacement: null,
    statut: StatutBorne.EN_ATTENTE,
    codeAppairageHache: 'empreinte:CODE1234',
    jetonAppareilHache: null,
    derniereActiviteLe: null,
    ...surcharge,
  }) as Borne;

describe('BornesService', () => {
  let bornes: jest.Mocked<BornesRepository>;
  let service: BornesService;

  beforeEach(() => {
    bornes = {
      creer: jest.fn(async (donnees) => uneBorne(donnees)),
      lister: jest.fn(),
      trouverParId: jest.fn(),
      trouverEnAttenteParCodeVerrouille: jest.fn(),
      trouverCodeChiffre: jest.fn(),
      sauvegarder: jest.fn(async (borne) => borne),
      supprimerLogiquement: jest.fn(),
    } as unknown as jest.Mocked<BornesRepository>;
    const hachage = {
      genererCodeAppairage: jest.fn().mockReturnValue('CODE1234'),
      genererJeton: jest.fn().mockReturnValue('jeton-secret'),
      empreinte: jest.fn((secret: string) => `empreinte:${secret}`),
    } as unknown as ServiceHachage;
    const horloge = { maintenant: () => MAINTENANT } as Horloge;
    const transaction = {
      executer: jest.fn((travail) => travail(manager)),
    } as unknown as GestionnaireTransaction;

    const chiffrement = {
      chiffrer: jest.fn((texte: string) => `chiffre:${texte}`),
      dechiffrer: jest.fn((valeur: string) => valeur.replace('chiffre:', '')),
    } as unknown as ServiceChiffrement;

    service = new BornesService(
      bornes,
      hachage,
      chiffrement,
      horloge,
      transaction,
    );
  });

  describe('creer', () => {
    it('crée une borne en attente avec un code stocké haché et chiffré', async () => {
      const resultat = await service.creer({ nom: 'Accueil' });

      expect(resultat.codeAppairage).toBe('CODE1234');
      expect(bornes.creer).toHaveBeenCalledWith({
        nom: 'Accueil',
        emplacement: null,
        statut: StatutBorne.EN_ATTENTE,
        codeAppairageHache: 'empreinte:CODE1234',
        codeAppairageChiffre: 'chiffre:CODE1234',
      });
    });

    it("permet d'en créer plusieurs", async () => {
      await service.creer({ nom: 'Entrée' });
      await service.creer({ nom: 'Accueil', emplacement: 'Hall' });

      expect(bornes.creer).toHaveBeenCalledTimes(2);
    });
  });

  describe('lister', () => {
    it('demande la page et la taille au dépôt', async () => {
      bornes.lister.mockResolvedValue({ elements: [uneBorne()], total: 41 });
      const filtre = Object.assign(new FiltreBornesInput(), {
        page: 3,
        taillePage: 10,
      });

      const page = await service.lister(filtre);

      expect(bornes.lister).toHaveBeenCalledWith(3, 10);
      expect(page.total).toBe(41);
    });
  });

  describe('trouver', () => {
    it('signale une borne inconnue ou supprimée', async () => {
      bornes.trouverParId.mockResolvedValue(null);

      await expect(service.trouver('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('appairer', () => {
    it("échange un code valide contre un jeton, et le code ne sert qu'une fois", async () => {
      bornes.trouverEnAttenteParCodeVerrouille.mockResolvedValue(uneBorne());

      const resultat = await service.appairer({ code: 'CODE1234' });

      expect(resultat.jetonAppareil).toBe('jeton-secret');
      expect(resultat.borne).toMatchObject({
        statut: StatutBorne.ACTIVE,
        codeAppairageHache: null,
        jetonAppareilHache: 'empreinte:jeton-secret',
        derniereActiviteLe: MAINTENANT,
      });
    });

    it("cherche avec l'empreinte du code, jamais le code en clair", async () => {
      bornes.trouverEnAttenteParCodeVerrouille.mockResolvedValue(uneBorne());

      await service.appairer({ code: 'CODE1234' });

      expect(bornes.trouverEnAttenteParCodeVerrouille).toHaveBeenCalledWith(
        'empreinte:CODE1234',
        manager,
      );
    });

    it('refuse un code inconnu ou déjà utilisé', async () => {
      bornes.trouverEnAttenteParCodeVerrouille.mockResolvedValue(null);

      const echec = service.appairer({ code: 'CODE1234' });

      await expect(echec).rejects.toBeInstanceOf(BadRequestException);
      await expect(echec).rejects.toMatchObject({
        response: {
          code: 'CODE_APPAIRAGE_INVALIDE',
          message: "Code d'appairage invalide ou déjà utilisé",
        },
      });
      expect(bornes.sauvegarder).not.toHaveBeenCalled();
    });
  });

  describe('regenererCodeAppairage', () => {
    it("remet la borne en attente et coupe l'accès de l'ancien appareil", async () => {
      bornes.trouverParId.mockResolvedValue(
        uneBorne({ statut: StatutBorne.ACTIVE, jetonAppareilHache: 'ancien' }),
      );

      const resultat = await service.regenererCodeAppairage('b1');

      expect(resultat.borne).toMatchObject({
        statut: StatutBorne.EN_ATTENTE,
        jetonAppareilHache: null,
        codeAppairageHache: 'empreinte:CODE1234',
      });
    });

    it('refuse pour une borne révoquée', async () => {
      bornes.trouverParId.mockResolvedValue(
        uneBorne({ statut: StatutBorne.REVOQUEE }),
      );

      await expect(service.regenererCodeAppairage('b1')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('revoquer et supprimer', () => {
    it('révoque en effaçant code et jeton', async () => {
      bornes.trouverParId.mockResolvedValue(
        uneBorne({ statut: StatutBorne.ACTIVE, jetonAppareilHache: 'jeton' }),
      );

      const borne = await service.revoquer('b1');

      expect(borne).toMatchObject({
        statut: StatutBorne.REVOQUEE,
        codeAppairageHache: null,
        jetonAppareilHache: null,
      });
    });

    it('supprime logiquement et révoque', async () => {
      const borne = uneBorne({ statut: StatutBorne.ACTIVE });
      bornes.trouverParId.mockResolvedValue(borne);

      await service.supprimer('b1');

      expect(borne.statut).toBe(StatutBorne.REVOQUEE);
      expect(bornes.supprimerLogiquement).toHaveBeenCalledWith(borne);
    });
  });

  describe('consulterCodeAppairage', () => {
    it('rend le code en clair tant que la borne attend son appairage', async () => {
      bornes.trouverCodeChiffre.mockResolvedValue('chiffre:CODE1234');
      const borne = uneBorne({
        statut: StatutBorne.EN_ATTENTE,
      });

      await expect(service.consulterCodeAppairage(borne)).resolves.toBe(
        'CODE1234',
      );
    });

    it('rend null pour une borne déjà appairée ou révoquée', async () => {
      const borne = uneBorne({
        statut: StatutBorne.ACTIVE,
      });

      await expect(service.consulterCodeAppairage(borne)).resolves.toBeNull();
    });
  });

  describe('estEnLigne', () => {
    const active = (ecartMs: number) =>
      uneBorne({
        statut: StatutBorne.ACTIVE,
        derniereActiviteLe: new Date(MAINTENANT.getTime() - ecartMs),
      });

    it("est en ligne jusqu'à 2 minutes d'inactivité incluses", () => {
      expect(service.estEnLigne(active(DELAI_HORS_LIGNE_MS))).toBe(true);
    });

    it('est hors ligne au-delà de 2 minutes', () => {
      expect(service.estEnLigne(active(DELAI_HORS_LIGNE_MS + 1))).toBe(false);
    });

    it("est hors ligne sans activité ou si elle n'est pas active", () => {
      expect(service.estEnLigne(uneBorne({ statut: StatutBorne.ACTIVE }))).toBe(
        false,
      );
      expect(
        service.estEnLigne({
          ...active(0),
          statut: StatutBorne.REVOQUEE,
        } as Borne),
      ).toBe(false);
    });
  });
});
