import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { TransactionManager } from '../commun/base-de-donnees/gestionnaire-transaction';
import { EncryptionService } from '../commun/securite/service-chiffrement';
import { HashingService } from '../commun/securite/service-hachage';
import { Clock } from '../commun/temps/horloge';
import { TerminalsRepository } from './bornes.repository';
import { TerminalsService, OFFLINE_DELAY_MS } from './bornes.service';
import { TerminalConfiguration } from './configuration-borne';
import { TerminalFilterInput } from './dto/bornes.dto';
import { Terminal, TerminalStatus } from './entities/borne.entity';

const NOW = new Date('2026-12-10T08:00:00Z');
const ROTATION_MS = 30_000;
const INACTIVITY_MS = 7 * 24 * 3_600_000;
const configuration = {
  rotationQrMs: async () => ROTATION_MS,
  inactivityMs: async () => INACTIVITY_MS,
  enProduction: false,
} as TerminalConfiguration;
const manager = {} as EntityManager;

const aTerminal = (override: Partial<Terminal> = {}): Terminal =>
  ({
    id: 'b1',
    name: 'Entrée principale',
    location: null,
    status: TerminalStatus.PENDING,
    pairingCodeHash: 'empreinte:CODE1234',
    deviceTokenHash: null,
    tokenExpiresAt: null,
    lastActivityAt: null,
    ...override,
  }) as Terminal;

