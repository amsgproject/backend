import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GardePermissions } from '../commun/auth/garde-permissions';
import { GardeRoles } from '../commun/auth/garde-roles';
import { GardeDebit } from '../commun/debit/garde-debit';
import { FENETRES_DEBIT } from '../commun/debit/limites';
import { ProfesseursModule } from '../professeurs/professeurs.module';
import { UtilisateursModule } from '../utilisateurs/utilisateurs.module';
import { AmorcageAdminService } from './amorcage-admin.service';
import { ReinitialisationAdminTemporaire } from './reinitialisation-admin-temporaire.service';
import { AuthentificationResolver } from './authentification.resolver';
import { AuthentificationService } from './authentification.service';
import { ConfigurationAuthentification } from './configuration-authentification';
import { JetonReinitialisation } from './entities/jeton-reinitialisation.entity';
import { Session } from './entities/session.entity';
import { GardeAuthentification } from './garde-authentification';
import { JetonsService } from './jetons.service';
import { ReinitialisationsRepository } from './reinitialisations.repository';
import { ReinitialisationService } from './reinitialisation.service';
import { SessionsRepository } from './sessions.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([Session, JetonReinitialisation]),
    JwtModule.register({}),
    ThrottlerModule.forRoot({ throttlers: FENETRES_DEBIT }),
    UtilisateursModule,
    ProfesseursModule,
  ],
  providers: [
    ConfigurationAuthentification,
    JetonsService,
    SessionsRepository,
    ReinitialisationsRepository,
    AuthentificationService,
    ReinitialisationService,
    AuthentificationResolver,
    ReinitialisationAdminTemporaire, // TEMPORAIRE : à retirer
    AmorcageAdminService,
    // Ordre d'exécution : débit, puis authentification, puis rôles, puis permissions.
    { provide: APP_GUARD, useClass: GardeDebit },
    { provide: APP_GUARD, useClass: GardeAuthentification },
    { provide: APP_GUARD, useClass: GardeRoles },
    { provide: APP_GUARD, useClass: GardePermissions },
  ],
})
export class AuthentificationModule {}
