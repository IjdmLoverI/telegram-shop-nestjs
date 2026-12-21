import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { CheckoutService } from './orders/checkout.service.js';

const EVERY_MS = 15_000;

/** Returns the items of unpaid orders to the shop. */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(JobsService.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;

  constructor(@Inject(CheckoutService) private readonly checkout: CheckoutService) {}

  onApplicationBootstrap(): void {
    this.schedule();
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  /** The next run starts only after the previous one has finished. */
  private schedule(): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.running = this.checkout
        .expireOverdue()
        .catch((error: unknown) => this.logger.error(String(error)))
        .then(() => this.schedule());
    }, EVERY_MS);
  }
}
