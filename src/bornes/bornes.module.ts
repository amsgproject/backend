import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TerminalsRepository } from './bornes.repository';
import {
  TerminalDeviceResolver,
  TerminalScanResolver,
  TerminalsResolver,
} from './bornes.resolver';
import { TerminalsService } from './bornes.service';
import { TerminalConfiguration } from './configuration-borne';
import { SettingsModule } from '../parametres/parametres.module';
import { SettingsRegistry } from '../parametres/registre-parametres';
import { Terminal } from './entities/borne.entity';
import { TERMINAL_SETTINGS } from './parametres-borne';

@Module({
  imports: [TypeOrmModule.forFeature([Terminal]), SettingsModule],
  providers: [
    TerminalsResolver,
    TerminalDeviceResolver,
    TerminalScanResolver,
    TerminalsService,
    TerminalsRepository,
    TerminalConfiguration,
  ],
  exports: [TerminalsService],
})
export class TerminalsModule {
  constructor(registry: SettingsRegistry) {
    registry.register(TERMINAL_SETTINGS);
  }
}
