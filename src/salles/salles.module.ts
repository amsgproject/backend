import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Room } from './entities/salle.entity';
import { RoomsRepository } from './salles.repository';
import { RoomsService } from './salles.service';
import { RoomsResolver } from './salles.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([Room])],
  providers: [RoomsRepository, RoomsService, RoomsResolver],
  exports: [RoomsService, RoomsRepository],
})
export class RoomsModule {}
