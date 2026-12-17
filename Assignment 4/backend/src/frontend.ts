import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Serves the built React app (frontend/dist), so one server runs the whole application.
 * React Router owns every path outside /api, so page requests such as /requests/4 get index.html.
 * Returns false when the frontend has not been built (for example during development with Vite).
 */
export function serveFrontend(app: NestExpressApplication): boolean {
  const dist = join(__dirname, '..', '..', 'frontend', 'dist');
  const index = join(dist, 'index.html');
  if (!existsSync(index)) return false;

  app.useStaticAssets(dist, { index: false });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const isPage = req.method === 'GET' && !/^\/api(\/|$)/.test(req.path) && req.accepts(['html', 'json']) === 'html';
    if (isPage) res.sendFile(index);
    else next();
  });
  return true;
}
