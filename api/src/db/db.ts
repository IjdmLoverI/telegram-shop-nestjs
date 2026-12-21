import { type NodePgDatabase, drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type Database = NodePgDatabase<typeof schema> & { $client: Pool };
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export const DB = Symbol('DB');

export function connect(url: string): Database {
  return drizzle({
    client: new Pool({ connectionString: url, max: 10 }),
    schema,
    casing: 'snake_case',
  });
}
