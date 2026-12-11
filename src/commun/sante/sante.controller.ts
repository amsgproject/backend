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
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly database: DataSource) {}

  @Public()
  @SkipThrottle()
  @Get()
  async verify(): Promise<{ status: 'ok' }> {
    try {
      await this.database.query('SELECT 1');
      return { status: 'ok' };
    } catch (e) {
      this.logger.error(
        `[verify] base de donnees injoignable : ${(e as Error).message}`,
      );
      throw new ServiceUnavailableException({ status: 'base indisponible' });
    }
  }
}
