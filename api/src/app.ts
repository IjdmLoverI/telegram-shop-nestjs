import { fileURLToPath } from 'node:url';
import type { NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { Config } from './config.js';
import { DB, type Database } from './db/db.js';
import { webFiles } from './web-files.js';

const MIGRATIONS = fileURLToPath(new URL('../migrations', import.meta.url));
const WEB = fileURLToPath(new URL('../../web/dist', import.meta.url));

/** The whole application, ready to listen. Tests start the same one. */
export async function createApp(
  options: NestApplicationOptions = {},
): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.create(process.env.DEMO_MODE === 'true'),
    { ...options, rawBody: true },
  );
  const config = app.get(Config);
  await migrate(app.get<Database>(DB), { migrationsFolder: MIGRATIONS });

  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.enableShutdownHooks();
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'", 'https://telegram.org'],
          'img-src': ["'self'", 'data:', 'https:'],
          'object-src': ["'none'"],
          'base-uri': ["'none'"],
          // Telegram's web client shows the Mini App in a frame.
          'frame-ancestors': ["'self'", 'https://web.telegram.org', 'https://*.telegram.org'],
        },
      },
      frameguard: false,
      crossOriginOpenerPolicy: false,
      hsts: config.publicUrl.startsWith('https://'),
    }),
  );
  app.use(webFiles(WEB));
  return app;
}
