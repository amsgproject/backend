
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Affectation } from './entities/affectation.entity';
import { AffectationsRepository } from './affectations.repository';
import { AffectationsService } from './affectations.service';
import { AffectationsResolver } from './affectations.resolver';
import { SettingsModule } from '../parametres/parametres.module';
import { SettingsRegistry } from '../parametres/registre-parametres';
import { AFFECTATION_SETTINGS } from './parametres-affectations';

@Module({
  imports: [
    TypeOrmModule.forFeature([Affectation]),
    SettingsModule,
  ],
  providers: [
    AffectationsRepository,
    AffectationsService,
    AffectationsResolver,
  ],
  exports: [
    AffectationsService,
    AffectationsRepository,
  ],
})
export class AffectationsModule {
  constructor(registry: SettingsRegistry) {
    registry.register(AFFECTATION_SETTINGS);
  }
}
