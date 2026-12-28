import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { GraphQLError } from 'graphql';
import { z } from 'zod';
import { Config } from '../config.js';
import { DB, type Database } from '../db/db.js';
import {
  type OrderStatus,
  orderEvents,
  orderItems,
  orders,
  outbox,
  products,
  variants,
} from '../db/schema.js';
import type { CrmDeliveryType, ProductInput, StockInput, VariantInput } from './admin.types.js';

const text = (max: number) => z.string().trim().min(1).max(max);
const productRules = z.object({
  id: z.uuid().optional(),
  nameUk: text(80),
  nameEn: text(80),
  descriptionUk: text(1000),
  descriptionEn: text(1000),
  photoUrl: z
    .url({ protocol: /^https$/ })
    .max(500)
    .nullable(),
  price: z.number().int().min(100).max(100_000_00),
});
/** Nova Poshta's waybill number. */
const trackingRules = z.object({ trackingNumber: z.string().regex(/^\d{14}$/) });
const variantRules = z.object({
  productId: z.uuid(),
  sku: z
    .string()
    .trim()
    .regex(/^[\w-]{2,40}$/),
  size: text(10),
  colorUk: text(40),
  colorEn: text(40),
  colorHex: z.string().regex(/^#[0-9a-f]{6}$/i),
  stock: z.number().int().min(0).max(100_000),
});

const stockRules = variantRules.pick({ stock: true }).extend({ variantId: z.uuid() });

type AdminErrorCode =
  'INVALID' | 'NOT_FOUND' | 'STOCK_CHANGED' | 'STOCK_HELD' | 'SKU_TAKEN' | 'DEMO';

function adminError(code: AdminErrorCode, extra: Record<string, unknown> = {}): GraphQLError {
  return new GraphQLError(code, { extensions: { code, ...extra } });
}

function checked<T>(rules: z.ZodType<T>, input: unknown): T {
  const result = rules.safeParse(input);
  if (result.success) return result.data;
  throw adminError('INVALID', { fields: result.error.issues.map((issue) => issue.path.join('.')) });
}

/** Lists and edits for the owner. Order changes go through OrdersService. */
@Injectable()
export class AdminService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(Config) private readonly config: Config,
  ) {}

  async orders(filter: { status?: OrderStatus; search?: string }, page: number, size: number) {
    const search = filter.search?.trim();
    const where = and(
      filter.status ? eq(orders.status, filter.status) : undefined,
      search
        ? sql`(${orders.number}::text = ${search.replace(/^[№#]/, '')}
              or ${orders.phone} like ${`%${escapeLike(search.replace(/[\s()-]/g, ''))}%`}
              or ${orders.recipientName} ilike ${`%${escapeLike(search)}%`})`
        : undefined,
    );
    const [items, [found]] = await Promise.all([
      this.db
        .select()
        .from(orders)
        .where(where)
        .orderBy(desc(orders.createdAt))
        .limit(size)
        .offset((page - 1) * size),
      this.db.select({ total: count() }).from(orders).where(where),
    ]);
    return { items, total: found!.total };
  }

  async order(id: string) {
    const order = await this.db.query.orders.findFirst({ where: eq(orders.id, id) });
    if (!order) throw adminError('NOT_FOUND');
    return order;
  }

  trackingNumber(input: string): string {
    return checked(trackingRules, { trackingNumber: input.replace(/\s/g, '') }).trackingNumber;
  }

  itemsOf(orderIds: readonly string[]) {
    return this.db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, [...orderIds]));
  }

  historyOf(orderId: string) {
    return this.db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, orderId))
      .orderBy(asc(orderEvents.createdAt));
  }

  async crmOf(orderIds: readonly string[]): Promise<Map<string, CrmDeliveryType>> {
    const rows = await this.db
      .select({
        orderId: orders.id,
        crmOrderId: orders.crmOrderId,
        status: outbox.status,
        attempts: outbox.attempts,
        lastError: outbox.lastError,
      })
      .from(orders)
      .leftJoin(outbox, and(eq(outbox.orderId, orders.id), eq(outbox.kind, 'crm_order')))
      .where(inArray(orders.id, [...orderIds]));
    return new Map(
      rows.map((row) => [
        row.orderId,
        {
          state:
            row.status === null || (row.status === 'done' && row.crmOrderId === null)
              ? 'not_needed'
              : row.crmOrderId !== null
                ? 'sent'
                : row.status === 'failed'
                  ? 'failed'
                  : row.lastError
                    ? 'retrying'
                    : 'waiting',
          crmOrderId: row.crmOrderId,
          attempts: row.attempts ?? 0,
          lastError: row.crmOrderId === null ? row.lastError : null,
        },
      ]),
    );
  }

  async summary() {
    const [[ordersNow], [crm], [stock]] = await Promise.all([
      this.db
        .select({
          toShip: sql<number>`count(*) filter (where ${orders.status} = 'accepted')`.mapWith(
            Number,
          ),
          waitingForPayment:
            sql<number>`count(*) filter (where ${orders.status} = 'pending_payment')`.mapWith(
              Number,
            ),
          weekRevenue: sql<number>`coalesce(sum(${orders.total}) filter (
            where ${orders.status} in ('accepted', 'shipped', 'completed')
              and ${orders.createdAt} > now() - interval '7 days'), 0)`.mapWith(Number),
        })
        .from(orders),
      this.db
        .select({ crmFailed: count() })
        .from(outbox)
        .where(and(eq(outbox.kind, 'crm_order'), eq(outbox.status, 'failed'))),
      this.db
        .select({ lowStock: count() })
        .from(variants)
        .innerJoin(products, eq(products.id, variants.productId))
        .where(and(eq(products.active, true), sql`${variants.stock} - ${variants.reserved} <= 3`)),
    ]);
    return { ...ordersNow!, ...crm!, ...stock! };
  }

  products() {
    return this.db.select().from(products).orderBy(asc(products.position), asc(products.createdAt));
  }

  async product(id: string) {
    const product = await this.db.query.products.findFirst({ where: eq(products.id, id) });
    if (!product) throw adminError('NOT_FOUND');
    return product;
  }

  variantsOf(productIds: readonly string[]) {
    return this.db
      .select()
      .from(variants)
      .where(inArray(variants.productId, [...productIds]))
      .orderBy(asc(variants.position));
  }

  async saveProduct(input: ProductInput) {
    const { id, ...fields } = checked(productRules, {
      ...input,
      id: input.id || undefined,
      photoUrl: input.photoUrl || null,
    });
    const values = {
      ...fields,
      category: input.category,
      garment: input.garment,
      active: input.active,
    };
    // Anyone can sign in to the public demo, so it must not show strangers' pictures.
    if (this.config.demo && values.photoUrl) throw adminError('DEMO');
    const [saved] = id
      ? await this.db.update(products).set(values).where(eq(products.id, id)).returning()
      : await this.db
          .insert(products)
          .values({
            ...values,
            slug: slugOf(values.nameEn),
            position: sql`(select coalesce(max(position), 0) + 1 from ${products})`,
          })
          .returning();
    if (!saved) throw adminError('NOT_FOUND');
    return saved;
  }

  async addVariant(input: VariantInput) {
    const values = checked(variantRules, input);
    await this.product(values.productId);
    const [added] = await this.db
      .insert(variants)
      .values({
        ...values,
        position: sql`(select coalesce(max(position), 0) + 1 from ${variants})`,
      })
      .onConflictDoNothing()
      .returning();
    if (!added) throw adminError('SKU_TAKEN');
    return added;
  }

  async setStock({ variantId, stock, expectedStock }: StockInput) {
    checked(stockRules, { variantId, stock });
    const [variant] = await this.db
      .update(variants)
      .set({ stock })
      .where(
        and(
          eq(variants.id, variantId),
          eq(variants.stock, expectedStock),
          sql`${variants.reserved} <= ${stock}`,
        ),
      )
      .returning();
    if (variant) return variant;
    const [current] = await this.db.select().from(variants).where(eq(variants.id, variantId));
    if (!current) throw adminError('NOT_FOUND');
    throw current.stock === expectedStock
      ? adminError('STOCK_HELD', { reserved: current.reserved })
      : adminError('STOCK_CHANGED', { stock: current.stock });
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function slugOf(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base || 'product'}-${randomBytes(3).toString('hex')}`;
}
