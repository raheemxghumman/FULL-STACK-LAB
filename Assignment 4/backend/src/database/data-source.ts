import 'dotenv/config';
import { DataSource } from 'typeorm';
import { databaseOptions } from './database.options';

/** Used by the TypeORM command line (npm run migration:generate / migration:run / migration:revert). */
export default new DataSource({ ...databaseOptions(process.env.DB_PATH || 'data/fixflow.sqlite'), migrationsRun: false });
