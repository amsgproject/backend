import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { Public } from '../auth/decorateurs-acces';

/** Sonde de santé pour Docker et Coolify : répond 200 seulement si la base répond. */
@Controller('health')
export class SanteController {
  private readonly journal = new Logger(SanteController.name);

  constructor(private readonly baseDeDonnees: DataSource) {}

  @Public()
  @SkipThrottle()
  @Get()
  async verifier(): Promise<{ statut: 'ok' }> {
    try {
      await this.baseDeDonnees.query('SELECT 1');
      return { statut: 'ok' };
    } catch (e) {
      this.journal.error(
        `[verifier] base de donnees injoignable : ${(e as Error).message}`,
      );
      throw new ServiceUnavailableException({ statut: 'base indisponible' });
    }
  }
}
