// Lab 9 - the Lab 8 NestJS backend of the Kashi Ghar store, with the complete NestJS request pipeline
// Abdul Raheem · 241854 · BSCS-V-A
//
//   npm start   -> http://localhost:3000/store/        the store (a copy of Lab 3, in ../frontend)
//                  http://localhost:3000/docs          Swagger documentation of every endpoint
//                  http://localhost:3000/api/pipeline  the pipeline of this app, in order
//
//   npm run start:trace   (or PIPELINE_TRACE=1)  also prints every stage of every request in the console

import "reflect-metadata";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";
import { validationPipe } from "./common/validation.js";
import { apiIndex } from "./health/health.controller.js";
import { AllExceptionsFilter } from "./pipeline/filters/all-exceptions.filter.js";
import { HttpExceptionFilter } from "./pipeline/filters/http-exception.filter.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, "..", "..", "frontend");
const PORT = Number(process.env.PORT) || 3000;
if (process.argv.includes("--trace")) process.env.PIPELINE_TRACE = "1";

export async function createApp() {
  const quiet = Boolean(process.env.QUIET);
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,   // JSON bodies are read by JsonBodyMiddleware, a step of the pipeline
    logger: quiet ? false : ["log", "warn", "error"]
  });

  app.enableCors({ exposedHeaders: ["Location", "X-Request-Id", "X-Response-Time", "X-Cache", "X-Pipeline-Trace", "Retry-After"] });

  // The pipeline pieces that are bound here, on the application (the rest are in the modules):
  //   PIPE   one global ValidationPipe: every body and query string is checked against its DTO
  app.useGlobalPipes(validationPipe);
  //   FILTERS  the catch-everything filter first, then the HttpException one. Nest tries the
  //            filter registered LAST first, so HttpExceptions go to HttpExceptionFilter and only
  //            real bugs reach AllExceptionsFilter.
  app.useGlobalFilters(new AllExceptionsFilter(), new HttpExceptionFilter());

  app.useStaticAssets(FRONTEND, { prefix: "/store" });   // the store pages

  const config = new DocumentBuilder()
    .setTitle("Kashi Ghar store API")
    .setDescription("NestJS backend for the Lab 3 e-commerce store, with the complete NestJS request pipeline (Lab 9, Abdul Raheem 241854). " +
      "Every response has X-Request-Id, X-Response-Time and X-Pipeline-Trace headers; send X-Debug-Pipeline: 1 to also get meta.pipeline in the body. " +
      "Log in with POST /api/auth/login (demo@kashighar.pk / demo1234, or admin@kashighar.pk / admin1234), then press Authorize and paste the token.")
    .setVersion("1.1")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("docs", app, document);

  apiIndex.endpoints = Object.entries(document.paths).flatMap(([p, ops]) =>
    Object.entries(ops as Record<string, { summary?: string }>).map(([method, op]) => ({ method: method.toUpperCase(), path: p, summary: op.summary || "" })));

  return { app, document };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { app } = await createApp();
  await app.listen(PORT);
  console.log(`\nKashi Ghar NestJS backend (Lab 9) running on http://localhost:${PORT}`);
  console.log(`Store:     http://localhost:${PORT}/store/`);
  console.log(`Docs:      http://localhost:${PORT}/docs`);
  console.log(`Pipeline:  http://localhost:${PORT}/api/pipeline${process.env.PIPELINE_TRACE === "1" ? "   (PIPELINE_TRACE=1: stages are printed below)" : ""}\n`);
}
