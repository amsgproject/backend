import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TeachersModule } from '../professeurs/professeurs.module';
import { User } from './entities/utilisateur.entity';
import { UsersRepository } from './utilisateurs.repository';
import { UsersResolver } from './utilisateurs.resolver';
import { UsersService } from './utilisateurs.service';

@Module({
  imports: [TypeOrmModule.forFeature([User]), TeachersModule],
  providers: [UsersResolver, UsersService, UsersRepository],
  exports: [UsersService],
})
export class UsersModule {}
