import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProfesseursModule } from '../professeurs/professeurs.module';
import { Utilisateur } from './entities/utilisateur.entity';
import { UtilisateursRepository } from './utilisateurs.repository';
import { UtilisateursResolver } from './utilisateurs.resolver';
import { UtilisateursService } from './utilisateurs.service';

@Module({
  imports: [TypeOrmModule.forFeature([Utilisateur]), ProfesseursModule],
  providers: [
    UtilisateursResolver,
    UtilisateursService,
    UtilisateursRepository,
  ],
  exports: [UtilisateursService],
})
export class UtilisateursModule {}