describe('TerminalsService', () => {
  let terminals: jest.Mocked<TerminalsRepository>;
  let clock: { now: () => Date };
  let service: TerminalsService;

  beforeEach(() => {
    terminals = {
      create: jest.fn(async (data) => aTerminal(data)),
      list: jest.fn(),
      findById: jest.fn(),
      findByTokenHash: jest.fn(),
      recordActivity: jest.fn(),
      findPendingByCodeLocked: jest.fn(),
      findEncryptedCode: jest.fn(),
      sauvegarder: jest.fn(async (terminal) => terminal),
      softDelete: jest.fn(),
    } as unknown as jest.Mocked<TerminalsRepository>;
    const hashing = {
      generatePairingCode: jest.fn().mockReturnValue('CODE1234'),
      generateToken: jest.fn().mockReturnValue('jeton-secret'),
      hash: jest.fn((secret: string) => `empreinte:${secret}`),
    } as unknown as HashingService;
    clock = { now: () => NOW };
    const transaction = {
      execute: jest.fn((work) => work(manager)),
    } as unknown as TransactionManager;

    process.env.CLE_CHIFFREMENT = Buffer.alloc(32, 7).toString('base64');
    const realEncryption = new EncryptionService();
    const encryption = {
      signer: (usage: string, data: string) =>
        realEncryption.signer(usage, data),
      encrypt: jest.fn((text: string) => `chiffre:${text}`),
      decrypt: jest.fn((value: string) => value.replace('chiffre:', '')),
    } as unknown as EncryptionService;

    service = new TerminalsService(
      terminals,
      hashing,
      encryption,
      clock as Clock,
      transaction,
      configuration,
    );
  });

  describe('create', () => {
    it('crée une borne en attente avec un code stocké haché et chiffré', async () => {
      const result = await service.create({ name: 'Accueil' });

      expect(result.pairingCode).toBe('CODE1234');
      expect(terminals.create).toHaveBeenCalledWith({
        name: 'Accueil',
        location: null,
        status: TerminalStatus.PENDING,
        pairingCodeHash: 'empreinte:CODE1234',
        encryptedPairingCode: 'chiffre:CODE1234',
      });
    });

    it("permet d'en créer plusieurs", async () => {
      await service.create({ name: 'Entrée' });
      await service.create({ name: 'Accueil', location: 'Hall' });

      expect(terminals.create).toHaveBeenCalledTimes(2);
    });
  });

  describe('list', () => {
    it('demande la page et la taille au dépôt', async () => {
      terminals.list.mockResolvedValue({ elements: [aTerminal()], total: 41 });
      const filter = Object.assign(new TerminalFilterInput(), {
        page: 3,
        pageSize: 10,
      });

      const page = await service.list(filter);

      expect(terminals.list).toHaveBeenCalledWith(3, 10);
      expect(page.total).toBe(41);
    });
  });

  describe('find', () => {
    it('signale une borne inconnue ou supprimée', async () => {
      terminals.findById.mockResolvedValue(null);

      await expect(service.find('x')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('pair', () => {
    it('échange un code valide contre un jeton et garde le code', async () => {
      terminals.findPendingByCodeLocked.mockResolvedValue(aTerminal());

      const result = await service.pair({ code: 'CODE1234' });

      expect(result.deviceToken).toBe('jeton-secret');
      expect(result.terminal).toMatchObject({
        status: TerminalStatus.ACTIVE,
        pairingCodeHash: 'empreinte:CODE1234',
        deviceTokenHash: 'empreinte:jeton-secret',
        lastActivityAt: NOW,
      });
    });

    it("fixe la fin de session au délai d'inactivité configuré", async () => {
      terminals.findPendingByCodeLocked.mockResolvedValue(aTerminal());

      const { terminal } = await service.pair({ code: 'CODE1234' });

      expect(terminal.tokenExpiresAt).toEqual(
        new Date(NOW.getTime() + INACTIVITY_MS),
      );
    });

    it("cherche avec l'empreinte du code, jamais le code en clair", async () => {
      terminals.findPendingByCodeLocked.mockResolvedValue(aTerminal());

      await service.pair({ code: 'CODE1234' });

      expect(terminals.findPendingByCodeLocked).toHaveBeenCalledWith(
        'empreinte:CODE1234',
        manager,
      );
    });

    it('refuse un code inconnu ou déjà utilisé', async () => {
      terminals.findPendingByCodeLocked.mockResolvedValue(null);

      const failure = service.pair({ code: 'CODE1234' });

      await expect(failure).rejects.toBeInstanceOf(BadRequestException);
      await expect(failure).rejects.toMatchObject({
        response: {
          code: 'PAIRING_CODE_INVALID',
          message: "Code d'appairage invalide ou déjà utilisé",
        },
      });
      expect(terminals.sauvegarder).not.toHaveBeenCalled();
    });
  });

  describe('regeneratePairingCode', () => {
    it("remet la borne en attente et coupe l'accès de l'ancien appareil", async () => {
      terminals.findById.mockResolvedValue(
        aTerminal({ status: TerminalStatus.ACTIVE, deviceTokenHash: 'old' }),
      );

      const result = await service.regeneratePairingCode('b1');

      expect(result.terminal).toMatchObject({
        status: TerminalStatus.PENDING,
        deviceTokenHash: null,
        pairingCodeHash: 'empreinte:CODE1234',
      });
    });

    it('refuse pour une borne révoquée', async () => {
      terminals.findById.mockResolvedValue(
        aTerminal({ status: TerminalStatus.REVOKED }),
      );

      await expect(service.regeneratePairingCode('b1')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('disconnect', () => {
    it('coupe la session mais garde le code pour reconnecter la borne', async () => {
      terminals.findById.mockResolvedValue(
        aTerminal({
          status: TerminalStatus.ACTIVE,
          deviceTokenHash: 'token',
          tokenExpiresAt: NOW,
        }),
      );

      const terminal = await service.disconnect('b1');

      expect(terminal).toMatchObject({
        status: TerminalStatus.PENDING,
        pairingCodeHash: 'empreinte:CODE1234',
        deviceTokenHash: null,
        tokenExpiresAt: null,
      });
      expect(terminals.sauvegarder).toHaveBeenCalledWith(terminal);
    });

    it('refuse pour une borne révoquée', async () => {
      terminals.findById.mockResolvedValue(
        aTerminal({ status: TerminalStatus.REVOKED }),
      );

      await expect(service.disconnect('b1')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('signale une borne inconnue', async () => {
      terminals.findById.mockResolvedValue(null);

      await expect(service.disconnect('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('revoquer et supprimer', () => {
    it('révoque en effaçant code et jeton', async () => {
      terminals.findById.mockResolvedValue(
        aTerminal({ status: TerminalStatus.ACTIVE, deviceTokenHash: 'token' }),
      );

      const terminal = await service.revoke('b1');

      expect(terminal).toMatchObject({
        status: TerminalStatus.REVOKED,
        pairingCodeHash: null,
        deviceTokenHash: null,
        tokenExpiresAt: null,
      });
    });

    it('supprime logiquement et révoque', async () => {
      const terminal = aTerminal({ status: TerminalStatus.ACTIVE });
      terminals.findById.mockResolvedValue(terminal);

      await service.delete('b1');

      expect(terminal.status).toBe(TerminalStatus.REVOKED);
      expect(terminals.softDelete).toHaveBeenCalledWith(terminal);
    });
  });

  describe('readPairingCode', () => {
    it('rend le code en clair tant que la borne attend son appairage', async () => {
      terminals.findEncryptedCode.mockResolvedValue('chiffre:CODE1234');
      const terminal = aTerminal({
        status: TerminalStatus.PENDING,
      });

      await expect(service.readPairingCode(terminal)).resolves.toBe('CODE1234');
    });

    it('rend aussi le code quand la borne est connectée', async () => {
      terminals.findEncryptedCode.mockResolvedValue('chiffre:CODE1234');
      const terminal = aTerminal({ status: TerminalStatus.ACTIVE });

      await expect(service.readPairingCode(terminal)).resolves.toBe('CODE1234');
    });

    it('rend null pour une borne révoquée, sans lire la base', async () => {
      const terminal = aTerminal({ status: TerminalStatus.REVOKED });

      await expect(service.readPairingCode(terminal)).resolves.toBeNull();
      expect(terminals.findEncryptedCode).not.toHaveBeenCalled();
    });
  });

  describe('authenticateDevice', () => {
    const active = (override: Partial<Terminal> = {}) =>
      aTerminal({
        status: TerminalStatus.ACTIVE,
        deviceTokenHash: 'empreinte:jeton-secret',
        tokenExpiresAt: new Date(NOW.getTime() + 3_600_000),
        lastActivityAt: new Date(NOW.getTime() - 60_000),
        ...override,
      });

    const refusal = (token: string | undefined) =>
      expect(service.authenticateDevice(token)).rejects;

    it("reconnaît la borne par l'empreinte du jeton et prolonge sa session", async () => {
      terminals.findByTokenHash.mockResolvedValue(active());

      const terminal = await service.authenticateDevice('jeton-secret');

      expect(terminals.findByTokenHash).toHaveBeenCalledWith(
        'empreinte:jeton-secret',
      );
      expect(terminal.id).toBe('b1');
      expect(terminals.recordActivity).toHaveBeenCalledWith(
        'b1',
        NOW,
        new Date(NOW.getTime() + INACTIVITY_MS),
      );
    });

    it('refuse sans jeton, sans interroger la base', async () => {
      await refusal(undefined).toBeInstanceOf(UnauthorizedException);
      expect(terminals.findByTokenHash).not.toHaveBeenCalled();
    });

    it('refuse un jeton inconnu', async () => {
      terminals.findByTokenHash.mockResolvedValue(null);

      await refusal('inconnu').toMatchObject({
        response: { code: 'TERMINAL_SESSION_INVALID' },
      });
    });

    it('refuse une borne révoquée ou redevenue en attente (révocation immédiate)', async () => {
      terminals.findByTokenHash.mockResolvedValue(
        active({ status: TerminalStatus.REVOKED }),
      );
      await refusal('jeton-secret').toBeInstanceOf(UnauthorizedException);

      terminals.findByTokenHash.mockResolvedValue(
        active({ status: TerminalStatus.PENDING }),
      );
      await refusal('jeton-secret').toBeInstanceOf(UnauthorizedException);
    });

    it('refuse une session arrivée à échéance', async () => {
      terminals.findByTokenHash.mockResolvedValue(
        active({ tokenExpiresAt: NOW }),
      );

      await refusal('jeton-secret').toBeInstanceOf(UnauthorizedException);
      expect(terminals.recordActivity).not.toHaveBeenCalled();
    });

    it('ne coupe jamais une borne qui demande des QR : chaque appel repousse la fin de session', async () => {
      terminals.findByTokenHash.mockResolvedValue(
        active({ tokenExpiresAt: new Date(NOW.getTime() + 1) }),
      );

      await service.authenticateDevice('jeton-secret');

      const [, , expiresAt] = terminals.recordActivity.mock.calls[0];
      expect(expiresAt.getTime()).toBe(NOW.getTime() + INACTIVITY_MS);
    });
  });

  describe('QR de la borne', () => {
    const active = aTerminal({
      status: TerminalStatus.ACTIVE,
      name: 'Entrée principale',
      location: 'Hall',
    });
    const hour = (offsetMs: number) => {
      clock.now = () => new Date(NOW.getTime() + offsetMs);
    };

    it("n'expose que le nom et l'emplacement, avec le temps restant calculé par le serveur", async () => {
      const qr = await service.emitQr(active);

      expect(qr.terminalName).toBe('Entrée principale');
      expect(qr.terminalLocation).toBe('Hall');
      expect(qr.rotationSeconds).toBe(30);
      expect(qr.expiresInMs).toBeGreaterThan(0);
      expect(qr.expiresInMs).toBeLessThanOrEqual(ROTATION_MS);
      expect(qr.content.startsWith('TT1.b1.')).toBe(true);
    });

    it('garde le même contenu dans un créneau et en change au suivant', async () => {
      const start = Math.ceil(NOW.getTime() / ROTATION_MS) * ROTATION_MS;
      clock.now = () => new Date(start);
      const first = await service.emitQr(active);
      clock.now = () => new Date(start + ROTATION_MS - 1);
      const last = await service.emitQr(active);
      clock.now = () => new Date(start + ROTATION_MS);
      const next = await service.emitQr(active);

      expect(last.content).toBe(first.content);
      expect(last.expiresInMs).toBe(1);
      expect(next.content).not.toBe(first.content);
    });

    it("accepte un QR du créneau courant et du précédent, pas d'un plus ancien", async () => {
      terminals.findById.mockResolvedValue(active);
      const issued = (await service.emitQr(active)).content;

      hour(ROTATION_MS);
      await expect(service.verifyQr(issued)).resolves.toBe(active);

      hour(3 * ROTATION_MS);
      await expect(service.verifyQr(issued)).rejects.toMatchObject({
        response: { code: 'TERMINAL_QR_INVALID' },
      });
    });

    it('refuse un QR du futur', async () => {
      terminals.findById.mockResolvedValue(active);
      hour(5 * ROTATION_MS);
      const future = (await service.emitQr(active)).content;
      hour(0);

      await expect(service.verifyQr(future)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('refuse un QR falsifié ou mal formé', async () => {
      terminals.findById.mockResolvedValue(active);
      const issued = (await service.emitQr(active)).content;
      const [prefix, , slot, signature] = issued.split('.');

      for (const forgedQr of [
        '',
        'nimporte quoi',
        `${prefix}.autre-borne.${slot}.${signature}`,
        `${prefix}.b1.${slot}.${signature.slice(0, -2)}xx`,
        `XX1.b1.${slot}.${signature}`,
        `${prefix}.b1.abc.${signature}`,
      ]) {
        await expect(service.verifyQr(forgedQr)).rejects.toBeInstanceOf(
          BadRequestException,
        );
      }
    });

    it("refuse le QR d'une borne révoquée ou supprimée", async () => {
      const issued = (await service.emitQr(active)).content;

      terminals.findById.mockResolvedValue(
        aTerminal({ status: TerminalStatus.REVOKED }),
      );
      await expect(service.verifyQr(issued)).rejects.toBeInstanceOf(
        BadRequestException,
      );

      terminals.findById.mockResolvedValue(null);
      await expect(service.verifyQr(issued)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('isOnline', () => {
    const active = (gapMs: number) =>
      aTerminal({
        status: TerminalStatus.ACTIVE,
        lastActivityAt: new Date(NOW.getTime() - gapMs),
      });

    it("est en ligne jusqu'à 2 minutes d'inactivité incluses", () => {
      expect(service.isOnline(active(OFFLINE_DELAY_MS))).toBe(true);
    });

    it('est hors ligne au-delà de 2 minutes', () => {
      expect(service.isOnline(active(OFFLINE_DELAY_MS + 1))).toBe(false);
    });

    it("est hors ligne sans activité ou si elle n'est pas active", () => {
      expect(
        service.isOnline(aTerminal({ status: TerminalStatus.ACTIVE })),
      ).toBe(false);
      expect(
        service.isOnline({
          ...active(0),
          status: TerminalStatus.REVOKED,
        } as Terminal),
      ).toBe(false);
    });
  });
  describe('checkQr', () => {
    const active = aTerminal({
      status: TerminalStatus.ACTIVE,
      name: 'Entrée principale',
      location: 'Hall',
    });

    it('renvoie la borne reconnue, sans rien enregistrer', async () => {
      terminals.findById.mockResolvedValue(active);
      const { content } = await service.emitQr(active);

      await expect(service.checkQr(content)).resolves.toEqual({
        terminalName: 'Entrée principale',
        terminalLocation: 'Hall',
      });
      expect(terminals.sauvegarder).not.toHaveBeenCalled();
      expect(terminals.recordActivity).not.toHaveBeenCalled();
    });

    it('refuse un QR falsifié', async () => {
      await expect(service.checkQr('TT1.b1.1.faux')).rejects.toMatchObject({
        response: { code: 'TERMINAL_QR_INVALID' },
      });
    });
  });
});
