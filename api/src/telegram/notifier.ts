import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { Config } from '../config.js';
import type { Database, Transaction } from '../db/db.js';
import { customers, orderItems, type orders } from '../db/schema.js';
import { OutboxService } from '../outbox/outbox.service.js';
import {
  type CustomerMessage,
  type OwnerMessage,
  customerMessage,
  itemLines,
  ownerMessage,
} from './messages.js';

type Order = typeof orders.$inferSelect;

/** Queues messages together with the change they tell about. */
@Injectable()
export class Notifier {
  constructor(
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(Config) private readonly config: Config,
  ) {}

  async customer(tx: Transaction, order: Order, kind: CustomerMessage): Promise<void> {
    const [customer] = await tx
      .select({ chatId: customers.telegramId })
      .from(customers)
      .where(eq(customers.id, order.customerId));
    await this.queue(tx, order, `customer:${kind}`, {
      chatId: customer!.chatId,
      text: customerMessage(kind, order),
      link: {
        path: `/orders/${order.id}`,
        label: order.language === 'uk' ? 'Замовлення' : 'Order',
      },
    });
  }

  async owner(
    tx: Transaction | Database,
    order: Order,
    kind: OwnerMessage,
    details?: string,
  ): Promise<void> {
    const language = this.config.owner.language;
    if (kind === 'new_order') {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      details = itemLines(items, language);
    }
    await this.queue(tx, order, `owner:${kind}`, {
      chatId: this.config.owner.chatId,
      text: ownerMessage(kind, order, language, details),
    });
  }

  private queue(
    tx: Transaction | Database,
    order: Order,
    kind: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    return this.outbox.add(tx, {
      kind: 'telegram_message',
      key: `telegram:${order.id}:${kind}`,
      orderId: order.id,
      payload,
    });
  }
}
