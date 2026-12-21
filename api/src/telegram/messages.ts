import { formatMoney } from '../common/money.js';
import type { Language, orderItems, orders } from '../db/schema.js';

type Order = typeof orders.$inferSelect;
type Item = typeof orderItems.$inferSelect;

export type CustomerMessage = 'accepted' | 'expired' | 'shipped' | 'cancelled';
export type OwnerMessage =
  'new_order' | 'paid_too_late' | 'payment_mismatch' | 'refunded' | 'crm_failed';

const customerTexts: Record<Language, Record<CustomerMessage, (order: Order) => string>> = {
  uk: {
    accepted: (order) =>
      order.paymentMethod === 'card'
        ? `Оплату отримано. Замовлення №${order.number} на ${formatMoney(order.total)} вже збираємо.`
        : `Замовлення №${order.number} прийнято. Оплата ${formatMoney(order.total)} при отриманні.`,
    expired: (order) =>
      `Замовлення №${order.number} не оплачено вчасно, тож товар повернувся у продаж. Гроші не списано.`,
    shipped: (order) =>
      `Замовлення №${order.number} відправлено Новою Поштою.\nТТН: ${order.trackingNumber}\n${order.cityName}, ${order.warehouseName}`,
    cancelled: (order) =>
      order.paidAt
        ? `Замовлення №${order.number} скасовано. Магазин поверне ${formatMoney(order.total)} на вашу картку.`
        : `Замовлення №${order.number} скасовано.`,
  },
  en: {
    accepted: (order) =>
      order.paymentMethod === 'card'
        ? `Payment received. We are packing order #${order.number} for ${formatMoney(order.total)}.`
        : `Order #${order.number} accepted. You pay ${formatMoney(order.total)} on delivery.`,
    expired: (order) =>
      `Order #${order.number} was not paid in time, so its items are back on sale. You were not charged.`,
    shipped: (order) =>
      `Order #${order.number} is on its way with Nova Poshta.\nTracking: ${order.trackingNumber}\n${order.cityName}, ${order.warehouseName}`,
    cancelled: (order) =>
      order.paidAt
        ? `Order #${order.number} was cancelled. The shop will return ${formatMoney(order.total)} to your card.`
        : `Order #${order.number} was cancelled.`,
  },
};

const ownerTexts: Record<
  Language,
  Record<OwnerMessage, (order: Order, details: string) => string>
> = {
  uk: {
    new_order: (order, items) =>
      `Нове замовлення №${order.number}, ${formatMoney(order.total)}, ${order.paidAt ? 'оплачено карткою' : 'оплата при отриманні'}\n${items}\n${order.cityName}, ${order.warehouseName}`,
    paid_too_late: (order) =>
      `Замовлення №${order.number} оплачено, коли воно вже було закрите. Поверніть ${formatMoney(order.total)} у кабінеті monobank або домовтеся про заміну.`,
    payment_mismatch: (order, details) =>
      `Замовлення №${order.number}: сума оплати не збігається. ${details}. Перевірте платіж у кабінеті monobank.`,
    refunded: (order) => `Оплату замовлення №${order.number} повернуто через monobank.`,
    crm_failed: (order, details) =>
      `Замовлення №${order.number} не потрапило в CRM: ${details}. Виправте причину і натисніть «Надіслати ще раз» в адмінці.`,
  },
  en: {
    new_order: (order, items) =>
      `New order #${order.number}, ${formatMoney(order.total)}, ${order.paidAt ? 'paid by card' : 'cash on delivery'}\n${items}\n${order.cityName}, ${order.warehouseName}`,
    paid_too_late: (order) =>
      `Order #${order.number} was paid after it had been closed. Refund ${formatMoney(order.total)} in the monobank account or agree on a replacement.`,
    payment_mismatch: (order, details) =>
      `Order #${order.number}: the paid amount does not match. ${details}. Check the payment in the monobank account.`,
    refunded: (order) => `The payment for order #${order.number} was refunded through monobank.`,
    crm_failed: (order, details) =>
      `Order #${order.number} did not reach the CRM: ${details}. Fix the cause and press "Send again" in the admin.`,
  },
};

export function customerMessage(kind: CustomerMessage, order: Order): string {
  return customerTexts[order.language][kind](order);
}

export function ownerMessage(
  kind: OwnerMessage,
  order: Order,
  language: Language,
  details = '',
): string {
  return ownerTexts[language][kind](order, details);
}

export function itemLines(items: Item[], language: Language): string {
  return items
    .map((item) =>
      language === 'uk'
        ? `${item.nameUk}, ${item.colorUk}, ${item.size} × ${item.quantity}`
        : `${item.nameEn}, ${item.colorEn}, ${item.size} × ${item.quantity}`,
    )
    .join('\n');
}
