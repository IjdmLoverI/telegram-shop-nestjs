import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DB, type Database } from '../db/db.js';
import { orders } from '../db/schema.js';
import { OrdersService } from '../orders/orders.service.js';
import { type OutboxHandler, type OutboxRow, OutboxService } from '../outbox/outbox.service.js';
import { Notifier } from '../telegram/notifier.js';
import { KeyCrm } from './keycrm.js';

/**
 * Puts every accepted order into the CRM once.
 *
 * KeyCRM does not promise to refuse a second order with the same number, so a repeated attempt
 * first looks for the number: the earlier one may have worked while its answer was lost.
 */
@Injectable()
export class CrmSender implements OutboxHandler, OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(KeyCrm) private readonly crm: KeyCrm,
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(Notifier) private readonly notifier: Notifier,
  ) {}

  onModuleInit(): void {
    this.outbox.register('crm_order', this);
  }

  async deliver(row: OutboxRow): Promise<void> {
    const order = await this.order(row);
    if (order.crmOrderId !== null) return;

    const existing = row.attempts > 1 ? await this.crm.find(order.number) : null;
    // Cancelled while it waited here. If the CRM already has it, the owner must see its number.
    if (existing === null && order.status === 'cancelled') return;
    const crmOrderId =
      existing ?? (await this.crm.create(order, await this.orders.items([order.id])));
    await this.db.transaction(async (tx) => {
      await tx.update(orders).set({ crmOrderId }).where(eq(orders.id, order.id));
      await this.orders.addEvent(tx, order.id, 'sent_to_crm', String(crmOrderId));
    });
  }

  async failed(row: OutboxRow, reason: string): Promise<void> {
    await this.notifier.owner(this.db, await this.order(row), 'crm_failed', reason);
  }

  private async order(row: OutboxRow) {
    const order = await this.db.query.orders.findFirst({ where: eq(orders.id, row.orderId!) });
    return order!;
  }
}
