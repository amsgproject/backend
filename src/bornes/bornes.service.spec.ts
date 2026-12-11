import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { GestionnaireTransaction } from '../commun/base-de-donnees/gestionnaire-transaction';
import { ServiceChiffrement } from '../commun/securite/service-chiffrement';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { Horloge } from '../commun/temps/horloge';
import { BornesRepository } from './bornes.repository';
import { BornesService, DELAI_HORS_LIGNE_MS } from './bornes.service';
import { ConfigurationBorne } from './configuration-borne';
import { FiltreBornesInput } from './dto/bornes.dto';
import { Borne, StatutBorne } from './entities/borne.entity';

const MAINTENANT = new Date('2026-12-10T08:00:00Z');
const ROTATION_MS = 30_000;
const DUREE_SESSION_MS = 12 * 3_600_000;
const INACTIVITE_MS = 30 * 60_000;
const configuration = {
  rotationQrMs: ROTATION_MS,
  dureeSessionMs: DUREE_SESSION_MS,
  inactiviteMs: INACTIVITE_MS,
  enProduction: false,
} as ConfigurationBorne;
const manager = {} as EntityManager;

const uneBorne = (surcharge: Partial<Borne> = {}): Borne =>
  ({
    id: 'b1',
    nom: 'Entrée principale',
    emplacement: null,
    statut: StatutBorne.EN_ATTENTE,
    codeAppairageHache: 'empreinte:CODE1234',
    jetonAppareilHache: null,
    jetonExpireLe: null,
    derniereActiviteLe: null,
    ...surcharge,
  }) as Borne;

