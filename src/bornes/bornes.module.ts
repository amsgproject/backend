import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BornesRepository } from './bornes.repository';
import { AppairageBorneResolver, BornesResolver } from './bornes.resolver';
import { BornesService } from './bornes.service';
import { Borne } from './entities/borne.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Borne])],
  providers: [
    BornesResolver,
    AppairageBorneResolver,
    BornesService,
    BornesRepository,
  ],
  exports: [BornesService],
})
export class BornesModule {}
