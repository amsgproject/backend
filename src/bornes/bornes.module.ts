import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TerminalsRepository } from './bornes.repository';
import { TerminalDeviceResolver, TerminalsResolver } from './bornes.resolver';
import { TerminalsService } from './bornes.service';
import { TerminalConfiguration } from './configuration-borne';
import { Terminal } from './entities/borne.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Terminal])],
  providers: [
    TerminalsResolver,
    TerminalDeviceResolver,
    TerminalsService,
    TerminalsRepository,
    TerminalConfiguration,
  ],
  exports: [TerminalsService],
})
export class TerminalsModule {}