describe('BornesService', () => {
  let bornes: jest.Mocked<BornesRepository>;
  let horloge: { maintenant: () => Date };
  let service: BornesService;

  beforeEach(() => {
    bornes = {
      creer: jest.fn(async (donnees) => uneBorne(donnees)),
      lister: jest.fn(),
      trouverParId: jest.fn(),
      trouverParJetonHache: jest.fn(),
      enregistrerActivite: jest.fn(),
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
    horloge = { maintenant: () => MAINTENANT };
    const transaction = {
      executer: jest.fn((travail) => travail(manager)),
    } as unknown as GestionnaireTransaction;

    process.env.CLE_CHIFFREMENT = Buffer.alloc(32, 7).toString('base64');
    const vraiChiffrement = new ServiceChiffrement();
    const chiffrement = {
      signer: (usage: string, donnees: string) =>
        vraiChiffrement.signer(usage, donnees),
      chiffrer: jest.fn((texte: string) => `chiffre:${texte}`),
      dechiffrer: jest.fn((valeur: string) => valeur.replace('chiffre:', '')),
    } as unknown as ServiceChiffrement;

    service = new BornesService(
      bornes,
      hachage,
      chiffrement,
      horloge as Horloge,
      transaction,
      configuration,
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

    it("limite la session de l'appareil à la durée configurée", async () => {
      bornes.trouverEnAttenteParCodeVerrouille.mockResolvedValue(uneBorne());

      const { borne } = await service.appairer({ code: 'CODE1234' });

      expect(borne.jetonExpireLe).toEqual(
        new Date(MAINTENANT.getTime() + DUREE_SESSION_MS),
      );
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
        jetonExpireLe: null,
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

  describe('authentifierAppareil', () => {
    const active = (surcharge: Partial<Borne> = {}) =>
      uneBorne({
        statut: StatutBorne.ACTIVE,
        jetonAppareilHache: 'empreinte:jeton-secret',
        jetonExpireLe: new Date(MAINTENANT.getTime() + 3_600_000),
        derniereActiviteLe: new Date(MAINTENANT.getTime() - 60_000),
        ...surcharge,
      });

    const refus = (jeton: string | undefined) =>
      expect(service.authentifierAppareil(jeton)).rejects;

    it("reconnaît la borne par l'empreinte du jeton et note son activité", async () => {
      bornes.trouverParJetonHache.mockResolvedValue(active());

      const borne = await service.authentifierAppareil('jeton-secret');

      expect(bornes.trouverParJetonHache).toHaveBeenCalledWith(
        'empreinte:jeton-secret',
      );
      expect(borne.id).toBe('b1');
      expect(bornes.enregistrerActivite).toHaveBeenCalledWith('b1', MAINTENANT);
    });

    it('refuse sans jeton, sans interroger la base', async () => {
      await refus(undefined).toBeInstanceOf(UnauthorizedException);
      expect(bornes.trouverParJetonHache).not.toHaveBeenCalled();
    });

    it('refuse un jeton inconnu', async () => {
      bornes.trouverParJetonHache.mockResolvedValue(null);

      await refus('inconnu').toMatchObject({
        response: { code: 'SESSION_BORNE_INVALIDE' },
      });
    });

    it('refuse une borne révoquée ou redevenue en attente (révocation immédiate)', async () => {
      bornes.trouverParJetonHache.mockResolvedValue(
        active({ statut: StatutBorne.REVOQUEE }),
      );
      await refus('jeton-secret').toBeInstanceOf(UnauthorizedException);

      bornes.trouverParJetonHache.mockResolvedValue(
        active({ statut: StatutBorne.EN_ATTENTE }),
      );
      await refus('jeton-secret').toBeInstanceOf(UnauthorizedException);
    });

    it('refuse une session arrivée à échéance', async () => {
      bornes.trouverParJetonHache.mockResolvedValue(
        active({ jetonExpireLe: MAINTENANT }),
      );

      await refus('jeton-secret').toBeInstanceOf(UnauthorizedException);
      expect(bornes.enregistrerActivite).not.toHaveBeenCalled();
    });

    it("refuse une borne silencieuse depuis plus que le délai d'inactivité", async () => {
      bornes.trouverParJetonHache.mockResolvedValue(
        active({
          derniereActiviteLe: new Date(
            MAINTENANT.getTime() - INACTIVITE_MS - 1,
          ),
        }),
      );

      await refus('jeton-secret').toBeInstanceOf(UnauthorizedException);
    });

    it("accepte une borne silencieuse pile au délai d'inactivité", async () => {
      bornes.trouverParJetonHache.mockResolvedValue(
        active({
          derniereActiviteLe: new Date(MAINTENANT.getTime() - INACTIVITE_MS),
        }),
      );

      await expect(
        service.authentifierAppareil('jeton-secret'),
      ).resolves.toBeDefined();
    });
  });

  describe('QR de la borne', () => {
    const active = uneBorne({
      statut: StatutBorne.ACTIVE,
      nom: 'Entrée principale',
      emplacement: 'Hall',
    });
    const heure = (decalageMs: number) => {
      horloge.maintenant = () => new Date(MAINTENANT.getTime() + decalageMs);
    };

    it("n'expose que le nom et l'emplacement, avec le temps restant calculé par le serveur", () => {
      const qr = service.emettreQr(active);

      expect(qr.nomBorne).toBe('Entrée principale');
      expect(qr.emplacementBorne).toBe('Hall');
      expect(qr.rotationSecondes).toBe(30);
      expect(qr.expireDansMs).toBeGreaterThan(0);
      expect(qr.expireDansMs).toBeLessThanOrEqual(ROTATION_MS);
      expect(qr.contenu.startsWith('TT1.b1.')).toBe(true);
    });

    it('garde le même contenu dans un créneau et en change au suivant', () => {
      const debut = Math.ceil(MAINTENANT.getTime() / ROTATION_MS) * ROTATION_MS;
      horloge.maintenant = () => new Date(debut);
      const premier = service.emettreQr(active);
      horloge.maintenant = () => new Date(debut + ROTATION_MS - 1);
      const dernier = service.emettreQr(active);
      horloge.maintenant = () => new Date(debut + ROTATION_MS);
      const suivant = service.emettreQr(active);

      expect(dernier.contenu).toBe(premier.contenu);
      expect(dernier.expireDansMs).toBe(1);
      expect(suivant.contenu).not.toBe(premier.contenu);
    });

    it("accepte un QR du créneau courant et du précédent, pas d'un plus ancien", async () => {
      bornes.trouverParId.mockResolvedValue(active);
      const emis = service.emettreQr(active).contenu;

      heure(ROTATION_MS);
      await expect(service.verifierQr(emis)).resolves.toBe(active);

      heure(3 * ROTATION_MS);
      await expect(service.verifierQr(emis)).rejects.toMatchObject({
        response: { code: 'QR_BORNE_INVALIDE' },
      });
    });

    it('refuse un QR du futur', async () => {
      bornes.trouverParId.mockResolvedValue(active);
      heure(5 * ROTATION_MS);
      const futur = service.emettreQr(active).contenu;
      heure(0);

      await expect(service.verifierQr(futur)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('refuse un QR falsifié ou mal formé', async () => {
      bornes.trouverParId.mockResolvedValue(active);
      const emis = service.emettreQr(active).contenu;
      const [prefixe, , creneau, signature] = emis.split('.');

      for (const faux of [
        '',
        'nimporte quoi',
        `${prefixe}.autre-borne.${creneau}.${signature}`,
        `${prefixe}.b1.${creneau}.${signature.slice(0, -2)}xx`,
        `XX1.b1.${creneau}.${signature}`,
        `${prefixe}.b1.abc.${signature}`,
      ]) {
        await expect(service.verifierQr(faux)).rejects.toBeInstanceOf(
          BadRequestException,
        );
      }
    });

    it("refuse le QR d'une borne révoquée ou supprimée", async () => {
      const emis = service.emettreQr(active).contenu;

      bornes.trouverParId.mockResolvedValue(
        uneBorne({ statut: StatutBorne.REVOQUEE }),
      );
      await expect(service.verifierQr(emis)).rejects.toBeInstanceOf(
        BadRequestException,
      );

      bornes.trouverParId.mockResolvedValue(null);
      await expect(service.verifierQr(emis)).rejects.toBeInstanceOf(
        BadRequestException,
      );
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
