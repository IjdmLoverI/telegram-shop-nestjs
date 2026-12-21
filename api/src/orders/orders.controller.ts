import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { Parse } from '../common/parse.js';
import { RateLimit } from '../common/rate-limit.js';
import { normalizePhone } from '../common/phone.js';
import { PAYMENT_METHODS } from '../db/schema.js';
import { PaymentsService, isOpen } from '../payments/payments.service.js';
import { CurrentCustomer, CustomerGuard } from '../sessions/customer.guard.js';
import type { Customer } from '../sessions/sessions.service.js';
import { CheckoutService } from './checkout.service.js';
import { type Order, type OrderItem, OrdersService } from './orders.service.js';

const idempotencyKey = new Parse(z.uuid());
const checkoutSchema = z.object({
  items: z
    .array(z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(20),
  expectedTotal: z.number().int().positive(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  recipientName: z
    .string()
    .trim()
    .max(80)
    .regex(/^\S{2,}\s+\S{2,}/),
  phone: z.string().transform((value, context) => {
    const phone = normalizePhone(value);
    if (!phone) context.addIssue({ code: 'custom' });
    return phone ?? '';
  }),
  cityRef: z.uuid(),
  cityName: z.string().trim().min(2).max(120),
  warehouseRef: z.uuid(),
  comment: z.string().trim().max(500).default(''),
});

@Controller('api/orders')
@UseGuards(CustomerGuard, RateLimit)
export class OrdersController {
  constructor(
    @Inject(CheckoutService) private readonly checkout: CheckoutService,
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(PaymentsService) private readonly payments: PaymentsService,
  ) {}

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async place(
    @CurrentCustomer() customer: Customer,
    @Headers('idempotency-key') key: unknown,
    @Body(new Parse(checkoutSchema)) body: z.output<typeof checkoutSchema>,
  ) {
    const order = await this.checkout.place(customer, idempotencyKey.transform(key), body);
    return { id: order.id, number: order.number };
  }

  @Get()
  async list(@CurrentCustomer() customer: Customer) {
    const orders = await this.orders.listOfCustomer(customer.id);
    const items = Map.groupBy(
      await this.orders.items(orders.map((order) => order.id)),
      (item) => item.orderId,
    );
    return orders.map((order) => summary(order, items.get(order.id) ?? []));
  }

  @Get(':id')
  async order(@CurrentCustomer() customer: Customer, @Param('id', ParseUUIDPipe) id: string) {
    let order = await this.orders.ofCustomer(customer.id, id);
    if (order.status === 'pending_payment') {
      await this.payments.refresh(id);
      order = await this.orders.ofCustomer(customer.id, id);
    }
    const [items, history, payment] = await Promise.all([
      this.orders.items([id]),
      this.orders.history(id),
      this.payments.latest(id),
    ]);
    return {
      ...summary(order, items),
      recipientName: order.recipientName,
      phone: order.phone,
      cityName: order.cityName,
      warehouseName: order.warehouseName,
      trackingNumber: order.trackingNumber,
      reservedUntil: order.reservedUntil,
      paymentFailed: payment?.status === 'failure',
      paymentInProgress: payment ? isOpen(payment) && payment.status !== 'created' : false,
      history: history.map((event) => ({ type: event.type, at: event.createdAt })),
    };
  }

  @Post(':id/pay')
  @HttpCode(200)
  async pay(@CurrentCustomer() customer: Customer, @Param('id', ParseUUIDPipe) id: string) {
    return { url: await this.checkout.pay(customer, id) };
  }

  @Post(':id/cancel')
  @HttpCode(204)
  async cancel(
    @CurrentCustomer() customer: Customer,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.checkout.cancel(customer, id);
  }
}

function summary(order: Order, items: OrderItem[]) {
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paid: order.paidAt !== null,
    total: order.total,
    createdAt: order.createdAt,
    items: items.map((item) => ({
      name: { uk: item.nameUk, en: item.nameEn },
      color: { uk: item.colorUk, en: item.colorEn },
      size: item.size,
      price: item.price,
      quantity: item.quantity,
    })),
  };
}
