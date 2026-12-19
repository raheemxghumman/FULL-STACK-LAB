import { BadRequestException, Injectable, NestMiddleware, PayloadTooLargeException, UnsupportedMediaTypeException } from "@nestjs/common";
import express, { type NextFunction, type Request, type Response } from "express";
import { trace } from "../request-context.js";

const parseJson = express.json({ limit: "100kb" });

/**
 * MIDDLEWARE 3 · route-scoped: only POST, PUT and PATCH under /api (see PipelineModule.configure).
 *
 * Reads the request body. Nest's built-in body parser is switched off in main.ts (bodyParser: false)
 * so that body parsing happens here, as a step of the pipeline, after the request has its id:
 *  - a body that is not JSON (text/plain, a form ...) is refused with 415 Unsupported Media Type;
 *    otherwise it would reach the ValidationPipe as {} and get confusing "field is required" errors
 *  - JSON that cannot be parsed gets 400 Bad Request, and a body over 100 kB gets 413
 * Errors thrown here go through the exception filters like every other error.
 */
@Injectable()
export class JsonBodyMiddleware implements NestMiddleware {
  async use(req: Request, res: Response, next: NextFunction) {
    const hasBody = Number(req.headers["content-length"] || 0) > 0 || Boolean(req.headers["transfer-encoding"]);
    if (!hasBody) {
      req.body = {};
      trace("middleware", "JsonBodyMiddleware", "no body");
      return next();
    }
    if (!req.is("application/json")) {
      trace("middleware", "JsonBodyMiddleware", `415 ${req.headers["content-type"] || "no content type"}`);
      throw new UnsupportedMediaTypeException("Send the request body as JSON, with the header Content-Type: application/json.");
    }

    const error = await new Promise<(Error & { type?: string }) | undefined>((resolve) => parseJson(req, res, (err?: unknown) => resolve(err as Error | undefined)));
    if (error) {
      trace("middleware", "JsonBodyMiddleware", error.type === "entity.too.large" ? "413 too large" : "400 bad JSON");
      if (error.type === "entity.too.large") throw new PayloadTooLargeException("The request body is larger than 100 kB.");
      throw new BadRequestException(`The request body is not valid JSON: ${error.message}`);
    }
    trace("middleware", "JsonBodyMiddleware", "JSON parsed");
    next();
  }
}
