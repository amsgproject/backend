import { Injectable, Logger } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { TransactionManager } from '../commun/base-de-donnees/gestionnaire-transaction';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { EncryptionService } from '../commun/securite/service-chiffrement';
import { HashingService } from '../commun/securite/service-hachage';
import { Clock } from '../commun/temps/horloge';
import {
  PairTerminalInput,
  TerminalWithPairingCode,
  CreateTerminalInput,
  TerminalFilterInput,
  TerminalsPage,
  TerminalQr,
  TerminalQrCheck,
} from './dto/bornes.dto';
import { Terminal, TerminalStatus } from './entities/borne.entity';
import { TerminalsRepository } from './bornes.repository';
import { TerminalConfiguration } from './configuration-borne';

export const OFFLINE_DELAY_MS = 2 * 60 * 1000;

const USAGE_SIGNATURE_QR = 'qr-borne';
const QR_PREFIX = 'TT1';

/** Résultat interne : le jeton ne sort jamais de l'API autrement que par le cookie. */
export interface PairingCompleted {
  terminal: Terminal;
  deviceToken: string;
}

@Injectable()
export class TerminalsService {
  private readonly logger = new Logger(TerminalsService.name);

  constructor(
    private readonly terminals: TerminalsRepository,
    private readonly hashing: HashingService,
    private readonly encryption: EncryptionService,
    private readonly clock: Clock,
    private readonly transaction: TransactionManager,
    private readonly configuration: TerminalConfiguration,
  ) {}

  async create(input: CreateTerminalInput): Promise<TerminalWithPairingCode> {
    const pairingCode = this.hashing.generatePairingCode();
    const terminal = await this.terminals.create({
      name: input.name,
      location: input.location ?? null,
      status: TerminalStatus.PENDING,
      ...this.pairingCodeFields(pairingCode),
    });

    this.logger.log(`[create] borne ${terminal.id} creee`);
    return { terminal, pairingCode };
  }

  list(filter: TerminalFilterInput): Promise<TerminalsPage> {
    return this.terminals.list(filter.page, filter.pageSize);
  }

  async find(id: string): Promise<Terminal> {
    const terminal = await this.terminals.findById(id);
    if (!terminal) throw this.terminalNotFound();
    return terminal;
  }

  /** Nouveau code : l'appareil actuel, s'il existe, perd son accès. */
  async regeneratePairingCode(id: string): Promise<TerminalWithPairingCode> {
    const terminal = await this.find(id);
    if (terminal.status === TerminalStatus.REVOKED)
      throw this.terminalRevoked();

    const pairingCode = this.hashing.generatePairingCode();
    Object.assign(terminal, {
      status: TerminalStatus.PENDING,
      deviceTokenHash: null,
      tokenExpiresAt: null,
      ...this.pairingCodeFields(pairingCode),
    });
    await this.terminals.sauvegarder(terminal);

    this.logger.log(`[regeneratePairingCode] nouveau code pour la borne ${id}`);
    return { terminal, pairingCode };
  }

  /** Coupe la session de l'appareil mais garde le code : la même borne peut être reconnectée avec. */
  async disconnect(id: string): Promise<Terminal> {
    const terminal = await this.find(id);
    if (terminal.status === TerminalStatus.REVOKED)
      throw this.terminalRevoked();

    Object.assign(terminal, {
      status: TerminalStatus.PENDING,
      deviceTokenHash: null,
      tokenExpiresAt: null,
    });
    await this.terminals.sauvegarder(terminal);

    this.logger.log(`[disconnect] borne ${id} deconnectee`);
    return terminal;
  }

  async revoke(id: string): Promise<Terminal> {
    const terminal = await this.find(id);
    this.removeAccess(terminal);
    await this.terminals.sauvegarder(terminal);

    this.logger.log(`[revoke] borne ${id} revoquee`);
    return terminal;
  }

  async delete(id: string): Promise<Terminal> {
    const terminal = await this.find(id);
    this.removeAccess(terminal);
    await this.terminals.sauvegarder(terminal);
    await this.terminals.softDelete(terminal);

    this.logger.log(`[delete] borne ${id} supprimee logiquement`);
    return terminal;
  }

  /**
   * Échange le code d'appairage contre un jeton d'appareil. Un seul appareil à la fois : tant que la
   * borne est connectée, son code est refusé. Le code est conservé pour pouvoir reconnecter la borne.
   */
  async pair(input: PairTerminalInput): Promise<PairingCompleted> {
    const codeHash = this.hashing.hash(input.code);
    const deviceToken = this.hashing.generateToken();

    const terminal = await this.transaction.execute(async (manager) => {
      const candidate = await this.terminals.findPendingByCodeLocked(
        codeHash,
        manager,
      );
      if (!candidate) throw this.invalidCode();

      const now = this.clock.now();
      Object.assign(candidate, {
        status: TerminalStatus.ACTIVE,
        deviceTokenHash: this.hashing.hash(deviceToken),
        tokenExpiresAt: await this.sessionExpiry(now),
        lastActivityAt: now,
      });
      return this.terminals.sauvegarder(candidate, manager);
    });

    this.logger.log(`[pair] borne ${terminal.id} appairee`);
    return { terminal, deviceToken };
  }

