import { Global, Module } from '@nestjs/common';
import { TransactionManager } from './base-de-donnees/gestionnaire-transaction';
import { HealthController } from './sante/sante.controller';
import { EmailService } from './courriel/service-courriel';
import { EncryptionService } from './securite/service-chiffrement';
import { HashingService } from './securite/service-hachage';
import { Clock } from './temps/horloge';

@Global()
@Module({
  controllers: [HealthController],
  providers: [
    HashingService,
    EncryptionService,
    EmailService,
    Clock,
    TransactionManager,
  ],
  exports: [
    HashingService,
    EncryptionService,
    EmailService,
    Clock,
    TransactionManager,
  ],
})
export class CommonModule {}
