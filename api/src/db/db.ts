import { Logger } from '@nestjs/common';
import { type NodePgDatabase, drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type Database = NodePgDatabase<typeof schema> & { $client: Pool };
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export const DB = Symbol('DB');

export function connect(url: string): Database {
  const pool = new Pool({ connectionString: url, max: 10 });
  // Without a listener, a restart of PostgreSQL would take the whole shop down with it.
  pool.on('error', (error) => new Logger('Database').warn(`Connection lost: ${error.message}`));
  return drizzle({ client: pool, schema, casing: 'snake_case' });
}
