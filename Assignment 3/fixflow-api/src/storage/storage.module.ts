import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { DatabaseFixflowStore } from './database-fixflow.store';
import { FIXFLOW_STORE } from './fixflow-store.interface';
import { SeedService } from './seed.service';

/**
 * Binds the storage contract to the database:
 *   { provide: FIXFLOW_STORE, useClass: DatabaseFixflowStore }
 * Modules that need storage import StorageModule and inject the token, so no service knows about
 * TypeORM or SQL. In Assignment 2 the same token was bound to an in-memory store.
 */
@Module({
  imports: [DatabaseModule],
  providers: [{ provide: FIXFLOW_STORE, useClass: DatabaseFixflowStore }, SeedService],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
