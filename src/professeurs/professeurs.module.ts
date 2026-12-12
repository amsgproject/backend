import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Teacher } from './entities/professeur.entity';
import { TeachersRepository } from './professeurs.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Teacher])],
  providers: [TeachersRepository],
  exports: [TeachersRepository],
})
export class TeachersModule {}
