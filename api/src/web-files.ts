import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

const SERVER_PATHS = /^\/(api|graphql|telegram|demo-services|healthz)(\/|$)/;

/** The built storefront and admin. Unknown addresses open the app, which has its own pages. */
export function webFiles(directory: string) {
  const files = express.static(directory, {
    index: false,
    setHeaders: (response, path) => {
      const hashed = /[\\/]assets[\\/]/.test(path);
      response.setHeader(
        'cache-control',
        hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      );
    },
  });
  const built = existsSync(join(directory, 'index.html'));

  return (request: Request, response: Response, next: NextFunction): void => {
    if (!built || !['GET', 'HEAD'].includes(request.method) || SERVER_PATHS.test(request.path)) {
      return next();
    }
    files(request, response, () => {
      if (/\.\w+$/.test(request.path)) return next();
      const page = /^\/admin(\/|$)/.test(request.path) ? 'admin.html' : 'index.html';
      response.setHeader('cache-control', 'no-cache');
      response.sendFile(page, { root: directory });
    });
  };
}
