/**
 * npm run seed      (stop the API first)
 * Resets the database to the documented demo data: demo accounts with bcrypt-hashed passwords,
 * categories, and requests with their full history. All other data is deleted.
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SeedService } from '../storage/seed.service';
import { DEMO_ACCOUNTS } from './seed-data';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const s = await app.get(SeedService).seed();
  await app.close();
  console.log(
    `Database reset: ${s.users.length} users, ${s.categories.length} categories, ${s.requests.length} requests, ` +
      `${s.history.length} history events, ${s.assignments.length} assignments, ${s.feedback.length} feedback\n`,
  );
  console.table(DEMO_ACCOUNTS.map((a) => ({ id: a.id, role: a.role, name: a.fullName, email: a.email, password: a.password })));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
