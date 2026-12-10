import { Global, Module } from '@nestjs/common';
import { GestionnaireTransaction } from './base-de-donnees/gestionnaire-transaction';
import { ServiceCourriel } from './courriel/service-courriel';
import { ServiceChiffrement } from './securite/service-chiffrement';
import { ServiceHachage } from './securite/service-hachage';
import { Horloge } from './temps/horloge';

@Global()
@Module({
  providers: [
    ServiceHachage,
    ServiceChiffrement,
    ServiceCourriel,
    Horloge,
    GestionnaireTransaction,
  ],
  exports: [
    ServiceHachage,
    ServiceChiffrement,
    ServiceCourriel,
    Horloge,
    GestionnaireTransaction,
  ],
})
export class CommunModule {}
