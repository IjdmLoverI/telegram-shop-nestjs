import { Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { requestJson } from '../common/http.js';
import { ShopError } from '../common/shop-error.js';
import { Config } from '../config.js';

export interface City {
  ref: string;
  name: string;
  label: string;
}

export interface Warehouse {
  ref: string;
  cityRef: string;
  number: string;
  name: string;
  type: 'branch' | 'locker' | 'point';
}

const TYPES: Record<string, Warehouse['type']> = {
  Branch: 'branch',
  Postomat: 'locker',
  DropOff: 'point',
};

const answerSchema = z.object({
  success: z.boolean(),
  data: z.array(z.unknown()),
  errors: z.array(z.string()).default([]),
});

const settlementsSchema = z
  .array(
    z.object({
      Addresses: z.array(
        z.object({
          Present: z.string(),
          MainDescription: z.string(),
          DeliveryCity: z.string(),
          Warehouses: z.coerce.number(),
        }),
      ),
    }),
  )
  .transform((found) => found.flatMap((page) => page.Addresses));

const warehousesSchema = z.array(
  z.object({
    Ref: z.string(),
    CityRef: z.string(),
    Number: z.string(),
    Description: z.string(),
    CategoryOfWarehouse: z.string(),
    WarehouseStatus: z.string(),
  }),
);

const CACHE_MS = 24 * 60 * 60 * 1000;
const CACHE_SIZE = 500;

/** City and branch lookups of the Nova Poshta JSON API. They work without a key. */
@Injectable()
export class NovaPoshta {
  private readonly logger = new Logger(NovaPoshta.name);
  private readonly cache = new Map<string, { data: unknown[]; until: number }>();

  constructor(@Inject(Config) private readonly config: Config) {}

  async cities(query: string): Promise<City[]> {
    const data = await this.call('searchSettlements', { CityName: query, Limit: '20', Page: '1' });
    const cities = new Map<string, City>();
    for (const found of settlementsSchema.parse(data)) {
      if (found.Warehouses < 1 || !found.DeliveryCity || cities.has(found.DeliveryCity)) continue;
      cities.set(found.DeliveryCity, {
        ref: found.DeliveryCity,
        name: found.MainDescription,
        label: found.Present,
      });
    }
    return [...cities.values()];
  }

  /** A query of digits looks for that branch number first, then for the text. */
  async warehouses(cityRef: string, query: string): Promise<Warehouse[]> {
    const page = { CityRef: cityRef, Limit: '50', Page: '1' };
    const [exact, matching] = await Promise.all([
      /^\d+$/.test(query) ? this.call('getWarehouses', { ...page, WarehouseId: query }) : [],
      this.call('getWarehouses', query ? { ...page, FindByString: query } : page),
    ]);
    const found = [...toWarehouses(exact), ...toWarehouses(matching)];
    return [...new Map(found.map((warehouse) => [warehouse.ref, warehouse])).values()];
  }

  /** One working branch by its reference: the browser's word is not enough. */
  async warehouse(ref: string): Promise<Warehouse | null> {
    return toWarehouses(await this.call('getWarehouses', { Ref: ref }))[0] ?? null;
  }

  private async call(method: string, properties: Record<string, string>): Promise<unknown[]> {
    const key = JSON.stringify([method, properties]);
    const cached = this.cache.get(key);
    if (cached && cached.until > Date.now()) return cached.data;

    try {
      const answer = answerSchema.parse(
        await requestJson(this.config.novaPoshta.url, {
          service: 'Nova Poshta',
          method: 'POST',
          body: {
            apiKey: this.config.novaPoshta.key,
            modelName: 'AddressGeneral',
            calledMethod: method,
            methodProperties: properties,
          },
          timeoutMs: 8000,
        }),
      );
      if (!answer.success) throw new Error(answer.errors.join('; '));
      if (this.cache.size >= CACHE_SIZE) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, { data: answer.data, until: Date.now() + CACHE_MS });
      return answer.data;
    } catch (error) {
      this.logger.warn(`${method} failed: ${String(error)}`);
      throw new ShopError('delivery_unavailable', 503);
    }
  }
}

function toWarehouses(data: unknown[]): Warehouse[] {
  return warehousesSchema.parse(data).flatMap((found) => {
    const type = TYPES[found.CategoryOfWarehouse];
    if (!type || found.WarehouseStatus !== 'Working') return [];
    return {
      ref: found.Ref,
      cityRef: found.CityRef,
      number: found.Number,
      name: found.Description,
      type,
    };
  });
}
