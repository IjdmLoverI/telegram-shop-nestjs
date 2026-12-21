import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import { HttpError } from '../common/http.js';
import { ShopError } from '../common/shop-error.js';
import { Config } from '../config.js';
import { DB, type Database } from '../db/db.js';
import { payments } from '../db/schema.js';
import { type Order, OrdersService } from '../orders/orders.service.js';
import { Notifier } from '../telegram/notifier.js';
import { type Invoice, Monobank, UAH } from './monobank.js';

export type Payment = typeof payments.$inferSelect;

const OPEN = ['creating', 'created', 'processing', 'hold'] as const;
/** An invoice request that never came back. */
const ABANDONED_SECONDS = 60;
const RECHECK_SECONDS = 10;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(Config) private readonly config: Config,
    @Inject(Monobank) private readonly monobank: Monobank,
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(Notifier) private readonly notifier: Notifier,
  ) {}

  latest(orderId: string): Promise<Payment | undefined> {
    return this.db.query.payments.findFirst({
      where: eq(payments.orderId, orderId),
      orderBy: desc(payments.createdAt),
    });
  }

  /** The page where the customer pays. An order has one open invoice at a time. */
  async pageFor(order: Order): Promise<string> {
    if (order.status !== 'pending_payment') throw new ShopError('order_closed', 409);
    await this.db
      .delete(payments)
      .where(
        and(
          eq(payments.orderId, order.id),
          eq(payments.status, 'creating'),
          lt(payments.createdAt, sql`now() - make_interval(secs => ${ABANDONED_SECONDS})`),
        ),
      );
    const [payment] = await this.db
      .insert(payments)
      .values({ orderId: order.id })
      .onConflictDoNothing()
      .returning();
    if (!payment) {
      const open = await this.latest(order.id);
      if (open?.pageUrl) return open.pageUrl;
      throw new ShopError('payment_in_progress', 409);
    }

    const validitySeconds = Math.floor((order.reservedUntil!.getTime() - Date.now()) / 1000);
    if (validitySeconds < 1) {
      await this.forget(payment);
      throw new ShopError('order_closed', 409);
    }
    try {
      const { invoiceId, pageUrl } = await this.monobank.createInvoice({
        amount: order.total,
        reference: String(order.number),
        destination:
          order.language === 'uk' ? `Замовлення №${order.number}` : `Order #${order.number}`,
        redirectUrl: `${this.config.publicUrl}/orders/${order.id}`,
        validitySeconds,
      });
      await this.db
        .update(payments)
        .set({ invoiceId, pageUrl, status: 'created' })
        .where(eq(payments.id, payment.id));
      return pageUrl;
    } catch (error) {
      await this.forget(payment);
      this.logger.error(`No invoice for order ${order.number}: ${String(error)}`);
      throw new ShopError('payment_unavailable', 503);
    }
  }

  async handleWebhook(rawBody: Buffer, signature: string): Promise<boolean> {
    const invoice = await this.monobank.readWebhook(rawBody, signature);
    if (!invoice) return false;
    await this.apply(invoice);
    return true;
  }

  /** The customer is looking at an unpaid order: ask monobank in case its webhook was lost. */
  async refresh(orderId: string): Promise<void> {
    const [payment] = await this.db
      .update(payments)
      .set({ checkedAt: sql`now()` })
      .where(
        and(
          eq(payments.orderId, orderId),
          inArray(payments.status, ['created', 'processing', 'hold']),
          lt(payments.checkedAt, sql`now() - make_interval(secs => ${RECHECK_SECONDS})`),
        ),
      )
      .returning();
    if (!payment) return;
    try {
      await this.apply(await this.monobank.invoice(payment.invoiceId!));
    } catch (error) {
      this.logger.warn(`Status check failed: ${String(error)}`);
    }
  }

  /**
   * Closes an unpaid order. The invoice is closed first, so nobody can pay for items
   * that are already back on sale. False when the money is on its way or has arrived.
   */
  async close(order: Order, status: 'expired' | 'cancelled'): Promise<boolean> {
    const payment = await this.latest(order.id);
    if (payment?.invoiceId && isOpen(payment)) {
      const invoice = await this.invoiceOrNull(payment.invoiceId);
      if (invoice) await this.apply(invoice);
      if (invoice && ['success', 'processing', 'hold'].includes(invoice.status)) return false;
      if (invoice?.status === 'created') await this.monobank.removeInvoice(payment.invoiceId);
      await this.db
        .update(payments)
        .set({ status: 'expired' })
        .where(and(eq(payments.id, payment.id), inArray(payments.status, [...OPEN])));
    }
    return this.orders.release(order.id, status);
  }

  /** Brings an order in line with its invoice. Safe to repeat and to call out of order. */
  async apply(invoice: Invoice): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [known] = await tx
        .select({ orderId: payments.orderId })
        .from(payments)
        .where(eq(payments.invoiceId, invoice.invoiceId));
      if (!known) return;
      const order = await this.orders.lock(tx, known.orderId);
      const [payment] = await tx
        .select()
        .from(payments)
        .where(eq(payments.invoiceId, invoice.invoiceId));

      const changedAt = invoice.modifiedDate ?? null;
      const stale = changedAt && payment!.modifiedAt && changedAt < payment!.modifiedAt;
      if (stale || invoice.status === payment!.status) return;
      await tx
        .update(payments)
        .set({ status: invoice.status, modifiedAt: changedAt })
        .where(eq(payments.id, payment!.id));

      if (invoice.status === 'success') {
        if (invoice.amount !== order.total || invoice.ccy !== UAH) {
          const details = `${invoice.amount} / ${order.total}, ccy ${invoice.ccy}`;
          await this.orders.addEvent(tx, order.id, 'payment_mismatch', details);
          await this.notifier.owner(tx, order, 'payment_mismatch', details);
          return;
        }
        await this.orders.markPaid(tx, order);
      } else if (invoice.status === 'failure') {
        await this.orders.addEvent(tx, order.id, 'payment_failed', invoice.failureReason);
      } else if (invoice.status === 'reversed') {
        await this.orders.addEvent(tx, order.id, 'refunded');
        await this.notifier.owner(tx, order, 'refunded');
      }
    });
  }

  private async invoiceOrNull(invoiceId: string): Promise<Invoice | null> {
    try {
      return await this.monobank.invoice(invoiceId);
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) return null;
      throw error;
    }
  }

  private async forget(payment: Payment): Promise<void> {
    await this.db.delete(payments).where(eq(payments.id, payment.id));
  }
}

export function isOpen(payment: Payment): boolean {
  return (OPEN as readonly string[]).includes(payment.status);
}
