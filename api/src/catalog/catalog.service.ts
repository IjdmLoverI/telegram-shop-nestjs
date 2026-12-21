import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { ShopError } from '../common/shop-error.js';
import { DB, type Database } from '../db/db.js';
import { products, sizeChart, variants } from '../db/schema.js';

export type Product = typeof products.$inferSelect;
export type Variant = typeof variants.$inferSelect;

export const available = (variant: Pick<Variant, 'stock' | 'reserved'>) =>
  variant.stock - variant.reserved;

@Injectable()
export class CatalogService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Everything on sale. A small shop has dozens of products, so there are no pages. */
  async list() {
    const [items, options] = await Promise.all([
      this.db
        .select()
        .from(products)
        .where(eq(products.active, true))
        .orderBy(asc(products.position), asc(products.createdAt)),
      this.db.select().from(variants).orderBy(asc(variants.position)),
    ]);
    const byProduct = Map.groupBy(options, (variant) => variant.productId);
    return items.map((product) => {
      const own = byProduct.get(product.id) ?? [];
      return {
        ...cardOf(product),
        colors: [...new Set(own.map((variant) => variant.colorHex))],
        inStock: own.some((variant) => available(variant) > 0),
      };
    });
  }

  async product(slug: string) {
    const [product] = await this.db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.active, true)));
    if (!product) throw new ShopError('not_found', 404);
    const options = await this.variantsOf(product.id);
    const sizes = new Set(options.map((variant) => variant.size));
    const chart = await this.sizeChart();
    return {
      ...cardOf(product),
      description: { uk: product.descriptionUk, en: product.descriptionEn },
      variants: options.map((variant) => ({
        id: variant.id,
        size: variant.size,
        color: { uk: variant.colorUk, en: variant.colorEn, hex: variant.colorHex },
        available: available(variant),
      })),
      sizeChart: chart.filter((row) => sizes.has(row.size)),
    };
  }

  variantsOf(productId: string): Promise<Variant[]> {
    return this.db
      .select()
      .from(variants)
      .where(eq(variants.productId, productId))
      .orderBy(asc(variants.position));
  }

  sizeChart() {
    return this.db.select().from(sizeChart).orderBy(asc(sizeChart.position));
  }

  /** Today's price and stock for what lies in a cart. Gone products are left out. */
  async cart(variantIds: string[]) {
    if (variantIds.length === 0) return [];
    const rows = await this.db
      .select({ product: products, variant: variants })
      .from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .where(and(inArray(variants.id, variantIds), eq(products.active, true)));
    return rows.map(({ product, variant }) => ({
      ...cardOf(product),
      variantId: variant.id,
      size: variant.size,
      color: { uk: variant.colorUk, en: variant.colorEn, hex: variant.colorHex },
      available: available(variant),
    }));
  }

  /** Products on sale that match, those in stock only. */
  async search(filter: { category?: string; garment?: string; size?: string }, limit: number) {
    const rows = await this.db
      .selectDistinct({ product: products })
      .from(products)
      .innerJoin(variants, eq(variants.productId, products.id))
      .where(
        and(
          eq(products.active, true),
          sql`${variants.stock} > ${variants.reserved}`,
          filter.garment
            ? sql`${products.garment} = ${filter.garment}`
            : filter.category
              ? sql`${products.category} = ${filter.category}`
              : undefined,
          filter.size ? eq(variants.size, filter.size) : undefined,
        ),
      )
      .orderBy(asc(products.position))
      .limit(limit);
    return rows.map((row) => row.product);
  }
}

export function cardOf(product: Product) {
  return {
    slug: product.slug,
    name: { uk: product.nameUk, en: product.nameEn },
    category: product.category,
    garment: product.garment,
    photoUrl: product.photoUrl,
    price: product.price,
  };
}
