import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { requestJson } from '../common/http.js';
import { Config } from '../config.js';
import type { Order, OrderItem } from '../orders/orders.service.js';

const createdSchema = z.object({ id: z.number().int() });
const pageSchema = z.object({
  data: z.array(z.object({ id: z.number().int(), source_uuid: z.string().nullable() })),
});

/** KeyCRM OpenAPI: https://docs.keycrm.app */
@Injectable()
export class KeyCrm {
  constructor(@Inject(Config) private readonly config: Config) {}

  /** The CRM's id of the order that already carries our number, if there is one. */
  async find(orderNumber: number): Promise<number | null> {
    const query = new URLSearchParams({
      'filter[source_uuid]': String(orderNumber),
      'filter[source_id]': String(this.config.keycrm.sourceId),
    });
    const page = pageSchema.parse(await this.call('GET', `order?${query.toString()}`));
    return page.data.find((order) => order.source_uuid === String(orderNumber))?.id ?? null;
  }

  async create(order: Order, items: OrderItem[]): Promise<number> {
    const body = toKeyCrmOrder(order, items, this.config.keycrm);
    return createdSchema.parse(await this.call('POST', 'order', body)).id;
  }

  private call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> {
    return requestJson(`${this.config.keycrm.url}/${path}`, {
      service: 'KeyCRM',
      method,
      headers: { authorization: `Bearer ${this.config.keycrm.key}` },
      body,
      timeoutMs: 15_000,
    });
  }
}

export function toKeyCrmOrder(
  order: Order,
  items: OrderItem[],
  settings: { sourceId: number; deliveryServiceId: number | null },
) {
  const paid = order.paidAt !== null;
  return {
    source_id: settings.sourceId,
    source_uuid: String(order.number),
    ordered_at: utc(order.createdAt),
    buyer_comment: order.comment || null,
    buyer: { full_name: order.recipientName, phone: order.phone },
    shipping: {
      shipping_service: 'Нова Пошта',
      shipping_address_city: order.cityName,
      shipping_address_country: 'Ukraine',
      shipping_receive_point: order.warehouseName,
      recipient_full_name: order.recipientName,
      recipient_phone: order.phone,
      // KeyCRM links the branch only together with its own id of the delivery service.
      ...(settings.deliveryServiceId === null
        ? {}
        : {
            delivery_service_id: settings.deliveryServiceId,
            warehouse_ref: order.warehouseRef,
          }),
    },
    products: items.map((item) => ({
      sku: item.sku,
      name: item.nameUk,
      price: item.price / 100,
      quantity: item.quantity,
      properties: [
        { name: 'Розмір', value: item.size },
        { name: 'Колір', value: item.colorUk },
      ],
    })),
    payments: [
      {
        payment_method: paid ? 'monobank' : 'Оплата при отриманні',
        amount: order.total / 100,
        status: paid ? 'paid' : 'not_paid',
        ...(paid ? { payment_date: utc(order.paidAt!) } : {}),
      },
    ],
  };
}

/** KeyCRM reads and writes `2026-12-21 14:44:00` in UTC. */
function utc(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}
