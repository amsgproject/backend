import { DataSource } from 'typeorm';
import { join } from 'node:path';

/**
 * Utilisé uniquement par la ligne de commande TypeORM (`npm run migration:*`).
 * Les variables viennent de l'environnement : `node --env-file=.env` les charge en local.
 */
export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'time_tracker',
  entities: [join(__dirname, '..', '**', '*{.entity,.orm-entity}.{ts,js}')],
  migrations: [join(__dirname, '..', 'migrations', '*.{ts,js}')],
});
