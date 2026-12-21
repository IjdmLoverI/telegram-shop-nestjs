import { Inject, Injectable, Logger } from '@nestjs/common';
import { ShopError } from '../common/shop-error.js';
import { NovaPoshta } from '../delivery/nova-poshta.js';
import { PaymentsService } from '../payments/payments.service.js';
import type { Customer } from '../sessions/sessions.service.js';
import { type Order, type OrderDraft, OrdersService } from './orders.service.js';

export type CheckoutInput = Omit<OrderDraft, 'warehouseName'>;

/** Checkout from the customer's side: branch, stock and payment together. */
@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(PaymentsService) private readonly payments: PaymentsService,
    @Inject(NovaPoshta) private readonly novaPoshta: NovaPoshta,
  ) {}

  async place(customer: Customer, key: string, input: CheckoutInput): Promise<Order> {
    const known = await this.orders.findByKey(customer.id, key);
    if (known) return known;

    const warehouse = await this.novaPoshta.warehouse(input.warehouseRef);
    if (!warehouse || warehouse.cityRef !== input.cityRef) throw new ShopError('wrong_branch', 409);
    return this.orders.create(customer, key, { ...input, warehouseName: warehouse.name });
  }

  async pay(customer: Customer, orderId: string): Promise<string> {
    return this.payments.pageFor(await this.orders.ofCustomer(customer.id, orderId));
  }

  async cancel(customer: Customer, orderId: string): Promise<void> {
    const order = await this.orders.ofCustomer(customer.id, orderId);
    if (order.status !== 'pending_payment') throw new ShopError('order_closed', 409);
    if (!(await this.payments.close(order, 'cancelled'))) {
      throw new ShopError('payment_in_progress', 409);
    }
  }

  /** Orders nobody paid for in time. One that cannot be closed now is tried again later. */
  async expireOverdue(): Promise<void> {
    for (const order of await this.orders.overdue()) {
      try {
        await this.payments.close(order, 'expired');
      } catch (error) {
        this.logger.warn(`Order ${order.number} is not closed yet: ${String(error)}`);
      }
    }
  }
}
