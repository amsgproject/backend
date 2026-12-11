import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BornesRepository } from './bornes.repository';
import { AppareilBorneResolver, BornesResolver } from './bornes.resolver';
import { BornesService } from './bornes.service';
import { ConfigurationBorne } from './configuration-borne';
import { Borne } from './entities/borne.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Borne])],
  providers: [
    BornesResolver,
    AppareilBorneResolver,
    BornesService,
    BornesRepository,
    ConfigurationBorne,
  ],
  exports: [BornesService],
})
export class BornesModule {}
