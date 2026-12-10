import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

@Injectable()
export class GestionnaireTransaction {
  constructor(private readonly sourceDonnees: DataSource) {}

  executer<T>(travail: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.sourceDonnees.transaction(travail);
  }
}
