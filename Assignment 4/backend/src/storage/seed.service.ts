import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { buildSeedSnapshot } from '../seed/seed-data';
import { FIXFLOW_STORE, FixflowStore } from './fixflow-store.interface';

/**
 * Puts the demo data into an EMPTY database the first time the app starts. A database that already
 * has users is left alone, so accounts and requests survive restarts. `npm run seed` resets it.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Seed');

  constructor(
    @Inject(FIXFLOW_STORE) private readonly store: FixflowStore,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    if (await this.store.isEmpty()) await this.seed();
    else this.logger.log(`Using the existing data in the ${this.store.driver} database`);
  }

  /** Deletes everything and loads the demo data again. */
  async seed() {
    const rounds = this.config.get<number>('BCRYPT_ROUNDS') ?? 10;
    const snapshot = await buildSeedSnapshot((password) => hash(password, rounds));
    await this.store.reset(snapshot);
    this.logger.log(
      `Seeded ${snapshot.users.length} users, ${snapshot.categories.length} categories and ${snapshot.requests.length} requests into the ${this.store.driver} database`,
    );
    return snapshot;
  }
}
