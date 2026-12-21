import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const CATEGORIES = ['tops', 'knitwear', 'bottoms', 'dresses', 'accessories'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Drawings the storefront can show when a product has no photo. */
export const GARMENTS = [
  'tee',
  'shirt',
  'hoodie',
  'sweater',
  'cardigan',
  'dress',
  'skirt',
  'trousers',
  'shorts',
  'beanie',
  'scarf',
  'socks',
] as const;
export type Garment = (typeof GARMENTS)[number];

export const ORDER_STATUSES = [
  'pending_payment',
  'accepted',
  'shipped',
  'completed',
  'cancelled',
  'expired',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ['card', 'cod'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const LANGUAGES = ['uk', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const products = pgTable(
  'products',
  {
    id: id(),
    slug: text().notNull().unique(),
    nameUk: text().notNull(),
    nameEn: text().notNull(),
    descriptionUk: text().notNull(),
    descriptionEn: text().notNull(),
    category: text({ enum: CATEGORIES }).notNull(),
    garment: text({ enum: GARMENTS }).notNull(),
    photoUrl: text(),
    /** Kopecks. */
    price: integer().notNull(),
    active: boolean().notNull().default(true),
    position: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [check('products_price_positive', sql`${t.price} > 0`)],
);

export const variants = pgTable(
  'variants',
  {
    id: id(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: text().notNull().unique(),
    size: text().notNull(),
    colorUk: text().notNull(),
    colorEn: text().notNull(),
    colorHex: text().notNull(),
    position: integer().notNull().default(0),
    /** Pieces in the shop, reserved ones included. */
    stock: integer().notNull(),
    /** Pieces held for orders that wait for payment. */
    reserved: integer().notNull().default(0),
  },
  (t) => [
    index('variants_product').on(t.productId),
    uniqueIndex('variants_product_size_color').on(t.productId, t.size, t.colorEn),
    check('variants_reserved_in_stock', sql`${t.reserved} between 0 and ${t.stock}`),
  ],
);

export const sizeChart = pgTable('size_chart', {
  size: text().primaryKey(),
  position: integer().notNull(),
  heightMin: integer().notNull(),
  heightMax: integer().notNull(),
  weightMin: integer().notNull(),
  weightMax: integer().notNull(),
  chestMin: integer().notNull(),
  chestMax: integer().notNull(),
});

export const customers = pgTable('customers', {
  id: id(),
  telegramId: bigint({ mode: 'number' }).notNull().unique(),
  name: text().notNull(),
  language: text({ enum: LANGUAGES }).notNull(),
  createdAt: createdAt(),
});

export const orders = pgTable(
  'orders',
  {
    id: id(),
    number: integer().generatedAlwaysAsIdentity({ startWith: 1001 }).unique(),
    customerId: uuid()
      .notNull()
      .references(() => customers.id),
    /** Chosen by the storefront once per checkout: a repeated request returns the same order. */
    idempotencyKey: uuid().notNull(),
    status: text({ enum: ORDER_STATUSES }).notNull(),
    paymentMethod: text({ enum: PAYMENT_METHODS }).notNull(),
    /** Kopecks. */
    total: integer().notNull(),
    recipientName: text().notNull(),
    phone: text().notNull(),
    cityRef: uuid().notNull(),
    cityName: text().notNull(),
    warehouseRef: uuid().notNull(),
    warehouseName: text().notNull(),
    comment: text().notNull().default(''),
    language: text({ enum: LANGUAGES }).notNull(),
    trackingNumber: text(),
    reservedUntil: timestamp({ withTimezone: true }),
    paidAt: timestamp({ withTimezone: true }),
    crmOrderId: integer(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('orders_idempotency').on(t.customerId, t.idempotencyKey),
    index('orders_created').on(t.createdAt),
    index('orders_waiting')
      .on(t.reservedUntil)
      .where(sql`${t.status} = 'pending_payment'`),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: id(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    variantId: uuid()
      .notNull()
      .references(() => variants.id),
    sku: text().notNull(),
    nameUk: text().notNull(),
    nameEn: text().notNull(),
    size: text().notNull(),
    colorUk: text().notNull(),
    colorEn: text().notNull(),
    /** Price of one piece when the order was placed, kopecks. */
    price: integer().notNull(),
    quantity: integer().notNull(),
  },
  (t) => [
    index('order_items_order').on(t.orderId),
    check('order_items_quantity', sql`${t.quantity} > 0`),
  ],
);

export const ORDER_EVENTS = [
  'created',
  'payment_failed',
  'paid',
  'paid_too_late',
  'payment_mismatch',
  'refunded',
  'accepted',
  'sent_to_crm',
  'shipped',
  'completed',
  'cancelled',
  'expired',
] as const;
export type OrderEvent = (typeof ORDER_EVENTS)[number];

export const orderEvents = pgTable(
  'order_events',
  {
    id: id(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: text({ enum: ORDER_EVENTS }).notNull(),
    details: text(),
    createdAt: timestamp({ withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp()`),
  },
  (t) => [index('order_events_order').on(t.orderId, t.createdAt)],
);

export const INVOICE_STATUSES = [
  'creating',
  'created',
  'processing',
  'hold',
  'success',
  'failure',
  'reversed',
  'expired',
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const payments = pgTable(
  'payments',
  {
    id: id(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    invoiceId: text().unique(),
    pageUrl: text(),
    status: text({ enum: INVOICE_STATUSES }).notNull().default('creating'),
    /** monobank's own time of the last change: webhooks can arrive out of order. */
    modifiedAt: timestamp({ withTimezone: true }),
    checkedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    // At most one invoice of an order can be paid at a time.
    uniqueIndex('payments_one_open')
      .on(t.orderId)
      .where(sql`${t.status} in ('creating', 'created', 'processing', 'hold')`),
  ],
);

export const OUTBOX_KINDS = ['crm_order', 'telegram_message'] as const;
export type OutboxKind = (typeof OUTBOX_KINDS)[number];

/** Work for other services, written in the same transaction as the change that caused it. */
export const outbox = pgTable(
  'outbox',
  {
    id: id(),
    kind: text({ enum: OUTBOX_KINDS }).notNull(),
    /** One row per fact, so the same order can never be queued twice. */
    dedupeKey: text().notNull().unique(),
    orderId: uuid().references(() => orders.id, { onDelete: 'cascade' }),
    payload: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    status: text({ enum: ['pending', 'done', 'failed'] })
      .notNull()
      .default('pending'),
    attempts: integer().notNull().default(0),
    runAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastError: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index('outbox_due')
      .on(t.kind, t.runAt)
      .where(sql`${t.status} = 'pending'`),
    index('outbox_order').on(t.orderId),
  ],
);

export const assistantUsage = pgTable('assistant_usage', {
  day: date().primaryKey(),
  questions: integer().notNull().default(0),
});

/** One row: whether this database belongs to a demo or to a real shop. */
export const databaseKind = pgTable('database_kind', {
  kind: text({ enum: ['demo', 'shop'] }).primaryKey(),
});
