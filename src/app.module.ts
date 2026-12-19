import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Request, Response } from 'express';
import { join } from 'node:path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { formatGraphqlError } from './commun/erreurs/formater-erreur-graphql';
import { getDatabaseConfig } from './config/database.config';
import { TerminalsModule } from './bornes/bornes.module';
import { SettingsModule } from './parametres/parametres.module';
import { CommonModule } from './commun/commun.module';
import { AuthenticationModule } from './authentification/authentification.module';
import { UsersModule } from './utilisateurs/utilisateurs.module';
import { CoursesModule } from './courses/courses.module';
import { ProgramsModule } from './programs/programs.module';
import { ClassesModule } from './classes/classes.module';
import { SessionsModule } from './sessions/sessions.module';
import { ClockingModule } from './pointages/pointage.module';
import { RoomsModule } from './salles/salles.module';
import { AcademicYearsModule } from './annees-scolaires/annees-scolaires.module';
import { AffectationsModule } from './affectations/affectations.module';
import { BillingModule } from './facturation/facturation.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: getDatabaseConfig,
    }),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      // En production l'image n'a pas de dossier src : le schéma reste en mémoire.
      autoSchemaFile:
        process.env.NODE_ENV === 'production'
          ? true
          : join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      playground: false,
      graphiql: process.env.NODE_ENV !== 'production',
      context: ({ req, res }: { req: Request; res: Response }) => ({
        req,
        res,
      }),
      formatError: formatGraphqlError,
    }),
    CommonModule,
    UsersModule,
    AuthenticationModule,
    SettingsModule,
    TerminalsModule,
    CoursesModule,
    ProgramsModule,
    ClassesModule,
    SessionsModule,
    ClockingModule,
    RoomsModule,
    AcademicYearsModule,
    AffectationsModule,
    BillingModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
