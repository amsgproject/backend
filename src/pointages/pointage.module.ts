import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TerminalsModule } from '../bornes/bornes.module';
import { SettingsModule } from '../parametres/parametres.module';
import { TeachersModule } from '../professeurs/professeurs.module';
import { ClockingResolver } from './pointage.resolver';
import { ClockingService } from './pointage.service';
import { ClockingEntity, ClockingAttemptEntity } from './pointage.entity';
import { SessionOrmEntity } from '../sessions/persistence/session.orm-entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ClockingEntity,
      ClockingAttemptEntity,
      SessionOrmEntity,
    ]),
    TerminalsModule,
    TeachersModule,
    SettingsModule,
  ],
  providers: [ClockingService, ClockingResolver],
})
export class ClockingModule {}
