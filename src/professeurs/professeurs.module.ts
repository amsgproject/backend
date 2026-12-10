import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Professeur } from './entities/professeur.entity';
import { ProfesseursRepository } from './professeurs.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Professeur])],
  providers: [ProfesseursRepository],
  exports: [ProfesseursRepository],
})
export class ProfesseursModule {}
