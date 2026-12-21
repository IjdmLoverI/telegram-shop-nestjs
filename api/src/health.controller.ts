import { Controller, Get, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DB, type Database } from './db/db.js';

@Controller()
export class HealthController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get('healthz')
  async health() {
    await this.db.execute(sql`select 1`);
    return { status: 'ok' };
  }
}
