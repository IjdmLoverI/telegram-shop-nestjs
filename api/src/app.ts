import { fileURLToPath } from 'node:url';
import type { NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { Config } from './config.js';
import { DB, type Database } from './db/db.js';
import { databaseKind } from './db/schema.js';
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
  const db = app.get<Database>(DB);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS });
    await claimDatabase(db, config.demo ? 'demo' : 'shop');
  } catch (error) {
    await app.close();
    throw error;
  }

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

/** The demo wipes its data on a timer, so it must never run on the database of a real shop. */
async function claimDatabase(db: Database, kind: 'demo' | 'shop'): Promise<void> {
  const [existing] = await db.select().from(databaseKind);
  if (!existing) {
    await db.insert(databaseKind).values({ kind });
  } else if (existing.kind !== kind) {
    throw new Error(
      `This database belongs to a ${existing.kind === 'demo' ? 'demo' : 'real shop'}, but DEMO_MODE is ${kind === 'demo'}. Use another database.`,
    );
  }
}
