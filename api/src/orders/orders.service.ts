import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import { ShopError } from '../common/shop-error.js';
import { Config } from '../config.js';
import { DB, type Database, type Transaction } from '../db/db.js';
import {
  type OrderEvent,
  type OrderStatus,
  type PaymentMethod,
  orderEvents,
  orderItems,
  orders,
  products,
  variants,
} from '../db/schema.js';
import { OutboxService } from '../outbox/outbox.service.js';
import type { Customer } from '../sessions/sessions.service.js';
import { Notifier } from '../telegram/notifier.js';

export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;

const MAX_UNPAID = 3;

export interface OrderDraft {
  items: { variantId: string; quantity: number }[];
  /** What the customer saw on the button, kopecks. */
  expectedTotal: number;
  paymentMethod: PaymentMethod;
  recipientName: string;
  phone: string;
  cityRef: string;
  cityName: string;
  warehouseRef: string;
  warehouseName: string;
  comment: string;
}

/** The life of an order. Stock, status, history and outgoing messages change in one transaction. */
@Injectable()
export class OrdersService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(Config) private readonly config: Config,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(Notifier) private readonly notifier: Notifier,
  ) {}

  findByKey(customerId: string, idempotencyKey: string): Promise<Order | undefined> {
    return this.db.query.orders.findFirst({
      where: and(eq(orders.customerId, customerId), eq(orders.idempotencyKey, idempotencyKey)),
    });
  }

  async create(customer: Customer, idempotencyKey: string, draft: OrderDraft): Promise<Order> {
    const created = await this.db.transaction(async (tx) => {
      const lines = await this.priced(tx, draft.items);
      const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
      if (total !== draft.expectedTotal) throw new ShopError('price_changed', 409, { total });

      const byCard = draft.paymentMethod === 'card';
      const [order] = await tx
        .insert(orders)
        .values({
          customerId: customer.id,
          idempotencyKey,
          status: byCard ? 'pending_payment' : 'accepted',
          paymentMethod: draft.paymentMethod,
          total,
          recipientName: draft.recipientName,
          phone: draft.phone,
          cityRef: draft.cityRef,
          cityName: draft.cityName,
          warehouseRef: draft.warehouseRef,
          warehouseName: draft.warehouseName,
          comment: draft.comment,
          language: customer.language,
          reservedUntil: byCard
            ? sql`now() + make_interval(mins => ${this.config.reserveMinutes})`
            : null,
        })
        // A double tap waits here for the first request, then gets its order.
        .onConflictDoNothing({ target: [orders.customerId, orders.idempotencyKey] })
        .returning();
      if (!order) return null;

      if (byCard) await this.assertFewUnpaid(tx, customer.id);
      await this.takeStock(tx, lines, byCard ? 'reserve' : 'sell');
      await tx.insert(orderItems).values(lines.map((line) => ({ ...line, orderId: order.id })));
      await this.addEvent(tx, order.id, 'created');
      if (!byCard) await this.announceAccepted(tx, order);
      return order;
    });
    return created ?? (await this.findByKey(customer.id, idempotencyKey))!;
  }

  async ofCustomer(customerId: string, orderId: string): Promise<Order> {
    const order = await this.db.query.orders.findFirst({
      where: and(eq(orders.id, orderId), eq(orders.customerId, customerId)),
    });
    if (!order) throw new ShopError('not_found', 404);
    return order;
  }

  listOfCustomer(customerId: string, limit = 50): Promise<Order[]> {
    return this.db.query.orders.findMany({
      where: eq(orders.customerId, customerId),
      orderBy: desc(orders.createdAt),
      limit,
    });
  }

  items(orderIds: string[]): Promise<OrderItem[]> {
    if (orderIds.length === 0) return Promise.resolve([]);
    return this.db.query.orderItems.findMany({ where: inArray(orderItems.orderId, orderIds) });
  }

  history(orderId: string) {
    return this.db.query.orderEvents.findMany({
      where: eq(orderEvents.orderId, orderId),
      orderBy: asc(orderEvents.createdAt),
    });
  }

  overdue(): Promise<Order[]> {
    return this.db.query.orders.findMany({
      where: and(eq(orders.status, 'pending_payment'), lt(orders.reservedUntil, sql`now()`)),
      orderBy: asc(orders.reservedUntil),
      limit: 20,
    });
  }

  /** Locks the order for the rest of the transaction. */
  async lock(tx: Transaction, orderId: string): Promise<Order> {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
    if (!order) throw new ShopError('not_found', 404);
    return order;
  }

  /** The money has arrived. After the hold ran out it still buys the goods while they are in stock. */
  async markPaid(tx: Transaction, order: Order): Promise<void> {
    if (order.paidAt) return;
    const [paid] = await tx
      .update(orders)
      .set({ paidAt: sql`now()` })
      .where(eq(orders.id, order.id))
      .returning();
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));

    if (order.status === 'pending_payment') {
      await this.eachVariant(tx, items, (quantity) => ({
        stock: sql`${variants.stock} - ${quantity}`,
        reserved: sql`${variants.reserved} - ${quantity}`,
      }));
    } else if (order.status !== 'expired' || !(await this.trySell(tx, items))) {
      await this.addEvent(tx, order.id, 'paid_too_late');
      await this.notifier.owner(tx, paid!, 'paid_too_late');
      return;
    }
    await this.addEvent(tx, order.id, 'paid');
    await this.announceAccepted(tx, await this.setStatus(tx, order.id, 'accepted'));
  }

  /** Gives the held items back. False when the order no longer waits for payment. */
  async release(orderId: string, status: 'expired' | 'cancelled'): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const order = await this.lock(tx, orderId);
      if (order.status !== 'pending_payment') return false;
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      await this.eachVariant(tx, items, (quantity) => ({
        reserved: sql`${variants.reserved} - ${quantity}`,
      }));
      const closed = await this.setStatus(tx, orderId, status);
      await this.addEvent(tx, orderId, status);
      if (status === 'expired') await this.notifier.customer(tx, closed, 'expired');
      return true;
    });
  }

  async ship(orderId: string, trackingNumber: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      this.assertStatus(await this.lock(tx, orderId), 'accepted');
      const order = await this.setStatus(tx, orderId, 'shipped', { trackingNumber });
      await this.addEvent(tx, orderId, 'shipped', trackingNumber);
      await this.notifier.customer(tx, order, 'shipped');
    });
  }

  async complete(orderId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      this.assertStatus(await this.lock(tx, orderId), 'shipped');
      await this.setStatus(tx, orderId, 'completed');
      await this.addEvent(tx, orderId, 'completed');
    });
  }

  /** The owner cancels an accepted order: its items go back on sale. */
  async cancelAccepted(orderId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      this.assertStatus(await this.lock(tx, orderId), 'accepted');
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      await this.eachVariant(tx, items, (quantity) => ({
        stock: sql`${variants.stock} + ${quantity}`,
      }));
      const order = await this.setStatus(tx, orderId, 'cancelled');
      await this.addEvent(tx, orderId, 'cancelled');
      await this.notifier.customer(tx, order, 'cancelled');
    });
  }

  async addEvent(
    tx: Transaction | Database,
    orderId: string,
    type: OrderEvent,
    details?: string,
  ): Promise<void> {
    await tx.insert(orderEvents).values({ orderId, type, details });
  }

  private assertStatus(order: Order, expected: OrderStatus): void {
    if (order.status !== expected) throw new ShopError('order_closed', 409);
  }

  private async announceAccepted(tx: Transaction, order: Order): Promise<void> {
    await this.addEvent(tx, order.id, 'accepted');
    await this.outbox.add(tx, { kind: 'crm_order', key: `crm:${order.id}`, orderId: order.id });
    await this.notifier.customer(tx, order, 'accepted');
    await this.notifier.owner(tx, order, 'new_order');
  }

  private async setStatus(
    tx: Transaction,
    orderId: string,
    status: OrderStatus,
    more: { trackingNumber?: string } = {},
  ): Promise<Order> {
    const [order] = await tx
      .update(orders)
      .set({ status, reservedUntil: null, ...more })
      .where(eq(orders.id, orderId))
      .returning();
    return order!;
  }

  private async assertFewUnpaid(tx: Transaction, customerId: string): Promise<void> {
    const [unpaid] = await tx
      .select({ total: count() })
      .from(orders)
      .where(and(eq(orders.customerId, customerId), eq(orders.status, 'pending_payment')));
    if (unpaid!.total > MAX_UNPAID) throw new ShopError('too_many_unpaid', 409);
  }

  /** Names and prices as they are in the catalogue right now. */
  private async priced(tx: Transaction, items: OrderDraft['items']) {
    const quantities = new Map<string, number>();
    for (const item of items) {
      quantities.set(item.variantId, (quantities.get(item.variantId) ?? 0) + item.quantity);
    }
    const rows = await tx
      .select({ variant: variants, product: products })
      .from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .where(and(inArray(variants.id, [...quantities.keys()]), eq(products.active, true)));
    const gone = [...quantities.keys()].filter((id) => !rows.some((row) => row.variant.id === id));
    if (gone.length > 0) throw new ShopError('out_of_stock', 409, { variantIds: gone });
    return rows.map(({ variant, product }) => ({
      variantId: variant.id,
      sku: variant.sku,
      nameUk: product.nameUk,
      nameEn: product.nameEn,
      size: variant.size,
      colorUk: variant.colorUk,
      colorEn: variant.colorEn,
      price: product.price,
      quantity: quantities.get(variant.id)!,
    }));
  }

  /** Takes free pieces only: the check and the change are one statement per variant. */
  private async takeStock(
    tx: Transaction,
    items: { variantId: string; quantity: number }[],
    how: 'reserve' | 'sell',
  ): Promise<void> {
    const missing: string[] = [];
    for (const item of byVariantId(items)) {
      const taken = await tx
        .update(variants)
        .set(
          how === 'reserve'
            ? { reserved: sql`${variants.reserved} + ${item.quantity}` }
            : { stock: sql`${variants.stock} - ${item.quantity}` },
        )
        .where(
          and(
            eq(variants.id, item.variantId),
            sql`${variants.stock} - ${variants.reserved} >= ${item.quantity}`,
          ),
        )
        .returning({ id: variants.id });
      if (taken.length === 0) missing.push(item.variantId);
    }
    if (missing.length > 0) throw new ShopError('out_of_stock', 409, { variantIds: missing });
  }

  private async trySell(tx: Transaction, items: OrderItem[]): Promise<boolean> {
    try {
      await tx.transaction((savepoint) => this.takeStock(savepoint, items, 'sell'));
      return true;
    } catch (error) {
      if (error instanceof ShopError) return false;
      throw error;
    }
  }

  private async eachVariant(
    tx: Transaction,
    items: { variantId: string; quantity: number }[],
    change: (
      quantity: number,
    ) => Parameters<ReturnType<typeof tx.update<typeof variants>>['set']>[0],
  ): Promise<void> {
    for (const item of byVariantId(items)) {
      await tx.update(variants).set(change(item.quantity)).where(eq(variants.id, item.variantId));
    }
  }
}

/** Always the same order, so two orders with the same items cannot deadlock. */
function byVariantId<T extends { variantId: string }>(items: T[]): T[] {
  return items.toSorted((a, b) => a.variantId.localeCompare(b.variantId));
}
