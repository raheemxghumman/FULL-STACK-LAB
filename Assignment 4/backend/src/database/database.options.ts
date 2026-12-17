import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import { ENTITIES } from './entities';
import { MIGRATIONS } from './migrations';

/**
 * One set of connection options for the app, the seed command and the TypeORM CLI.
 * The schema is only ever changed by migrations (synchronize is off), and pending migrations run
 * automatically on start-up, so a fresh clone creates its own database file.
 */
export function databaseOptions(dbPath: string): DataSourceOptions {
  const inMemory = dbPath === ':memory:'; // used by the tests
  const database = inMemory ? dbPath : resolve(dbPath);
  if (!inMemory) mkdirSync(dirname(database), { recursive: true });
  return { type: 'sqlite', database, entities: ENTITIES, migrations: MIGRATIONS, migrationsRun: true, synchronize: false };
}
