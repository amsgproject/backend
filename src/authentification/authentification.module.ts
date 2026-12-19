import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { RolesGuard } from '../commun/auth/garde-roles';
import { ThrottleGuard } from '../commun/debit/garde-debit';
import { THROTTLE_WINDOWS } from '../commun/debit/limites';
import { TeachersModule } from '../professeurs/professeurs.module';
import { UsersModule } from '../utilisateurs/utilisateurs.module';
import { AdminBootstrapService } from './amorcage-admin.service';
import { AuthenticationResolver } from './authentification.resolver';
import { AuthenticationService } from './authentification.service';
import { AuthenticationConfiguration } from './configuration-authentification';
import { PasswordResetToken } from './entities/jeton-reinitialisation.entity';
import { Session } from './entities/session.entity';
import { AuthenticationGuard } from './garde-authentification';
import { TokensService } from './jetons.service';
import { PasswordResetsRepository } from './reinitialisations.repository';
import { PasswordResetService } from './reinitialisation.service';
import { SessionsRepository } from './sessions.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([Session, PasswordResetToken]),
    JwtModule.register({}),
    ThrottlerModule.forRoot({ throttlers: THROTTLE_WINDOWS }),
    UsersModule,
    TeachersModule,
  ],
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore TS2589: TypeORM deep generic instantiation – pre-existing issue
  providers: [
    AuthenticationConfiguration,
    TokensService,
    SessionsRepository,
    PasswordResetsRepository,
    AuthenticationService,
    PasswordResetService,
    AuthenticationResolver,
    AdminBootstrapService,
    // Ordre d'exécution : débit, puis authentification, puis rôles, puis permissions.
    { provide: APP_GUARD, useClass: ThrottleGuard },
    { provide: APP_GUARD, useClass: AuthenticationGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AuthenticationModule {}
