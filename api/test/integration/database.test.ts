import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { databaseKind, products } from '../../src/db/schema.js';
import { type Shop, call, startShop, until } from '../support/shop.js';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
});
afterAll(() => shop.stop());

test('the shop survives a restart of the database', async () => {
  await shop.db.execute(
    sql`select pg_terminate_backend(pid) from pg_stat_activity
        where datname = current_database() and pid <> pg_backend_pid()`,
  );
  await until(async () => (await call(`${shop.url}/healthz`)).status === 200, 'the shop');
});

test('the demo refuses to start on the database of a real shop and leaves it alone', async () => {
  await shop.db.update(databaseKind).set({ kind: 'shop' });
  await shop.db.update(products).set({ nameEn: 'Real product' });
  await expect(createApp({ logger: false })).rejects.toThrow('belongs to a real shop');
  const [product] = await shop.db.select().from(products).limit(1);
  expect(product!.nameEn).toBe('Real product');
});
