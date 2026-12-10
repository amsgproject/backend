import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Docker envoie SIGTERM à chaque déploiement : fermer proprement la base et les requêtes en cours.
  app.enableShutdownHooks();

  if (process.env.PROXY_FIABLE === 'true') {
    app.set('trust proxy', 1);
  }
  app.use(helmet());
  app.enableCors({
    origin: (process.env.ORIGINES_AUTORISEES ?? 'http://localhost:4200')
      .split(',')
      .map((origine) => origine.trim())
      .filter(Boolean),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  journaliserDemarrage(port);
}

function journaliserDemarrage(port: number): void {
  const journal = new Logger('Demarrage');
  const env = process.env;
  const url = `http://localhost:${port}`;

  let courriels = 'simules dans les logs (RESEND_API_KEY absente)';
  if (env.RESEND_API_KEY) {
    courriels = env.COURRIEL_REDIRECTION
      ? `Resend, redirigés vers ${env.COURRIEL_REDIRECTION}`
      : `Resend, expéditeur ${env.COURRIEL_EXPEDITEUR ?? 'onboarding@resend.dev'}`;
  }

  journal.log(`[bootstrap] API       : ${url}`);
  journal.log(`[bootstrap] GraphQL   : ${url}/graphql`);
  journal.log(
    `[bootstrap] Base      : ${env.DB_HOST ?? 'localhost'}:${env.DB_PORT ?? 5432}/${env.DB_NAME ?? '?'} (utilisateur ${env.DB_USERNAME ?? '?'})`,
  );
  journal.log(`[bootstrap] Mode      : ${env.NODE_ENV ?? 'development'}`);
  journal.log(`[bootstrap] Courriels : ${courriels}`);
}
void bootstrap();
