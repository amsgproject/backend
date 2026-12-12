import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Setting } from './entities/parametre.entity';
import { BILLING_SETTINGS } from './parametres-facturation';
import { CLOCKING_SETTINGS } from './parametres-pointage';
import { SettingsRepository } from './parametres.repository';
import { SettingsResolver } from './parametres.resolver';
import { SettingsService } from './parametres.service';
import { SettingsRegistry } from './registre-parametres';

@Module({
  imports: [TypeOrmModule.forFeature([Setting])],
  providers: [
    SettingsResolver,
    SettingsService,
    SettingsRepository,
    SettingsRegistry,
  ],
  exports: [SettingsService, SettingsRegistry],
})
export class SettingsModule {
  /** Pointage et facturation sont déclarés ici en attendant leurs fonctionnalités, qui les reprendront. */
  constructor(registry: SettingsRegistry) {
    registry.register(CLOCKING_SETTINGS);
    registry.register(BILLING_SETTINGS);
  }
}