  /**
   * Identifie l'appareil par son jeton. Refuse un jeton inconnu, une borne révoquée ou déconnectée
   * et une borne silencieuse depuis trop longtemps. Chaque appel prolonge la session.
   * La révocation et la déconnexion agissent immédiatement : le haché du jeton est effacé en base.
   */
  async authenticateDevice(token: string | undefined): Promise<Terminal> {
    if (!token) throw this.invalidSession();

    const terminal = await this.terminals.findByTokenHash(
      this.hashing.hash(token),
    );
    const now = this.clock.now();
    if (
      !terminal ||
      terminal.status !== TerminalStatus.ACTIVE ||
      !terminal.tokenExpiresAt ||
      terminal.tokenExpiresAt <= now
    ) {
      throw this.invalidSession();
    }

    await this.terminals.recordActivity(
      terminal.id,
      now,
      await this.sessionExpiry(now),
    );
    return terminal;
  }

  /** QR courant de la borne : le serveur est seul juge du créneau, l'horloge de l'appareil ne compte pas. */
  async emitQr(terminal: Terminal): Promise<TerminalQr> {
    const nowMs = this.clock.now().getTime();
    const rotationQrMs = await this.configuration.rotationQrMs();
    const slot = Math.floor(nowMs / rotationQrMs);

    return {
      content: this.qrContent(terminal.id, slot),
      expiresInMs: (slot + 1) * rotationQrMs - nowMs,
      rotationSeconds: rotationQrMs / 1000,
      terminalName: terminal.name,
      terminalLocation: terminal.location,
    };
  }

  /**
   * Vérifie un QR scanné et renvoie la borne qui l'a émis. Accepte le créneau courant et le
   * précédent (le temps de scanner et d'envoyer). Servira au pointage.
   */
  async verifyQr(content: string): Promise<Terminal> {
    const parts = content.split('.');
    const [prefix, terminalId, slotText, signature] = parts;
    const slot = Number(slotText);
    if (
      parts.length !== 4 ||
      prefix !== QR_PREFIX ||
      !terminalId ||
      !signature ||
      !Number.isInteger(slot) ||
      !this.validSignature(terminalId, slot, signature)
    ) {
      throw this.invalidQr();
    }

    const currentSlot = Math.floor(
      this.clock.now().getTime() / (await this.configuration.rotationQrMs()),
    );
    if (slot > currentSlot || slot < currentSlot - 1) {
      throw this.invalidQr();
    }

    const terminal = await this.terminals.findById(terminalId);
    if (!terminal || terminal.status !== TerminalStatus.ACTIVE)
      throw this.invalidQr();
    return terminal;
  }

  /** Ce que voit celui qui scanne : la borne reconnue, sans rien enregistrer. */
  async checkQr(content: string): Promise<TerminalQrCheck> {
    const terminal = await this.verifyQr(content);
    return {
      terminalName: terminal.name,
      terminalLocation: terminal.location,
    };
  }

  /** Code de la borne, pour l'admin ; null si la borne est révoquée. */
  async readPairingCode(terminal: Terminal): Promise<string | null> {
    if (terminal.status === TerminalStatus.REVOKED) return null;
    const encrypted = await this.terminals.findEncryptedCode(terminal.id);
    return encrypted ? this.encryption.decrypt(encrypted) : null;
  }

  isOnline(terminal: Terminal): boolean {
    if (terminal.status !== TerminalStatus.ACTIVE || !terminal.lastActivityAt)
      return false;
    return (
      this.clock.now().getTime() - terminal.lastActivityAt.getTime() <=
      OFFLINE_DELAY_MS
    );
  }

  private qrContent(terminalId: string, slot: number): string {
    return [QR_PREFIX, terminalId, slot, this.signerQr(terminalId, slot)].join(
      '.',
    );
  }

  private signerQr(terminalId: string, slot: number): string {
    return this.encryption.signer(USAGE_SIGNATURE_QR, `${terminalId}.${slot}`);
  }

  private validSignature(
    terminalId: string,
    slot: number,
    signature: string,
  ): boolean {
    const expected = Buffer.from(this.signerQr(terminalId, slot));
    const received = Buffer.from(signature);
    return (
      expected.length === received.length && timingSafeEqual(expected, received)
    );
  }

  private async sessionExpiry(now: Date): Promise<Date> {
    return new Date(now.getTime() + (await this.configuration.inactivityMs()));
  }

  private pairingCodeFields(code: string) {
    return {
      pairingCodeHash: this.hashing.hash(code),
      encryptedPairingCode: this.encryption.encrypt(code),
    };
  }

  private removeAccess(terminal: Terminal): void {
    Object.assign(terminal, {
      status: TerminalStatus.REVOKED,
      pairingCodeHash: null,
      encryptedPairingCode: null,
      deviceTokenHash: null,
      tokenExpiresAt: null,
    });
  }

  private terminalNotFound() {
    return error('TERMINAL_NOT_FOUND');
  }

  /** Même erreur pour un jeton inconnu, expiré ou révoqué : l'appareil retourne simplement à la saisie du code. */
  private invalidSession() {
    return error('TERMINAL_SESSION_INVALID');
  }

  private invalidQr() {
    return error('TERMINAL_QR_INVALID');
  }

  private terminalRevoked() {
    return error('TERMINAL_REVOKED');
  }

  /** Même message pour un code faux ou déjà utilisé : on ne renseigne pas un attaquant. */
  private invalidCode() {
    return error('PAIRING_CODE_INVALID');
  }
}
