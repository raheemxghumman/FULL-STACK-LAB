import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { serveFrontend } from './frontend';

async function bootstrap() {
  // `node dist/main --export-openapi <file>` writes the OpenAPI document and exits (npm run openapi)
  const exportIndex = process.argv.indexOf('--export-openapi');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, exportIndex > -1 ? { logger: ['error'] } : undefined);
  const document = configureApp(app);

  if (exportIndex > -1) {
    const file = resolve(process.argv[exportIndex + 1] ?? 'openapi.json');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(document, null, 2));
    console.log(`OpenAPI document written to ${file}`);
    await app.close();
    return;
  }

  // needed only when the frontend runs on another origin; the Vite dev server uses a proxy instead
  const corsOrigin = app.get(ConfigService).get<string>('CORS_ORIGIN');
  if (corsOrigin) app.enableCors({ origin: corsOrigin.split(','), exposedHeaders: ['X-Request-Id'] });
  const servesFrontend = serveFrontend(app);

  const port = app.get(ConfigService).get<number>('PORT') ?? 3000;
  await app.listen(port);
  if (servesFrontend) new Logger('FixFlow').log(`Web app running on http://localhost:${port}`);
  new Logger('FixFlow').log(`API running on http://localhost:${port}/api   (Swagger: http://localhost:${port}/api/docs)`);
}

void bootstrap();
