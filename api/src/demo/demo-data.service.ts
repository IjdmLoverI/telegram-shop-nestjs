import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { Config } from '../config.js';
import { DB, type Database } from '../db/db.js';
import { products, variants } from '../db/schema.js';
import { DEMO_PRODUCTS } from './catalog-data.js';
import { DemoState } from './demo-state.js';

/** Fills the demo shop and wipes it on a timer, so strangers' data does not stay for long. */
@Injectable()
export class DemoDataService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(DemoDataService.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(Config) private readonly config: Config,
    @Inject(DemoState) private readonly state: DemoState,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.reset();
    this.timer = setInterval(
      () => void this.reset().catch((error: unknown) => this.logger.error(String(error))),
      this.config.demoResetHours * 60 * 60 * 1000,
    );
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  async reset(): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`truncate products, variants, customers, orders, order_items, order_events, payments, outbox, assistant_usage restart identity cascade`,
      );
      for (const [position, { options, ...product }] of DEMO_PRODUCTS.entries()) {
        const [added] = await tx
          .insert(products)
          .values({ ...product, position })
          .returning({ id: products.id });
        await tx.insert(variants).values(
          options.map((option, index) => ({
            ...option,
            productId: added!.id,
            position: position * 100 + index,
          })),
        );
      }
    });
    this.state.reset();
    this.logger.log('Demo data is ready');
  }
}
