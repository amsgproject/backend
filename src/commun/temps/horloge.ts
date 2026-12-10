import { Injectable } from '@nestjs/common';

/** Seule source de l'heure dans les règles métier : remplaçable dans les tests. */
@Injectable()
export class Horloge {
  maintenant(): Date {
    return new Date();
  }
}
