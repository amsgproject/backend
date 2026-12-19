import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Docker envoie SIGTERM à chaque déploiement : fermer proprement la base et les requêtes en cours.
  app.enableShutdownHooks();

  // WebSocket adapter pour les notifications temps réel vers les bornes.
  app.useWebSocketAdapter(new IoAdapter(app));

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
  logStartup(port);
}

function logStartup(port: number): void {
  const logger = new Logger('Demarrage');
  const env = process.env;
  const url = `http://localhost:${port}`;

  let emails = 'simules dans les logs (RESEND_API_KEY absente)';
  if (env.RESEND_API_KEY) {
    emails = env.COURRIEL_REDIRECTION
      ? `Resend, redirigés vers ${env.COURRIEL_REDIRECTION}`
      : `Resend, expéditeur ${env.COURRIEL_EXPEDITEUR ?? 'onboarding@resend.dev'}`;
  }

  logger.log(`[bootstrap] API       : ${url}`);
  logger.log(`[bootstrap] GraphQL   : ${url}/graphql`);
  logger.log(
    `[bootstrap] Base      : ${env.DB_HOST ?? 'localhost'}:${env.DB_PORT ?? 5432}/${env.DB_NAME ?? '?'} (utilisateur ${env.DB_USERNAME ?? '?'})`,
  );
  logger.log(`[bootstrap] Mode      : ${env.NODE_ENV ?? 'development'}`);
  logger.log(`[bootstrap] Courriels : ${emails}`);
}
void bootstrap();
