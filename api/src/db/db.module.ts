import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { Config } from '../config.js';
import { DB, type Database, connect } from './db.js';

@Global()
@Module({
  providers: [
    { provide: Config, useFactory: () => new Config(process.env) },
    { provide: DB, inject: [Config], useFactory: (config: Config) => connect(config.databaseUrl) },
  ],
  exports: [Config, DB],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Database) {}

  async onApplicationShutdown(): Promise<void> {
    await this.db.$client.end();
  }
}
