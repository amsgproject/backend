import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Request } from 'express';
import { join } from 'node:path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { formaterErreurGraphql } from './commun/erreurs/formater-erreur-graphql';
import { getDatabaseConfig } from './config/database.config';
import { BornesModule } from './bornes/bornes.module';
import { CommunModule } from './commun/commun.module';
import { UtilisateursModule } from './utilisateurs/utilisateurs.module';
import { CoursesModule } from './courses/courses.module';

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
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      playground: false,
      graphiql: process.env.NODE_ENV !== 'production',
      context: ({ req }: { req: Request }) => ({ req }),
      formatError: formaterErreurGraphql,
    }),
    CommunModule,
    UtilisateursModule,
    BornesModule,
    CoursesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
