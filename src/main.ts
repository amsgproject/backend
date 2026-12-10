import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.AUTH_DISABLED === 'true'
  ) {
    throw new Error('AUTH_DISABLED ne doit jamais etre active en production');
  }

  const app = await NestFactory.create(AppModule);

  app.enableCors();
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
  if (env.AUTH_DISABLED === 'true') {
    journal.warn(
      '[bootstrap] Authentification DÉSACTIVÉE : toutes les requêtes agissent comme un administrateur',
    );
  }
}
void bootstrap();
